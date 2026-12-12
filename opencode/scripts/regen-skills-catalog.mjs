// Regenerate skills-catalog.md for a config root.
// Usage: node regen-skills-catalog.mjs [configRoot]
// Default root: the parent of this script's folder (…/scripts/..).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(scriptDir, '..');
const skillsDir = path.join(root, 'skills');

function extractDesc(fmLines) {
  const di = fmLines.findIndex(l => l.startsWith('description:'));
  if (di < 0) return '';
  const parts = [fmLines[di].replace(/^description:\s*/, '')];
  let j = di + 1;
  while (j < fmLines.length && /^\s+\S/.test(fmLines[j])) { parts.push(fmLines[j].trim()); j++; }
  let d = parts.join(' ').replace(/[>|][+-]?\s*$/, '').trim();
  if (d.startsWith('>') || d.startsWith('|')) d = d.slice(1).trim();
  return d.replace(/^"|"$/g, '').replace(/\s+/g, ' ').trim();
}

const rows = [];
for (const name of fs.readdirSync(skillsDir).filter(n => fs.existsSync(path.join(skillsDir, n, 'SKILL.md'))).sort()) {
  const lines = fs.readFileSync(path.join(skillsDir, name, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n').split('\n');
  const end = lines.indexOf('---', 1);
  const fm = lines.slice(1, end > 0 ? end : 1);
  const hidden = fm.some(l => l.includes('opencode/autoinvoke: false'));
  let desc = extractDesc(fm);
  if (desc.length > 150) desc = desc.slice(0, 147).replace(/\s+\S*$/, '') + '...';
  rows.push({ name, hidden, desc: desc || 'no description in frontmatter' });
}
const vis = rows.filter(r => !r.hidden);
const hid = rows.filter(r => r.hidden);
const GROUPS = [
  ['WAgents workflow core', n => n.startsWith('wagents-')],
  ['Ops and deploy', n => n.startsWith('devops-')],
  ['ML and data', n => n.startsWith('llm-') || n.startsWith('ml-') || n.startsWith('data-')],
  ['Design taste and UI/UX', n => n.startsWith('ui-ux-') || n.startsWith('taste-')],
  ['Media', n => n.startsWith('hyperframes-')],
  ['Security', n => n.startsWith('security-') || n.startsWith('strix-')],
];
const grouped = new Map(GROUPS.map(([label]) => [label, []]));
const other = [];
for (const r of hid) {
  const g = GROUPS.find(([, test]) => test(r.name));
  if (g) grouped.get(g[0]).push(r); else other.push(r);
}
const hiddenLines = [];
for (const [label, list] of grouped) {
  if (!list.length) continue;
  hiddenLines.push(`### ${label} (${list.length})`, '', ...list.map(r => `- \`${r.name}\` - ${r.desc}`), '');
}
if (other.length) {
  hiddenLines.push(`### Hidden (other, A-Z) (${other.length})`, '', ...other.map(r => `- \`${r.name}\` - ${r.desc}`), '');
}
const catalog = [
  '# Skill catalog',
  '',
  'On-demand index of every installed skill. OpenCode advertises only ID, name and description at each model step, then loads the SKILL.md body with the `skill` tool when it is selected. A hidden skill (`opencode/autoinvoke: false`) is still registered: it is not advertised, but it loads by exact ID. You can also load one by mentioning `@skill-id` in a prompt. Hidden entries are grouped by domain; read only the group your task matches.',
  '',
  `Visible (${vis.length}) are advertised automatically; hidden (${hid.length}) need this catalog to be found.`,
  '',
  '## Visible',
  ...vis.map(r => `- \`${r.name}\` - ${r.desc}`),
  '',
  '## Hidden',
  ...hiddenLines,
].join('\n');
const out = path.join(root, 'skills-catalog.md');
fs.writeFileSync(out, catalog);
console.log('catalog regenerated: ' + rows.length + ' skills, visible=' + vis.length + ' hidden=' + hid.length + ' -> ' + out);
