// Visual layer for the Setup TUI. terminal-kit supplies clickable menus,
// @inquirer/prompts remains the keyboard/non-TTY fallback.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

let t = null;
try { t = require('terminal-kit').terminal; } catch {}
const env = process.env;
export const noColor = env.NO_COLOR === '1' || env.TERM === 'dumb' || env.WAGENTS_THEME === 'plain' || !process.stdin.isTTY;
export const reduced = env.WAGENTS_REDUCED_MOTION === '1' || env.CI === 'true' || !process.stdin.isTTY;
export const interactive = !!t && !!process.stdin.isTTY && env.WAGENTS_NON_INTERACTIVE !== '1';
export const term = t;
const W = () => (t && Number.isFinite(t.width) && t.width > 20 ? Math.min(76, t.width - 2) : 76);

const C = { cyan: '\x1b[36m', black: '\x1b[90m', green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m', bold: '\x1b[1m', reset: '\x1b[0m' };
const paint = (s, code) => noColor ? String(s) : `${C.bold}${code}${String(s)}${C.reset}`;
const plain = (s) => process.stdout.write(String(s));
const accent = (s) => paint(s, C.cyan);
const dim = (s) => noColor ? String(s) : `${C.black}${String(s)}${C.reset}`;
const good = (s) => paint(s, C.green);
const warn = (s) => paint(s, C.yellow);
const bad = (s) => paint(s, C.red);

export function begin() { if (interactive) t.grabInput({ mouse: 'button' }); }
export function end() { if (interactive) t.grabInput(false); }
export function clear() { if (interactive) t.clear(); }

export function header(title, phase, step = 1, total = 4) {
  const w = W();
  plain(accent(title) + '\n');
  plain(dim('─'.repeat(w)) + '\n');
  plain(dim(`${phase} · ${step}/${total}`) + '\n\n');
}

export function panel(title, rows) {
  const w = W();
  const head = `╭─ ${title} `;
  plain(accent(head + '─'.repeat(Math.max(0, w - head.length - 1)) + '╮') + '\n');
  for (const row of rows) {
    const text = String(row).slice(0, Math.max(0, w - 4));
    plain('│ ' + text + ' '.repeat(Math.max(0, w - 3 - text.length)) + '│\n');
  }
  plain('╰' + '─'.repeat(Math.max(0, w - 1)) + '╯\n');
}

export function tag(status) {
  const map = { PASS: good, RUN: warn, DEFER: warn, FAIL: bad, DONE: good, SKIP: dim };
  const fn = map[status] || dim;
  return fn(`[${status}]`);
}

export async function menu(title, items, opts = {}) {
  if (!interactive || !t) return null;
  plain(dim(title) + '\n');
  const labels = items.map((it, i) => `${opts.numbered === false ? '' : `(${i + 1}) `}${it.label ?? it}`);
  const grid = !!opts.grid && labels.length > 3;
  const picker = grid ? t.gridMenu(labels, { width: W(), itemMaxWidth: 30, selectedIndex: opts.selected || 0, cancelable: true })
    : t.singleColumnMenu(labels, { selectedIndex: opts.selected || 0, cancelable: true, leftPadding: '  ', selectedLeftPadding: '> ', itemMaxWidth: W() - 4 });
  const res = await picker.promise;
  if (!res || res.canceled || res.selectedIndex === undefined) return null;
  dim('\n');
  return { index: res.selectedIndex, value: items[res.selectedIndex]?.value ?? res.selectedIndex, label: labels[res.selectedIndex] };
}

export async function multi(title, items, selected = []) {
  const { checkbox } = await import('@inquirer/prompts');
  plain(dim(title) + '\n');
  const checked = await checkbox({
    message: 'Toggle with SPACE, move with ↑/↓, Enter to continue',
    choices: items.map(it => ({ name: it.label ?? it.id, value: it.value ?? it.id, checked: selected.includes(it.value ?? it.id) })),
  });
  return checked;
}

export async function askInput(message, fallback = '') {
  if (!interactive || !t) return fallback;
  const value = await t.inputField({ default: fallback, cancelable: true }).promise;
  return value === undefined ? fallback : value;
}
export async function askPassword(message) {
  if (!interactive || !t) return '';
  return (await t.inputField({ echoChar: '*', cancelable: true }).promise) || '';
}
export async function askConfirm(message, fallback = false) {
  if (!interactive || !t) return fallback;
  const r = await menu(message, [{ label: 'Yes', value: true }, { label: 'No', value: false }]);
  return r ? r.value : fallback;
}

export function progress(total, titleText = 'Setting up') {
  if (!interactive || !t || reduced) {
    let n = 0;
    return { start: (label) => plain(`[${++n}/${total}] ${label}\n`), done: () => {}, stop: () => {} };
  }
  const bar = t.progressBar({ items: total, title: titleText, width: Math.min(40, W() - 30), barChar: '=', barHeadChar: '>' });
  let active = null;
  return {
    start: (label) => { active = label; bar.startItem(label); },
    done: (label) => { bar.itemDone(label || active); active = null; },
    stop: () => bar.stop(),
  };
}

export function summary(results, statePath) {
  const counts = results.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
  header('SUMMARY', 'DONE', 4, 4);
  const rows = results.map(r => `${tag(r.status === 'done' ? 'PASS' : r.status === 'needs-config' ? 'DEFER' : 'FAIL')}  ${r.step.padEnd(24)} ${r.status}`);
  rows.push('', `${counts.done || 0} PASS / ${counts['needs-config'] || 0} DEFER / ${counts.failed || 0} FAIL`);
  rows.push(`State: ${statePath.length > 60 ? '…' + statePath.slice(-58) : statePath}`);
  panel('RESULT', rows);
}
