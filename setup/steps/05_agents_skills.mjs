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
    t = t.replace(/C:\\Users\\eminha/g, () => home);
    t = t.replace(/Projects\\Wagents\\WAgents-public/g, () => 'Projects\\Wagents');
    if (t !== before) fs.writeFileSync(p, t);
  };
  const excluded = (name) => ctx.manifest.exclusions.some(x => {
    const re = new RegExp('^' + x.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\//g, '[\\\\/]').replace(/\*\*/g, '.*') + '$');
    return re.test(name);
  });
  const skillsSrc = path.join(ctx.repo, 'opencode', 'skills');
  const skillsDst = path.join(ctx.configRoot, 'skills');
  const agentsSrc = path.join(ctx.repo, 'opencode', 'agents');
  const agentsDst = path.join(ctx.configRoot, 'agents');
  // Batch 2D .disabled guard: a user-toggled-off destination (<id>.md.disabled
  // / <id>.disabled) must not be resurrected by copying the enabled source.
  const skillFilter = (entry, rel) => {
    const name = entry.name;
    const topLevel = rel === '' || rel === '.';
    if (topLevel && entry.isDirectory() && exists(path.join(skillsDst, name + '.disabled'))) {
      log(`skipped disabled skill ${name} (destination .disabled present)`);
      return false;
    }
    if (name === 'node_modules') return false;
    if (excluded(name)) return false;
    const item = ctx.manifest.skills.find(s => s.id === name) || { id: name, editions: ['public', 'private'] };
    return allowed(ctx, item);
  };
  const agentFilter = (entry, rel) => {
    const topLevel = rel === '' || rel === '.';
    if (topLevel && entry.isFile() && entry.name.endsWith('.md') && exists(path.join(agentsDst, entry.name + '.disabled'))) {
      log(`skipped disabled agent ${entry.name.replace(/\.md$/, '')} (destination .disabled present)`);
      return false;
    }
    const name = entry.name.replace(/\.md$/, '');
    const item = ctx.manifest.agents.find(a => a.id === name) || { id: name };
    return allowed(ctx, item);
  };
  // Filtered source sets for the stale sweep below (same predicates).
  const allowedAgentIds = new Set(exists(agentsSrc)
    ? fs.readdirSync(agentsSrc).filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''))
      .filter(id => allowed(ctx, ctx.manifest.agents.find(a => a.id === id) || { id }))
    : []);
  const allowedSkillIds = new Set(exists(skillsSrc)
    ? fs.readdirSync(skillsSrc, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name)
      .filter(name => {
        if (name === 'node_modules' || excluded(name)) return false;
        return allowed(ctx, ctx.manifest.skills.find(s => s.id === name) || { id: name, editions: ['public', 'private'] });
      })
    : []);
  changed.push(...copyDirFiltered(skillsSrc, skillsDst, skillFilter, ctx.dryRun).map(x => `skills/${x}`));
  changed.push(...copyDirFiltered(agentsSrc, agentsDst, agentFilter, ctx.dryRun).map(x => `agents/${x}`));
  // Batch 2D stale sweep: remove destination ids no longer in the filtered
  // source set. Never remove an enabled<->disabled counterpart: if the
  // .disabled variant exists, the enabled file/dir is left alone.
  if (!ctx.dryRun) {
    if (exists(agentsDst)) {
      for (const f of fs.readdirSync(agentsDst).filter(x => x.endsWith('.md'))) {
        const id = f.replace(/\.md$/, '');
        if (allowedAgentIds.has(id) || exists(path.join(agentsDst, f + '.disabled'))) continue;
        fs.rmSync(path.join(agentsDst, f), { force: true });
        changed.push(`agents/${f} (swept)`);
        log(`swept stale agent ${id}`);
      }
    }
    if (exists(skillsDst)) {
      for (const e of fs.readdirSync(skillsDst, { withFileTypes: true }).filter(x => x.isDirectory() && !x.name.endsWith('.disabled'))) {
        if (allowedSkillIds.has(e.name) || exists(path.join(skillsDst, e.name + '.disabled'))) continue;
        fs.rmSync(path.join(skillsDst, e.name), { recursive: true, force: true });
        changed.push(`skills/${e.name} (swept)`);
        log(`swept stale skill ${e.name}`);
      }
    }
  }
  if (!ctx.dryRun) {
    for (const f of fs.readdirSync(agentsDst).filter(f => f.endsWith('.md'))) rewrite(path.join(agentsDst, f));
  }
  ctx.state.steps.agents_skills = { status: 'done', hash: null, attempts: 1, changed: changed.length };
  ctx.save();
  finish('agents_skills', 'done', changed.length > 0, { changed: changed.length, safeOnly: ctx.safeOnly, edition: ctx.edition, exclusions: ctx.manifest.exclusions });
} catch (e) { failStep(ctx, 'agents_skills', e); }
