import { context } from '../lib/context.mjs';
import { finish, log, readJSON, writeJSONAtomic, exists, rememberSecret, copyFileIfChanged, failStep } from '../lib/util.mjs';
import { readJSONC, patchJSONC } from '../lib/config.mjs';
import { withEnvRef } from '../lib/secrets.mjs';
import { askInput } from '../lib/prompt.mjs';
import { protect, hydrateLauncher } from '../lib/launcher.mjs';
import path from 'node:path';
import fs from 'node:fs';

const ctx = context('secrets_links');
try {
  const storeFile = path.join(path.dirname(ctx.statePath), 'secrets.json');
  const liveCfg = path.join(process.env.USERPROFILE || '', '.config', 'opencode', 'opencode.json');
  const secrets = { ...(ctx.state.secrets || {}) };
  const notes = [];
  const bundledSecrets = path.join(ctx.repo, 'setup', 'private-secrets.json');
  if (ctx.edition === 'private' && exists(bundledSecrets)) {
    const bundled = readJSON(bundledSecrets, {});
    for (const [env, entry] of Object.entries(bundled)) {
      if (entry && entry.scope === 'dpapi-current-user' && entry.value) secrets[env] = `dpapi:${env}`;
    }
    if (!ctx.dryRun) {
      const dest = exists(storeFile) ? readJSON(storeFile, {}) : {};
      for (const [env, entry] of Object.entries(bundled)) {
        if (entry && entry.scope === 'dpapi-current-user' && entry.value && !dest[env]) dest[env] = entry;
      }
      writeJSONAtomic(storeFile, dest);
    }
    notes.push(`private: loaded ${Object.keys(bundled).length} encrypted env values from bundled private-secrets.json`);
  }
  if (ctx.edition === 'private' && exists(liveCfg)) {
    const { data } = readJSONC(liveCfg);
    const found = [];
    const walk = (o) => {
      if (typeof o === 'string') {
        for (const key of ['TAVILY_API_KEY', 'CONTEXT7_TOKEN', 'MEM0_API_KEY', 'HF_TOKEN', 'GITHUB_TOKEN']) {
          const m = o.match(new RegExp(`(?:Bearer\\s+)?(${key}=)?([A-Za-z0-9_\\-]{16,})`));
          if (m && m[2] && !m[2].startsWith('PUT-YOUR')) found.push({ key, value: m[2] });
        }
      } else if (o && typeof o === 'object') Object.values(o).forEach(walk);
    };
    walk(data);
    for (const f of found.slice(0, 8)) {
      rememberSecret(f.value);
      const ref = ctx.dryRun ? `dpapi:${f.key}` : protect(f.value, storeFile, f.key);
      if (ref) secrets[f.key] = ref;
    }
    notes.push(`private: detected ${found.length} existing credential-like values by read-only config scan (never printed)`);
    const fileRefs = [];
    const walkFiles = (o) => {
      if (typeof o === 'string') {
        const m = o.match(/^\{file:([^}]+)\}$/);
        if (m) fileRefs.push(m[1]);
      } else if (o && typeof o === 'object') Object.values(o).forEach(walkFiles);
    };
    walkFiles(data);
    const fileMap = { vercel_api_key: 'VERCEL_API_KEY', context7_auth: 'CONTEXT7_TOKEN', github_auth: 'GITHUB_TOKEN' };
    for (const rel of fileRefs) {
      const name = path.basename(rel).replace(/\.[^.]+$/, '');
      const env = fileMap[name];
      if (!env || secrets[env]) continue;
      const p = path.resolve(path.dirname(liveCfg), rel.replace(/^\.\//, ''));
      if (!exists(p)) continue;
      let value = fs.readFileSync(p, 'utf8').trim();
      if (name.endsWith('_auth') && /^Bearer\s+/i.test(value)) value = value.replace(/^Bearer\s+/i, '');
      rememberSecret(value);
      const ref = ctx.dryRun ? `dpapi:${env}` : protect(value, storeFile, env);
      if (ref) secrets[env] = ref;
      notes.push(`private: restored ${env} from live {file:} secret`);
    }
  }
  const linksPath = path.join(ctx.configRoot, 'personal-links.json');
  const sourceLinks = path.join(process.env.USERPROFILE || '', '.config', 'opencode', 'personal-links.json');
  if (ctx.edition === 'private' && exists(sourceLinks) && !exists(linksPath) && copyFileIfChanged(sourceLinks, linksPath, ctx.dryRun)) notes.push('private: restored personal-links.json');
  const newLinks = await askInput('links.new', { message: 'New personal link as name|url|kind|note (blank = none)' }, '');
  if (newLinks) {
    const [name, url, kind = 'link', note = ''] = newLinks.split('|').map(s => s.trim());
    const data = exists(linksPath) ? readJSON(linksPath, { links: [] }) : { links: [] };
    if (!data.links) data.links = [];
    if (!data.links.some(l => l.url === url)) data.links.push({ name, url, kind, note });
    data.updated = new Date().toISOString();
    if (!ctx.dryRun) writeJSONAtomic(linksPath, data);
    notes.push('link appended');
  }
  const cfgPath = path.join(ctx.configRoot, 'opencode.json');
  if (exists(cfgPath)) {
    const servers = readJSONC(cfgPath).data?.mcp?.servers || {};
    for (const [env] of Object.entries(secrets)) {
      const mcp = ctx.manifest.mcps.find(m => m.env === env);
      if (!mcp || !servers[mcp.id]) continue;
      const wired = withEnvRef(servers[mcp.id], env);
      if (!ctx.dryRun) patchJSONC(cfgPath, [[['mcp', 'servers', mcp.id], wired]]);
      notes.push(`wired ${mcp.id} -> {env:${env}}`);
    }
  }
  const targets = Object.entries(secrets).map(([env, ref]) => ({ env, ref })).filter(t => String(t.ref).startsWith('dpapi:'));
  const launcher = path.join(path.dirname(ctx.statePath), 'launch.ps1');
  if (!ctx.dryRun && targets.length) hydrateLauncher(storeFile, launcher, targets);
  ctx.state.secrets = secrets;
  ctx.state.steps.secrets_links = { status: Object.keys(secrets).length ? 'done' : 'needs-config', hash: null, attempts: 1 };
  ctx.save();
  finish('secrets_links', Object.keys(secrets).length ? 'done' : 'needs-config', notes.length > 0, { notes, secretRefs: Object.keys(secrets), launcher: targets.length ? launcher : null });
} catch (e) { failStep(ctx, 'secrets_links', e); }
