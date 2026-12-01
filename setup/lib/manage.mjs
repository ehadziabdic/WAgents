// Component enable/disable state and staged, reversible toggles.
// Agents and skills toggle by a .disabled suffix (nothing is deleted).
// MCPs toggle the `disabled` flag in opencode.json.
// Extensions toggle OpenChamber's `disabledGuests` record in extensions.json.
import fs from 'node:fs';
import path from 'node:path';
import { patchJSONC, readJSONC } from './config.mjs';
import { readJSON, writeJSONAtomic } from './util.mjs';

function isAllowed(item, edition, offensiveAllowed) {
  if (item.offensive && !offensiveAllowed) return false;
  if (item.editions && !item.editions.includes(edition)) return false;
  return true;
}

function extensionRegistry(root) {
  const file = path.join(root || '', 'extensions.json');
  return { file, data: fs.existsSync(file) ? readJSON(file, {}) : {} };
}

export function readComponentState({ configRoot, openchamberRoot, manifest, edition = 'public', offensiveAllowed = false }) {
  const agentsDir = path.join(configRoot, 'agents');
  const skillsDir = path.join(configRoot, 'skills');
  const agentFiles = new Map();
  if (fs.existsSync(agentsDir)) {
    for (const name of fs.readdirSync(agentsDir)) {
      if (name.endsWith('.md')) agentFiles.set(name.slice(0, -3), { enabled: true, file: path.join(agentsDir, name) });
      else if (name.endsWith('.md.disabled')) agentFiles.set(name.slice(0, -12), { enabled: false, file: path.join(agentsDir, name) });
    }
  }
  const skillDirs = new Map();
  if (fs.existsSync(skillsDir)) {
    for (const name of fs.readdirSync(skillsDir)) {
      const disabled = name.endsWith('.disabled');
      const id = disabled ? name.slice(0, -9) : name;
      if (fs.existsSync(path.join(skillsDir, name, 'SKILL.md'))) skillDirs.set(id, { enabled: !disabled, file: path.join(skillsDir, name) });
    }
  }
  const servers = {};
  const cfgFile = path.join(configRoot, 'opencode.json');
  if (fs.existsSync(cfgFile)) {
    try { Object.assign(servers, readJSONC(cfgFile).data?.mcp?.servers || {}); } catch {}
  }
  const { data: extData } = extensionRegistry(openchamberRoot);
  const disabledGuests = extData.disabledGuests || {};
  const extIds = new Set([
    ...(manifest.extensions || []).map(e => e.id),
    ...Object.keys(extData.capabilityGrants || {}),
    ...(extData.paths || []).map(p => path.basename(String(p))),
  ]);
  return {
    agents: (manifest.agents || []).filter(a => isAllowed(a, edition, offensiveAllowed)).map(a => ({
      id: a.id, enabled: agentFiles.get(a.id)?.enabled !== false, installed: agentFiles.has(a.id),
    })),
    skills: (manifest.skills || []).filter(s => isAllowed(s, edition, offensiveAllowed)).map(s => ({
      id: s.id, enabled: skillDirs.get(s.id)?.enabled !== false, installed: skillDirs.has(s.id),
    })),
    mcps: (manifest.mcps || []).filter(m => isAllowed(m, edition, offensiveAllowed)).map(m => ({
      id: m.id, enabled: servers[m.id] ? servers[m.id].disabled !== true : false, installed: !!servers[m.id],
    })),
    extensions: [...extIds].filter(id => (manifest.extensions || []).some(e => e.id === id)).map(id => ({
      id, enabled: disabledGuests[id] !== true, installed: true,
    })),
  };
}

export function applyComponentChanges({ configRoot, openchamberRoot, changes = [], dryRun = false }) {
  const applied = [], errors = [];
  const ext = extensionRegistry(openchamberRoot);
  let extDirty = false;
  for (const change of changes) {
    const { type, id, enabled } = change;
    try {
      if (type === 'agent') {
        const dir = path.join(configRoot, 'agents');
        const active = path.join(dir, `${id}.md`);
        const disabled = path.join(dir, `${id}.md.disabled`);
        if (dryRun) { applied.push(change); continue; }
        fs.mkdirSync(dir, { recursive: true });
        const from = enabled ? disabled : active;
        const to = enabled ? active : disabled;
        if (fs.existsSync(from)) fs.renameSync(from, to);
        else if (!fs.existsSync(to)) throw new Error(`agent not installed: ${id}`);
      } else if (type === 'skill') {
        const dir = path.join(configRoot, 'skills');
        const active = path.join(dir, id);
        const disabled = path.join(dir, `${id}.disabled`);
        if (dryRun) { applied.push(change); continue; }
        fs.mkdirSync(dir, { recursive: true });
        const from = enabled ? disabled : active;
        const to = enabled ? active : disabled;
        if (fs.existsSync(from)) fs.renameSync(from, to);
        else if (!fs.existsSync(to)) throw new Error(`skill not installed: ${id}`);
      } else if (type === 'mcp') {
        if (dryRun) { applied.push(change); continue; }
        const cfgFile = path.join(configRoot, 'opencode.json');
        if (!fs.existsSync(cfgFile)) throw new Error(`config not found: ${cfgFile}`);
        patchJSONC(cfgFile, [[['mcp', 'servers', id, 'disabled'], !enabled]]);
      } else if (type === 'extension') {
        if (dryRun) { applied.push(change); continue; }
        if (!ext.data.disabledGuests) ext.data.disabledGuests = {};
        if (enabled) delete ext.data.disabledGuests[id];
        else ext.data.disabledGuests[id] = true;
        extDirty = true;
      } else throw new Error(`unknown component type: ${type}`);
      applied.push(change);
    } catch (e) { errors.push({ ...change, error: e.message }); }
  }
  if (extDirty && !dryRun) writeJSONAtomic(ext.file, ext.data);
  return { applied, errors };
}
