import { context, allowed } from '../lib/context.mjs';
import { finish, log, copyDirFiltered, exists, ensureDir, failStep } from '../lib/util.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ctx = context('agents_skills');
try {
  const changed = [];
  const home = process.env.USERPROFILE || '';
  const rewrite = (p) => {
    if (ctx.dryRun || !exists(p)) return;
    let t = fs.readFileSync(p, 'utf8');
    const before = t;
    t = t.replace(/C:\\Users\\eminha/g, home.replace(/\\/g, '\\'));
    t = t.replace(/Projects\\Wagents\\WAgents-public/g, 'Projects\\Wagents');
    if (t !== before) fs.writeFileSync(p, t);
  };
  const excluded = (name) => ctx.manifest.exclusions.some(x => {
    const re = new RegExp('^' + x.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\//g, '[\\\\/]').replace(/\*\*/g, '.*') + '$');
    return re.test(name);
  });
  const skillFilter = (entry) => {
    const name = entry.name;
    if (excluded(name) || name.includes('brag') && entry.isDirectory()) return false;
    const item = ctx.manifest.skills.find(s => s.id === name) || { id: name, editions: ['public', 'private'] };
    return allowed(ctx, item);
  };
  const skillsSrc = path.join(ctx.repo, 'opencode', 'skills');
  const skillsDst = path.join(ctx.configRoot, 'skills');
  changed.push(...copyDirFiltered(skillsSrc, skillsDst, skillFilter, ctx.dryRun).map(x => `skills/${x}`));
  const agentsSrc = path.join(ctx.repo, 'opencode', 'agents');
  const agentsDst = path.join(ctx.configRoot, 'agents');
  const agentFilter = (entry) => {
    const name = entry.name.replace(/\.md$/, '');
    const item = ctx.manifest.agents.find(a => a.id === name) || { id: name };
    return allowed(ctx, item);
  };
  changed.push(...copyDirFiltered(agentsSrc, agentsDst, agentFilter, ctx.dryRun).map(x => `agents/${x}`));
  if (!ctx.dryRun) {
    for (const f of fs.readdirSync(agentsDst).filter(f => f.endsWith('.md'))) rewrite(path.join(agentsDst, f));
  }
  ctx.state.steps.agents_skills = { status: 'done', hash: null, attempts: 1, changed: changed.length };
  ctx.save();
  finish('agents_skills', 'done', changed.length > 0, { changed: changed.length, safeOnly: ctx.safeOnly, edition: ctx.edition, exclusions: ctx.manifest.exclusions });
} catch (e) { failStep(ctx, 'agents_skills', e); }
