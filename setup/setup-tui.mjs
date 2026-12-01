#!/usr/bin/env node
// WAgents Setup TUI: detect -> choose -> configure -> execute -> summary.
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, redact } from './lib/util.mjs';
import { detect } from './lib/detect.mjs';
import * as ui from './lib/ui.mjs';
import { satisfies } from './lib/version.mjs';
import { askInput, askCheckbox, askSelect, askPassword, askConfirm } from './lib/prompt.mjs';

const args = parseArgs();
const here = import.meta.dirname;
const repo = path.resolve(here, '..');
const manifest = JSON.parse(readFileSync(path.join(here, 'manifest.json'), 'utf8'));
const nonInteractive = args['non-interactive'] === true || process.env.WAGENTS_NON_INTERACTIVE === '1';
if (nonInteractive) process.env.WAGENTS_NON_INTERACTIVE = '1';
const dryRun = !!args['dry-run'];

const statePath = path.resolve(args.state || (dryRun
  ? path.join(mkdtempSync(path.join(os.tmpdir(), 'wagents-dry-run-')), 'state.json')
  : path.join(process.env.LOCALAPPDATA || process.env.USERPROFILE || '', 'WAgents', 'setup-state.json')));
const saved = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
let configRoot = path.resolve(args['config-root'] || saved.answers?.configRoot || path.join(process.env.USERPROFILE || '', '.config', 'opencode'));
const openchamberRoot = path.resolve(args['openchamber-root'] || path.join(process.env.USERPROFILE || '', '.config', 'openchamber'));

const env = detect({ configRoot, openchamberRoot, manifest, repo, statePath });
const versionRows = [
  `[${env.opencode.found ? 'x' : ' '}] OpenCode CLI       ${env.opencode.version || 'not found'}`,
  `[${env.openchamber.found ? 'x' : ' '}] OpenChamber        ${env.openchamber.version || 'not found'}`,
  `[${env.wagents.found ? 'x' : ' '}] WAgents             ${env.wagents.found ? `${env.wagents.agents} agents, ${env.wagents.skills} skills, ${env.wagents.mcpCount} MCPs` : 'not installed'}`,
  `[${env.config.exists ? 'x' : '~'}] Config root         ${configRoot}`,
  `[${env.state.exists ? 'x' : ' '}] Setup state         ${env.state.exists ? env.state.updated || 'present' : 'none'}`,
];
for (const missing of env.wagents.missing ? [`[!] Missing skills      ${env.wagents.missing}`] : []) versionRows.push(missing);
for (const stale of env.wagents.outdated ? [`[!] Outdated skills     ${env.wagents.outdated}`] : []) versionRows.push(stale);
for (const ext of manifest.extensions) {
  if (env.openchamber.version && !satisfies(env.openchamber.version, ext.minVersion || '0.0.0'))
    versionRows.push(`[!] ${ext.id.padEnd(20)} needs OpenChamber >= ${ext.minVersion}`);
}

ui.clear();
ui.header('WAGENTS SETUP', 'DETECT', 1, 4);
ui.panel('DETECTED ENVIRONMENT', versionRows);
process.stdout.write(`  ${env.mode === 'fresh' ? 'Clean install. Nothing to preserve.' : env.mode === 'manage' ? 'Existing WAgents install found. Choose manage or update.' : 'Partial install found. Complete or manage.'}\n\n`);

const stepsAll = [
  ['00_preflight', 'Preflight'],
  ['01_opencode_install', 'OpenCode CLI install/update'],
  ['02_openchamber_install', 'OpenChamber install check'],
  ['03_opencode_config', 'OpenCode config overlay'],
  ['04_openchamber_config', 'OpenChamber config overlay'],
  ['05_agents_skills', 'Agents and skills'],
  ['06_mcps', 'MCP choices'],
  ['07_secrets_links', 'Secrets and links'],
  ['08_offensive_gate', 'Offensive gate'],
  ['09_verify', 'Verification'],
];

async function runSteps(list, opts = {}) {
  const progress = ui.progress(list.length, opts.title || 'WAgents setup');
  const results = [];
  for (const [file, title] of list) {
    const script = path.join(here, 'steps', `${file}.mjs`);
    if (!existsSync(script)) continue;
    ui.term?.brightBlack(`  ${title}\n`);
    progress.start(title);
    const base = [script, '--state', statePath, '--config-root', configRoot, '--openchamber-root', openchamberRoot, '--edition', opts.answers.edition, '--repo', repo];
    if (opts.dryRun) base.push('--dry-run');
    if (opts.update && file.startsWith('01')) base.push('--update');
    if (opts.installExtensions && file.startsWith('04')) base.push('--install-extensions');
    if (opts.installOpenChamber && file.startsWith('02')) base.push('--install-openchamber');
    if (opts.safeOnly) base.push('--safe-only');
    if (opts.answers.edition === 'private' && opts.offensiveConsent) base.push('--enable-offensive');
    if (opts.continueOnError) base.push('--continue-on-error');
    // Only the steps that need credentials receive the full answers object.
    const needsAnswers = ['06_mcps', '07_secrets_links', '08_offensive_gate'].includes(file);
    const scoped = needsAnswers
      ? { ...process.env, WAGENTS_ANSWERS: JSON.stringify(opts.answers) }
      : { ...process.env };
    if (!needsAnswers) delete scoped.WAGENTS_ANSWERS;
    let childOut = '', childErr = '';
    const r = await new Promise((resolve) => {
      const child = spawn(process.execPath, base, { encoding: 'utf8', env: scoped });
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

async function configure(edition) {
  ui.clear();
  ui.header('WAGENTS SETUP', 'CONFIGURE', 2, 4);
  const safeOnly = await askConfirm('safeOnly', { message: 'Install non-offensive agents/skills only?', default: edition === 'public' }, edition === 'public');
  const root = await askInput('configRoot', { message: 'OpenCode config root', default: configRoot }, configRoot);
  configRoot = path.resolve(root);
  const defaults = manifest.mcps.filter(m => m.enabledByDefault).map(m => m.id);
  const picked = await askCheckbox('mcp.pick', {
    message: 'MCP servers to install (SPACE toggles, arrows move)',
    choices: manifest.mcps.map(m => ({ name: `${m.id} (${m.auth})`, value: m.id })),
    default: defaults,
  }, defaults);
  const answers = { edition, safeOnly, configRoot: path.resolve(root), 'mcp.pick': picked, 'links.new': '' };
  for (const id of picked) {
    const m = manifest.mcps.find(x => x.id === id);
    const needsKey = m.env && m.auth !== 'oauth' && m.auth !== 'local';
    const defaultMode = needsKey ? 'later' : 'enabled';
    const mode = await askSelect(`mcp.${id}.mode`, {
      message: `${id}: install mode`,
      choices: [{ name: 'Enabled now', value: 'enabled' }, { name: 'Disabled, configure later', value: 'later' }, { name: 'Enter key now', value: 'now' }],
      default: defaultMode,
    }, defaultMode);
    answers[`mcp.${id}.mode`] = mode;
    if (mode === 'now') {
      const secret = await askPassword(`mcp.${id}.secret`, { message: `${id}: ${m.env || 'credential'}` }, '');
      if (secret) answers[`mcp.${id}.secret`] = secret;
    }
  }
  let offensiveConsent = false;
  if (edition === 'private' && !safeOnly) offensiveConsent = await askConfirm('offensive.enable', { message: 'Enable offensive agents (cybersec, Unrestricted, resolver)?', default: false }, args['enable-offensive'] === true);
  answers['offensive.enable'] = offensiveConsent;
  answers['links.new'] = await askInput('links.new', { message: 'New personal link name|url|kind|note (blank = none)', default: '' }, '');
  return { answers, offensiveConsent };
}

let edition = (saved.answers?.edition || args.edition || 'public').toLowerCase();
let answers = saved.answers || { edition, configRoot };
let offensiveConsent = !!answers['offensive.enable'];
let choice = args.action || null;

ui.begin();
try {
  if (!choice) {
    const freshItems = [
      { label: 'Install WAgents (guided setup)', value: 'install' },
      { label: 'Install core tools only', value: 'core' },
      { label: 'Review plan (dry run, no writes)', value: 'review' },
      { label: 'Exit', value: 'exit' },
    ];
    const manageItems = [
      { label: 'Update everything', value: 'update' },
      { label: 'Manage components', value: 'manage' },
      { label: 'Reconfigure / install again', value: 'reconfigure' },
      { label: 'Verify installation', value: 'verify' },
      { label: 'Exit', value: 'exit' },
    ];
    const picked = await ui.menu('WHAT WOULD YOU LIKE TO DO?', env.mode === 'fresh' ? freshItems : manageItems, { grid: true });
    choice = picked?.value || 'exit';
    if (choice !== 'exit') {
      if (choice === 'reconfigure' || env.mode === 'fresh') {
        const ed = await ui.menu('EDITION', [
          { label: 'PUBLIC - safe-only, prompts for keys', value: 'public' },
          { label: 'PRIVATE - owner machine, restore keys', value: 'private' },
        ]);
        edition = ed?.value || edition;
        ui.end();
        const cfg = await configure(edition);
        answers = cfg.answers;
        offensiveConsent = cfg.offensiveConsent;
        ui.begin();
      }
    }
  }
} finally { ui.end(); }

if (choice === 'manage' && !nonInteractive) {
  ui.begin();
  const picked = await ui.menu('MANAGE COMPONENTS', [
    { label: 'Agents and skills', value: 'agents' },
    { label: 'MCPs and secrets', value: 'mcps' },
    { label: 'Config overlays', value: 'config' },
    { label: 'OpenChamber extensions', value: 'extensions' },
    { label: 'Verify installation', value: 'verify' },
    { label: 'Back', value: 'back' },
  ]);
  choice = picked?.value || 'back';
  ui.end();
}

answers.edition = edition;
answers.configRoot = configRoot;
try {
  const s = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
  s.answers = answers; s.updated = new Date().toISOString();
  if (!dryRun) { /* state is written by steps; keep answers in memory */ }
} catch {}

const common = { answers, dryRun, safeOnly: answers.safeOnly !== false, offensiveConsent, continueOnError: !!args['continue-on-error'], installExtensions: !!args['install-extensions'], installOpenChamber: !!args['install-openchamber'] };
const byName = Object.fromEntries(stepsAll);
let list = stepsAll;
let opts = { ...common };
if (choice === 'exit') { process.stdout.write('Nothing changed. Bye.\n'); process.exit(0); }
else if (choice === 'review') { opts = { ...common, dryRun: true }; }
else if (choice === 'core') { list = stepsAll.filter(([f]) => /^(00|01|02|09)/.test(f)); }
else if (choice === 'update') { opts = { ...common, update: true }; }
else if (choice === 'verify') { list = stepsAll.filter(([f]) => f.startsWith('09')); }
else if (choice === 'agents') { list = ['03_opencode_config', '05_agents_skills', '09_verify'].map(f => [f, byName[f]]); }
else if (choice === 'mcps') { list = ['06_mcps', '07_secrets_links', '09_verify'].map(f => [f, byName[f]]); }
else if (choice === 'config') { list = ['03_opencode_config', '04_openchamber_config', '09_verify'].map(f => [f, byName[f]]); }
else if (choice === 'extensions') { list = ['04_openchamber_config', '09_verify'].map(f => [f, byName[f]]); opts = { ...common, installExtensions: true }; }
else if (choice === 'back') { process.stdout.write('No changes. Bye.\n'); process.exit(0); }

await runSteps(list, opts);
