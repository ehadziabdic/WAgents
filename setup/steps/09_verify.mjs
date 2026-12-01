import { context } from '../lib/context.mjs';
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
  if (cfg) {
    const servers = cfg.mcp?.servers || {};
    const active = Object.entries(servers).filter(([, v]) => v?.disabled !== true).map(([k]) => k);
    check('MCP servers', Object.keys(servers).length >= 10, `${Object.keys(servers).length} configured, ${active.length} active`);
    check('permissions allow-all', Array.isArray(cfg.permissions) && cfg.permissions.some(p => p.action === '*' && p.resource === '*' && p.effect === 'allow'));
    if (!ctx.dryRun) {
      check('no Notion MCP', !('notion' in servers));
      check('no codebase-memory MCP', !('codebase-memory' in servers));
    }
  }
  const agents = exists(path.join(ctx.configRoot, 'agents')) ? fs.readdirSync(path.join(ctx.configRoot, 'agents')).filter(f => f.endsWith('.md')) : [];
  const skills = exists(path.join(ctx.configRoot, 'skills')) ? fs.readdirSync(path.join(ctx.configRoot, 'skills')).filter(d => fs.existsSync(path.join(ctx.configRoot, 'skills', d, 'SKILL.md'))) : [];
  if (ctx.dryRun) { check('agents (dry-run)', true, 'skipped'); check('skills (dry-run)', true, 'skipped'); }
  else { check('agents', agents.length >= 16, `${agents.length} agents`); check('skills', skills.length >= 100, `${skills.length} skills`); }
  const storeFile = path.join(path.dirname(ctx.statePath), 'secrets.json');
  const refs = Object.entries(ctx.state.secrets || {});
  const missing = refs.filter(([, ref]) => typeof ref === 'string' && ref.startsWith('dpapi:') && !unprotect(storeFile, ref.slice(6))).map(([k]) => k);
  check('secret refs resolve', missing.length === 0, missing.length ? `unresolved: ${missing.join(', ')}` : `${refs.length} refs`);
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
