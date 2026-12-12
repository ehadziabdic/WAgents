import { context, allowed } from '../lib/context.mjs';
import { finish, copyFileIfChanged, exists, log, failStep } from '../lib/util.mjs';
import { askConfirm } from '../lib/prompt.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ctx = context('offensive_gate');
try {
  const changed = [];
  const agents = ctx.manifest.agents.filter(a => a.offensive);
  if (ctx.safeOnly) {
    const removed = [];
    const present = agents.filter(a => exists(path.join(ctx.configRoot, 'agents', a.id + '.md'))).map(a => a.id);
    for (const id of present) {
      if (!ctx.dryRun) fs.rmSync(path.join(ctx.configRoot, 'agents', id + '.md'), { force: true });
      removed.push(id);
    }
    for (const f of (ctx.manifest.offensiveFiles || [])) {
      const target = path.join(ctx.configRoot, 'scripts', f);
      if (exists(target)) {
        if (!ctx.dryRun) fs.rmSync(target, { force: true });
        removed.push(f);
      }
    }
    const offMcps = ctx.manifest.mcps.filter(m => !allowed(ctx, m)).map(m => m.id);
    const cfgPath = path.join(ctx.configRoot, 'opencode.json');
    if (exists(cfgPath) && offMcps.length) {
      const { patchJSONC } = await import('../lib/config.mjs');
      const patches = offMcps.map(id => [['mcp', 'servers', id], undefined]);
      if (!ctx.dryRun) patchJSONC(cfgPath, patches, ctx.dryRun);
      removed.push(...offMcps.map(id => 'mcp:' + id));
    }
    if (removed.length) log(`safe-only: removed offensive components from target config: ${removed.join(', ')}`);
    ctx.state.steps.offensive_gate = { status: 'done', hash: null, attempts: 1, removed };
    ctx.save();
    finish('offensive_gate', 'done', removed.length > 0, { safeOnly: true, removed, note: 'Public default: no offensive agents, skills, scripts or MCPs. Previously installed offensive components removed.' });
  }
  const enabled = ctx.offensiveAllowed || await askConfirm('offensive.enable', { message: 'Enable offensive agents (cybersec, Unrestricted, resolver)?', default: false }, false);
  if (!enabled) {
    ctx.state.steps.offensive_gate = { status: 'needs-config', hash: null, attempts: 1 };
    ctx.save();
    finish('offensive_gate', 'needs-config', false, { note: 'Private edition requires explicit --enable-offensive. jailbreaks/ is never copied.' });
  }
  for (const a of agents) {
    const src = path.join(ctx.repo, 'opencode', 'agents', a.id + '.md');
    if (copyFileIfChanged(src, path.join(ctx.configRoot, 'agents', a.id + '.md'), ctx.dryRun)) changed.push(a.id);
  }
  for (const f of ctx.manifest.offensiveFiles) {
    const src = path.join(ctx.repo, 'opencode', 'scripts', f);
    if (copyFileIfChanged(src, path.join(ctx.configRoot, 'scripts', f), ctx.dryRun)) changed.push(f);
  }
  ctx.state.steps.offensive_gate = { status: 'done', hash: null, attempts: 1, changed };
  ctx.save();
  finish('offensive_gate', 'done', changed.length > 0, { changed, note: 'jailbreaks/ remains external and is never copied into either repo or config.' });
} catch (e) { failStep(ctx, 'offensive_gate', e); }
