import { spawnSync } from 'node:child_process';
import { redact, log } from './util.mjs';

export function run(cmd, args = [], opts = {}) {
  // Children (npm/git/opencode version probes, DPAPI PowerShell) get stdin
  // secrets via opts.input, never env: strip secret-shaped vars so a stray
  // *_TOKEN/*_KEY in the parent shell cannot leak into child processes/logs.
  const env = { ...process.env, ...(opts.env || {}) };
  delete env.WAGENTS_ANSWERS;
  for (const k of Object.keys(env)) {
    if (/(TOKEN|SECRET|PASSWORD|PASSWD|API[_-]?KEY|PRIVATE[_-]?KEY|CREDENTIALS)/i.test(k)) delete env[k];
  }
  if (opts.cleanOpenCodeConfig) delete env.OPENCODE_CONFIG;
  const r = spawnSync(cmd, args, { encoding: 'utf8', env, cwd: opts.cwd, timeout: opts.timeout || 120000, input: opts.input });
  const stdout = redact(r.stdout || ''), stderr = redact(r.stderr || '');
  if (r.error) log(`${cmd} failed: ${r.error.message}`);
  if (stderr.trim()) log(`${cmd}: ${stderr.trim().split('\n').slice(0, 6).join('\n')}`);
  return { code: r.status ?? 1, stdout, stderr, error: r.error?.message };
}

export function runPS(script, opts = {}) {
  return run('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], opts);
}
