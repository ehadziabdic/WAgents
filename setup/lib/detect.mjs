// Read-only environment detection used by the Setup TUI to choose install vs manage.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { runPS } from './exec.mjs';
import { readJSONC } from './config.mjs';

function sha(p) {
  try { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); } catch { return null; }
}
function countFiles(dir, predicate) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir, { withFileTypes: true }).filter(predicate).length;
}
function findVersion() {
  const r = runPS('$c = Get-Command opencode -ErrorAction SilentlyContinue; if ($c) { & $c.Source --version } else { "MISSING" }', { cleanOpenCodeConfig: true });
  const line = (r.stdout || '').trim().split('\n').pop() || 'MISSING';
  return line === 'MISSING' ? null : line;
}
function findOpenChamber(root) {
  const exe = path.join(process.env.LOCALAPPDATA || '', 'Programs', '@openchamberelectron', 'OpenChamber.exe');
  const found = fs.existsSync(exe);
  let version = null;
  if (found) {
    const r = runPS('$p = Get-ItemProperty "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*" -ErrorAction SilentlyContinue | Where-Object DisplayName -eq "OpenChamber" | Select-Object -First 1; if ($p) { $p.DisplayVersion } else { "MISSING" }', {});
    const v = (r.stdout || '').trim();
    if (v && v !== 'MISSING') version = v;
  }
  return { found, version, exe, root };
}

export function detect({ configRoot, openchamberRoot, manifest, repo, statePath }) {
  const cfgPath = path.join(configRoot, 'opencode.json');
  const agentsDir = path.join(configRoot, 'agents');
  const skillsDir = path.join(configRoot, 'skills');
  const agents = countFiles(agentsDir, e => e.isFile() && e.name.endsWith('.md'));
  const skills = countFiles(skillsDir, e => e.isDirectory() && fs.existsSync(path.join(skillsDir, e.name, 'SKILL.md')));
  let mcpCount = 0, mcpActive = 0;
  if (fs.existsSync(cfgPath)) {
    try {
      const cfg = readJSONC(cfgPath).data || {};
      const servers = cfg.mcp?.servers || {};
      mcpCount = Object.keys(servers).length;
      mcpActive = Object.values(servers).filter(v => v?.disabled !== true).length;
    } catch {}
  }
  const existingState = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : null;
  const wagentsFound = fs.existsSync(cfgPath) && (agents >= 10 || skills >= 50) || !!existingState?.steps;

  let outdated = 0, missing = 0;
  if (wagentsFound && repo) {
    for (const item of manifest.skills) {
      if (manifest.exclusions.some(ex => item.id.startsWith(ex.replace(/\*/g, '').replace(/\/.*$/, '')))) continue;
      const installed = path.join(skillsDir, item.id, 'SKILL.md');
      const source = path.join(repo, 'opencode', 'skills', item.id, 'SKILL.md');
      if (!fs.existsSync(installed)) { missing++; continue; }
      if (fs.existsSync(source) && sha(installed) !== sha(source)) outdated++;
    }
  }
  const opencodeVersion = findVersion();
  const oc = { found: !!opencodeVersion, version: opencodeVersion };
  const chamber = findOpenChamber(openchamberRoot || path.join(process.env.USERPROFILE || '', '.config', 'openchamber'));
  const mode = !oc.found && !chamber.found && !wagentsFound ? 'fresh' : wagentsFound ? 'manage' : 'partial';
  return {
    mode,
    opencode: { found: oc.found, version: oc.version },
    openchamber: chamber,
    wagents: { found: wagentsFound, agents, skills, mcpCount, mcpActive, outdated, missing },
    config: { root: configRoot, exists: fs.existsSync(cfgPath) },
    state: { exists: !!existingState, updated: existingState?.updated || null, lastStep: Object.keys(existingState?.steps || {}).pop() || null },
    secrets: { refs: Object.keys(existingState?.secrets || {}).length },
  };
}
