import path from 'node:path';
import fs from 'node:fs';
import { parseArgs, readJSON } from './util.mjs';
import { loadState, saveState } from './state.mjs';

export function context(stepName) {
  const args = parseArgs();
  let answers = {};
  try { answers = JSON.parse(process.env.WAGENTS_ANSWERS || '{}'); } catch {}
  const repo = path.resolve(args.repo || process.env.WAGENTS_REPO || path.resolve(import.meta.dirname, '..', '..'));
  const statePath = path.resolve(args.state || path.join(process.env.LOCALAPPDATA || process.env.USERPROFILE || '', 'WAgents', 'setup-state.json'));
  const configRoot = path.resolve(args['config-root'] || args.config || process.env.USERPROFILE + '/.config/opencode');
  const edition = (answers.edition || args.edition || 'public').toLowerCase();
  const manifest = readJSON(path.join(repo, 'setup', 'manifest.json'));
  const state = loadState(statePath);
  if (!state.run_id) state.run_id = new Date().toISOString();
  const offensiveConsent = args['enable-offensive'] === true || args['enable-offensive'] === 'true' || answers['offensive.enable'] === true;
  const safeOnly = answers.safeOnly !== undefined ? !!answers.safeOnly
    : edition === 'public' ? args['safe-only'] !== false
    : args['safe-only'] === true || !offensiveConsent;
  return {
    args, step: stepName, repo, statePath, configRoot, edition, manifest, state, answers,
    dryRun: !!args['dry-run'], json: !!args.json,
    safeOnly, offensiveConsent, offensiveAllowed: edition === 'private' && offensiveConsent,
    save: () => saveState(statePath, state),
  };
}

export function isPrivate(ctx) { return ctx.edition === 'private'; }
export function allowed(ctx, item) {
  if (item.offensive && !ctx.offensiveAllowed) return false;
  if (item.editions && !item.editions.includes(ctx.edition)) return false;
  return true;
}
