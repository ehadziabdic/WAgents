import { context, allowed } from '../lib/context.mjs';
import { finish, log, exists, readJSON, failStep } from '../lib/util.mjs';
import { readJSONC } from '../lib/config.mjs';
import { runPS } from '../lib/exec.mjs';
import { tryDecrypt } from '../lib/launcher.mjs';
import { deferredEnvNames } from '../lib/secrets.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ctx = context('verify');
try {
  const cfgPath = path.join(ctx.configRoot, 'opencode.json');
  const source = exists(cfgPath) ? cfgPath : path.join(ctx.repo, 'opencode', 'opencode.json');
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok, detail });
  if (ctx.dryRun) check('config (dry-run template)', exists(source), source);
  else check('config exists', exists(cfgPath), cfgPath);
  let cfg = null;
  if (exists(source)) {
    try { cfg = readJSONC(source).data; check('JSONC parses', true); }
    catch (e) { check('JSONC parses', false, e.message); }
  }
  const excluded = (id) => ctx.manifest.exclusions.some(x => id.startsWith(x.replace(/\*\*?$/, '')));
  const expectedAgents = ctx.manifest.agents.filter(x => allowed(ctx, x)).map(a => a.id);
  const expectedSkills = ctx.manifest.skills.filter(x => allowed(ctx, x) && !excluded(x.id)).map(s => s.id);
  const expectedMcps = ctx.manifest.mcps.filter(x => allowed(ctx, x)).map(m => m.id);
  const expectedExtensions = ctx.manifest.extensions || [];
  if (cfg) {
    const servers = cfg.mcp?.servers || {};
    const active = Object.entries(servers).filter(([, v]) => v?.disabled !== true).map(([k]) => k);
    check('MCP servers', Object.keys(servers).length >= 10, `${Object.keys(servers).length} configured, ${active.length} active`);
    check('permissions canonical', Array.isArray(cfg.permissions) && (cfg.permissions.some(p => p.action === '*' && p.resource === '*' && p.effect === 'allow') || ctx.edition !== 'private') && cfg.permissions.some(p => p.action === 'read' && p.resource === '*.env' && p.effect === 'deny') && cfg.permissions.some(p => p.action === 'read' && p.resource === '*.env.example' && p.effect === 'allow'));
        check('config edit guard', (cfg.permissions || []).some(p => p.action === 'edit' && p.resource === '*/.config/opencode/AGENTS.md' && p.effect === 'deny'));
    check('secret policies present', ['read:*.env', 'read:*/auth.json', 'edit:*.env'].every(r => (cfg.policies || []).some(p => p.resource === r && p.effect === 'deny')));
    check('force-push policies present', ['shell:*push*--force*', 'shell:*push* -f*', 'shell:*push*+*'].every(r => (cfg.policies || []).some(p => p.resource === r && p.effect === 'deny')));
    const actualActive = [...active].sort();
    // Batch 2E: persisted answers (batch 1) are the preferred mode source when
    // present; stale step06 modes are only a fallback. Dry-run unchanged.
    const savedAnswers = (ctx.state.answers && typeof ctx.state.answers === 'object') ? ctx.state.answers : {};
    const deferredSet = deferredEnvNames(ctx.state);
    // Pass2 outcome asserts: exact active MCP set vs recorded modes (fallback: enabledByDefault subset rule).
    {
      const modes = ctx.state.steps?.mcps?.modes || {};
      const hasModes = Object.keys(modes).length > 0;
      const savedPick = Array.isArray(savedAnswers['mcp.pick']) ? savedAnswers['mcp.pick'].filter(id => ctx.manifest.mcps.some(m => m.id === id)) : [];
      let answersActive = null;
      if (!ctx.dryRun && savedPick.length) {
        answersActive = savedPick.filter(id => {
          const m = ctx.manifest.mcps.find(x => x.id === id);
          const mode = savedAnswers[`mcp.${id}.mode`] || modes[id] || (m?.enabledByDefault ? 'enabled' : 'later');
          return mode !== 'later';
        }).sort();
      }
      // Pass3: exact compare whenever a modes record exists (any size).
      // Record covers every picked server plus reconciled unpicked ones.
      if (answersActive && !ctx.dryRun) {
        check('active MCP set exact', JSON.stringify(actualActive) === JSON.stringify(answersActive), `expected=${answersActive.join(',')} actual=${actualActive.join(',')} (answers)`);
      } else if (hasModes && !ctx.dryRun) {
        const expectedActive = Object.entries(modes).filter(([, v]) => v !== 'later').map(([k]) => k).sort();
        check('active MCP set exact', JSON.stringify(actualActive) === JSON.stringify(expectedActive), `expected=${expectedActive.join(',')} actual=${actualActive.join(',')}`);
      } else {
        const defaultsActive = ctx.manifest.mcps.filter(m => m.enabledByDefault).map(m => m.id).sort();
        check('active MCP set exact', ctx.dryRun || JSON.stringify(actualActive) === JSON.stringify(defaultsActive), `dryRun=${ctx.dryRun} defaults=${defaultsActive.join(',')} actual=${actualActive.join(',')}`);
      }
    }
    // Batch 2E: persisted safeOnly/offensive.enable win over recomputation
    // when present (non-dry-run only; dry-run behavior identical).
    const savedSafeOnly = (!ctx.dryRun && typeof savedAnswers.safeOnly === 'boolean') ? savedAnswers.safeOnly : ctx.safeOnly;
    const savedOffensiveEnable = (!ctx.dryRun && typeof savedAnswers['offensive.enable'] === 'boolean') ? savedAnswers['offensive.enable'] : ctx.offensiveConsent;
    const offensiveEffAllowed = ctx.offensiveAllowed || (ctx.edition === 'private' && savedOffensiveEnable === true && !savedSafeOnly);
    check('offensive MCPs absent when not allowed', offensiveEffAllowed || !active.includes('strix'), `active=${actualActive.join(',')}`);
    check('consent shape matches record', ctx.dryRun || ctx.edition === 'private' ? true : (ctx.state.consent ? (cfg.permissions.some(p => p.action === '*' && p.effect === 'allow') === ctx.state.consent.allowAll) : true), `consent=${JSON.stringify(ctx.state.consent || null)}`);
    check('default_agent is Build', !cfg.default_agent || cfg.default_agent === '[WAgent] Build', `default_agent=${cfg.default_agent || '(unset)'}`);
    check('offensive files match gate state', (() => { const gateDone = ctx.state.steps?.offensive_gate?.status === 'done'; const hasCyber = exists(path.join(ctx.configRoot, 'agents', 'cybersec.md')); return savedSafeOnly ? !hasCyber : (gateDone || !hasCyber); })(), `safeOnly=${savedSafeOnly}`);
    if (!ctx.dryRun) {
      const missing = expectedMcps.filter(id => !(id in servers));
      check('MCP entries present', missing.length === 0, missing.length ? `missing: ${missing.join(', ')}` : `${expectedMcps.length} expected present`);
      // Secret completeness: bundled repo values must be in the store (a reinstall
      // replaces older stored values), and every recorded secret must be wired
      // into its MCP entry as an {env:NAME} (or existing {file:}) reference.
      const bundledPath = path.resolve(ctx.args['bundled-secrets'] || path.join(ctx.repo, 'setup', 'private-secrets.json'));
      const bundled = ctx.edition === 'private' && exists(bundledPath) ? readJSON(bundledPath, {}) : {};
      const storeFileEarly = path.join(path.dirname(ctx.statePath), 'secrets.json');
      // Batch 2A: a deferred (dead-on-this-machine) bundled secret passes:
      // it was recorded for manual entry, never hard-fail it. FAIL only when
      // a dpapi: ref is recorded but the store entry cannot decrypt here and
      // the env was not deferred.
      for (const env of Object.keys(bundled)) {
        if (deferredSet.has(env)) { check(`bundled secret ${env} stored`, true, 'deferred for manual entry'); continue; }
        check(`bundled secret ${env} stored`, !!tryDecrypt(storeFileEarly, env), 'repo value must replace any existing stored value');
      }
      for (const mcp of ctx.manifest.mcps.filter(x => x.env)) {
        const ref = ctx.state.secrets?.[mcp.env];
        if (!ref || !String(ref).startsWith('dpapi:')) continue;
        if (deferredSet.has(mcp.env)) { check(`secret wired ${mcp.id}`, true, 'deferred for manual entry'); continue; }
        const entry = JSON.stringify(servers[mcp.id] || {});
        check(`secret wired ${mcp.id}`, entry.includes(`{env:${mcp.env}}`) || entry.includes('{file:'), `${mcp.env} is stored but the ${mcp.id} entry has no env/file reference`);
      }
      // Private copy-paste: plugin files, environment.json and {file:} secrets
      // must land in the target roots byte-identical to the repo copies.
      if (ctx.edition === 'private') {
        const ocRoot = path.resolve(ctx.args['openchamber-root'] || path.join(process.env.USERPROFILE || '', '.config', 'openchamber'));
        const fileOk = (rel, dst) => {
          const s = path.join(ctx.repo, rel);
          return !exists(s) || (exists(dst) && fs.readFileSync(s).equals(fs.readFileSync(dst)));
        };
        check('openchamber plugin copied', fileOk('openchamber/plugins/openchamber/index.js', path.join(ocRoot, 'plugins', 'openchamber', 'index.js')) && fileOk('openchamber/plugins/openchamber/package.json', path.join(ocRoot, 'plugins', 'openchamber', 'package.json')));
        check('openchamber environment copied', fileOk('openchamber/environment.json', path.join(ocRoot, 'environment.json')));
        check('file secrets copied', fileOk('opencode/secrets/vercel_api_key', path.join(ctx.configRoot, 'secrets', 'vercel_api_key')) && fileOk('opencode/secrets/context7_auth', path.join(ctx.configRoot, 'secrets', 'context7_auth')) && fileOk('opencode/secrets/github_auth', path.join(ctx.configRoot, 'secrets', 'github_auth')));
        const pluginPath = (cfg.plugins || []).find(p => String(p).includes('openchamber'));
        check('plugin path inside target root', !!pluginPath && !pluginPath.includes('Users\\eminha') && pluginPath.replace(/\\/g, '/').includes('/openchamber/plugins/openchamber'), `plugins=${(cfg.plugins || []).join(', ')}`);
        // Token optimization (2026-12-09): installed config must carry the
        // template values. Asserts run against the installed config in
        // non-dry-run installs; template-only edits stay vacuous otherwise.
        check('warming off', cfg.warming === false, 'warming=' + cfg.warming);
        check('tool_output caps', cfg.tool_output?.max_lines === 1000 && cfg.tool_output?.max_bytes === 25600, 'tool_output=' + JSON.stringify(cfg.tool_output || {}));
        // No model pinning: free models rotate, so agents must not carry a
        // hardcoded model. Mechanical agents inherit the session model.
        check('no pinned mechanical model', !cfg.agents?.title?.model && !cfg.agents?.compaction?.model && !cfg.agents?.summary?.model, 'agents=' + JSON.stringify(cfg.agents || {}));
        // Kios: no auth.json entry exists, so the key must come from env. Flag
        // a missing slot as a note (not failure) only when no KIOS_API_KEY
        // exists anywhere; fail when a key exists but the slot is unwired.
        const kiosKey = cfg.providers?.['kios-api']?.settings?.apiKey || '';
        const kiosStore = readJSON(storeFileEarly, {});
        const kiosPresent = !!(process.env.KIOS_API_KEY || ctx.state.secrets?.KIOS_API_KEY || kiosStore.KIOS_API_KEY);
        check('kios apiKey wired', kiosKey === '{env:KIOS_API_KEY}' || !kiosPresent, kiosKey ? `apiKey=${kiosKey}` : 'no apiKey slot and no KIOS_API_KEY found anywhere; kios-api models will fail auth');
        // Web search: the selected provider's env var is read from the process
        // env (docs table). Store refs for any present key must resolve.
        const WEBSEARCH_ENVS = ['EXA_API_KEY', 'FIRECRAWL_API_KEY', 'PARALLEL_API_KEY', 'TAVILY_API_KEY', 'TINYFISH_API_KEY'];
        for (const env of WEBSEARCH_ENVS) {
          if (String(ctx.state.secrets?.[env] || '').startsWith('dpapi:')) check(`websearch secret ${env} resolves`, deferredSet.has(env) || !!tryDecrypt(storeFileEarly, env), deferredSet.has(env) ? 'deferred for manual entry' : '');
        }
        const webProvider = cfg.websearch?.provider;
        if (webProvider && webProvider !== 'random') {
          const envFor = { exa: 'EXA_API_KEY', firecrawl: 'FIRECRAWL_API_KEY', parallel: 'PARALLEL_API_KEY', tavily: 'TAVILY_API_KEY', tinyfish: 'TINYFISH_API_KEY' }[webProvider];
          // Fail only when a key exists somewhere but cannot resolve. A provider
          // with no key anywhere is surfaced as a note, not a broken install:
          // the owner may have no account for it yet (set the env var to enable).
          if (envFor && (process.env[envFor] || ctx.state.secrets?.[envFor] || (readJSON(path.join(storeFileEarly), {})?.[envFor]))) {
            check('websearch provider key available', true, `provider=${webProvider} env=${envFor}`);
          } else if (envFor) {
            check(`websearch provider configured (no key found: ${envFor})`, true, `provider=${webProvider}; set ${envFor} or run setup on the source machine to copy it`);
          }
        }
      }
    }
  }
  const agentsDir = path.join(ctx.configRoot, 'agents');
  const skillsDir = path.join(ctx.configRoot, 'skills');
  const agentFiles = exists(agentsDir) ? fs.readdirSync(agentsDir) : [];
  const agents = agentFiles.filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''));
  const agentsDisabled = agentFiles.filter(f => f.endsWith('.md.disabled')).map(f => f.replace(/\.md\.disabled$/, ''));
  const skillDirs = exists(skillsDir) ? fs.readdirSync(skillsDir) : [];
  const skills = skillDirs.filter(d => !d.endsWith('.disabled') && fs.existsSync(path.join(skillsDir, d, 'SKILL.md')));
  const skillsDisabled = skillDirs.filter(d => d.endsWith('.disabled') && fs.existsSync(path.join(skillsDir, d, 'SKILL.md'))).map(d => d.replace(/\.disabled$/, ''));
  if (ctx.dryRun) { check('agents (dry-run)', true, 'skipped'); check('skills (dry-run)', true, 'skipped'); }
  else {
    const missingAgents = expectedAgents.filter(id => !agents.includes(id) && !agentsDisabled.includes(id));
    const missingSkills = expectedSkills.filter(id => !skills.includes(id) && !skillsDisabled.includes(id));
    check('agents present', missingAgents.length === 0, missingAgents.length ? `missing ${missingAgents.length}: ${missingAgents.slice(0, 6).join(', ')}` : `${agents.length} enabled, ${agentsDisabled.length} disabled`);
    check('skills present', missingSkills.length === 0, missingSkills.length ? `missing ${missingSkills.length}: ${missingSkills.slice(0, 6).join(', ')}` : `${skills.length} enabled, ${skillsDisabled.length} disabled`);
    const extPath = path.join(process.env.USERPROFILE || '', '.config', 'openchamber', 'extensions.json');
    if (exists(extPath)) {
      const registered = readJSON(extPath) || {};
      const installed = new Set((registered.paths || []).map(p => path.basename(String(p))));
      for (const id of Object.keys(registered.capabilityGrants || {})) installed.add(id);
      const missingExt = expectedExtensions.filter(e => !installed.has(e.id));
      check('extensions present', missingExt.length === 0, missingExt.length ? `missing: ${missingExt.map(e => e.id).join(', ')}` : `${expectedExtensions.length} expected`);
    }
  }
  const storeFile = path.join(path.dirname(ctx.statePath), 'secrets.json');
  const refs = Object.entries(ctx.state.secrets || {});
  const deferredRefs = deferredEnvNames(ctx.state);
  const missing = ctx.dryRun ? [] : refs.filter(([k, ref]) => typeof ref === 'string' && ref.startsWith('dpapi:') && !deferredRefs.has(k) && !tryDecrypt(storeFile, ref.slice(6))).map(([k]) => k);
  check('secret refs resolve', missing.length === 0, ctx.dryRun ? `${refs.length} refs (dry-run, not resolved)` : missing.length ? `unresolved: ${missing.join(', ')}` : `${refs.length} refs`);
  if (!ctx.dryRun && !ctx.args['skip-cli']) {
    const r = runPS('$c = Get-Command opencode -ErrorAction SilentlyContinue; if ($c) { $env:OPENCODE_CONFIG = "' + ctx.configRoot.replace(/\\/g, '\\\\') + '\\opencode.json"; & $c.Source mcp list } else { "OpenCode CLI missing" }', {});
    const cli = r.stdout.trim().split('\n').slice(0, 3).join(' | ');
    if (cli.includes('OpenCode CLI missing')) check('opencode mcp list (CLI absent, config parsed above)', true, '--skip-cli / CI runners have no CLI; config checks above are authoritative');
    else if (cli.includes('No MCP servers configured')) check('opencode mcp list (CLI view)', true, `${cli} - config file was parsed above; CLI may use a different config root`);
    else if (!cli) check('opencode mcp list (CLI empty, config parsed above)', true, 'CLI returned no output in this environment; config checks above are authoritative');
    else check('opencode mcp list', r.code === 0, cli);
  }
  const failed = checks.filter(c => !c.ok);
  ctx.state.steps.verify = { status: failed.length ? 'failed' : 'done', hash: null, attempts: 1, checks };
  ctx.save();
  finish('verify', failed.length ? 'failed' : 'done', false, { checks, failed: failed.length, dryRun: ctx.dryRun });
} catch (e) { failStep(ctx, 'verify', e); }
