import { input, select, checkbox, confirm, password } from '@inquirer/prompts';
import { log } from './util.mjs';

let answers = {};
try { if (process.env.WAGENTS_ANSWERS) answers = JSON.parse(process.env.WAGENTS_ANSWERS); } catch {}
export function setAnswers(a = {}) { answers = a; }

async function ask(name, kind, cfg, fallback) {
  if (Object.prototype.hasOwnProperty.call(answers, name)) return answers[name];
  if (process.env.WAGENTS_NON_INTERACTIVE === '1') return fallback;
  if (!process.stdin.isTTY) {
    log(`prompt ${name}: stdin is not a TTY, using fallback (run setup from an interactive terminal to answer prompts)`);
    return fallback;
  }
  let timer;
  try {
    let pending;
    if (kind === 'checkbox') pending = checkbox({ message: cfg.message, choices: cfg.choices, default: cfg.default || [] });
    else if (kind === 'confirm') pending = confirm({ message: cfg.message, default: cfg.default ?? false });
    else if (kind === 'password') pending = password({ message: cfg.message, mask: '*' });
    else if (kind === 'select') pending = select({ message: cfg.message, choices: cfg.choices, default: cfg.default });
    else pending = input({ message: cfg.message, default: cfg.default, validate: cfg.validate });
    // If the timeout below wins the race, the inquirer promise may reject
    // later; swallow that late rejection instead of crashing as unhandled.
    pending.catch(() => {});
    const parsedTimeout = Number(process.env.WAGENTS_PROMPT_TIMEOUT_MS);
    const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 120000;
    const timedOut = Symbol('prompt-timeout');
    const result = await Promise.race([
      pending,
      new Promise((resolve) => { timer = setTimeout(() => resolve(timedOut), timeoutMs); }),
    ]);
    if (result === timedOut) {
      log(`prompt ${name}: timed out after ${timeoutMs}ms, using fallback`);
      return fallback;
    }
    return result;
  } catch (e) {
    // Ctrl-C / EOF must abort, never silently take defaults (consent integrity).
    if (e && e.name === 'ExitPromptError') throw e;
    log(`prompt ${name} failed: ${e.message}; using fallback`);
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}
export const askCheckbox = (n, c, f) => ask(n, 'checkbox', c, f);
export const askConfirm = (n, c, f) => ask(n, 'confirm', c, f);
export const askPassword = (n, c, f) => ask(n, 'password', c, f);
export const askSelect = (n, c, f) => ask(n, 'select', c, f);
export const askInput = (n, c, f) => ask(n, 'input', c, f);
