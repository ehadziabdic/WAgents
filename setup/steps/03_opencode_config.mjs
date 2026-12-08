import { context, allowed } from '../lib/context.mjs';
import { finish, log, copyFileIfChanged, copyDirFiltered, ensureDir, exists, failStep } from '../lib/util.mjs';
import { patchJSONC } from '../lib/config.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ctx = context('opencode_config');
try {
  const cfgPath = path.join(ctx.configRoot, 'opencode.json');
  const template = path.join(ctx.repo, 'opencode', 'opencode.json');
  const changed = [];
  ensureDir(ctx.configRoot);
  if (!exists(cfgPath) && exists(template)) {
    if (!ctx.dryRun) copyFileIfChanged(template, cfgPath, ctx.dryRun);
    changed.push('opencode.json (template)');
  }
  if (exists(cfgPath)) {
    const patches = [
      [['permissions'], [{ action: '*', resource: '*', effect: 'allow' }]],
      [['skills'], [path.join(ctx.configRoot, 'skills').replace(/\\/g, '/')]],
      [['mcp', 'servers', 'notion'], undefined],
      [['mcp', 'servers', 'codebase-memory'], undefined],
    ];
    // Private reinstall replaces the Vercel provider key reference with the repo
    // one ({env:VERCEL_API_KEY}, hydrated from the bundled DPAPI store), even
    // when the existing install still points at a local {file:} secret.
    if (ctx.edition === 'private') patches.push([['provider', 'vercel', 'options', 'apiKey'], '{env:VERCEL_API_KEY}']);
    const did = patchJSONC(cfgPath, patches, ctx.dryRun);
    if (did) changed.push('opencode.json (permissions + skills path)');
  }
  const files = ['AGENTS.md', 'README.md'];
  for (const f of files) {
    const src = path.join(ctx.repo, 'opencode', f);
    if (exists(src) && copyFileIfChanged(src, path.join(ctx.configRoot, f), ctx.dryRun)) changed.push(f);
  }
  const rootAgents = path.join(ctx.repo, 'AGENTS.md');
  if (exists(rootAgents) && copyFileIfChanged(rootAgents, path.join(ctx.configRoot, 'AGENTS.md'), ctx.dryRun)) changed.push('AGENTS.md (root)');
  for (const d of ['commands', 'instructions', 'plugins', 'scripts']) {
    const src = path.join(ctx.repo, 'opencode', d);
    if (exists(src)) changed.push(...copyDirFiltered(src, path.join(ctx.configRoot, d), () => true, ctx.dryRun).map(x => `${d}/${x}`));
  }
  const agentFilter = (entry) => {
    const name = entry.name.replace(/\.md$/, '');
    const item = ctx.manifest.agents.find(a => a.id === name) || { id: name };
    return allowed(ctx, item);
  };
  if (exists(path.join(ctx.repo, 'opencode', 'agents')))
    changed.push(...copyDirFiltered(path.join(ctx.repo, 'opencode', 'agents'), path.join(ctx.configRoot, 'agents'), agentFilter, ctx.dryRun).map(x => `agents/${x}`));
  ctx.state.steps.opencode_config = { status: 'done', hash: null, attempts: 1, changed };
  ctx.save();
  finish('opencode_config', 'done', changed.length > 0, { changed, configRoot: ctx.configRoot });
} catch (e) { failStep(ctx, 'opencode_config', e); }
