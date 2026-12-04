import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const root = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const src = path.join(root, 'src');
const work = path.join(root, 'work');
const limit = 3;
const inside = (directory, file) => file === directory || file.startsWith(directory + path.sep);

function warn(message) {
  console.log(JSON.stringify({ systemMessage: message }));
}

function postEdit(event) {
  const filePath = event.tool_input?.file_path;
  if (!['Write', 'Edit'].includes(event.tool_name) || typeof filePath !== 'string') return;
  const requested = path.resolve(event.cwd || root, filePath);
  if (!inside(root, requested)) return;
  const file = fs.realpathSync(requested);
  if (!inside(root, file)) return;

  const relative = path.relative(root, requested);
  const isJavaScript = /\.m?js$/i.test(requested);
  const isSource = inside(src, requested) || inside(src, file);
  if (!isJavaScript && !isSource) return;
  if (!fs.statSync(file).isFile() || /^\.env(?:\.|$)/.test(path.basename(file))) return;
  const failures = [];
  const warnings = [];
  let source;
  if (isSource) {
    const bytes = fs.readFileSync(file);
    if (!bytes.subarray(0, 8192).includes(0)) {
      source = bytes.toString('utf8');
      const lines = source.split(/\r\n|[\r\n]/);
      const count = lines.length - (lines.at(-1) === '' ? 1 : 0);
      if (count > 450) warnings.push(`${relative} has ${count} lines. Split distinct responsibilities into 200–420-line modules in src/kit/ or src/scenes/.`);
    }
  }
  if (isJavaScript) {
    const result = spawnSync(process.execPath, ['--check', file], {
      encoding: 'utf8', timeout: 5_000, maxBuffer: 64 * 1024,
    });
    if (result.status !== 0) {
      // A parser diagnostic can quote source. Return the location without its text.
      const line = result.stderr?.match(/^.*?:(\d+)\s*$/m)?.[1];
      failures.push(`${relative}${line ? ':' + line : ''} failed node --check. Inspect the local diagnostic and fix the syntax.`);
    }
  }
  if (isJavaScript && source) {
    // Skip ordinary comments and quoted strings. These are direct-call hints, not a JS sandbox.
    const tokens = /\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\b(?<object>Math|Date)\s*\.\s*(?<method>random|now)\s*\(/g;
    const lines = source.split('\n');
    let pos = 0;
    let lineIndex = 0;
    for (const match of source.matchAll(tokens)) {
      const { object, method } = match.groups;
      if (!((object === 'Math' && method === 'random') || (object === 'Date' && method === 'now'))) continue;
      while (lineIndex < lines.length - 1 && pos + lines[lineIndex].length < match.index) {
        pos += lines[lineIndex++].length + 1;
      }
      failures.push(`${relative}:${lineIndex + 1} uses ${object}.${method}(). Use the shared seed or renderAt(t) time.`);
      if (failures.length === 6) break;
    }
  }
  if (failures.length) {
    console.error([...failures, ...warnings].join('\n'));
    process.exitCode = 2;
  } else if (warnings.length) {
    console.log(JSON.stringify({ hookSpecificOutput: {
      hookEventName: 'PostToolUse', additionalContext: warnings.join('\n'),
    } }));
  }
}

// Include source and directory writes (including deletions/renames). Never follow a link out of the project.
function sourceSnapshot() {
  let newest = 0n;
  const seen = new Set();
  function visit(entry) {
    let st = fs.lstatSync(entry, { bigint: true });
    if (st.mtimeNs > newest) newest = st.mtimeNs;
    if (st.isSymbolicLink()) {
      const resolved = fs.realpathSync(entry);
      if (!inside(root, resolved)) return;
      entry = resolved;
      st = fs.statSync(entry, { bigint: true });
      if (st.mtimeNs > newest) newest = st.mtimeNs;
    }
    if (st.isDirectory()) {
      if (seen.has(entry)) return;
      seen.add(entry);
      for (const child of fs.readdirSync(entry)) visit(path.join(entry, child));
    }
  }
  visit(src);
  return newest;
}

function readProjectFile(file) {
  const resolved = fs.realpathSync(file);
  if (!inside(root, resolved)) throw new Error('outside project');
  return fs.readFileSync(resolved, 'utf8');
}

function completedPasses(notes) {
  const passes = new Set();
  const checks = new Set();
  for (const match of notes.replaceAll('\r\n', '\n').matchAll(/^## Pass (\d+)[ \t]*\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)) {
    const number = Number(match[1]);
    const details = ['Finding', 'Change', 'Verification'].map(field =>
      match[2].match(new RegExp(`^${field}:[ \\t]+(.+)$`, 'm'))?.[1].trim());
    const unfinished = details.some(line => !line || /^<[^>]+>$/.test(line) ||
      /^(?:todo|tbd|pending|not yet|\.\.\.)(?:\b|$)/i.test(line));
    if (number < 1 || passes.has(number) || unfinished) continue;
    const normalized = details.join(' ').toLowerCase().replace(/\s+/g, ' ');
    if (!checks.has(normalized)) {
      passes.add(number);
      checks.add(normalized);
    }
  }
  return passes.size;
}

function qualityIssues(newest) {
  const issues = [];
  const reportPath = path.join(work, 'audit/report.json');
  try {
    const audit = JSON.parse(readProjectFile(reportPath));
    const startedMs = Date.parse(audit.startedAt);
    const editedDuringAudit = Number.isFinite(startedMs) && Number(newest / 1_000_000n) > startedMs;
    if (fs.statSync(reportPath, { bigint: true }).mtimeNs <= newest || editedDuringAudit)
      issues.push('Rerun the visual audit after the latest src change.');
    if (audit.schemaVersion !== 2 || audit.status !== 'passed' || audit.ok !== true)
      issues.push('Finish a successful node tools/inspect.mjs run on this source revision.');
    if (![audit.consoleErrors, audit.pageErrors, audit.requestFailures].every(list => Array.isArray(list) && list.length === 0))
      issues.push('Resolve console/runtime errors and failed requests, then inspect again.');
    const check = audit.selfCheck;
    if (!(check?.present === false && check.passed === null) && !(check?.present === true && check.passed === true))
      issues.push('Inspect window.selfCheck() and fix its failures before recapturing.');
    if (!Array.isArray(audit.frames) || !audit.frames.length || !audit.frames.every(frame => frame?.blank === false))
      issues.push('Capture non-blank frames at the requested times.');
    for (const kind of ['seam', 'determinism']) {
      if (audit[kind] != null && audit[kind].passed !== true)
        issues.push(`Fix the reported ${kind} failure and inspect again.`);
    }
  } catch {
    issues.push('Run node tools/inspect.mjs to create a readable work/audit/report.json.');
  }
  let count = 0;
  try {
    count = completedPasses(readProjectFile(path.join(work, 'critique-notes.md')));
  } catch { /* A missing or unreadable critique is incomplete. */ }
  if (count < 2) issues.push(`Document two completed visual refinements in work/critique-notes.md (${count}/2). Use the Pass, Finding, Change and Verification format in CLAUDE.md.`);
  return issues;
}

function reserveContinuation(session) {
  fs.mkdirSync(work, { recursive: true });
  if (!inside(root, fs.realpathSync(work))) throw new Error('outside project');
  const state = path.join(work, '.stop-count');
  if (fs.lstatSync(state, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error('linked counter');
  // A single atomic upsert grants at most three slots, including simultaneous or resumed hooks.
  const db = new DatabaseSync(state, { timeout: 2000 });
  try {
    db.exec('CREATE TABLE IF NOT EXISTS stops(session TEXT PRIMARY KEY, count INTEGER NOT NULL)');
    return db.prepare(`
      INSERT INTO stops(session, count) VALUES (?, 1)
      ON CONFLICT(session) DO UPDATE SET count = count + 1 WHERE count < ?
      RETURNING count
    `).get(session, limit)?.count;
  } finally {
    db.close();
  }
}

function stop(event) {
  let issues;
  try {
    if (!fs.existsSync(src)) return;
    issues = qualityIssues(sourceSnapshot());
  } catch {
    issues = ['The gate could not inspect the project sources. Check filesystem access and rerun the audit.'];
  }
  if (!issues.length) return;
  if (typeof event.session_id !== 'string' || !event.session_id) {
    warn('Quality gate incomplete. Missing session ID prevents counting a continuation. ' + issues.join(' '));
    return;
  }
  let count;
  try {
    count = reserveContinuation(event.session_id);
  } catch {
    warn('Quality gate incomplete. The continuation counter is unavailable. ' + issues.join(' '));
    return;
  }
  if (!count) {
    warn('Quality gate incomplete. Three continuations were used in this session. ' + issues.join(' '));
    return;
  }
  console.log(JSON.stringify({ decision: 'block', reason: `Visual quality gate ${count}/${limit}. ${issues.join(' ')}` }));
}

try {
  const event = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (event.hook_event_name === 'PostToolUse') postEdit(event);
  if (event.hook_event_name === 'Stop') stop(event);
} catch {
  // A hook failure must never request an uncounted continuation.
  warn('Gatekeeper could not inspect this event. Review the affected file and run the audit manually.');
}
