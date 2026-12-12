// Real-write integration test on a throwaway config root. No live config touched.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readJSONC } from '../lib/config.mjs';
import { unprotect } from '../lib/launcher.mjs';

const setup = path.resolve(import.meta.dirname, '..');
const repo = path.resolve(setup, '..');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wagents-integration-'));
const state = path.join(root, 'state.json');
const cfgRoot = path.join(root, 'opencode');
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`); if (!ok) fails++; };
const runStep = (file, answers, extra = []) => {
  const env = { ...process.env, WAGENTS_ANSWERS: JSON.stringify(answers), WAGENTS_NON_INTERACTIVE: '1' };
  const r = spawnSync(process.execPath, [path.join(setup, 'steps', file), '--state', state, '--config-root', cfgRoot, '--edition', answers.edition || 'public', '--repo', repo, ...extra], { encoding: 'utf8', env, timeout: 300000 });
  try { return JSON.parse((r.stdout || '').trim().split('\n').pop()); }
  catch { return { status: 'no-json', error: `code=${r.status} stdout=${(r.stdout || '').slice(-300)} stderr=${(r.stderr || '').slice(-300)}` }; }
};

const base = { edition: 'public', safeOnly: true, configRoot: cfgRoot, 'mcp.pick': ['context7'], 'links.new': '' };
for (const f of fs.readdirSync(path.join(setup, 'steps')).filter(x => x.endsWith('.mjs')).sort()) {
  if (f === '06_mcps.mjs' || f === '07_secrets_links.mjs') continue;
  // CI runners have no OpenCode CLI and cannot reliably do a global npm install.
  const extra = f === '01_opencode_install.mjs' ? ['--skip-cli'] : [];
  const r = runStep(f, base, extra);
  check(`step ${f}`, ['done', 'needs-config'].includes(r.status), r.status === 'no-json' ? r.error : r.status);
}
let cfg = fs.readFileSync(path.join(cfgRoot, 'opencode.json'), 'utf8');
check('offensive agents excluded in safe-only', !fs.existsSync(path.join(cfgRoot, 'agents', 'cybersec.md')));
check('no Notion or codebase-memory in config', !/notion|codebase-memory/.test(cfg));
// Regression: step 03 policy merge must preserve template-only policies
// (a regex // strip used to corrupt https:// URLs and wipe them).
{
  const pol = readJSONC(path.join(cfgRoot, 'opencode.json')).data?.policies || [];
  const res = pol.map(p => p.resource);
  check('template policies survive step 03', res.includes('shell:git push --force*') && res.includes('edit:*jailbreaks*'), `${pol.length} policies`);
}

const secret = 'fake-token-1234567890abcdef';
const withSecret = { ...base, 'mcp.context7.secret': secret, 'mcp.context7.mode': 'now' };
const mcps = runStep('06_mcps.mjs', withSecret);
check('mcp step completes', ['done', 'needs-config'].includes(mcps.status), mcps.status);
cfg = fs.readFileSync(path.join(cfgRoot, 'opencode.json'), 'utf8');
check('key wired as env reference', cfg.includes('{env:CONTEXT7_TOKEN}'), cfg.match(/\{env:[A-Z_]+\}/g)?.join(' ') || 'none');
check('no plaintext secret in config', !cfg.includes(secret));
const stateText = fs.readFileSync(state, 'utf8');
check('no plaintext secret in state', !stateText.includes(secret));
// Regression: DPAPI round-trip must return the exact secret (no JSON quotes).
check('dpapi round-trip exact', unprotect(path.join(path.dirname(state), 'secrets.json'), 'context7') === secret);
// Regression: unpicked MCPs (browse, pre-seeded enabled in template) reconciled to disabled.
{
  const servers = readJSONC(path.join(cfgRoot, 'opencode.json')).data?.mcp?.servers || {};
  check('unpicked MCP reconciled disabled', servers.browse?.disabled === true, `browse.disabled=${servers.browse?.disabled}`);
}

const priv = { edition: 'private', safeOnly: false, configRoot: cfgRoot, 'offensive.enable': true, 'mcp.pick': [], 'links.new': '' };
const gate = runStep('08_offensive_gate.mjs', priv, ['--enable-offensive']);
check('private offensive gate enables agents', gate.status === 'done', gate.status);
check('cybersec installed after consent', fs.existsSync(path.join(cfgRoot, 'agents', 'cybersec.md')));
check('jailbreaks folder never copied', !fs.existsSync(path.join(cfgRoot, 'jailbreaks')));

console.log(`\n${fails ? `FAILED ${fails} checks` : 'ALL INTEGRATION CHECKS PASS'} (root=${root})`);
process.exit(fails ? 1 : 0);
