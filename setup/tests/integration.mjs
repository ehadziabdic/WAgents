// Real-write integration test on a throwaway config root. No live config touched.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readJSONC, patchJSONC } from '../lib/config.mjs';
import { unprotect, tryDecrypt, protect } from '../lib/launcher.mjs';
import { withEnvRef } from '../lib/secrets.mjs';
import { askPassword, setAnswers } from '../lib/prompt.mjs';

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
check('key wired as env reference (public fallback)', cfg.includes('Bearer {env:CONTEXT7_TOKEN}') && !cfg.includes('{file:./secrets/context7_auth}'), cfg.match(/\{file:[^}]+\}|\{env:[A-Z_]+\}/g)?.join(' ') || 'none');
check('no plaintext secret in config', !cfg.includes(secret));
const stateText = fs.readFileSync(state, 'utf8');
check('no plaintext secret in state', !stateText.includes(secret));
// Regression (batch 3): withEnvRef never rewrites a {file:} reference, and
// still converts placeholder Bearer headers to Bearer {env:...}.
{
  const fileServer = { type: 'remote', url: 'https://mcp.context7.com/mcp', headers: { Authorization: '{file:./secrets/context7_auth}' }, disabled: false };
  check('withEnvRef preserves {file:} header', JSON.stringify(withEnvRef(fileServer, 'CONTEXT7_TOKEN')) === JSON.stringify(fileServer));
  const placeholderServer = { type: 'remote', url: 'https://mcp.context7.com/mcp', headers: { Authorization: 'Bearer PUT-YOUR-CONTEXT7-TOKEN-HERE' }, disabled: false };
  check('withEnvRef wires placeholder to Bearer env', withEnvRef(placeholderServer, 'CONTEXT7_TOKEN').headers.Authorization === 'Bearer {env:CONTEXT7_TOKEN}');
}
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

// Regression (batch 2B): step06 deletes cfg servers absent from the manifest.
{
  patchJSONC(path.join(cfgRoot, 'opencode.json'), [[['mcp', 'servers', 'wordcraft'], { type: 'local', command: ['bogus'], disabled: false }]]);
  const purgeRun = runStep('06_mcps.mjs', base);
  check('reconcile purge step completes', ['done', 'needs-config'].includes(purgeRun.status), purgeRun.status);
  const servers = readJSONC(path.join(cfgRoot, 'opencode.json')).data?.mcp?.servers || {};
  check('removed-era server purged', !('wordcraft' in servers) && 'context7' in servers, `servers=${Object.keys(servers).join(',')}`);
}
// Regression (1 differ MCP / literal resync 2026-12-12, public variant):
// public step06 has no private-mode branch (mode always comes from the
// per-server askSelect, whose non-interactive fallback is the recorded
// answer), so explicit answers must win over stale cfg disabled flags:
// sculta seeded enabled with mode 'later' and huggingface seeded disabled
// with mode 'enabled' must both converge, and recorded modes must match
// the resulting cfg active set (step09 exact-set comparison).
{
  patchJSONC(path.join(cfgRoot, 'opencode.json'), [
    [['mcp', 'servers', 'sculta', 'disabled'], false],
    [['mcp', 'servers', 'huggingface', 'disabled'], true],
  ]);
  const resync = runStep('06_mcps.mjs', { ...base, 'mcp.pick': ['sculta', 'huggingface'], 'mcp.sculta.mode': 'later', 'mcp.huggingface.mode': 'enabled' });
  check('public resync step06 completes', ['done', 'needs-config'].includes(resync.status), resync.status === 'no-json' ? resync.error : resync.status);
  const servers = readJSONC(path.join(cfgRoot, 'opencode.json')).data?.mcp?.servers || {};
  check('public resync heals extra-active sculta', servers.sculta?.disabled === true, `sculta.disabled=${servers.sculta?.disabled}`);
  check('public resync heals wrongly-disabled huggingface', servers.huggingface?.disabled === false, `huggingface.disabled=${servers.huggingface?.disabled}`);
  const modes = JSON.parse(fs.readFileSync(state, 'utf8')).steps?.mcps?.modes || {};
  const actualActive = Object.entries(servers).filter(([, v]) => v?.disabled !== true).map(([k]) => k).sort();
  const modesActive = Object.entries(modes).filter(([, v]) => v !== 'later').map(([k]) => k).sort();
  check('public resync active-set matches recorded modes (step09 exact-set would pass)', JSON.stringify(actualActive) === JSON.stringify(modesActive), `actual=${actualActive.join(',')} modes=${modesActive.join(',')}`);
}
// Regression (template tier settle, public fallback): with NO per-server
// mode answers, public step06's non-interactive askSelect fallback must be
// the manifest-template tier (m.template.disabled), not the needs-key
// default: sculta (local, template disabled:true, old fallback 'enabled')
// seeded enabled and huggingface (needs-key, template disabled:false, old
// fallback 'later') seeded disabled must both converge to template truth.
{
  patchJSONC(path.join(cfgRoot, 'opencode.json'), [
    [['mcp', 'servers', 'sculta', 'disabled'], false],
    [['mcp', 'servers', 'huggingface', 'disabled'], true],
  ]);
  const resync = runStep('06_mcps.mjs', { ...base, 'mcp.pick': ['sculta', 'huggingface'] });
  check('public template-tier fallback step06 completes', ['done', 'needs-config'].includes(resync.status), resync.status === 'no-json' ? resync.error : resync.status);
  const servers = readJSONC(path.join(cfgRoot, 'opencode.json')).data?.mcp?.servers || {};
  check('public template-tier fallback heals extra-active sculta', servers.sculta?.disabled === true, `sculta.disabled=${servers.sculta?.disabled}`);
  check('public template-tier fallback heals wrongly-disabled huggingface', servers.huggingface?.disabled === false, `huggingface.disabled=${servers.huggingface?.disabled}`);
  const modes = JSON.parse(fs.readFileSync(state, 'utf8')).steps?.mcps?.modes || {};
  const actualActive = Object.entries(servers).filter(([, v]) => v?.disabled !== true).map(([k]) => k).sort();
  const modesActive = Object.entries(modes).filter(([, v]) => v !== 'later').map(([k]) => k).sort();
  check('public template-tier fallback active-set matches recorded modes (step09 exact-set would pass)', JSON.stringify(actualActive) === JSON.stringify(modesActive), `actual=${actualActive.join(',')} modes=${modesActive.join(',')}`);
}
// Regression (batch 2D): step05 sweeps stale agents/skills and respects
// user-toggled .disabled counterparts (no resurrection, no sweep-delete).
{
  const agentsDir = path.join(cfgRoot, 'agents');
  const skillsDir = path.join(cfgRoot, 'skills');
  fs.mkdirSync(agentsDir, { recursive: true });
  fs.mkdirSync(skillsDir, { recursive: true });
  fs.writeFileSync(path.join(agentsDir, 'stale-agent.md'), 'stale\n');
  fs.writeFileSync(path.join(agentsDir, 'backend-engineer.md.disabled'), 'disabled copy\n');
  fs.writeFileSync(path.join(agentsDir, 'backend-engineer.md'), 'stale enabled copy\n');
  fs.mkdirSync(path.join(skillsDir, 'stale-skill'), { recursive: true });
  fs.writeFileSync(path.join(skillsDir, 'stale-skill', 'SKILL.md'), 'stale\n');
  fs.rmSync(path.join(skillsDir, 'docx'), { recursive: true, force: true });
  fs.mkdirSync(path.join(skillsDir, 'docx.disabled'), { recursive: true });
  const r5 = runStep('05_agents_skills.mjs', base);
  check('step05 sweep/guard completes', r5.status === 'done', r5.status === 'no-json' ? r5.error : r5.status);
  check('stale agent swept', !fs.existsSync(path.join(agentsDir, 'stale-agent.md')));
  check('disabled agent guard preserves both files', fs.existsSync(path.join(agentsDir, 'backend-engineer.md.disabled')) && fs.readFileSync(path.join(agentsDir, 'backend-engineer.md'), 'utf8') === 'stale enabled copy\n');
  check('stale skill swept', !fs.existsSync(path.join(skillsDir, 'stale-skill')));
  check('disabled skill guard blocks copy', fs.existsSync(path.join(skillsDir, 'docx.disabled')) && !fs.existsSync(path.join(skillsDir, 'docx')));
}

// Regression (setup-TUI overhaul): a partial cfg ({}) must heal via step 03
// instead of throwing on nested patches / purge deletes (parent-seed in
// patchJSONC + force-list patches). Runs last: it replaces the shared cfg.
{
  fs.writeFileSync(path.join(cfgRoot, 'opencode.json'), '{}\n');
  const heal = runStep('03_opencode_config.mjs', base);
  check('partial cfg heal step completes', ['done', 'needs-config'].includes(heal.status), heal.status === 'no-json' ? heal.error : heal.status);
  const healed = readJSONC(path.join(cfgRoot, 'opencode.json')).data || {};
  check('partial cfg heal has permissions/compaction/mcp', Array.isArray(healed.permissions) && healed.permissions.length > 0 && !!healed.compaction && !!healed.mcp, `keys=${Object.keys(healed).join(',')}`);
}
// Regression: --force resyncs cfg wholesale from the template before patching,
// so bogus keys/plugins from a drifted cfg do not survive.
{
  fs.writeFileSync(path.join(cfgRoot, 'opencode.json'), JSON.stringify({ plugins: ['bogus'], bogusKey: 1 }) + '\n');
  const forced = runStep('03_opencode_config.mjs', base, ['--force']);
  check('force resync step completes', ['done', 'needs-config'].includes(forced.status), forced.status === 'no-json' ? forced.error : forced.status);
  const resynced = readJSONC(path.join(cfgRoot, 'opencode.json')).data || {};
  const plugins = Array.isArray(resynced.plugins) ? resynced.plugins : [];
  check('force resync drops bogus plugin and key', !plugins.includes('bogus') && !Object.prototype.hasOwnProperty.call(resynced, 'bogusKey'), `plugins=${plugins.join(',')} bogusKey=${resynced.bogusKey}`);
}

// Regression (batch 2A): dead bundled DPAPI entries are probed, never copied
// into the target store, and deferred for manual entry (hermetic: fake
// bundled store via --bundled-secrets in a throwaway root; real store untouched).
{
  const unitStore = path.join(root, 'probe-store.json');
  fs.writeFileSync(unitStore, JSON.stringify({ FAKE_DEAD_TOKEN: { scope: 'dpapi-current-user', value: 'AAAA-not-real' } }) + '\n');
  check('tryDecrypt garbage returns null', tryDecrypt(unitStore, 'FAKE_DEAD_TOKEN') === null);
  const probeRef = protect('probe-value-123', unitStore, 'PROBE_TOKEN');
  check('tryDecrypt round-trip exact', !!probeRef && tryDecrypt(unitStore, 'PROBE_TOKEN') === 'probe-value-123');

  const dRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wagents-dead-dpapi-'));
  const dCfg = path.join(dRoot, 'opencode');
  fs.mkdirSync(dCfg, { recursive: true });
  fs.writeFileSync(path.join(dCfg, 'opencode.json'), '{"mcp":{"servers":{}}}\n');
  const fakeBundled = path.join(dRoot, 'bundled.json');
  fs.writeFileSync(fakeBundled, JSON.stringify({ FAKE_DEAD_TOKEN: { scope: 'dpapi-current-user', value: 'AAAA-not-real' } }) + '\n');
  const dState = path.join(dRoot, 'state.json');
  const dEnv = { ...process.env, WAGENTS_ANSWERS: '{}', WAGENTS_NON_INTERACTIVE: '1' };
  delete dEnv.WAGENTS_FORCE;
  const r = spawnSync(process.execPath, [path.join(setup, 'steps', '07_secrets_links.mjs'), '--state', dState, '--config-root', dCfg, '--edition', 'private', '--repo', repo, '--bundled-secrets', fakeBundled], { encoding: 'utf8', env: dEnv, timeout: 300000 });
  let parsed = null;
  try { parsed = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch {}
  check('dead bundled step07 completes deferred', !!parsed && ['done', 'needs-config'].includes(parsed.status), parsed ? parsed.status : `code=${r.status} ${(r.stderr || '').slice(-200)}`);
  const dStateJson = JSON.parse(fs.readFileSync(dState, 'utf8'));
  const deferredNames = (dStateJson.deferred || []).map(e => typeof e === 'string' ? e : e?.env).filter(Boolean);
  check('dead bundled entry deferred-listed', deferredNames.includes('FAKE_DEAD_TOKEN'), JSON.stringify(dStateJson.deferred || []));
  const dStoreFile = path.join(dRoot, 'secrets.json');
  const dStore = fs.existsSync(dStoreFile) ? JSON.parse(fs.readFileSync(dStoreFile, 'utf8')) : {};
  check('no dead ref copied to target store', !dStore.FAKE_DEAD_TOKEN && !dStateJson.secrets?.FAKE_DEAD_TOKEN, `storeKeys=${Object.keys(dStore).join(',')}`);
}

// Regression (Secrets hang): with stdin not a TTY, askPassword must return
// the fallback immediately instead of rendering an invisible inquirer prompt
// and waiting forever. prompt.mjs reads process.stdin.isTTY live, so force
// it false (and clear WAGENTS_NON_INTERACTIVE, which already short-circuits)
// for this check, then restore both.
{
  setAnswers({});
  const savedNonInteractive = process.env.WAGENTS_NON_INTERACTIVE;
  const savedIsTTY = process.stdin.isTTY;
  delete process.env.WAGENTS_NON_INTERACTIVE;
  try { Object.defineProperty(process.stdin, 'isTTY', { value: false, configurable: true }); } catch { try { process.stdin.isTTY = false; } catch {} }
  let value, elapsed;
  const started = Date.now();
  try {
    value = await askPassword('test.nonTTY', { message: 'test: enter value' }, 'fallback-value');
  } finally {
    elapsed = Date.now() - started;
    try { Object.defineProperty(process.stdin, 'isTTY', { value: savedIsTTY, configurable: true }); } catch { try { process.stdin.isTTY = savedIsTTY; } catch {} }
    if (savedNonInteractive === undefined) delete process.env.WAGENTS_NON_INTERACTIVE;
    else process.env.WAGENTS_NON_INTERACTIVE = savedNonInteractive;
  }
  check('non-TTY askPassword returns fallback quickly', value === 'fallback-value' && elapsed < 5000, `value=${value} elapsed=${elapsed}ms`);
}

console.log(`\n${fails ? `FAILED ${fails} checks` : 'ALL INTEGRATION CHECKS PASS'} (root=${root})`);
process.exit(fails ? 1 : 0);
