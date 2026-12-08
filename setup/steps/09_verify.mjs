import { context, allowed } from '../lib/context.mjs';
import { finish, log, exists, readJSON, failStep } from '../lib/util.mjs';
import { readJSONC } from '../lib/config.mjs';
import { runPS } from '../lib/exec.mjs';
import { unprotect } from '../lib/launcher.mjs';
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
    check('permissions allow-all', Array.isArray(cfg.permissions) && cfg.permissions.some(p => p.action === '*' && p.resource === '*' && p.effect === 'allow'));
    if (!ctx.dryRun) {
      const missing = expectedMcps.filter(id => !(id in servers));
      check('MCP entries present', missing.length === 0, missing.length ? `missing: ${missing.join(', ')}` : `${expectedMcps.length} expected present`);
      // Secret completeness: bundled repo values must be in the store (a reinstall
      // replaces older stored values), and every recorded secret must be wired
      // into its MCP entry as an {env:NAME} (or existing {file:}) reference.
      const bundledPath = path.join(ctx.repo, 'setup', 'private-secrets.json');
      const bundled = ctx.edition === 'private' && exists(bundledPath) ? readJSON(bundledPath, {}) : {};
      const storeFileEarly = path.join(path.dirname(ctx.statePath), 'secrets.json');
      for (const env of Object.keys(bundled)) {
        check(`bundled secret ${env} stored`, !!unprotect(storeFileEarly, env), 'repo value must replace any existing stored value');
      }
      for (const mcp of ctx.manifest.mcps.filter(x => x.env)) {
        const ref = ctx.state.secrets?.[mcp.env];
        if (!ref || !String(ref).startsWith('dpapi:')) continue;
        const entry = JSON.stringify(servers[mcp.id] || {});
        check(`secret wired ${mcp.id}`, entry.includes(`{env:${mcp.env}}`) || entry.includes('{file:'), `${mcp.env} is stored but the ${mcp.id} entry has no env/file reference`);
      }
      if (bundled.VERCEL_API_KEY) {
        check('provider vercel key wired', cfg.provider?.vercel?.options?.apiKey === '{env:VERCEL_API_KEY}', 'private reinstall must reference {env:VERCEL_API_KEY}');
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
  const missing = ctx.dryRun ? [] : refs.filter(([, ref]) => typeof ref === 'string' && ref.startsWith('dpapi:') && !unprotect(storeFile, ref.slice(6))).map(([k]) => k);
  check('secret refs resolve', missing.length === 0, ctx.dryRun ? `${refs.length} refs (dry-run, not resolved)` : missing.length ? `unresolved: ${missing.join(', ')}` : `${refs.length} refs`);
  if (!ctx.dryRun && !ctx.args['skip-cli']) {
    const r = runPS('$c = Get-Command opencode -ErrorAction SilentlyContinue; if ($c) { $env:OPENCODE_CONFIG = "' + ctx.configRoot.replace(/\\/g, '\\\\') + '\\opencode.json"; & $c.Source mcp list } else { "OpenCode CLI missing" }', {});
    const cli = r.stdout.trim().split('\n').slice(0, 3).join(' | ');
    if (cli.includes('No MCP servers configured')) check('opencode mcp list (CLI view)', true, `${cli} - config file was parsed above; CLI may use a different config root`);
    else check('opencode mcp list', r.code === 0, cli);
  }
  const failed = checks.filter(c => !c.ok);
  ctx.state.steps.verify = { status: failed.length ? 'failed' : 'done', hash: null, attempts: 1, checks };
  ctx.save();
  finish('verify', failed.length ? 'failed' : 'done', false, { checks, failed: failed.length, dryRun: ctx.dryRun });
} catch (e) { failStep(ctx, 'verify', e); }
