import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import puppeteer from 'puppeteer-core';
import { startServer } from './serve.mjs';

const help = 'node tools/inspect.mjs [--times 0.5,2.5,5.0,6.0] [--seam] [--determinism] [--url-path /index.html]';
const viewport = { width: 1920, height: 1080, deviceScaleFactor: 1 };
const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const asImage = bytes => 'data:image/png;base64,' + bytes.toString('base64');

function getOptions() {
  const { values } = parseArgs({ options: {
    times: { type: 'string', default: '0.5,2.5,5.0,6.0' }, seam: { type: 'boolean' },
    determinism: { type: 'boolean' }, 'url-path': { type: 'string', default: '/index.html' },
  } });
  const rawTimes = values.times.split(',');
  const times = rawTimes.map(Number).sort((a, b) => a - b);
  if (rawTimes.some(s => !s.trim()) || times.some(t => !Number.isFinite(t) || t < 0) || new Set(times).size !== times.length)
    throw Error('Expected distinct, finite, nonnegative timestamps in seconds.');
  const urlPath = values['url-path'];
  if (!urlPath.startsWith('/') || new URL(urlPath, 'http://localhost').origin !== 'http://localhost')
    throw Error('--url-path must be a path on the local server, such as /index.html.');
  return { times, seam: Boolean(values.seam), determinism: Boolean(values.determinism), urlPath };
}

const metrics = {
  sha1: 'SHA-1 of decoded 1920×1080 RGBA8 pixels, row-major.',
  backgroundColorRatio: 'Fraction of pixels in the dominant 4-bit-per-channel RGB bin.',
  blank: 'Dominant RGB bin covers at least 99.5% of pixels, or each channel spans at most 8/255.',
  edgeDensity3x3: 'Row-major grid. Fraction of pixels with an RGB channel difference >= 24 to right or lower neighbor.',
  edgeBalance: 'Normalized entropy of edge densities across nine cells (0 concentrated, 1 even, null without edges).',
  colorDiversity: 'Occupied RGB bins out of 4096 and Shannon entropy in bits.',
  renderMs: 'Browser elapsed time inside awaited renderAt, excluding compositing and capture.',
  dom: 'Text ranges crossing viewport or clipped ancestor padding boxes, plus hidden scroll overflow.',
};

// Runs in the page. Samples text ranges to catch clipping even when a child itself has no scroll overflow.
function inspectDom() {
  const hiddenOverflow = value => ['hidden', 'clip'].includes(value);
  const overflow = [], clippedText = [];
  let overflowCount = 0, clippedTextCount = 0;
  const describe = el => (el.localName + (el.id ? '#' + el.id : '') + Array.from(el.classList).slice(0, 2).map(c => '.' + c).join('')).slice(0, 160);
  for (const el of document.querySelectorAll('body *')) {
    if (!el.clientWidth || !el.clientHeight) continue;
    const css = getComputedStyle(el);
    const x = hiddenOverflow(css.overflowX) && el.scrollWidth > el.clientWidth + 1;
    const y = hiddenOverflow(css.overflowY) && el.scrollHeight > el.clientHeight + 1;
    if (x || y) {
      overflowCount++;
      if (overflow.length < 80) overflow.push({ element: describe(el), x, y });
    }
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!node.textContent.trim()) continue;
    const parent = node.parentElement;
    if (!parent || parent.closest('script,style,template,noscript') || getComputedStyle(parent).visibility !== 'visible') continue;
    const range = new Range();
    range.selectNodeContents(node);
    const boxes = Array.from(range.getClientRects()).filter(r => r.width && r.height);
    if (!boxes.length) continue;
    let clippedBy = null;
    for (let el = parent; el && !clippedBy; el = el.parentElement) {
      const css = getComputedStyle(el), bounds = el.getBoundingClientRect();
      const x = hiddenOverflow(css.overflowX), y = hiddenOverflow(css.overflowY);
      if (!x && !y) continue;
      const left = bounds.left + el.clientLeft, top = bounds.top + el.clientTop;
      if (boxes.some(r => (x && (r.left < left - 1 || r.right > left + el.clientWidth + 1)) ||
                          (y && (r.top < top - 1 || r.bottom > top + el.clientHeight + 1)))) clippedBy = describe(el);
    }
    if (!clippedBy && boxes.some(r => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) clippedBy = 'viewport';
    if (clippedBy) {
      clippedTextCount++;
      if (clippedText.length < 80) clippedText.push({ element: describe(parent), clippedBy, text: node.textContent.trim().slice(0, 80) });
    }
  }
  return { overflowCount, clippedTextCount, overflow, clippedText,
    documentOverflowX: Math.max(0, document.documentElement.scrollWidth - innerWidth),
    documentOverflowY: Math.max(0, document.documentElement.scrollHeight - innerHeight) };
}

// Runs on an isolated blank page against pixels decoded from the actual screenshot, including WebGL and DOM layers.
async function analyzePng({ dataUrl, hashOnly = false }) {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  const w = canvas.width = image.width, h = canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const digest = await crypto.subtle.digest('SHA-1', pixels);
  const sha1 = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  if (hashOnly) return { sha1 };
  const bins = new Uint32Array(4096), edge = new Uint32Array(9), counts = new Uint32Array(9);
  const lo = [255, 255, 255], hi = [0, 0, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x), r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      bins[((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)]++;
      const cell = Math.floor(y * 3 / h) * 3 + Math.floor(x * 3 / w);
      counts[cell]++;
      let contrast = 0;
      for (let c = 0; c < 3; c++) {
        const v = pixels[i + c];
        if (v < lo[c]) lo[c] = v;
        if (v > hi[c]) hi[c] = v;
        if (x + 1 < w) contrast = Math.max(contrast, Math.abs(v - pixels[i + 4 + c]));
        if (y + 1 < h) contrast = Math.max(contrast, Math.abs(v - pixels[i + w * 4 + c]));
      }
      if (contrast >= 24) edge[cell]++;
    }
  }
  const peak = Math.max(...bins), key = bins.indexOf(peak), n = w * h;
  let occupied = 0, entropyBits = 0;
  for (const count of bins) {
    if (!count) continue;
    occupied++;
    const p = count / n;
    entropyBits -= p * Math.log2(p);
  }
  const density = Array.from(edge, (count, i) => +(count / counts[i]).toFixed(6));
  const totalDensity = density.reduce((sum, d) => sum + d, 0);
  const edgeBalance = totalDensity ? -density.filter(d => d > 0).reduce((sum, d) => {
    const p = d / totalDensity;
    return sum + p * Math.log2(p);
  }, 0) / Math.log2(9) : null;
  const thumb = document.createElement('canvas');
  thumb.width = 480; thumb.height = 270;
  thumb.getContext('2d').drawImage(image, 0, 0, thumb.width, thumb.height);
  return {
    sha1, thumbnail: thumb.toDataURL('image/png'),
    metrics: { backgroundColorRatio: peak / n, dominantBinRGB: [(key >> 8) * 16, ((key >> 4) & 15) * 16, (key & 15) * 16],
      blank: peak / n >= 0.995 || hi.every((v, i) => v - lo[i] <= 8),
      edgeBalance, edgeDensity3x3: [density.slice(0, 3), density.slice(3, 6), density.slice(6)],
      colorDiversity: { occupiedBins: occupied, entropyBits: +entropyBits.toFixed(4) } },
  };
}

async function contactSheet(thumbnails) {
  const cols = Math.min(4, Math.ceil(Math.sqrt(thumbnails.length)));
  const canvas = document.createElement('canvas');
  canvas.width = cols * 480; canvas.height = Math.ceil(thumbnails.length / cols) * 302;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#151515'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = '16px monospace'; ctx.fillStyle = '#fff';
  for (const [i, { time, data }] of thumbnails.entries()) {
    const image = new Image(); image.src = data; await image.decode();
    const x = i % cols * 480, y = Math.floor(i / cols) * 302;
    ctx.drawImage(image, x, y); ctx.fillText(time + ' s', x + 10, y + 292);
  }
  return canvas.toDataURL('image/png').split(',')[1];
}

// A reproducible Fisher-Yates permutation; ensure the second traversal differs when possible.
function shuffle(input) {
  const order = [...input];
  let state = 0x6d2b79f5;
  for (let i = order.length - 1; i > 0; i--) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    const j = Math.floor((state / 2 ** 32) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (order.length > 1 && order.every((v, i) => v === input[i])) order.reverse();
  return order;
}

// Static author diagnostics run on fresh contexts before frame sampling.
async function checkPage() {
  if (typeof window.selfCheck !== 'function') return { present: false, passed: null };
  try {
    const result = await window.selfCheck();
    let passed;
    if (typeof result === 'undefined' || result === true) passed = true;
    else if (result === false) passed = false;
    else if (result && typeof result === 'object' && !Array.isArray(result)) {
      const flags = ['ok', 'passed', 'pass', 'success'].filter(k => typeof result[k] === 'boolean');
      const hasErrors = Array.isArray(result.errors);
      if (!flags.length && !hasErrors) throw Error('selfCheck must return void, a boolean, or an object with ok/passed/pass/success or an errors array.');
      passed = flags.every(k => result[k]) && (!hasErrors || result.errors.length === 0);
    } else throw Error('Unsupported selfCheck return value.');
    const details = result === undefined ? undefined : JSON.stringify(result)?.slice(0, 2500);
    return { present: true, passed, details };
  } catch (error) {
    return { present: true, passed: false, error: String(error).slice(0, 1000) };
  }
}

// Runs on the analyzer's own canvas on the loopback origin.
async function compareSeam(images) {
  const buffers = [];
  for (const src of images) {
    const image = new Image(); image.src = src; await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
    buffers.push(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
  }
  const [a, b] = buffers;
  let changed = 0, sum = 0, max = 0;
  for (let i = 0; i < a.length; i += 4) {
    let different = false;
    for (let c = 0; c < 4; c++) {
      const d = Math.abs(a[i + c] - b[i + c]);
      different ||= d > 0;
      sum += d;
      if (d > max) max = d;
    }
    if (different) changed++;
  }
  return { passed: changed === 0, changedPixelRatio: changed / (a.length / 4),
    meanAbsoluteChannelDifference: sum / a.length, maxChannelDifference: max };
}

async function writeReport(out, report) {
  const temp = path.join(out, '.report-' + randomUUID() + '.tmp');
  await writeFile(temp, JSON.stringify(report, null, 2) + '\n');
  await rename(temp, path.join(out, 'report.json'));
}

async function inspect() {
  const project = process.cwd(), work = path.join(project, 'work'), out = path.join(work, 'audit');
  await mkdir(out, { recursive: true });
  // SQLite owns the OS lock; a killed process cannot strand a manual lock file.
  const db = new DatabaseSync(path.join(work, '.inspect-lock.sqlite'));
  try {
    db.exec('BEGIN EXCLUSIVE');
  } catch (err) {
    db.close();
    if (err.errcode === 5) throw Error('Another inspection is already publishing work/audit. Let it finish.');
    throw err;
  }

  const report = {
    schemaVersion: 2, runId: randomUUID(), status: 'running', ok: false, startedAt: new Date().toISOString(),
    viewport, metrics, consoleErrors: [], pageErrors: [], requestFailures: [], frames: [],
    selfCheck: { present: false, passed: null }, determinism: null, seam: null,
  };
  let browser, server, stage, interrupted, browserClosing;
  let analyzer, progress = 'startup';
  const screenshots = new Map(), thumbnails = [], names = new Set();
  const signalHandlers = new Map();
  async function closeBrowser() {
    if (!browser) return;
    if (!browserClosing) browserClosing = browser.close().catch(err => {
      browser.process()?.kill('SIGKILL');
      throw err;
    });
    return browserClosing;
  }
  function issue(error, pass = progress) {
    report.pageErrors.push({ pass, message: String(error).slice(0, 1500) });
  }
  function assertActive() {
    if (interrupted) throw Error('Interrupted by ' + interrupted);
  }

  async function openPage(pass, url) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    page.setDefaultTimeout(12000);
    page.on('console', msg => {
      if (msg.type() === 'error') report.consoleErrors.push({ pass, message: msg.text().slice(0, 1500), location: msg.location() });
    });
    page.on('pageerror', err => issue(err, pass));
    page.on('error', err => issue(err, pass));
    page.on('requestfailed', req => report.requestFailures.push({ pass, kind: 'network', url: req.url(),
      method: req.method(), resource: req.resourceType(), error: req.failure()?.errorText }));
    page.on('response', response => {
      const status = response.status();
      if (status >= 200 && status < 300) return;
      const req = response.request();
      report.requestFailures.push({ pass, kind: 'http', url: response.url(), status, method: req.method(), resource: req.resourceType() });
    });
    await page.setViewport(viewport);
    const response = await page.goto(url, { waitUntil: 'load', timeout: 20000 });
    if (!response?.ok()) throw Error('Page load returned HTTP ' + response?.status());
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForFunction(() => typeof window.renderAt === 'function', { timeout: 6000 }).catch(() => {
      throw Error('window.renderAt(seconds) was unavailable after page load.');
    });
    await page.evaluate(nextPaint);
    const selfCheck = await page.evaluate(checkPage);
    return { ctx, page, selfCheck };
  }

  async function capture(target, time) {
    assertActive();
    const renderMs = await target.evaluate(async t => {
      const start = performance.now();
      await window.renderAt(t);
      return performance.now() - start;
    }, time);
    await target.evaluate(nextPaint);
    const bytes = Buffer.from(await target.screenshot({ type: 'png', fullPage: false }));
    return { bytes, renderMs };
  }

  try {
    // Publish a failure-safe sentinel before parsing options or touching Chrome. While this
    // is visible no consumer can accept an earlier run's verdict or mix partially moved frames.
    await writeReport(out, report);
    stage = await mkdtemp(path.join(work, '.inspect-'));
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
      const handler = () => {
        interrupted ||= sig;
        void closeBrowser().catch(() => {});
        void server?.close().catch(() => {});
      };
      signalHandlers.set(sig, handler);
      process.on(sig, handler);
    }

    const opts = getOptions();
    report.options = opts;
    server = await startServer({ root: project });
    const url = new URL(opts.urlPath, server.url);
    if (url.origin !== server.url) throw Error('--url-path must stay on this project server.');
    report.url = url.href;
    assertActive();
    browser = await puppeteer.launch({
      executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: true, defaultViewport: viewport, protocolTimeout: 30000,
      handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
      args: ['--no-first-run', '--disable-background-networking'],
    });
    assertActive();
    report.browser = await browser.version();
    analyzer = await browser.newPage();
    // The empty analyzer has an isolated trusted origin for WebCrypto SHA-1. No page-under-test code runs here.
    await analyzer.setRequestInterception(true);
    analyzer.on('request', req => req.respond({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Pixel analyzer</title>' }));
    await analyzer.goto(server.url + '/__internal_pixel_analyzer__');
    progress = 'sequential';
    const baseline = await openPage(progress, url.href);
    report.selfCheck = baseline.selfCheck;
    for (const [i, time] of opts.times.entries()) {
      const { bytes, renderMs } = await capture(baseline.page, time);
      const { sha1, metrics: pixelMetrics, thumbnail } = await analyzer.evaluate(analyzePng, { dataUrl: asImage(bytes) });
      const file = 'frame-' + String(i + 1).padStart(3, '0') + '.png';
      await writeFile(path.join(stage, file), bytes);
      names.add(file);
      const dom = await baseline.page.evaluate(inspectDom);
      report.frames.push({ time, file, sha1, renderMs, ...pixelMetrics, dom });
      thumbnails.push({ time, data: thumbnail });
      if (opts.seam && (time === 0 || time === opts.times.at(-1))) screenshots.set(time, bytes);
    }
    const sheet = await analyzer.evaluate(contactSheet, thumbnails);
    await writeFile(path.join(stage, 'contact-sheet.png'), Buffer.from(sheet, 'base64'));
    names.add('contact-sheet.png');

    if (opts.seam) {
      progress = 'seam';
      const end = opts.times.at(-1);
      if (end === 0) throw Error('--seam needs a positive final timestamp equal to the full loop duration.');
      const start = screenshots.get(0) || (await capture(baseline.page, 0)).bytes;
      const delta = await analyzer.evaluate(compareSeam, [asImage(start), asImage(screenshots.get(end))]);
      report.seam = { checked: true, times: [0, end], criterion: 'Exact RGBA equality at loop endpoints.', ...delta };
    }
    await baseline.ctx.close();

    if (opts.determinism) {
      progress = 'shuffled';
      const alternate = await openPage(progress, url.href);
      const order = shuffle(opts.times);
      const originals = new Map(report.frames.map(f => [f.time, f.sha1]));
      const comparisons = [];
      for (const time of order) {
        const { bytes } = await capture(alternate.page, time);
        const { sha1 } = await analyzer.evaluate(analyzePng, { dataUrl: asImage(bytes), hashOnly: true });
        comparisons.push({ time, sequentialSHA1: originals.get(time), shuffledSHA1: sha1, match: originals.get(time) === sha1 });
      }
      report.determinism = { checked: true, passed: alternate.selfCheck.passed !== false && comparisons.every(row => row.match),
        order, selfCheck: alternate.selfCheck, comparisons };
    }
  } catch (error) {
    issue(error);
  } finally {
    const settled = await Promise.allSettled([closeBrowser(), server?.close()]);
    for (const result of settled) if (result.status === 'rejected') issue(result.reason, 'cleanup');
    if (interrupted) issue('Interrupted by ' + interrupted, 'signal');
    try {
      const published = new Set();
      if (stage) {
        try {
          // Move superseded inspector PNGs to the stage. Commit the report after all image moves.
          const previous = path.join(stage, 'previous');
          await mkdir(previous);
          for (const item of await readdir(out, { withFileTypes: true })) {
            if (item.isFile() && (/^frame-\d{3,}\.png$/.test(item.name) || item.name === 'contact-sheet.png'))
              await rename(path.join(out, item.name), path.join(previous, item.name));
          }
          for (const name of names) {
            await rename(path.join(stage, name), path.join(out, name));
            published.add(name);
          }
        } catch (err) {
          issue(err, 'publication');
        } finally {
          const retired = spawnSync('/usr/bin/trash', [stage], { encoding: 'utf8' });
          if (retired.status !== 0) issue('Could not retire temporary inspection files.', 'cleanup');
        }
      }
      report.frames = report.frames.filter(frame => published.has(frame.file));
      report.ok = !interrupted && report.frames.length === report.options?.times.length && published.has('contact-sheet.png') &&
        report.frames.every(f => !f.blank) && !report.consoleErrors.length && !report.pageErrors.length &&
        !report.requestFailures.length && report.selfCheck.passed !== false &&
        (!report.options?.seam || report.seam?.passed === true) &&
        (!report.options?.determinism || report.determinism?.passed === true);
      report.status = report.ok ? 'passed' : 'failed';
      report.finishedAt = new Date().toISOString();
      await writeReport(out, report);
    } finally {
      for (const [sig, handler] of signalHandlers) process.off(sig, handler);
      db.close();
    }
  }
  console.log(JSON.stringify({ ok: report.ok, frames: report.frames.length, consoleErrors: report.consoleErrors.length,
    pageErrors: report.pageErrors.length, requestFailures: report.requestFailures.length, report: path.join(out, 'report.json') }));
  if (!report.ok) process.exitCode = 1;
}

if (process.argv.slice(2).some(s => s === '--help' || s === '-h')) console.log(help);
else await inspect().catch(err => { console.error(err.message); process.exitCode = 1; });
