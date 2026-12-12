import { input, select, checkbox, confirm, password } from '@inquirer/prompts';
import { log } from './util.mjs';

let answers = {};
try { if (process.env.WAGENTS_ANSWERS) answers = JSON.parse(process.env.WAGENTS_ANSWERS); } catch {}
export function setAnswers(a = {}) { answers = a; }

async function ask(name, kind, cfg, fallback) {
  if (Object.prototype.hasOwnProperty.call(answers, name)) return answers[name];
  if (process.env.WAGENTS_NON_INTERACTIVE === '1') return fallback;
  try {
    if (kind === 'checkbox') return await checkbox({ message: cfg.message, choices: cfg.choices, default: cfg.default || [] });
    if (kind === 'confirm') return await confirm({ message: cfg.message, default: cfg.default ?? false });
    if (kind === 'password') return await password({ message: cfg.message, mask: '*' });
    if (kind === 'select') return await select({ message: cfg.message, choices: cfg.choices, default: cfg.default });
    return await input({ message: cfg.message, default: cfg.default, validate: cfg.validate });
  } catch (e) {
    // Ctrl-C / EOF must abort, never silently take defaults (consent integrity).
    if (e && e.name === 'ExitPromptError') throw e;
    log(`prompt ${name} failed: ${e.message}; using fallback`);
    return fallback;
  }
}
export const askCheckbox = (n, c, f) => ask(n, 'checkbox', c, f);
export const askConfirm = (n, c, f) => ask(n, 'confirm', c, f);
export const askPassword = (n, c, f) => ask(n, 'password', c, f);
export const askSelect = (n, c, f) => ask(n, 'select', c, f);
export const askInput = (n, c, f) => ask(n, 'input', c, f);
