import { context, allowed } from '../lib/context.mjs';
import { finish, log, copyFileIfChanged, copyDirFiltered, ensureDir, exists, failStep } from '../lib/util.mjs';
import { patchJSONC, readJSONC } from '../lib/config.mjs';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';

const ctx = context('opencode_config');
try {
  const cfgPath = path.join(ctx.configRoot, 'opencode.json');
  const template = path.join(ctx.repo, 'opencode', 'opencode.json');
  const changed = [];
  ensureDir(ctx.configRoot);
  const forceResync = ctx.args.force === true || ctx.args.force === 'true' || ctx.args.force === '1'
    || process.env.WAGENTS_FORCE === '1' || process.env.WAGENTS_FORCE === 'true';
  if (!exists(cfgPath) && exists(template)) {
    if (!ctx.dryRun) copyFileIfChanged(template, cfgPath, ctx.dryRun);
    changed.push('opencode.json (template)');
  } else if (forceResync && exists(template)) {
    // --force: replace cfg wholesale with the repo template FIRST (copyFileIfChanged
    // applies backupOnce), then apply the patch list below on the fresh copy.
    if (!ctx.dryRun) copyFileIfChanged(template, cfgPath, ctx.dryRun);
    changed.push('opencode.json (template, --force resync)');
  }
  if (exists(cfgPath)) {
    const patches = [
            [['permissions'], [
        ...(ctx.answers.allowAllConsent === true ? [{ action: '*', resource: '*', effect: 'allow' }] : []),
        { action: 'read', resource: '*.env', effect: 'deny' },
        { action: 'read', resource: '*.env.*', effect: 'deny' },
        { action: 'read', resource: '*.env.example', effect: 'allow' },
        { action: 'read', resource: '*/auth.json', effect: 'deny' },
        { action: 'read', resource: '*/.ssh/*', effect: 'deny' },
        { action: 'external_directory', resource: '*/.ssh/*', effect: 'deny' },
        { action: 'edit', resource: '*.env', effect: 'deny' },
        { action: 'edit', resource: '*/.config/opencode/AGENTS.md', effect: 'deny' },
        { action: 'edit', resource: '*/.config/opencode/agents/*', effect: 'deny' },
        { action: 'edit', resource: '*/.config/opencode/opencode.json', effect: 'deny' },
      ]],
      [['skills'], [path.join(ctx.configRoot, 'skills').replace(/\\/g, '/')]],
      [['mcp', 'servers', 'notion'], undefined],
      [['mcp', 'servers', 'codebase-memory'], undefined],
      [['mcp', 'servers', 'wordcraft'], undefined],
      [['mcp', 'servers', 'gridcraft'], undefined],
      [['mcp', 'servers', 'deckcraft'], undefined],
      [['mcp', 'servers', 'pdfcraft'], undefined],
      [['mcp', 'servers', 'lattedit-app'], undefined],
      // Force-list: live-truth values patched unconditionally on every run,
      // so a partial or drifted cfg converges instead of surviving reinstall.
      [['$schema'], 'https://opencode.ai/config.json'],
      [['compaction'], { auto: true, keep: { tokens: 16000 }, buffer: '15%' }],
      [['experimental'], { background_compaction: true, todo: true, mcp_skills: false, mcp_apps: true }],
      [['instructions'], ['instructions/wagents-global.md']],
      [['disabled_providers'], ['zai', 'vercel', 'console-emin-hadziabdic05-gmail-com', 'console-google', 'google', 'cline-pass']],
      // Token optimization (live-first plan 2026-12-09): converge existing installs
      // to the template values for warming and tool output caps. No model is
      // pinned anywhere: free models rotate constantly, so title/compaction/
      // summary and every agent keep inheriting the session model (same model
      // for everyone). tool_output caps truncate display only; full output is
      // saved to a managed file by OpenCode.
      [['default_agent'], '[WAgent] Build'],
      [['warming'], false],
      [['tool_output', 'max_lines'], 1000],
      [['tool_output', 'max_bytes'], 25600],
      [['websearch', 'provider'], 'exa'],
    ];
    {
      // Partial-config heal: an existing cfg missing template-required top keys
      // ($schema/mcp/providers on private; $schema/mcp otherwise) is treated as
      // partial. The force-list above patches $schema and friends, and these
      // shape-conditional seeds create missing mcp.servers / providers parents
      // (patchJSONC parent-seeds, so nested sets on {} never throw). Seeds only
      // fire when the shape is missing or not a plain object, never wiping data.
      let curCfg = {};
      try { curCfg = readJSONC(cfgPath).data || {}; } catch { curCfg = {}; }
      const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
      const requiredTop = ctx.edition === 'private' ? ['$schema', 'mcp', 'providers'] : ['$schema', 'mcp'];
      const partial = requiredTop.some(k => !Object.prototype.hasOwnProperty.call(curCfg, k));
      if (!(plain(curCfg.mcp) && plain(curCfg.mcp.servers))) patches.push([['mcp', 'servers'], {}]);
      if (ctx.edition === 'private' && !plain(curCfg.providers)) patches.push([['providers'], {}]);
      if (partial) changed.push('opencode.json (partial heal)');
    }
    {
      // Hardening (2026-12-12): policy denies survive autoaccept/saved approvals.
      // Merge canonical additions into existing policies (idempotent).
      // JSONC-aware read: a regex // strip corrupts https:// URLs, parse fails,
      // and policies silently collapse to just the additions below.
      let cur = {};
      try { cur = readJSONC(cfgPath).data || {}; } catch { cur = {}; }
      const add = [
        { action: 'tool.use', resource: 'read:*.env', effect: 'deny' },
        { action: 'tool.use', resource: 'read:*.env.*', effect: 'deny' },
        { action: 'tool.use', resource: 'read:*.env.example', effect: 'allow' },
        { action: 'tool.use', resource: 'read:*/auth.json', effect: 'deny' },
        { action: 'tool.use', resource: 'read:*/.ssh/*', effect: 'deny' },
        { action: 'tool.use', resource: 'external_directory:*/.ssh/*', effect: 'deny' },
        { action: 'tool.use', resource: 'edit:*.env', effect: 'deny' },
        { action: 'tool.use', resource: 'shell:*push*--force*', effect: 'deny' },
        { action: 'tool.use', resource: 'shell:*--force*', effect: 'deny' },
        { action: 'tool.use', resource: 'shell:*push* -f*', effect: 'deny' },
        { action: 'tool.use', resource: 'shell:*push*+*', effect: 'deny' },
        { action: 'integration.use', resource: 'plugin:opencode-mem', effect: 'deny' },
      ];
      const curPol = Array.isArray(cur.policies) ? cur.policies : [];
      const merged = [...curPol.filter(x => !add.some(a => a.resource === x.resource && a.action === x.action)), ...add];
      patches.push([['policies'], merged]);
    }
    // Private-gated block mirrors the private file minus plugin forcing:
  // public template plugins (opencode-mem@3.1.0) stay untouched, and there
  // is no providers.vercel stub (that shape exists nowhere in templates).
  // Kios has no auth.json entry and no apiKey field in the template, so wire it
  // to {env:KIOS_API_KEY} here; step 10 hydrates that env from the bundled
  // DPAPI store (launch.ps1) on any machine.
  if (ctx.edition === 'private') {
    patches.push([['providers', 'kios-api', 'settings', 'apiKey'], '{env:KIOS_API_KEY}']);
  }
    const did = patchJSONC(cfgPath, patches, ctx.dryRun);
    if (did) changed.push('opencode.json (permissions + skills path)');
  }
  // service.json: generated locally (never tracked). Loopback only + random password.
  {
    const svcPath = path.join(ctx.configRoot, 'service.json');
    if (exists(svcPath)) {
      try {
        const cur = JSON.parse(fs.readFileSync(svcPath, 'utf8'));
        if (cur.hostname && cur.hostname !== '127.0.0.1') { log('warning: existing service.json binds ' + cur.hostname + ' (recommended: 127.0.0.1). Password left untouched.'); changed.push('service.json (non-loopback warning)'); } else { changed.push('service.json (existing, kept)'); }
      } catch { changed.push('service.json (existing, unparsable, kept)'); }
    }
    if (!exists(svcPath)) {
      const svc = { hostname: '127.0.0.1', password: crypto.randomBytes(24).toString('base64url') };
      if (!ctx.dryRun) fs.writeFileSync(svcPath, JSON.stringify(svc, null, 2) + '\n', { mode: 0o600 });
      changed.push('service.json (generated)');
    }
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
    if (exists(src)) changed.push(...copyDirFiltered(src, path.join(ctx.configRoot, d), (e) => e.name !== 'node_modules', ctx.dryRun).map(x => `${d}/${x}`));
  }
  const agentFilter = (entry) => {
    const name = entry.name.replace(/\.md$/, '');
    const item = ctx.manifest.agents.find(a => a.id === name) || { id: name };
    return allowed(ctx, item);
  };
  if (exists(path.join(ctx.repo, 'opencode', 'agents')))
    changed.push(...copyDirFiltered(path.join(ctx.repo, 'opencode', 'agents'), path.join(ctx.configRoot, 'agents'), agentFilter, ctx.dryRun).map(x => `agents/${x}`));
  ctx.state.steps.opencode_config = { status: 'done', hash: null, attempts: 1, changed };
  ctx.state.consent = { allowAll: ctx.answers.allowAllConsent === true, edition: ctx.edition, at: new Date().toISOString() };
  ctx.save();
  finish('opencode_config', 'done', changed.length > 0, { changed, configRoot: ctx.configRoot });
} catch (e) { failStep(ctx, 'opencode_config', e); }
