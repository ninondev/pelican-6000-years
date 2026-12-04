import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { access, mkdir, rename, stat } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import puppeteer from 'puppeteer-core';
import { startServer } from './serve.mjs';

const { values } = parseArgs({ options: {
  duration: { type: 'string' }, workers: { type: 'string', default: '2' },
  'url-path': { type: 'string', default: '/index.html' },
  out: { type: 'string', default: 'work/showpiece.mp4' }, help: { type: 'boolean', short: 'h' },
} });
if (values.help) {
  console.log('node tools/export-mp4.mjs [--duration seconds] [--workers 2] [--url-path /index.html] [--out work/showpiece.mp4]');
  console.log('Duration defaults to window.durationSeconds. Audio uses window.exportAudioWav() or work/score.wav when available.');
  process.exit(0);
}

const fps = 60;
const workerCount = Number(values.workers);
if (!Number.isInteger(workerCount) || workerCount < 1 || workerCount > 8) throw Error('--workers must be an integer from 1 through 8.');
const viewport = { width: 1920, height: 1080, deviceScaleFactor: 1 };
const root = process.cwd();
const out = path.resolve(root, values.out);
if (path.extname(out).toLowerCase() !== '.mp4') throw Error('--out must end in .mp4');
const partial = path.join(path.dirname(out), '.export-' + randomUUID() + '.mp4');
const interrupted = new AbortController();
let browser, server, encoder, encoded;
let encoderLog = '';
let pageError;
const cancel = signal => interrupted.abort(Error('Export interrupted (' + signal + ')'));
const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
const listeners = signals.map(signal => () => cancel(signal));

async function openWorker(url) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.on('pageerror', e => { pageError ??= e; });
  page.on('error', e => { pageError ??= e; });
  await page.setViewport(viewport);
  const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
  if (!response?.ok()) throw Error('Page load failed, HTTP ' + response?.status());
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForFunction(() => typeof window.renderAt === 'function', { timeout: 10000 });
  return page;
}

// Browser-side conversion keeps bytes intact for Blob, ArrayBuffer and typed-array WAVs.
async function getWav() {
  const source = await window.exportAudioWav?.();
  if (source == null) return null;
  if (typeof source === 'string') return source;
  if (!(source instanceof Blob) && !(source instanceof ArrayBuffer) && !ArrayBuffer.isView(source))
    throw Error('exportAudioWav() must return a WAV Blob, byte buffer, or data URL.');
  const blob = source instanceof Blob ? source : new Blob([source], { type: 'audio/wav' });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function audioSource(page) {
  const dataUrl = await page.evaluate(getWav);
  if (dataUrl !== null) {
    const match = /^data:[^,]*;base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
    if (!match) throw Error('exportAudioWav() did not supply a base64 WAV data URL.');
    const bytes = Buffer.from(match[1], 'base64');
    if (!['RIFF', 'RF64'].includes(bytes.toString('ascii', 0, 4)) || bytes.toString('ascii', 8, 12) !== 'WAVE')
      throw Error('exportAudioWav() returned invalid WAV bytes.');
    return { input: 'pipe:3', bytes, source: 'exportAudioWav' };
  }
  const file = path.join(root, 'work/score.wav');
  try {
    if (!(await stat(file)).isFile()) throw Error('work/score.wav is not a regular file.');
    return { input: file, source: 'work/score.wav' };
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    return null;
  }
}

function startEncoder(audio, seconds) {
  const args = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-n',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0'];
  if (audio) args.push('-i', audio.input);
  args.push('-map', '0:v:0', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-r', String(fps));
  if (audio) args.push('-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k', '-af', 'apad');
  args.push('-t', String(seconds), '-movflags', '+faststart', partial);
  encoder = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe', audio?.bytes ? 'pipe' : 'ignore'] });
  encoder.stderr.on('data', chunk => { encoderLog = (encoderLog + chunk.toString()).slice(-3000); });
  encoded = new Promise((resolve, reject) => {
    encoder.once('error', reject);
    encoder.once('close', (code, signal) => {
      if (code === 0) resolve();
      else reject(Error('ffmpeg ' + (signal || code) + ': ' + encoderLog.trim()));
    });
  });
  // The write callback handles EPIPE. Keep stream errors from becoming uncaught events.
  encoder.stdin.on('error', () => {});
  encoded.catch(() => {});
  if (audio?.bytes) {
    encoder.stdio[3].on('error', () => {});
    encoder.stdio[3].end(audio.bytes);
  }
}

async function capture(page, frame) {
  await page.evaluate(async t => {
    await window.renderAt(t);
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, frame / fps);
  if (pageError) throw pageError;
  return page.screenshot({ type: 'png', captureBeyondViewport: false });
}

async function main() {
  if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status !== 0)
    throw Error('ffmpeg was not found on PATH. Install ffmpeg with the libx264 encoder to export MP4.');
  await mkdir(path.dirname(out), { recursive: true });
  server = await startServer({ root, port: 0 });
  const url = new URL(values['url-path'], server.url);
  if (url.origin !== new URL(server.url).origin || !values['url-path'].startsWith('/'))
    throw Error('--url-path must be a path on the local project server.');
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, defaultViewport: viewport, signal: interrupted.signal,
    handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
    args: ['--no-first-run', '--disable-background-networking'],
  });
  const first = await openWorker(url.href);
  const duration = Number(values.duration ?? await first.evaluate(() => window.durationSeconds));
  if (!Number.isFinite(duration) || duration <= 0) throw Error('Set --duration to positive seconds or expose window.durationSeconds.');
  const frameCount = Math.ceil(duration * fps - 1e-9);
  if (!Number.isSafeInteger(frameCount) || frameCount < 1) throw Error('Duration is outside the frame range.');
  const pages = [first];
  while (pages.length < Math.min(frameCount, workerCount)) pages.push(await openWorker(url.href));
  const audio = await audioSource(first);
  if (pageError) throw pageError;
  startEncoder(audio, frameCount / fps);
  // Each page owns its renderer. Memory stays bounded by one ordered batch of PNGs.
  for (let start = 0; start < frameCount; start += pages.length) {
    interrupted.signal.throwIfAborted();
    const workers = pages.slice(0, frameCount - start);
    const frames = await Promise.all(workers.map((page, i) => capture(page, start + i)));
    for (const bytes of frames) {
      await new Promise((resolve, reject) => encoder.stdin.write(bytes, err => err ? reject(err) : resolve()));
    }
  }
  encoder.stdin.end();
  await encoded;
  interrupted.signal.throwIfAborted();
  await rename(partial, out);
  console.log(JSON.stringify({ file: out, frames: frameCount, fps, seconds: frameCount / fps,
    width: viewport.width, height: viewport.height, workers: pages.length, audio: audio?.source ?? null }));
}

signals.forEach((s, i) => process.on(s, listeners[i]));
try {
  await main();
} catch (error) {
  console.error(error.message + (encoderLog ? '\n' + encoderLog.trim() : ''));
  process.exitCode = 1;
} finally {
  if (encoder && encoder.exitCode === null && encoder.signalCode === null) {
    encoder.stdin.destroy();
    encoder.kill('SIGKILL');
  }
  await encoded?.catch(() => {});
  try {
    await browser?.close();
  } finally {
    await server?.close();
    signals.forEach((s, i) => process.off(s, listeners[i]));
    const incomplete = await access(partial).then(() => true, () => false);
    if (incomplete && spawnSync('/usr/bin/trash', [partial], { stdio: 'ignore' }).status !== 0)
      console.error('Incomplete export could not be moved to Trash: ' + partial);
  }
}
