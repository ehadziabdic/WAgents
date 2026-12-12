// Static config checks (Pass5 P5-7): deterministic, read-only, no network, no server.
// Runs in CI on both editions: frontmatter YAML validity, catalog bidirectional
// coverage, AGENTS root==opencode parity, char budgets (mirrors smoke-test.ps1 3c;
// keep ceilings in sync with that file).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cfg = path.join(repoRoot, 'opencode');
const rd = p => fs.readFileSync(p, 'utf8');
const fails = [];
const ok = (name, cond, detail) => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!cond) fails.push(name);
};
const BUDGETS = { agents: 23200, delegate: 38900, visibleCount: 16, visibleDesc: 4350 };

function frontmatter(text) {
  const m = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/);
  return m ? m[1] : null;
}

// AGENTS root == opencode copy (strict; public strip is a cross-repo concern, both
// repo copies are synced identical within each edition)
{
  const a = path.join(repoRoot, 'AGENTS.md');
  const b = path.join(cfg, 'AGENTS.md');
  ok('AGENTS root==opencode',
    fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b)),
    'byte-identical within edition');
}

// Agent + skill frontmatter YAML validity and required fields
const skillDirs = fs.readdirSync(path.join(cfg, 'skills'), { withFileTypes: true })
  .filter(d => d.isDirectory() && !d.name.endsWith('.disabled') && fs.existsSync(path.join(cfg, 'skills', d.name, 'SKILL.md')))
  .map(d => d.name)
  .sort();
let visibleCount = 0;
let visibleDescChars = 0;
const badYaml = [];
for (const name of skillDirs) {
  const text = rd(path.join(cfg, 'skills', name, 'SKILL.md'));
  const fmText = frontmatter(text);
  if (!fmText) { badYaml.push(name + ' (no frontmatter)'); continue; }
  let fm;
  try { fm = parseYaml(fmText); } catch { badYaml.push(name); continue; }
  if (!fm || typeof fm !== 'object' || typeof fm.name !== 'string' || !fm.name.trim() || typeof fm.description !== 'string' || !fm.description.trim()) {
    badYaml.push(name + ' (missing name/description)');
    continue;
  }
  const v = fm.metadata && typeof fm.metadata === 'object' ? fm.metadata['opencode/autoinvoke'] : undefined;
  const hidden = v === false || String(v).toLowerCase() === 'false';
  if (!hidden) { visibleCount++; visibleDescChars += fm.description.length; }
}
ok('skill frontmatter YAML valid', badYaml.length === 0, badYaml.length ? badYaml.join(', ') : `${skillDirs.length} skills`);

const agentFiles = fs.readdirSync(path.join(cfg, 'agents')).filter(f => f.endsWith('.md') && !f.includes('.bak'));
const badAgents = [];
for (const f of agentFiles) {
  const fmText = frontmatter(rd(path.join(cfg, 'agents', f)));
  if (!fmText) { badAgents.push(f + ' (no frontmatter)'); continue; }
  let fm;
  try { fm = parseYaml(fmText); } catch { badAgents.push(f); continue; }
  if (!fm || typeof fm !== 'object' || typeof fm.description !== 'string' || fm.description.trim().length < 10) {
    badAgents.push(f + ' (no description)');
  }
}
ok('agent frontmatter YAML valid', badAgents.length === 0, badAgents.length ? badAgents.join(', ') : `${agentFiles.length} agents`);

const noFooter = agentFiles.filter(f => !rd(path.join(cfg, 'agents', f)).includes('## OpenChamber tools'));
ok('every agent carries OpenChamber footer', noFooter.length === 0, noFooter.length ? 'missing: ' + noFooter.join(', ') : `${agentFiles.length} agents`);

// Catalog bidirectional: every skill dir listed, every listed entry exists
{
  const cat = rd(path.join(cfg, 'skills-catalog.md'));
  const ids = new Set([...cat.matchAll(/^- `([^`]+)`/gm)].map(m => m[1]));
  const dirs = new Set(skillDirs);
  const missing = [...dirs].filter(d => !ids.has(d));
  const stale = [...ids].filter(id => !dirs.has(id));
  ok('catalog covers all skill dirs', missing.length === 0, missing.length ? 'missing: ' + missing.join(', ') : `${dirs.size} dirs indexed`);
  ok('all catalog entries have skill dirs', stale.length === 0, stale.length ? 'stale: ' + stale.join(', ') : `${ids.size} entries valid`);
}

// Char budgets (same ceilings as smoke-test.ps1 section 3c; chars, not bytes)
{
  const agentsLen = rd(path.join(cfg, 'AGENTS.md')).length;
  ok('AGENTS.md char budget', agentsLen <= BUDGETS.agents, `${agentsLen} chars (ceiling ${BUDGETS.agents})`);
  const delLen = rd(path.join(cfg, 'skills', 'wagents-delegate', 'SKILL.md')).length;
  ok('wagents-delegate char budget', delLen <= BUDGETS.delegate, `${delLen} chars (ceiling ${BUDGETS.delegate})`);
  ok('visible skill count budget', visibleCount <= BUDGETS.visibleCount, `${visibleCount} visible (ceiling ${BUDGETS.visibleCount})`);
  ok('visible description char budget', visibleDescChars <= BUDGETS.visibleDesc, `${visibleDescChars} chars (ceiling ${BUDGETS.visibleDesc})`);
}

if (fails.length) {
  console.log(`\nSTATIC CHECKS FAILED (${fails.length}): ${fails.join('; ')}`);
  process.exit(1);
}
console.log('\nALL STATIC CHECKS PASS');
