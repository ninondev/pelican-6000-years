import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const mime = {
  html:'text/html; charset=utf-8', css:'text/css', js:'text/javascript', mjs:'text/javascript',
  json:'application/json', wasm:'application/wasm', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg',
  svg:'image/svg+xml', webp:'image/webp', avif:'image/avif', gif:'image/gif', ico:'image/x-icon',
  woff:'font/woff', woff2:'font/woff2', ttf:'font/ttf', otf:'font/otf',
  mp3:'audio/mpeg', wav:'audio/wav', ogg:'audio/ogg', mp4:'video/mp4', webm:'video/webm',
};
// p5 first asks for a sibling <browser-language>.json, then falls back to its CDN.
// Serve its installed translation (or base language) after a local file miss.
const translations = fileURLToPath(new URL('../node_modules/p5/translations/', import.meta.url));
async function resolveFile(pathname, root) {
  try {
    return { target: await realpath(path.join(root, pathname)), base: root };
  } catch (error) {
    const match = /^([a-z]{2}(?:-[A-Za-z0-9]{2,8})*)\.json$/.exec(path.basename(pathname));
    if (error.code !== 'ENOENT' || !match) throw error;
    const locale = match[1];
    for (const lang of new Set([locale, locale.split('-')[0], 'en'])) {
      try {
        return { target: await realpath(path.join(translations, lang, 'extracted.json')), base: translations };
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
    }
    throw error;
  }
}
async function serveFile(req, res, root) {
  const respond = code => { res.writeHead(code).end(); };
  if (!['GET', 'HEAD'].includes(req.method)) return respond(405);
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname.split('/').some(segment => segment.startsWith('.'))) return respond(403);
    let { target, base } = await resolveFile(pathname, root);
    if ((await stat(target)).isDirectory()) target = await realpath(path.join(target, 'index.html'));
    const relative = path.relative(base, target);
    if (path.isAbsolute(relative) || relative.split(path.sep).some(s => s.startsWith('.'))) return respond(403);
    const info = await stat(target);
    if (!info.isFile()) return respond(404);
    res.writeHead(200, {
      'Content-Type': mime[path.extname(target).slice(1).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': info.size, 'Cache-Control': 'no-store',
    });
    if (req.method === 'HEAD') return res.end();
    await pipeline(createReadStream(target), res);
  } catch (error) {
    if (!res.headersSent && !res.destroyed) respond(req.url === '/favicon.ico' && error.code === 'ENOENT' ? 204 : 404);
  }
}

export async function startServer({ root = process.cwd(), port = 0 } = {}) {
  root = await realpath(root);
  if (!(await stat(root)).isDirectory()) throw Error('Server root is not a directory.');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Expected a port from 0 to 65535.');
  const server = createServer((req, res) => serveFile(req, res, root));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  let closing;
  function close() {
    if (!closing) closing = new Promise((resolve, reject) => {
      server.close(err => err ? reject(err) : resolve());
      server.closeAllConnections();
    });
    return closing;
  }
  return { url, close };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { values } = parseArgs({ options: { port: { type: 'string', default: '0' }, root: { type: 'string', default: '.' } } });
  const preview = await startServer({ root: values.root, port: Number(values.port) });
  console.log(preview.url);
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => {
    preview.close().catch(error => { console.error(error.message); process.exitCode = 1; });
  });
}
