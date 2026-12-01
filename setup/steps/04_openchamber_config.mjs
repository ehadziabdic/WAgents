import { context } from '../lib/context.mjs';
import { finish, log, readJSON, writeJSONAtomic, exists, ensureDir, failStep } from '../lib/util.mjs';
import { mergeJSON } from '../lib/config.mjs';
import { run, runPS } from '../lib/exec.mjs';
import { satisfies } from '../lib/version.mjs';
import path from 'node:path';
import fs from 'node:fs';

const ctx = context('openchamber_config');
try {
  const root = path.resolve(ctx.args['openchamber-root'] || path.join(process.env.USERPROFILE || '', '.config', 'openchamber'));
  const source = path.join(process.env.USERPROFILE || '', '.config', 'openchamber', 'settings.json');
  const target = path.join(root, 'settings.json');
  const changed = [];
  if (exists(source) && exists(target)) {
    const src = readJSON(source, {}), patches = {};
    for (const key of ctx.manifest.settingsAllowlist) if (Object.prototype.hasOwnProperty.call(src, key)) patches[key] = src[key];
    if (mergeJSON(target, patches, ctx.dryRun)) changed.push('settings.json (allowlisted keys)');
  } else if (exists(source) && !exists(target) && !ctx.dryRun) {
    ensureDir(root);
    const src = readJSON(source, {}), out = {};
    for (const key of ctx.manifest.settingsAllowlist) if (Object.prototype.hasOwnProperty.call(src, key)) out[key] = src[key];
    writeJSONAtomic(target, out);
    changed.push('settings.json (created from allowlist)');
  }
  const extDir = path.join(root, 'extensions');
  const extCfg = path.join(root, 'extensions.json');
  const data = exists(extCfg) ? readJSON(extCfg, { paths: [], sources: {}, gitOrigins: {} }) : { paths: [], sources: {}, gitOrigins: {} };
  const deepLinks = [];
  const version = ctx.state.steps.openchamber_install?.hash || null;
  const skipped = [];
  for (const e of ctx.manifest.extensions) {
    deepLinks.push(`openchamber://extensions/install?url=${encodeURIComponent(e.url)}`);
    if (version && !satisfies(version, e.minVersion || '0.0.0')) { skipped.push({ id: e.id, minVersion: e.minVersion, version }); continue; }
    if (ctx.args['install-extensions'] && !ctx.dryRun && !exists(path.join(extDir, e.id))) {
      ensureDir(extDir);
      const r = run('git', ['clone', '--depth', '1', e.url, path.join(extDir, e.id)]);
      if (r.code === 0) {
        const p = path.join(extDir, e.id);
        if (!data.paths.includes(p)) data.paths.push(p);
        data.sources[p] = 'git';
        data.gitOrigins[p] = { url: e.url };
        changed.push(`extension ${e.id} (cloned; approve in OpenChamber UI)`);
      } else log(`extension clone failed: ${e.id}`);
    }
  }
  if (changed.some(c => c.startsWith('extension')) && !ctx.dryRun) writeJSONAtomic(extCfg, data);
  ctx.state.steps.openchamber_config = { status: 'done', hash: null, attempts: 1, changed };
  ctx.save();
  finish('openchamber_config', 'done', changed.length > 0, { changed, deepLinks, root, skipped, note: 'Extension approval must be clicked in OpenChamber UI; capability grants are not hand-authored. Version-gated extensions are skipped, never installed into an incompatible app.' });
} catch (e) { failStep(ctx, 'openchamber_config', e); }
