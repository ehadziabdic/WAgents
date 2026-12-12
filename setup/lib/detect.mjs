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

function psQuote(value) {
  return "'" + String(value || '').replace(/'/g, "''") + "'";
}

// Electron-builder writes DisplayName as "<product> <version>" and often
// leaves InstallLocation empty, so query every uninstall hive with a prefix
// match and fall back to the executable's FileVersion (which keeps prerelease
// tags, unlike ProductVersion).
export function findOpenChamber(root) {
  const local = process.env.LOCALAPPDATA || '';
  const pf = process.env.PROGRAMFILES || '';
  const pf86 = process.env['PROGRAMFILES(X86)'] || '';
  const candidates = [
    path.join(local, 'Programs', '@openchamberelectron', 'OpenChamber.exe'),
    path.join(local, 'Programs', 'openchamber', 'OpenChamber.exe'),
    path.join(local, 'Programs', 'OpenChamber', 'OpenChamber.exe'),
    path.join(pf, 'OpenChamber', 'OpenChamber.exe'),
    path.join(pf86, 'OpenChamber', 'OpenChamber.exe'),
  ].filter(Boolean);
  let exe = candidates.find(p => fs.existsSync(p)) || null;
  const configExists = !!root && fs.existsSync(root);
  let running = false;
  let version = null;
  let installLocation = null;
  let iconPath = null;
  let uninstallString = null;

  // Fast path: exe already located on disk -> version from FileVersion only;
  // the 4-hive uninstall scan (~0.7s) runs only for custom-install discovery.
  const script = [
    '$out = @()',
    '$p = Get-Process OpenChamber -ErrorAction SilentlyContinue | Select-Object -First 1',
    "if ($p) { $out += 'running=1' }",
  ];
  if (!exe) script.push(
    "$roots = @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall','HKCU:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall','HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall')",
    'foreach ($r in $roots) {',
    "  $items = Get-ItemProperty ($r + '\\*') -ErrorAction SilentlyContinue",
    '  foreach ($i in $items) {',
    "    if ($i.DisplayName -like 'OpenChamber*' -or $i.Publisher -eq 'OpenChamber') {",
    "      if ($i.DisplayVersion) { $out += ('version=' + $i.DisplayVersion) }",
    "      if ($i.InstallLocation) { $out += ('location=' + $i.InstallLocation) }",
    "      if ($i.DisplayIcon) { $out += ('icon=' + $i.DisplayIcon) }",
    "      if ($i.UninstallString) { $out += ('uninstall=' + $i.UninstallString) }",
    '    }',
    '  }',
    '}',
  );
  script.push(
    `$exe = ${psQuote(exe || '')}`,
    "if ($exe -and (Test-Path -LiteralPath $exe)) { $v = (Get-Item -LiteralPath $exe).VersionInfo.FileVersion; if ($v) { $out += ('fileversion=' + $v) } }",
    '$out -join "`n"',
  );
  const r = runPS(script.join('\n'), {});
  for (const raw of String(r.stdout || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (line === 'running=1') running = true;
    else if (line.startsWith('version=')) version = line.slice(8).trim() || version;
    else if (line.startsWith('location=')) installLocation = line.slice(9).trim() || installLocation;
    else if (line.startsWith('icon=')) iconPath = line.slice(5).trim() || iconPath;
    else if (line.startsWith('uninstall=')) uninstallString = line.slice(10).trim() || uninstallString;
    else if (line.startsWith('fileversion=') && !version) version = line.slice(12).trim() || version;
  }

  // Custom installs: derive the directory from DisplayIcon or UninstallString.
  const exeFrom = (value) => {
    if (!value) return null;
    let s = String(value).trim().replace(/^"|"$/g, '');
    s = s.replace(/,\s*\d+$/, ''); // icon index
    if (!/\.exe$/i.test(s)) return null;
    return s;
  };
  if (!exe) {
    const fromIcon = iconPath ? path.join(path.dirname(iconPath.replace(/,\s*\d+$/, '')), 'OpenChamber.exe') : null;
    const fromUninstall = exeFrom(uninstallString);
    for (const candidate of [fromIcon, fromUninstall]) {
      if (candidate && fs.existsSync(candidate)) { exe = candidate; break; }
    }
  }
  if (!exe && installLocation) {
    const candidate = path.join(installLocation, 'OpenChamber.exe');
    if (fs.existsSync(candidate)) exe = candidate;
  }
  const found = !!(exe || configExists || running || version);
  return { found, version, exe, root, running, installLocation: installLocation || (exe ? path.dirname(exe) : null) };
}

export function detect({ configRoot, openchamberRoot, manifest, repo, statePath }) {
  const cfgPath = path.join(configRoot, 'opencode.json');
  const agentsDir = path.join(configRoot, 'agents');
  const skillsDir = path.join(configRoot, 'skills');
  const agents = countFiles(agentsDir, e => e.isFile() && e.name.endsWith('.md'));
  const skills = countFiles(skillsDir, e => e.isDirectory() && !e.name.endsWith('.disabled') && fs.existsSync(path.join(skillsDir, e.name, 'SKILL.md')));
  const agentsDisabled = countFiles(agentsDir, e => e.isFile() && e.name.endsWith('.md.disabled'));
  const skillsDisabled = countFiles(skillsDir, e => e.isDirectory() && e.name.endsWith('.disabled') && fs.existsSync(path.join(skillsDir, e.name, 'SKILL.md')));
  let mcpCount = 0, mcpActive = 0;
  if (fs.existsSync(cfgPath)) {
    try {
      const cfg = readJSONC(cfgPath).data || {};
      const servers = cfg.mcp?.servers || {};
      mcpCount = Object.keys(servers).length;
      mcpActive = Object.values(servers).filter(v => v?.disabled !== true).length;
    } catch {}
  }
  let existingState = null;
  try { existingState = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : null; } catch { existingState = null; }
  const wagentsFound = fs.existsSync(cfgPath) && (agents >= 10 || skills >= 50) || !!existingState?.steps;

  let outdated = 0, missing = 0;
  if (wagentsFound && repo) {
    for (const item of manifest.skills) {
      if (manifest.exclusions.some(ex => item.id.startsWith(ex.replace(/\*/g, '').replace(/\/.*$/, '')))) continue;
      const installed = path.join(skillsDir, item.id, 'SKILL.md');
      const disabled = path.join(skillsDir, `${item.id}.disabled`, 'SKILL.md');
      const source = path.join(repo, 'opencode', 'skills', item.id, 'SKILL.md');
      if (!fs.existsSync(installed) && !fs.existsSync(disabled)) { missing++; continue; }
      if (fs.existsSync(source) && fs.existsSync(installed) && sha(installed) !== sha(source)) outdated++;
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
    wagents: { found: wagentsFound, agents, skills, agentsDisabled, skillsDisabled, mcpCount, mcpActive, outdated, missing },
    config: { root: configRoot, exists: fs.existsSync(cfgPath) },
    state: { exists: !!existingState, updated: existingState?.updated || null, lastStep: Object.keys(existingState?.steps || {}).pop() || null },
    secrets: { refs: Object.keys(existingState?.secrets || {}).length },
  };
}
