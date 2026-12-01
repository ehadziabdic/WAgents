import { context } from '../lib/context.mjs';
import { finish, log, failStep } from '../lib/util.mjs';
import { runPS } from '../lib/exec.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ctx = context('preflight');
try {
  const errors = [];
  const node = Number(process.versions.node.split('.')[0]);
  if (node < 22) errors.push(`Node ${node} too old; need >=22`);
  if (!fs.existsSync(path.join(ctx.repo, 'setup', 'manifest.json'))) errors.push('manifest.json missing');
  if (process.platform !== 'win32') errors.push('this installer is Windows-first');
  const oc = runPS('$c = Get-Command opencode -ErrorAction SilentlyContinue; if ($c) { & $c.Source --version } else { "MISSING" }', { cleanOpenCodeConfig: true });
  const ocVersion = oc.stdout.trim();
  const ch = runPS('$p = Get-ItemProperty "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*" -ErrorAction SilentlyContinue | Where-Object DisplayName -eq "OpenChamber" | Select-Object -First 1; if ($p) { $p.DisplayVersion + " | " + (Join-Path (Split-Path $p.PSPath -Parent) "") } else { "MISSING" }');
  const chVersion = ch.stdout.trim();
  const chExe = path.join(process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local'), 'Programs', '@openchamberelectron', 'OpenChamber.exe');
  const details = { node: process.versions.node, opencode: ocVersion, openchamber: chVersion, openchamberExeExists: fs.existsSync(chExe), edition: ctx.edition, safeOnly: ctx.safeOnly, dryRun: ctx.dryRun };
  if (errors.length) { log(errors.join('; ')); finish('preflight', 'failed', false, { ...details, errors }); }
  ctx.state.steps.preflight = { status: 'done', hash: null, attempts: 1, details };
  ctx.save();
  finish('preflight', 'done', false, details);
} catch (e) {
  finish('preflight', 'failed', false, { error: e.message });
}
