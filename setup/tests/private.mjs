// Private-edition test: no prompts, automatic import, no secret values in output.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const setup = path.resolve(import.meta.dirname, '..');
const repo = path.resolve(setup, '..');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wagents-private-test-'));
const share = path.join(root, 'share');
const appdata = path.join(root, 'appdata');
const ocRoot = path.join(root, 'openchamber');
const state = path.join(root, 'state.json');
const cfgRoot = path.join(root, 'opencode');
const env = {
  ...process.env,
  WAGENTS_NON_INTERACTIVE: '1',
  WAGENTS_SHARE_ROOT: share,
  WAGENTS_APPDATA: appdata,
};
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`); if (!ok) fails++; };
const secretPattern = /(vck_[A-Za-z0-9]{20}|ctx7sk-[A-Za-z0-9-]{10}|ghp_[A-Za-z0-9]{20}|AQAAANCMnd8BFdERjHoAwE)/;

// CI runners have no OpenCode CLI and cannot reliably do a global npm install.
const host = spawnSync(process.execPath, [path.join(setup, 'setup-tui.mjs'), '--non-interactive', '--action', 'install', '--skip-cli', '--config-root', cfgRoot, '--openchamber-root', ocRoot, '--state', state], { encoding: 'utf8', env, timeout: 600000 });
const out = (host.stdout || '') + (host.stderr || '');
check('host ran', host.status === 0, `exit=${host.status}`);
check('private auto mode announced', out.includes('PRIVATE edition: credentials and config are imported automatically'));
check('no secret value in host output', !secretPattern.test(out));
check('summary present', out.includes('SUMMARY'));
const steps = ['00_preflight', '01_opencode_install', '02_openchamber_install', '03_opencode_config', '04_openchamber_config', '05_agents_skills', '10_private_import', '06_mcps', '07_secrets_links', '09_verify'];
for (const s of steps) check(`summary ${s}`, out.includes(s));

for (const rel of ['auth.json', 'account.json', 'credentials.json', 'mcp-auth.json']) {
  check(`imported ${rel}`, fs.existsSync(path.join(share, rel)));
}
check('imported rclone', fs.existsSync(path.join(appdata, 'rclone', 'rclone.conf')));
if (fs.existsSync(state)) {
  const s = JSON.parse(fs.readFileSync(state, 'utf8'));
  check('secret refs present', Object.keys(s.secrets || {}).length > 0, `${Object.keys(s.secrets || {}).length} refs`);
  check('no plaintext secret in state', !secretPattern.test(fs.readFileSync(state, 'utf8')));
}
check('offensive agents installed by private default', fs.existsSync(path.join(cfgRoot, 'agents', 'cybersec.md')));
check('jailbreaks not copied', !fs.existsSync(path.join(cfgRoot, 'jailbreaks')));

// Reinstall over an existing install must REPLACE keys with the repo (TUI)
// ones: tamper the installed wiring and a stored secret, reinstall, and
// confirm the repo values and {env:} references are restored.
const cfgFile = path.join(cfgRoot, 'opencode.json');
const installed = fs.readFileSync(cfgFile, 'utf8');
check('context7 file-ref wired', installed.includes('{file:./secrets/context7_auth}') && !installed.includes('{env:CONTEXT7_TOKEN}'));
check('github env-ref wired, no placeholder', installed.includes('{env:GITHUB_TOKEN}') && !installed.includes('PUT-YOUR-GITHUB'));
check('vercel provider stub absent', !installed.includes('{file:./secrets/vercel_api_key}'));
check('plugin path resolves in test root', installed.includes('plugins/openchamber') || installed.includes('plugins\\openchamber'));
check('openchamber environment.json copied', fs.existsSync(path.join(ocRoot, 'environment.json')));
check('openchamber plugin copied', fs.existsSync(path.join(ocRoot, 'plugins', 'openchamber', 'index.js')));
check('file secrets copied', fs.existsSync(path.join(cfgRoot, 'secrets', 'vercel_api_key')) && fs.existsSync(path.join(cfgRoot, 'secrets', 'context7_auth')) && fs.existsSync(path.join(cfgRoot, 'secrets', 'github_auth')));
const tampered = installed
  .replaceAll('{file:./secrets/context7_auth}', 'Bearer {env:CONTEXT7_TOKEN}')
  .replaceAll('Bearer {env:GITHUB_TOKEN}', 'Bearer PUT-YOUR-GITHUB-TOKEN-HERE')
  .replaceAll('{env:VERCEL_API_KEY}', '{env:VERCEL_API_KEY}')
  .replaceAll('{env:KIOS_API_KEY}', 'sk-deadbeef0000000000000000')
  .replaceAll('"warming": false', '"warming": true')
  .replaceAll('"max_lines": 1000', '"max_lines": 9999');
fs.writeFileSync(cfgFile, tampered);
const storeFile = path.join(path.dirname(state), 'secrets.json');
const store = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
store.CONTEXT7_TOKEN = { scope: 'dpapi-current-user', value: Buffer.from('old-key').toString('base64') };
fs.writeFileSync(storeFile, JSON.stringify(store, null, 2) + '\n');
const again = spawnSync(process.execPath, [path.join(setup, 'setup-tui.mjs'), '--non-interactive', '--action', 'install', '--skip-cli', '--config-root', cfgRoot, '--openchamber-root', ocRoot, '--state', state], { encoding: 'utf8', env, timeout: 600000 });
check('reinstall ran', again.status === 0, `exit=${again.status}`);
check('no secret value in reinstall output', !secretPattern.test((again.stdout || '') + (again.stderr || '')));
const after = fs.readFileSync(cfgFile, 'utf8');
check('reinstall replaced context7 wiring', after.includes('{file:./secrets/context7_auth}') && !after.includes('{env:CONTEXT7_TOKEN}'));
check('reinstall replaced github key', after.includes('Bearer {env:GITHUB_TOKEN}') && !after.includes('PUT-YOUR-GITHUB'));
check('reinstall keeps vercel provider stub absent', !after.includes('{file:./secrets/vercel_api_key}'));
check('reinstall wired kios apiKey', after.includes('{env:KIOS_API_KEY}'));
check('reinstall restored warming off', after.includes('"warming": false') && !after.includes('"warming": true'));
check('reinstall restored tool_output caps', after.includes('"max_lines": 1000') && after.includes('"max_bytes": 25600') && !after.includes('9999'));
check('no mechanical model pinned', !after.includes('solar-mini-4-5'));
const { unprotect } = await import(new URL('../lib/launcher.mjs', import.meta.url));
const bundledValue = unprotect(path.join(setup, 'private-secrets.json'), 'CONTEXT7_TOKEN');
const storedValue = unprotect(storeFile, 'CONTEXT7_TOKEN');
check('reinstall replaced stored CONTEXT7_TOKEN', !!bundledValue && storedValue === bundledValue);

console.log(`\n${fails ? `FAILED ${fails} checks` : 'ALL PRIVATE CHECKS PASS'} (root=${root})`);
process.exit(fails ? 1 : 0);
