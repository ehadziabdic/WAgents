import { context, allowed } from '../lib/context.mjs';
import { finish, log, rememberSecret, exists, failStep } from '../lib/util.mjs';
import { patchJSONC, readJSONC } from '../lib/config.mjs';
import path from 'node:path';
import { askCheckbox, askSelect, askPassword } from '../lib/prompt.mjs';
import { protect } from '../lib/launcher.mjs';
import { withEnvRef } from '../lib/secrets.mjs';

const ctx = context('mcps');
try {
  const cfgPath = path.join(ctx.configRoot, 'opencode.json');
  const repoCfgPath = path.join(ctx.repo, 'opencode', 'opencode.json');
  const repoServers = exists(repoCfgPath) ? (readJSONC(repoCfgPath).data?.mcp?.servers || {}) : {};
  const isPrivate = ctx.edition === 'private';
  const defaults = ctx.manifest.mcps.filter(m => allowed(ctx, m) && m.enabledByDefault).map(m => m.id);
  const picked = await askCheckbox('mcp.pick', {
    message: 'Which MCP servers should be installed?',
    choices: ctx.manifest.mcps.filter(m => allowed(ctx, m)).map(m => ({ name: `${m.id} (${m.auth})`, value: m.id })),
    default: defaults,
  }, defaults);
  const changed = [];
  const modes = {};
  const deferred = [];
  const secretRefs = {};
  const storeFile = path.join(path.dirname(ctx.statePath), 'secrets.json');
  for (const id of picked) {
    const m = ctx.manifest.mcps.find(x => x.id === id);
    if (!m || !allowed(ctx, m)) continue;
    const needsKey = m.env && m.auth !== 'oauth' && m.auth !== 'local';
    const defaultMode = needsKey ? 'later' : 'enabled';
    const mode = await askSelect(`mcp.${id}.mode`, {
      message: `${id}: install mode`,
      choices: [
        { name: 'Install enabled now', value: 'enabled' },
        { name: 'Install disabled, configure later', value: 'later' },
        { name: 'Enter key now (stored encrypted)', value: 'now' },
      ],
      default: defaultMode,
    }, defaultMode);
    modes[id] = mode;
    const envName = m.env || `${id.toUpperCase()}_TOKEN`;
    if (mode === 'now') {
      const secret = await askPassword(`mcp.${id}.secret`, { message: `${id}: ${envName}` }, '');
      if (secret) {
        rememberSecret(secret);
        const ref = ctx.dryRun ? `dpapi:${id}` : protect(secret, storeFile, id);
        if (ref) secretRefs[envName] = ref;
      }
    }
    if (mode === 'later') deferred.push({ id, reason: needsKey ? 'credential' : 'oauth', auth: m.auth });
    // Private edition rewrites entries from the private repo config (not from the
    // existing install), so a reinstall over WAgents replaces old entries and
    // keys with the repo ones. Public uses the manifest template as before.
    const template = isPrivate ? (repoServers[id] || m.template) : m.template;
    let server = { ...template, disabled: mode === 'later' };
    // Pass3 path templating: rewrite author-home segments to target home, in
    // every string field (command, environment, cwd). Function replacer so a
    // home containing $-sequences cannot corrupt the result.
    {
      const home = process.env.USERPROFILE || '';
      if (home) {
        const homeRe = /[A-Za-z]:[\\/]+Users[\\/]+[^\\/]+/gi;
        const walkPaths = (node) => {
          if (typeof node === 'string') return node.replace(homeRe, () => home);
          if (Array.isArray(node)) return node.map(walkPaths);
          if (node && typeof node === 'object') { for (const k of Object.keys(node)) node[k] = walkPaths(node[k]); }
          return node;
        };
        server = walkPaths(server);
      }
      const exe = Array.isArray(server.command) ? server.command[0] : '';
      if (exe && /^[A-Za-z]:[\\/]/.test(exe) && !exists(exe)) log(`warning: ${id} executable not found at ${exe} (install it or wake will fail)`);
    }
    if (secretRefs[envName] || ctx.state.secrets?.[envName]) server = withEnvRef(server, envName);
    if (!ctx.dryRun) patchJSONC(cfgPath, [[['mcp', 'servers', id], server]]);
    changed.push(`${id}:${mode}`);
  }
  // Pass3 reconcile: manifest servers NOT picked must not stay active from a
  // previous install. Patch them to disabled:true (definition kept).
  {
    const liveServers = exists(cfgPath) ? (readJSONC(cfgPath).data?.mcp?.servers || {}) : {};
    const unpicked = ctx.manifest.mcps.filter(m => allowed(ctx, m) && !picked.includes(m.id) && liveServers[m.id]).map(m => m.id);
    for (const id of unpicked) {
      modes[id] = 'later';
      if (!ctx.dryRun) patchJSONC(cfgPath, [[['mcp', 'servers', id, 'disabled'], true]]);
      changed.push(id + ':later');
    }
    if (unpicked.length) log(`reconciled unselected MCPs to disabled: ${unpicked.join(', ')}`);
  }
  ctx.state.secrets = { ...(ctx.state.secrets || {}), ...secretRefs };
  ctx.state.deferred = deferred;
  ctx.state.steps.mcps = { status: deferred.length ? 'needs-config' : 'done', hash: null, attempts: 1, changed, modes };
  ctx.save();
  finish('mcps', deferred.length ? 'needs-config' : 'done', changed.length > 0, { changed, deferred, secretRefs: Object.keys(secretRefs), note: 'OAuth servers need `opencode mcp auth <id>` in a real terminal.' });
} catch (e) { failStep(ctx, 'mcps', e); }
