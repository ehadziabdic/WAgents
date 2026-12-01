import { context } from '../lib/context.mjs';
import { finish, log, failStep } from '../lib/util.mjs';
import { run, runPS } from '../lib/exec.mjs';

const ctx = context('opencode_install');
try {
  const before = runPS('$c = Get-Command opencode -ErrorAction SilentlyContinue; if ($c) { & $c.Source --version } else { "MISSING" }', { cleanOpenCodeConfig: true });
  const version = before.stdout.trim();
  const missing = !version || version === 'MISSING';
  let changed = false;
  const actions = [];
  if (missing && ctx.dryRun) actions.push('npm i -g @opencode/cli');
  else if (missing) {
    const r = run('npm', ['i', '-g', '@opencode/cli'], { cleanOpenCodeConfig: true });
    if (r.code !== 0) { log('OpenCode CLI install failed'); finish('opencode_install', 'failed', false, { error: r.stdout.slice(-300) }); }
    changed = true;
    actions.push('npm i -g @opencode/cli');
  }
  if (ctx.args.update && !ctx.dryRun) {
    const r = run('opencode', ['upgrade'], { cleanOpenCodeConfig: true });
    changed = changed || r.code === 0;
    actions.push('opencode upgrade');
  } else if (ctx.args.update && ctx.dryRun) actions.push('opencode upgrade (dry-run)');
  const after = ctx.dryRun ? version : runPS('$c = Get-Command opencode -ErrorAction SilentlyContinue; if ($c) { & $c.Source --version } else { "MISSING" }', { cleanOpenCodeConfig: true }).stdout.trim();
  ctx.state.steps.opencode_install = { status: 'done', hash: after, attempts: 1 };
  ctx.save();
  finish('opencode_install', 'done', changed, { versionBefore: version, versionAfter: after, actions });
} catch (e) { failStep(ctx, 'opencode_install', e); }
