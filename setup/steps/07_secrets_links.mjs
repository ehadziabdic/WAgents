import { context } from '../lib/context.mjs';
import { finish, log, readJSON, writeJSONAtomic, exists, rememberSecret, copyFileIfChanged, failStep } from '../lib/util.mjs';
import { readJSONC, patchJSONC } from '../lib/config.mjs';
import { withEnvRef, deferredEnvNames } from '../lib/secrets.mjs';
import { askInput, askPassword } from '../lib/prompt.mjs';
import { protect, hydrateLauncher, tryDecrypt } from '../lib/launcher.mjs';
import path from 'node:path';
import fs from 'node:fs';

const ctx = context('secrets_links');
try {
  const storeFile = path.join(path.dirname(ctx.statePath), 'secrets.json');
  const secrets = { ...(ctx.state.secrets || {}) };
  const notes = [];
  // Small seam for hermetic tests: --bundled-secrets <path> overrides the
  // repo bundled store (real file is never mutated by tests).
  const bundledSecrets = path.resolve(ctx.args['bundled-secrets'] || path.join(ctx.repo, 'setup', 'private-secrets.json'));
  const deferredEnvs = [];
  if (ctx.edition === 'private' && exists(bundledSecrets)) {
    const bundled = readJSON(bundledSecrets, {});
    const alive = {};
    if (!ctx.dryRun) log(`secrets: probing ${Object.values(bundled).filter(entry => entry && entry.scope === 'dpapi-current-user' && entry.value).length} bundled secret(s)…`);
    for (const [env, entry] of Object.entries(bundled)) {
      if (!(entry && entry.scope === 'dpapi-current-user' && entry.value)) continue;
      // Dead-DPAPI probe (batch 2A): bundled ciphertexts are protected for the
      // source machine/user and cannot decrypt anywhere else. Probe each entry
      // against the bundled file directly BEFORE merge-copy: a dead entry is
      // never copied into the target store and its env stays unset in
      // `secrets`, so donor heals below (environment.json, live config,
      // {file:} restores) are never blocked by it. Prompt once per dead
      // secret when interactive (prompt helpers return the fallback
      // immediately when non-interactive); blank defers for manual entry.
      // Dry-run keeps legacy behavior: no probe, no prompt, refs recorded.
      const plain = ctx.dryRun ? 'dry-run' : tryDecrypt(bundledSecrets, env);
      if (plain) { alive[env] = entry; continue; }
      delete secrets[env]; // drop any stale ref from a previous run
      if (!ctx.dryRun) log(`secrets: ${env} needs entry on this machine (blank = defer)`);
      const entered = ctx.dryRun ? '' : await askPassword(`secret.${env}`, { message: `${env}: bundled copy cannot be decrypted on this machine, enter value (blank = defer)` }, '');
      if (entered) {
        rememberSecret(entered);
        log(`secrets: storing entered ${env}…`);
        const ref = protect(entered, storeFile, env);
        if (ref) { secrets[env] = ref; notes.push(`private: manually entered ${env} (bundled copy undecryptable here)`); continue; }
      }
      deferredEnvs.push(env);
    }
    for (const [env] of Object.entries(alive)) secrets[env] = `dpapi:${env}`;
    if (!ctx.dryRun) {
      const dest = exists(storeFile) ? readJSON(storeFile, {}) : {};
      for (const [env, entry] of Object.entries(alive)) {
        // Repo-bundled values are the source of truth: on a reinstall they replace
        // whatever value is already stored for that env.
        dest[env] = entry;
      }
      // Dead entries are deleted from the merge result (never copied in).
      for (const env of deferredEnvs) delete dest[env];
      writeJSONAtomic(storeFile, dest);
    }
    notes.push(`private: loaded ${Object.keys(alive).length} encrypted env values from bundled private-secrets.json`);
  }
  // Web search providers read keys from plain env vars (docs: EXA_API_KEY,
  // FIRECRAWL_API_KEY, PARALLEL_API_KEY, TAVILY_API_KEY, TINYFISH_API_KEY).
  // On the source machine those live in OpenChamber's environment.json, so copy
  // any present ones into the bundled repo store (fill-missing only, values
  // never printed), then hydrate them like every other stored secret.
  const WEBSEARCH_ENVS = ['EXA_API_KEY', 'FIRECRAWL_API_KEY', 'PARALLEL_API_KEY', 'TAVILY_API_KEY', 'TINYFISH_API_KEY', 'KIOS_API_KEY'];
  if (ctx.edition === 'private') {
    const ocEnvPath = path.join(process.env.USERPROFILE || '', '.config', 'openchamber', 'environment.json');
    const ocVars = exists(ocEnvPath) ? (readJSON(ocEnvPath, {})?.user?.variables || {}) : {};
    const picked = WEBSEARCH_ENVS.filter(k => ocVars[k] && !secrets[k]);
    for (const k of picked) {
      rememberSecret(String(ocVars[k]));
      if (!ctx.dryRun) log(`secrets: storing ${k} from OpenChamber environment.json…`);
      const ref = ctx.dryRun ? `dpapi:${k}` : protect(String(ocVars[k]), storeFile, k);
      if (ref) secrets[k] = ref;
    }
    if (picked.length) notes.push(`private: stored web-search keys [${picked.join(', ')}] from OpenChamber environment.json`);
  }
  // Private only: recover MISSING credentials from the target config being
  // installed over. Bundled repo values (above, and step 10) always win and are
  // never overwritten by this scan or by {file:} restores below.
  const targetCfg = path.join(ctx.configRoot, 'opencode.json');
  if (ctx.edition === 'private' && exists(targetCfg)) {
    const { data } = readJSONC(targetCfg);
    const found = new Map();
    const perKey = [
      ['CONTEXT7_TOKEN', /ctx7sk-[A-Za-z0-9\-]{8,}/],
      ['GITHUB_TOKEN', /(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
      ['TAVILY_API_KEY', /tvly-[A-Za-z0-9\-]{8,}/],
      ['EXA_API_KEY', /(?:ex_[A-Za-z0-9\-]{16,}|EXA_API_KEY=)([A-Za-z0-9_\-]{16,})/],
      ['HF_TOKEN', /hf_[A-Za-z0-9]{20,}/],
    ];
    const assignments = /\b(EXA_API_KEY|FIRECRAWL_API_KEY|PARALLEL_API_KEY|TAVILY_API_KEY|TINYFISH_API_KEY|KIOS_API_KEY|CONTEXT7_TOKEN|HF_TOKEN|GITHUB_TOKEN)=([^\s"']{8,})/g;
    const usable = (v) => !!v && !v.startsWith('{') && !/PUT[-_ ]?YOUR|REPLACE_ME|CHANGE-ME|YOUR_[A-Z_]+/i.test(v) && !v.includes('/') && !/^https?:/i.test(v);
    const walk = (o) => {
      if (typeof o === 'string') {
        for (const [key, re] of perKey) {
          if (found.has(key) || secrets[key]) continue;
          const m = o.match(re);
          const v = m && (m[1] || m[0]);
          if (usable(v)) found.set(key, v);
        }
        for (const m of o.matchAll(assignments)) {
          const [, key, v] = m;
          if (!found.has(key) && !secrets[key] && usable(v)) found.set(key, v);
        }
      } else if (o && typeof o === 'object') Object.values(o).forEach(walk);
    };
    walk(data);
    for (const [key, value] of found) {
      rememberSecret(value);
      if (!ctx.dryRun) log(`secrets: storing recovered ${key} from existing config…`);
      const ref = ctx.dryRun ? `dpapi:${key}` : protect(value, storeFile, key);
      if (ref) secrets[key] = ref;
    }
    notes.push(`private: recovered ${found.size} missing credential(s) from existing config; bundled values kept`);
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
      const p = path.resolve(path.dirname(targetCfg), rel.replace(/^\.\//, ''));
      if (!exists(p)) continue;
      let value = fs.readFileSync(p, 'utf8').trim();
      if (name.endsWith('_auth') && /^Bearer\s+/i.test(value)) value = value.replace(/^Bearer\s+/i, '');
      rememberSecret(value);
      if (!ctx.dryRun) log(`secrets: storing ${env} restored from {file:} secret…`);
      const ref = ctx.dryRun ? `dpapi:${env}` : protect(value, storeFile, env);
      if (ref) secrets[env] = ref;
      notes.push(`private: restored ${env} from existing {file:} secret (bundled values kept)`);
    }
  }
  const linksPath = path.join(ctx.configRoot, 'personal-links.json');
  const sourceLinks = path.join(process.env.USERPROFILE || '', '.config', 'opencode', 'personal-links.json');
  if (ctx.edition === 'private' && exists(sourceLinks) && !exists(linksPath) && copyFileIfChanged(sourceLinks, linksPath, ctx.dryRun)) notes.push('private: restored personal-links.json');
  const newLinks = ctx.edition === 'private' ? '' : await askInput('links.new', { message: 'New personal link as name|url|kind|note (blank = none)' }, '');
  if (newLinks) {
    const [name, url, kind = 'link', note = ''] = newLinks.split('|').map(s => s.trim());
    const data = exists(linksPath) ? readJSON(linksPath, { links: [] }) : { links: [] };
    if (!data.links) data.links = [];
    if (!data.links.some(l => l.url === url)) data.links.push({ name, url, kind, note });
    data.updated = new Date().toISOString();
    if (!ctx.dryRun) writeJSONAtomic(linksPath, data);
    notes.push('link appended');
  }
  // A dead bundled entry healed by a donor above (or entered at the prompt)
  // has a live ref in `secrets` and is no longer deferred.
  const stillDeferred = deferredEnvs.filter(env => !secrets[env]);
  for (const env of stillDeferred) notes.push(`needs manual entry: ${env}`);
  const cfgPath = path.join(ctx.configRoot, 'opencode.json');
  // Wire every known secret into its MCP entry as an {env:NAME} reference, in
  // both editions, so freshly stored keys (bundled, recovered, or {file:}-restored)
  // are actually used by the installed config.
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
  // Persist deferred envs (preserving step06 MCP deferred entries, which are
  // {id,reason} objects, not env markers) so step09 never hard-fails them.
  const priorEnvDeferred = deferredEnvNames(ctx.state);
  const finalDeferredEnvs = [...new Set([...priorEnvDeferred, ...stillDeferred])].filter(env => !secrets[env]);
  const priorNonEnv = (Array.isArray(ctx.state.deferred) ? ctx.state.deferred : []).filter(e => !(e && typeof e === 'object' && e.env));
  ctx.state.deferred = [...priorNonEnv, ...finalDeferredEnvs.map(env => ({ env, reason: `needs manual entry: ${env}` }))];
  ctx.state.steps.secrets_links = { status: Object.keys(secrets).length ? 'done' : 'needs-config', hash: null, attempts: 1, deferred: finalDeferredEnvs };
  ctx.save();
  finish('secrets_links', Object.keys(secrets).length ? 'done' : 'needs-config', notes.length > 0, { notes, secretRefs: Object.keys(secrets), deferred: finalDeferredEnvs, launcher: targets.length ? launcher : null });
} catch (e) { failStep(ctx, 'secrets_links', e); }
