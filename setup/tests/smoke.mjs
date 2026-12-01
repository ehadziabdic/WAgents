// Dry-run smoke test: all steps against throwaway roots, no live config writes.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wagents-setup-test-'));
const state = path.join(root, 'state.json');
const configRoot = path.join(root, 'opencode');
const repo = path.resolve(import.meta.dirname, '..', '..');
const steps = fs.readdirSync(path.join(import.meta.dirname, '..', 'steps')).filter(f => f.endsWith('.mjs')).sort();
const answers = { edition: 'public', safeOnly: true, configRoot, 'mcp.pick': ['context7', 'mem0'], 'links.new': '' };
const env = { ...process.env, WAGENTS_ANSWERS: JSON.stringify(answers), WAGENTS_NON_INTERACTIVE: '1' };
let failures = 0;
for (const f of steps) {
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, '..', 'steps', f), '--state', state, '--config-root', configRoot, '--edition', 'public', '--repo', repo, '--dry-run', '--json'], { encoding: 'utf8', env, timeout: 120000 });
  const line = (r.stdout || '').trim().split('\n').pop() || '';
  let parsed = null;
  try { parsed = JSON.parse(line); } catch {}
  const ok = parsed && (parsed.status === 'done' || parsed.status === 'needs-config');
  console.log(`${ok ? 'PASS' : 'FAIL'} ${f}: ${parsed?.status || 'no-json'} ${r.stderr?.trim().split('\n').slice(-2).join(' | ') || ''}`);
  if (!ok) failures++;
  if (parsed?.details?.error) console.log('   error:', parsed.details.error);
}
console.log(`\n${failures ? 'FAILED ' + failures + ' steps' : 'ALL STEPS OK'} (dry-run, root=${root})`);
process.exit(failures ? 1 : 0);
