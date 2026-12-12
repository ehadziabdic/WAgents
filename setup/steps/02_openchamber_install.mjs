import { context } from '../lib/context.mjs';
import { finish, log, failStep } from '../lib/util.mjs';
import { runPS } from '../lib/exec.mjs';
import { findOpenChamber } from '../lib/detect.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ctx = context('openchamber_install');
const STABLE = 'https://downloads.openchamber.dev/desktop/stable/OpenChamber-2.8.1-win-x64.exe';
try {
  const root = path.join(process.env.USERPROFILE || '', '.config', 'openchamber');
  let info = findOpenChamber(root);
  let changed = false;
  if (!info.found && ctx.args['install-openchamber'] && !ctx.dryRun) {
    const tmp = path.join(process.env.TEMP || process.env.USERPROFILE, 'OpenChamber-setup.exe');
    const dl = runPS(`$ErrorActionPreference = 'Stop'; Invoke-WebRequest -Uri '${STABLE}' -OutFile '${tmp}' -UseBasicParsing; & '${tmp}' /S`);
    changed = dl.code === 0;
    if (!changed) { log('OpenChamber download/install failed'); finish('openchamber_install', 'failed', false, { error: dl.stdout.slice(-300) }); }
    info = findOpenChamber(root);
    if (!info.found) { log('OpenChamber installer ran but no install found afterwards'); finish('openchamber_install', 'failed', false, { error: 'post-install probe: not found', exe: info.exe }); }
  }
  const details = {
    present: info.found,
    version: info.version || (info.found ? 'installed (version unknown)' : 'not installed'),
    running: info.running,
    exe: info.exe,
    stableUrl: STABLE,
    note: 'Desktop bundles its own OpenCode; no doctor command exists. CLI (optional): npm i -g @openchamber/web',
  };
  ctx.state.steps.openchamber_install = { status: 'done', hash: info.version || (info.found ? 'present' : null), attempts: 1 };
  ctx.save();
  finish('openchamber_install', 'done', changed, details);
} catch (e) { failStep(ctx, 'openchamber_install', e); }
