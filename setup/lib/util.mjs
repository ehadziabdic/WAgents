import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) { out[key] = next; i++; }
      else out[key] = true;
    } else out._.push(a);
  }
  return out;
}

const secrets = new Set();
export function rememberSecret(v) {
  if (typeof v === 'string' && v.length >= 6) secrets.add(v);
}
export function redact(text) {
  let out = String(text ?? '');
  for (const s of secrets) out = out.split(s).join('[REDACTED]');
  out = out.replace(/\b(sk-|ghp_|ctx7sk-|vck_|nvapi-|tvly-|hf_|pat[A-Za-z0-9]{6,}\.)[A-Za-z0-9_\-]{8,}/g, '$1[REDACTED]');
  return out;
}
export function log(msg) {
  process.stderr.write(redact(msg) + '\n');
}

export function readJSON(p, fallback = null) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { if (fallback !== null) return fallback; throw e; }
}
export function writeJSONAtomic(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, p);
}
export function hashFile(p) {
  try { return 'sha256:' + crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); }
  catch { return null; }
}
export function hashObject(o) {
  return 'sha256:' + crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex');
}
export function ensureDir(p) { fs.mkdirSync(p, { recursive: true }); }
export function exists(p) { return fs.existsSync(p); }
export function backupOnce(p) {
  if (fs.existsSync(p) && !fs.existsSync(p + '.bak')) fs.copyFileSync(p, p + '.bak');
}
export function copyFileIfChanged(src, dst, dryRun = false) {
  if (!fs.existsSync(src)) return false;
  // Size pre-check: most update runs are no-change; skip reading both files when sizes differ.
  if (fs.existsSync(dst) && fs.statSync(src).size === fs.statSync(dst).size && fs.readFileSync(src).equals(fs.readFileSync(dst))) return false;
  if (dryRun) return true;
  ensureDir(path.dirname(dst));
  backupOnce(dst);
  fs.copyFileSync(src, dst);
  return true;
}
export function copyDirFiltered(src, dst, filter = () => true, dryRun = false) {
  if (!fs.existsSync(src)) return [];
  const changed = [];
  if (!dryRun) ensureDir(dst);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (!filter(entry, path.relative(src, entry.parentPath || src))) continue;
    const s = path.join(src, entry.name), d = path.join(dst, entry.name);
    if (entry.isDirectory()) changed.push(...copyDirFiltered(s, d, filter, dryRun));
    else if (copyFileIfChanged(s, d, dryRun)) changed.push(path.relative(dst, d));
  }
  return changed;
}
const STEP_STARTED = new Date().toISOString();
export function finish(step, status, changed, details = {}) {
  process.stdout.write(JSON.stringify({
    step, status, changed, details,
    started: STEP_STARTED, finished: new Date().toISOString(),
  }) + '\n');
  process.exit(status === 'failed' ? 1 : status === 'needs-config' ? 3 : 0);
}
export function failStep(ctx, step, error) {
  try {
    ctx.state.steps[step] = { status: 'failed', hash: null, attempts: (ctx.state.steps[step]?.attempts || 0) + 1, last_error: error.message };
    ctx.save();
  } catch {}
  finish(step, 'failed', false, { error: error.message });
}
