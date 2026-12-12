// Unit tests for component state reading and staged toggling.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readComponentState, applyComponentChanges } from '../lib/manage.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wagents-manage-'));
const ocRoot = path.join(root, 'oc');
fs.mkdirSync(path.join(root, 'agents'), { recursive: true });
fs.mkdirSync(path.join(root, 'skills'), { recursive: true });
fs.mkdirSync(path.join(root, 'skills', 'alpha'), { recursive: true });
fs.mkdirSync(path.join(root, 'skills', 'beta.disabled'), { recursive: true });
fs.writeFileSync(path.join(root, 'agents', 'code-debugger.md'), 'x');
fs.writeFileSync(path.join(root, 'agents', 'qa-engineer.md.disabled'), 'x');
fs.writeFileSync(path.join(root, 'skills', 'alpha', 'SKILL.md'), 'x');
fs.writeFileSync(path.join(root, 'skills', 'beta.disabled', 'SKILL.md'), 'x');
fs.writeFileSync(path.join(root, 'opencode.json'), JSON.stringify({ mcp: { servers: { airtable: {}, playwright: { disabled: true } } } }));
fs.mkdirSync(ocRoot, { recursive: true });
fs.writeFileSync(path.join(ocRoot, 'extensions.json'), JSON.stringify({
  paths: [path.join(ocRoot, 'extensions', 'docker')],
  capabilityGrants: { docker: ['service'], mcpConsole: ['service'] },
  disabledGuests: { mcpConsole: true },
}));

const manifest = {
  agents: [{ id: 'code-debugger' }, { id: 'qa-engineer' }, { id: 'cybersec', offensive: true, editions: ['private'] }],
  skills: [{ id: 'alpha' }, { id: 'beta' }],
  mcps: [{ id: 'airtable' }, { id: 'playwright' }],
  extensions: [{ id: 'docker' }, { id: 'mcpConsole' }],
};
const opts = { configRoot: root, openchamberRoot: ocRoot, manifest, edition: 'public', offensiveAllowed: false };
const s = readComponentState(opts);
assert.equal(s.agents.find(x => x.id === 'code-debugger').enabled, true, 'code-debugger enabled');
assert.equal(s.agents.find(x => x.id === 'qa-engineer').enabled, false, 'qa-engineer disabled');
assert.equal(s.agents.some(x => x.id === 'cybersec'), false, 'offensive agent filtered out');
assert.equal(s.skills.find(x => x.id === 'alpha').enabled, true, 'alpha enabled');
assert.equal(s.skills.find(x => x.id === 'beta').enabled, false, 'beta disabled');
assert.equal(s.mcps.find(x => x.id === 'airtable').enabled, true, 'airtable enabled');
assert.equal(s.mcps.find(x => x.id === 'playwright').enabled, false, 'playwright disabled');
assert.equal(s.extensions.find(x => x.id === 'docker').enabled, true, 'docker enabled');
assert.equal(s.extensions.find(x => x.id === 'mcpConsole').enabled, false, 'mcpConsole disabled');
console.log('PASS readComponentState');

const beforeExt = JSON.parse(fs.readFileSync(path.join(ocRoot, 'extensions.json'), 'utf8'));
const result = applyComponentChanges({
  ...opts,
  changes: [
    { type: 'agent', id: 'code-debugger', enabled: false },
    { type: 'agent', id: 'qa-engineer', enabled: true },
    { type: 'skill', id: 'alpha', enabled: false },
    { type: 'skill', id: 'beta', enabled: true },
    { type: 'mcp', id: 'airtable', enabled: false },
    { type: 'mcp', id: 'playwright', enabled: true },
    { type: 'extension', id: 'docker', enabled: false },
    { type: 'extension', id: 'mcpConsole', enabled: true },
  ],
  dryRun: false,
});
assert.equal(result.errors.length, 0, `errors: ${JSON.stringify(result.errors)}`);
const after = readComponentState(opts);
for (const [type, id] of [['agents', 'code-debugger'], ['agents', 'qa-engineer'], ['skills', 'alpha'], ['skills', 'beta'], ['mcps', 'airtable'], ['mcps', 'playwright'], ['extensions', 'docker'], ['extensions', 'mcpConsole']]) {
  const changed = after[type].find(x => x.id === id).enabled;
  const expected = ({ 'code-debugger': false, 'qa-engineer': true, alpha: false, beta: true, airtable: false, playwright: true, docker: false, mcpConsole: true })[id];
  assert.equal(changed, expected, `${id} should be ${expected}`);
}
const afterExt = JSON.parse(fs.readFileSync(path.join(ocRoot, 'extensions.json'), 'utf8'));
assert.deepEqual(afterExt.capabilityGrants, beforeExt.capabilityGrants, 'capabilityGrants preserved');
assert.deepEqual(afterExt.paths, beforeExt.paths, 'paths preserved');
assert.equal(afterExt.disabledGuests.docker, true, 'docker disabled');
assert.equal(afterExt.disabledGuests.mcpConsole, undefined, 'mcpConsole enabled');

const snapshot = JSON.stringify(readComponentState(opts));
applyComponentChanges({ ...opts, changes: [{ type: 'agent', id: 'code-debugger', enabled: true }], dryRun: true });
assert.equal(JSON.stringify(readComponentState(opts)), snapshot, 'dry-run made no writes');
console.log('PASS applyComponentChanges');

const host = fs.readFileSync(path.join(import.meta.dirname, '..', 'setup-tui.mjs'), 'utf8');
for (const value of ['toggleAgents', 'toggleSkills', 'toggleMcps', 'toggleExtensions', 'reviewChanges']) {
  assert.ok(host.includes(`value: '${value}'`), `host missing ${value} action`);
}
assert.ok(host.includes('Review staged changes'), 'host missing staged review label');
console.log('PASS host toggle wiring');

const { detect } = await import('../lib/detect.mjs');
const emptyManifest = { agents: [], skills: [], mcps: [], extensions: [], exclusions: [] };
const detected = detect({ configRoot: root, openchamberRoot: ocRoot, manifest: emptyManifest, repo: null, statePath: path.join(root, 'state.json') });
assert.equal(detected.wagents.skills, 1, 'only enabled skill counted');
assert.equal(detected.wagents.skillsDisabled, 1, 'disabled skill counted separately');
assert.equal(detected.wagents.agentsDisabled, 1, 'disabled agent counted separately');
console.log('PASS detect understands .disabled');
