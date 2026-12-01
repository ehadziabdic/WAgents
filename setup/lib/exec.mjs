import { spawnSync } from 'node:child_process';
import { redact, log } from './util.mjs';

export function run(cmd, args = [], opts = {}) {
  // Secrets are host-internal; never inherit them into npm/git/opencode children.
  const env = { ...process.env, ...(opts.env || {}) };
  delete env.WAGENTS_ANSWERS;
  if (opts.cleanOpenCodeConfig) delete env.OPENCODE_CONFIG;
  const r = spawnSync(cmd, args, { encoding: 'utf8', env, cwd: opts.cwd, timeout: opts.timeout || 120000, input: opts.input });
  const stdout = redact(r.stdout || ''), stderr = redact(r.stderr || '');
  if (stderr.trim()) log(stderr.trim().split('\n').slice(0, 6).join('\n'));
  return { code: r.status ?? 1, stdout, stderr, error: r.error?.message };
}

export function runPS(script, opts = {}) {
  return run('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], opts);
}
