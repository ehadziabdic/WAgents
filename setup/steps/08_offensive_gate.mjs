import { context, allowed } from '../lib/context.mjs';
import { finish, copyFileIfChanged, exists, log, failStep } from '../lib/util.mjs';
import { askConfirm } from '../lib/prompt.mjs';
import path from 'node:path';

const ctx = context('offensive_gate');
try {
  const changed = [];
  const agents = ctx.manifest.agents.filter(a => a.offensive);
  if (ctx.safeOnly) {
    const present = agents.filter(a => exists(path.join(ctx.configRoot, 'agents', a.id + '.md'))).map(a => a.id);
    if (present.length) log(`safe-only: offensive agents already present in target config, not removed: ${present.join(', ')}`);
    ctx.state.steps.offensive_gate = { status: 'done', hash: null, attempts: 1, skipped: present };
    ctx.save();
    finish('offensive_gate', 'done', false, { safeOnly: true, skipped: present, note: 'Public default: no cybersec, no Unrestricted, no jailbreak resolver. Existing files were not deleted.' });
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
