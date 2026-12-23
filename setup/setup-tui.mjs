#!/usr/bin/env node
// WAgents Setup TUI: detect -> main menu -> configure -> execute -> summary -> back to menu.
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, redact } from './lib/util.mjs';
import { detect } from './lib/detect.mjs';
import { readJSONC } from './lib/config.mjs';
import { readComponentState, applyComponentChanges } from './lib/manage.mjs';
import { loadState, saveState } from './lib/state.mjs';
import * as ui from './lib/ui.mjs';
import { satisfies } from './lib/version.mjs';
import { askInput, askCheckbox, askSelect, askPassword, askConfirm } from './lib/prompt.mjs';

const args = parseArgs();
const here = import.meta.dirname;
const repo = path.resolve(here, '..');
const manifest = JSON.parse(readFileSync(path.join(here, 'manifest.json'), 'utf8'));
const edition = String(manifest.edition || 'public').toLowerCase();
const isPrivate = edition === 'private';
const nonInteractive = args['non-interactive'] === true || process.env.WAGENTS_NON_INTERACTIVE === '1';
if (nonInteractive) process.env.WAGENTS_NON_INTERACTIVE = '1';
const dryRun = !!args['dry-run'];
const force = args.force === true || args.force === 'true' || args.force === '1';

if (args.edition && String(args.edition).toLowerCase() !== edition) {
  process.stderr.write(`This setup is the ${edition} edition; --edition ${args.edition} is not supported here.\n`);
  process.exit(2);
}

const statePath = path.resolve(args.state || (dryRun
  ? path.join(mkdtempSync(path.join(os.tmpdir(), 'wagents-dry-run-')), 'state.json')
  : path.join(process.env.LOCALAPPDATA || process.env.USERPROFILE || '', 'WAgents', 'setup-state.json')));
let saved = {};
try { saved = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {}; } catch { saved = {}; }
let configRoot = path.resolve(args['config-root'] || saved.answers?.configRoot || path.join(process.env.USERPROFILE || '', '.config', 'opencode'));
const openchamberRoot = path.resolve(args['openchamber-root'] || path.join(process.env.USERPROFILE || '', '.config', 'openchamber'));

const stepsAll = [
  ['00_preflight', 'Preflight'],
  ['01_opencode_install', 'OpenCode CLI install/update'],
  ['02_openchamber_install', 'OpenChamber install check'],
  ['03_opencode_config', 'OpenCode config overlay'],
  ['04_openchamber_config', 'OpenChamber config overlay'],
  ['05_agents_skills', 'Agents and skills'],
  ...(existsSync(path.join(here, 'steps', '10_private_import.mjs')) ? [['10_private_import', 'Private credentials import']] : []),
  ['06_mcps', 'MCP choices'],
  ['07_secrets_links', 'Secrets and links'],
  ['08_offensive_gate', 'Offensive gate'],
  ['09_verify', 'Verification'],
];
const stepTitle = new Map(stepsAll);
const pickSteps = (ids) => ids.filter(id => stepTitle.has(id)).map(id => [id, stepTitle.get(id)]);

function shortPath(p) {
  const home = process.env.USERPROFILE || '';
  let s = String(p || '');
  if (home && s.toLowerCase().startsWith(home.toLowerCase())) s = '~' + s.slice(home.length);
  if (s.length > 48) s = '…' + s.slice(-47);
  return s;
}

function liveMcpState() {
  const cfgPath = path.join(configRoot, 'opencode.json');
  if (!existsSync(cfgPath)) return {};
  try {
    const servers = readJSONC(cfgPath).data?.mcp?.servers || {};
    return Object.fromEntries(Object.entries(servers).map(([id, s]) => [id, s?.disabled === true]));
  } catch { return {}; }
}

function defaultAnswers() {
  const defaults = manifest.mcps.filter(m => (isPrivate || !m.offensive) && m.enabledByDefault).map(m => m.id);
  const live = liveMcpState();
  const configured = manifest.mcps.filter(m => Object.prototype.hasOwnProperty.call(live, m.id)).map(m => m.id);
  const picked = isPrivate ? manifest.mcps.map(m => m.id) : (configured.filter(id => !manifest.mcps.find(m => m.id === id)?.offensive).length ? configured.filter(id => !manifest.mcps.find(m => m.id === id)?.offensive) : defaults);
  const out = { edition, safeOnly: !isPrivate, configRoot, 'mcp.pick': picked, 'links.new': '', 'offensive.enable': isPrivate };
  for (const id of picked) {
    const m = manifest.mcps.find(x => x.id === id);
    const needsKey = m?.env && m.auth !== 'oauth' && m.auth !== 'local';
    const known = Object.prototype.hasOwnProperty.call(live, id);
    out[`mcp.${id}.mode`] = known
      ? (live[id] ? 'later' : 'enabled')
      : (isPrivate ? (m.enabledByDefault ? 'enabled' : 'later') : (!needsKey ? 'enabled' : 'later'));
  }
  return out;
}

function mergeSaved(base) {
  const s = saved.answers || {};
  const out = { ...base, ...s, edition, configRoot };
  out.safeOnly = isPrivate
    ? (s.safeOnly !== undefined ? !!s.safeOnly : base.safeOnly)
    : true;
  out['offensive.enable'] = isPrivate ? (out.safeOnly ? false : (s['offensive.enable'] !== undefined ? !!s['offensive.enable'] : true)) : false;
  if (!Array.isArray(out['mcp.pick'])) out['mcp.pick'] = base['mcp.pick'];
  out['mcp.pick'] = out['mcp.pick'].filter(id => manifest.mcps.some(m => m.id === id) && (isPrivate || !manifest.mcps.find(m => m.id === id)?.offensive));
  if (!out['mcp.pick'].length) out['mcp.pick'] = base['mcp.pick'];
  for (const id of out['mcp.pick']) {
    if (!out[`mcp.${id}.mode`]) {
      const m = manifest.mcps.find(x => x.id === id);
      const needsKey = m?.env && m.auth !== 'oauth' && m.auth !== 'local';
      out[`mcp.${id}.mode`] = isPrivate ? (m.enabledByDefault ? 'enabled' : 'later') : (!needsKey ? 'enabled' : 'later');
    }
  }
  return out;
}

let answers = mergeSaved(defaultAnswers());
if (isPrivate && args['enable-offensive'] === true) { answers['offensive.enable'] = true; answers.safeOnly = false; }
if (isPrivate && args['safe-only'] === true) {
  answers.safeOnly = true;
  answers['offensive.enable'] = false;
}
let quitRequested = false;
let announcedPrivate = false;

function refreshDetect() {
  return detect({ configRoot, openchamberRoot, manifest, repo, statePath });
}

function envRow(mark, label, value) {
  return `[${mark}] ${String(label).padEnd(19)} ${value}`;
}

function versionRows(env) {
  const oc = env.opencode;
  const chamber = env.openchamber;
  const chamberText = chamber.found
    ? `${chamber.version || 'installed (version unknown)'}${chamber.running ? ' · running' : ''}`
    : 'not found';
  const rows = [
    envRow(oc.found ? 'x' : ' ', 'OpenCode CLI', oc.version || 'not found'),
    envRow(chamber.found ? 'x' : ' ', 'OpenChamber', chamberText),
    envRow(env.wagents.found ? 'x' : ' ', 'WAgents', env.wagents.found ? `${env.wagents.agents} agents, ${env.wagents.skills} skills, ${env.wagents.mcpCount} MCPs` : 'not installed'),
    envRow(env.config.exists ? 'x' : '~', 'Config root', shortPath(configRoot)),
    envRow(env.state.exists ? 'x' : ' ', 'Setup state', env.state.exists ? env.state.updated || 'present' : 'none'),
  ];
  if (env.wagents.missing) rows.push(`[!] Missing skills      ${env.wagents.missing}`);
  if (env.wagents.outdated) rows.push(`[!] Outdated skills     ${env.wagents.outdated}`);
  for (const ext of manifest.extensions) {
    if (env.openchamber.version && !satisfies(env.openchamber.version, ext.minVersion || '0.0.0')) {
      rows.push(`[!] ${ext.id.padEnd(20)} needs OpenChamber >= ${ext.minVersion}`);
    }
  }
  if (isPrivate) rows.push('[i] Private import      credentials and local config restored automatically');
  return rows;
}

function renderDetect(env) {
  ui.clear();
  ui.header('WAGENTS SETUP', 'DETECT', 1, 4);
  ui.panel('DETECTED ENVIRONMENT', versionRows(env));
  const line = env.mode === 'fresh'
    ? 'Clean install. Nothing to preserve.'
    : env.mode === 'manage'
      ? 'Existing WAgents install found. Manage or update it.'
      : 'Partial install found. Complete it or manage components.';
  ui.note(line);
  if (isPrivate && !announcedPrivate) {
    ui.note('PRIVATE edition: credentials and config are imported automatically.');
    announcedPrivate = true;
  }
  process.stdout.write('\n');
}

function menuItemsFor(mode) {
  const quit = { label: 'Quit', value: 'exit', key: 'q' };
  if (mode === 'fresh') {
    return [
      { label: 'Install WAgents (guided setup)', value: 'install', key: 'i' },
      { label: 'Install core tools only', value: 'core', key: 'c' },
      { label: 'Review plan (dry run, no writes)', value: 'review', key: 'r' },
      quit,
    ];
  }
  if (mode === 'partial') {
    return [
      { label: 'Complete setup', value: 'reconfigure', key: 'c' },
      { label: 'Manage components', value: 'manage', key: 'm' },
      { label: 'Verify installation', value: 'verify', key: 'v' },
      quit,
    ];
  }
  return [
    { label: 'Update everything', value: 'update', key: 'u' },
    { label: 'Manage components', value: 'manage', key: 'm' },
    { label: 'Reconfigure / install again', value: 'reconfigure', key: 'r' },
    { label: 'Verify installation', value: 'verify', key: 'v' },
    quit,
  ];
}

const manageItems = [
  { label: 'Toggle agents', value: 'toggleAgents', key: 'a' },
  { label: 'Toggle skills', value: 'toggleSkills', key: 's' },
  { label: 'Toggle MCP servers', value: 'toggleMcps', key: 'm' },
  { label: 'Toggle extensions', value: 'toggleExtensions', key: 'e' },
  { label: 'Review staged changes', value: 'reviewChanges', key: 'r' },
  { label: 'Verify installation', value: 'verify', key: 'v' },
  { label: 'Back', value: 'back', key: 'b' },
];

const toggleTypes = {
  toggleAgents: { type: 'agents', title: 'AGENTS' },
  toggleSkills: { type: 'skills', title: 'SKILLS' },
  toggleMcps: { type: 'mcps', title: 'MCP SERVERS' },
  toggleExtensions: { type: 'extensions', title: 'EXTENSIONS' },
};
let pendingChanges = [];

function queueToggle(type, id, currentEnabled) {
  const singular = { agents: 'agent', skills: 'skill', mcps: 'mcp', extensions: 'extension' }[type];
  const inverse = pendingChanges.findIndex(c => c.type === singular && c.id === id);
  if (inverse >= 0) { pendingChanges.splice(inverse, 1); return; }
  pendingChanges.push({ type: singular, id, enabled: !currentEnabled });
}

async function pickMenu(title, items, opts = {}) {
  ui.begin();
  try { return await ui.menu(title, items, opts); }
  finally { ui.end(); }
}

async function configure() {
  ui.clear();
  ui.header('WAGENTS SETUP', 'CONFIGURE', 2, 4);
  if (isPrivate) {
    ui.note('PRIVATE edition: credentials and config are imported automatically. No prompts.');
    return answers;
  }
  const root = await askInput('configRoot', { message: 'OpenCode config root', default: configRoot }, configRoot);
  configRoot = path.resolve(root);
  const defaults = (answers['mcp.pick'] || manifest.mcps.filter(m => (isPrivate || !m.offensive) && m.enabledByDefault).map(m => m.id))
    .filter(id => manifest.mcps.some(m => m.id === id));
  if (!isPrivate) {
    ui.note('WARNING: allow-all permissions let agents run commands without prompts. Secret-file denies are still added on top.');
    answers = { ...answers, allowAllConsent: await askConfirm('allowAllConsent', { message: 'Apply allow-all permissions?', default: false }, false) };
  }
  const picked = await askCheckbox('mcp.pick', {
    message: 'MCP servers to install (SPACE toggles, arrows move)',
    choices: manifest.mcps.filter(m => isPrivate || !m.offensive).map(m => ({ name: `${m.id} (${m.auth})`, value: m.id })),
    default: defaults,
  }, defaults);
  const next = { ...answers, edition, safeOnly: true, configRoot, 'mcp.pick': picked, 'offensive.enable': isPrivate };
  for (const id of picked) {
    const m = manifest.mcps.find(x => x.id === id);
    if (!m) continue;
    const needsKey = m.env && m.auth !== 'oauth' && m.auth !== 'local';
    const fallback = needsKey ? 'later' : 'enabled';
    const current = next[`mcp.${id}.mode`] || fallback;
    const mode = await askSelect(`mcp.${id}.mode`, {
      message: `${id}: install mode`,
      choices: [
        { name: 'Enabled now', value: 'enabled' },
        { name: 'Disabled, configure later', value: 'later' },
        { name: 'Enter key now (stored encrypted)', value: 'now' },
      ],
      default: current,
    }, current);
    next[`mcp.${id}.mode`] = mode;
    if (mode === 'now') {
      const secret = await askPassword(`mcp.${id}.secret`, { message: `${id}: ${m.env || 'credential'}` }, '');
      if (secret) next[`mcp.${id}.secret`] = secret;
    } else {
      delete next[`mcp.${id}.secret`];
    }
  }
  for (const m of manifest.mcps) {
    if (!picked.includes(m.id)) {
      delete next[`mcp.${m.id}.mode`];
      delete next[`mcp.${m.id}.secret`];
    }
  }
  next['links.new'] = await askInput('links.new', {
    message: 'New personal link name|url|kind|note (blank = none)',
    default: next['links.new'] || '',
  }, next['links.new'] || '');
  answers = next;
  return answers;
}

function answersForStep(file, opts) {
  if (file === '03_opencode_config') return { edition: opts.answers.edition, allowAllConsent: opts.answers.allowAllConsent };
  if (file === '09_verify') return { edition: opts.answers.edition, allowAllConsent: opts.answers.allowAllConsent, 'offensive.enable': opts.answers['offensive.enable'], safeOnly: opts.answers.safeOnly };
  if (file === '06_mcps') return opts.answers;
  if (file === '07_secrets_links') {
    return { edition: opts.answers.edition, configRoot: opts.answers.configRoot, 'links.new': opts.answers['links.new'] || '' };
  }
  if (file === '08_offensive_gate') {
    return { edition: opts.answers.edition, safeOnly: !!opts.answers.safeOnly, 'offensive.enable': !!opts.answers['offensive.enable'] };
  }
  return null;
}

// Persist answers into the state file before any step spawns, so children
// loading that state see ctx.state.answers (stable source for step 09 mode
// recompute). Called after configure() completes and, for private (configure
// returns default-derived answers untouched), with whatever answers exist at
// run start. Plaintext *.secret answer values are stripped: step 06 receives
// them via the WAGENTS_ANSWERS env, never via the state file on disk.
function persistAnswers(effectiveAnswers) {
  try {
    const st = loadState(statePath);
    const safe = {};
    for (const [k, v] of Object.entries(effectiveAnswers || answers)) {
      if (k === 'secret' || k.endsWith('.secret')) continue;
      safe[k] = v;
    }
    st.answers = safe;
    saveState(statePath, st);
    saved = st;
  } catch {}
}

async function runSteps(list, opts = {}) {
  ui.clear();
  ui.header('WAGENTS SETUP', 'EXECUTE', 3, 4);
  const progress = ui.progress(list.length, opts.title || 'WAgents setup');
  const results = [];
  for (const [file, title] of list) {
    const script = path.join(here, 'steps', `${file}.mjs`);
    if (!existsSync(script)) continue;
    progress.start(title);
    const base = [script, '--state', statePath, '--config-root', configRoot, '--openchamber-root', openchamberRoot, '--edition', opts.answers.edition, '--repo', repo];
    if (opts.dryRun) base.push('--dry-run');
    if (opts.update && file.startsWith('01')) base.push('--update');
    if (opts.force && file.startsWith('03')) base.push('--force');
    if (opts.installExtensions && file.startsWith('04')) base.push('--install-extensions');
    if (opts.installOpenChamber && file.startsWith('02')) base.push('--install-openchamber');
    if (args['skip-cli']) base.push('--skip-cli');
    if (opts.safeOnly) base.push('--safe-only');
    if (opts.answers.edition === 'private' && opts.offensiveConsent) base.push('--enable-offensive');
    if (opts.continueOnError) base.push('--continue-on-error');

    const childEnv = { ...process.env };
    delete childEnv.WAGENTS_ANSWERS;
    const scopedAnswers = answersForStep(file, opts);
    if (scopedAnswers) childEnv.WAGENTS_ANSWERS = JSON.stringify(scopedAnswers);

    let childOut = '', childErr = '';
    const r = await new Promise((resolve) => {
      const child = spawn(process.execPath, base, { encoding: 'utf8', env: childEnv });
      child.stdout.on('data', d => { childOut += d.toString(); });
      child.stderr.on('data', d => { childErr += d.toString(); });
      child.on('close', code => resolve({ code }));
      child.on('error', e => resolve({ code: 1, error: e.message }));
    });
    let parsed = null;
    const lastLine = redact(childOut.trim().split('\n').pop() || '');
    try { parsed = JSON.parse(lastLine); } catch {}
    if (!parsed) process.stderr.write(`DEBUG ${file} exit=${r.code} stdout_tail=${lastLine.slice(-180)} stderr_tail=${redact(childErr).slice(-180)}\n`);
    const status = parsed?.status || (r.code === 0 ? 'done' : 'failed');
    results.push({ step: file, title, status, details: parsed?.details, error: status === 'failed' ? redact(childErr).split('\n').slice(-3).join(' ') : null });
    progress.done(title);
    if (status === 'failed' && !opts.continueOnError) break;
  }
  progress.stop();
  ui.summary(results, statePath);
  return results;
}

async function runAction(action, opts = {}) {
  let list = stepsAll;
  const extra = { ...opts };
  if (action === 'install' || action === 'reconfigure') {
    await configure();
    list = stepsAll;
  } else if (action === 'core') {
    list = pickSteps(['00_preflight', '01_opencode_install', '02_openchamber_install', '09_verify']);
  } else if (action === 'review') {
    extra.dryRun = true;
    list = stepsAll;
  } else if (action === 'update') {
    extra.update = true;
    list = stepsAll;
  } else if (action === 'verify') {
    list = pickSteps(['09_verify']);
  } else if (action === 'agents') {
    list = pickSteps(['03_opencode_config', '05_agents_skills', '09_verify']);
  } else if (action === 'mcps') {
    list = pickSteps([...(isPrivate ? ['10_private_import'] : []), '06_mcps', '07_secrets_links', '09_verify']);
  } else if (action === 'config') {
    list = pickSteps(['03_opencode_config', '04_openchamber_config', '09_verify']);
  } else if (action === 'extensions') {
    extra.installExtensions = true;
    list = pickSteps(['04_openchamber_config', '09_verify']);
  } else if (action === 'exit') {
    return;
  } else {
    ui.note(`Unknown action: ${action}`);
    return;
  }

  const runOpts = {
    answers: { ...answers, edition, configRoot, safeOnly: !!answers.safeOnly },
    dryRun: dryRun || !!extra.dryRun,
    safeOnly: !!answers.safeOnly,
    offensiveConsent: isPrivate && !!answers['offensive.enable'],
    continueOnError: !!args['continue-on-error'],
    force: !!force,
    installExtensions: !!extra.installExtensions || !!args['install-extensions'],
    installOpenChamber: !!args['install-openchamber'],
    update: !!extra.update,
  };
  persistAnswers(runOpts.answers);
  const results = await runSteps(list, runOpts);
  if (ui.interactive && opts.pause !== null) {
    const key = await ui.pause(opts.pause || 'Press Enter to return to the main menu   (q quits)');
    if (key === 'q' || key === 'Q' || key === 'CTRL_C') quitRequested = true;
  }
  return results;
}

function toggleItems(type) {
  const state = readComponentState({ configRoot, openchamberRoot, manifest, edition, offensiveAllowed: !!answers['offensive.enable'] });
  return state[type].map(item => {
    const staged = pendingChanges.find(c => c.type === ({ agents: 'agent', skills: 'skill', mcps: 'mcp', extensions: 'extension' })[type] && c.id === item.id);
    const mark = staged ? (staged.enabled ? 'ON ' : 'OFF') : (item.enabled ? 'on ' : 'off');
    return {
      label: `[${mark}] ${item.id}${staged ? '  (staged)' : ''}`,
      value: item.id,
      enabled: item.enabled,
    };
  });
}

async function toggleLoop(config) {
  const { type, title } = config;
  while (!quitRequested) {
    ui.clear();
    ui.header('WAGENTS SETUP', title, 2, 4);
    ui.note(`${pendingChanges.length} staged change(s). Enter or SPACE flips an item; staged changes apply together from Review.`);
    ui.panel('CURRENT STATE', toggleItems(type).map(i => i.label));
    const picked = await pickMenu(title, toggleItems(type), {
      hint: '↑↓/jk move   Enter/SPACE flip   1-9 jump   Esc back   q quit',
      spaceSelects: true,
    });
    if (!picked) continue;
    if (picked.canceled) {
      if (picked.key === 'q' || picked.key === 'ctrlc') quitRequested = true;
      return;
    }
    const item = toggleItems(type).find(i => i.value === picked.value);
    if (item) queueToggle(type, item.value, item.enabled);
  }
}

async function reviewChanges() {
  while (!quitRequested) {
    ui.clear();
    ui.header('WAGENTS SETUP', 'STAGED CHANGES', 2, 4);
    ui.panel('PENDING', pendingChanges.length
      ? pendingChanges.map(c => `${c.type.padEnd(10)} ${c.id.padEnd(28)} -> ${c.enabled ? 'enabled' : 'disabled'}`)
      : ['(none)']);
    const picked = await pickMenu('APPLY CHANGES?', [
      { label: 'Apply staged changes', value: 'apply', key: 'a' },
      { label: 'Discard staged changes', value: 'discard', key: 'd' },
      { label: 'Back', value: 'back', key: 'b' },
    ], { hint: '↑↓/jk move   Enter run   Esc back   q quit' });
    if (!picked) continue;
    if (picked.canceled) {
      if (picked.key === 'q' || picked.key === 'ctrlc') quitRequested = true;
      return;
    }
    if (picked.value === 'back') return;
    if (picked.value === 'discard') { pendingChanges = []; ui.note('Staged changes discarded.'); return; }
    const result = applyComponentChanges({ configRoot, openchamberRoot, changes: pendingChanges, dryRun: dryRun || false });
    const rows = result.applied.map(c => ({ step: `${c.type}:${c.id}`, status: 'done' }));
    for (const e of result.errors) rows.push({ step: `${e.type}:${e.id}`, status: 'failed', error: e.error });
    ui.summary(rows, statePath);
    if (!result.errors.length) pendingChanges = [];
    if (ui.interactive) {
      const key = await ui.pause('Press Enter to return to the manage menu   (q quits)');
      if (key === 'q' || key === 'Q' || key === 'CTRL_C') quitRequested = true;
    }
    return;
  }
}

async function manageLoop() {
  while (!quitRequested) {
    const env = refreshDetect();
    ui.clear();
    ui.header('WAGENTS SETUP', 'MANAGE', 2, 4);
    ui.panel('CURRENT COMPONENTS', [
      `Agents       ${env.wagents.agents}`,
      `Skills       ${env.wagents.skills}`,
      `MCP servers  ${env.wagents.mcpCount} configured, ${env.wagents.mcpActive} active`,
      `Extensions   ${readComponentState({ configRoot, openchamberRoot, manifest, edition, offensiveAllowed: !!answers['offensive.enable'] }).extensions.length} registered`,
      `Config root  ${shortPath(configRoot)}`,
      `Staged       ${pendingChanges.length} change(s)`,
    ]);
    const picked = await pickMenu('MANAGE COMPONENTS', manageItems, {
      hint: '↑↓/jk move   Enter run   1-7 jump   Esc back   q quit',
    });
    if (!picked) continue;
    if (picked.canceled) {
      if (picked.key === 'q' || picked.key === 'ctrlc') quitRequested = true;
      return;
    }
    if (picked.value === 'back') return;
    if (toggleTypes[picked.value]) { await toggleLoop(toggleTypes[picked.value]); continue; }
    if (picked.value === 'reviewChanges') { await reviewChanges(); continue; }
    await runAction(picked.value, { pause: 'Press Enter to return to the manage menu   (q quits)' });
  }
}

async function main() {
  if (args.action) {
    const action = String(args.action);
    if (action === 'manage') {
      if (!ui.interactive) {
        process.stderr.write('--action manage needs an interactive terminal; use --action agents|mcps|config|extensions.\n');
        ui.quit(2);
        return;
      }
      await manageLoop();
    } else if (['install', 'core', 'review', 'update', 'verify', 'agents', 'mcps', 'config', 'extensions', 'exit'].includes(action)) {
      if (action === 'exit') {
        process.stdout.write('Nothing changed. Bye.\n');
        ui.quit(0);
        return;
      }
      const results = await runAction(action, { pause: null });
      const failed = (results || []).some(r => r.status === 'failed');
      process.stdout.write(quitRequested ? 'Bye.\n' : failed ? 'Finished with failures.\n' : 'Done.\n');
      ui.quit(failed ? 1 : 0);
      return;
    } else {
      process.stderr.write(`Unknown action: ${action}\n`);
      ui.quit(2);
      return;
    }
    process.stdout.write(quitRequested ? 'Bye.\n' : 'Done.\n');
    ui.quit(0);
    return;
  }

  if (nonInteractive || !ui.interactive) {
    process.stderr.write('No interactive terminal. Use --action review|install|update|verify|manage|... to run non-interactively.\n');
    ui.quit(2);
    return;
  }

  while (!quitRequested) {
    const env = refreshDetect();
    renderDetect(env);
    const picked = await pickMenu('WHAT WOULD YOU LIKE TO DO?', menuItemsFor(env.mode), {
      hint: '↑↓/jk move   Enter select   1-5 jump   Esc stays   q quit',
    });
    if (!picked) continue;
    if (picked.canceled) {
      if (picked.key === 'q' || picked.key === 'ctrlc') break;
      continue; // Esc at the root is a no-op, never a hidden prompt.
    }
    if (picked.value === 'exit') break;
    if (picked.value === 'manage') {
      await manageLoop();
      continue;
    }
    await runAction(picked.value);
  }
  process.stdout.write('Bye.\n');
  ui.quit(0);
}

process.on('SIGINT', () => {
  try { ui.end(); } catch {}
  ui.quit(130);
});

main().catch((e) => {
  process.stderr.write(String(e?.stack || e) + '\n');
  ui.quit(1);
});
