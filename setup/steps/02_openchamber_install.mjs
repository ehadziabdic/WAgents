import { context } from '../lib/context.mjs';
import { finish, log, failStep } from '../lib/util.mjs';
import { runPS } from '../lib/exec.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ctx = context('openchamber_install');
const STABLE = 'https://downloads.openchamber.dev/desktop/stable/OpenChamber-2.8.1-win-x64.exe';
try {
  const local = path.join(process.env.LOCALAPPDATA || '', 'Programs', '@openchamberelectron', 'OpenChamber.exe');
  const present = fs.existsSync(local);
  const info = runPS('$p = Get-ItemProperty "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*" -ErrorAction SilentlyContinue | Where-Object DisplayName -eq "OpenChamber" | Select-Object -First 1; if ($p) { $p.DisplayVersion } else { "MISSING" }').stdout.trim();
  let changed = false;
  if (!present && ctx.args['install-openchamber'] && !ctx.dryRun) {
    const tmp = path.join(process.env.TEMP || process.env.USERPROFILE, 'OpenChamber-setup.exe');
    const dl = runPS(`Invoke-WebRequest -Uri '${STABLE}' -OutFile '${tmp}' -UseBasicParsing; if (Test-Path '${tmp}') { & '${tmp}' /S & }`);
    changed = dl.code === 0;
    if (!changed) { log('OpenChamber download/install failed'); finish('openchamber_install', 'failed', false, { error: dl.stdout.slice(-300) }); }
  }
  const details = { present, version: info, stableUrl: STABLE, note: 'Desktop bundles its own OpenCode; no doctor command exists. CLI (optional): npm i -g @openchamber/web' };
  ctx.state.steps.openchamber_install = { status: 'done', hash: info, attempts: 1 };
  ctx.save();
  finish('openchamber_install', 'done', changed, details);
} catch (e) { failStep(ctx, 'openchamber_install', e); }
