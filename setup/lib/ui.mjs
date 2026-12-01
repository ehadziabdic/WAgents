// Visual layer for the Setup TUI. terminal-kit supplies clickable menus,
// @inquirer/prompts remains the form/keyboard fallback.
import { createRequire } from 'node:module';
import { WAGENTS_LOGO } from './logo.mjs';
const require = createRequire(import.meta.url);

let tk = null;
try { tk = require('terminal-kit'); } catch {}
const t = tk?.terminal || null;

const env = process.env;
export const noColor = env.NO_COLOR === '1' || env.TERM === 'dumb' || env.WAGENTS_THEME === 'plain' || !process.stdin.isTTY;
export const reduced = env.WAGENTS_REDUCED_MOTION === '1' || env.CI === 'true' || !process.stdin.isTTY;
export const interactive = !!t && !!process.stdin.isTTY && env.WAGENTS_NON_INTERACTIVE !== '1';
export const term = t;

const W = () => (t && Number.isFinite(t.width) && t.width > 20 ? Math.min(76, t.width - 2) : 76);
const strWidth = (s) => (typeof tk?.stringWidth === 'function' ? tk.stringWidth(String(s)) : [...String(s).replace(/\x1b\[[0-9;]*m/g, '')].length);
const truncate = (s, width) => {
  if (width <= 0) return '';
  const text = String(s);
  if (strWidth(text) <= width) return text;
  if (typeof tk?.truncateString === 'function') return tk.truncateString(text, width);
  return [...text].slice(0, Math.max(0, width - 1)).join('') + '…';
};

// Neon palette: bright 256-color ANSI on dark terminals, plain text otherwise.
const C = {
  cyan: '\x1b[38;5;51m',
  pink: '\x1b[38;5;201m',
  magenta: '\x1b[38;5;165m',
  lime: '\x1b[38;5;46m',
  violet: '\x1b[38;5;129m',
  orange: '\x1b[38;5;208m',
  red: '\x1b[38;5;196m',
  gray: '\x1b[38;5;240m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
};
const paint = (s, code) => noColor ? String(s) : `${C.bold}${code}${String(s)}${C.reset}`;
const plain = (s) => process.stdout.write(String(s));
const accent = (s) => paint(s, C.cyan);
const dim = (s) => noColor ? String(s) : `${C.gray}${String(s)}${C.reset}`;
const good = (s) => paint(s, C.lime);
const warn = (s) => paint(s, C.orange);
const bad = (s) => paint(s, C.red);
// Horizontal wordmark gradient, left to right: purple -> rose -> magenta -> cyan.
// Positional stops give cyan a wider final section; no light blue stop.
const LOGO_STOPS = [
  { at: 0, rgb: [170, 70, 255] },    // bright purple
  { at: 0.35, rgb: [255, 20, 147] }, // rose
  { at: 0.55, rgb: [255, 0, 255] },  // magenta
  { at: 0.70, rgb: [120, 0, 255] },  // electric violet, not light blue
  { at: 1, rgb: [0, 255, 255] },     // cyan
];
export function logoGradient(steps = 32) {
  return Array.from({ length: steps }, (_, i) => {
    const t = steps === 1 ? 0 : i / (steps - 1);
    let idx = 0;
    while (idx < LOGO_STOPS.length - 2 && t > LOGO_STOPS[idx + 1].at) idx++;
    const from = LOGO_STOPS[idx], to = LOGO_STOPS[idx + 1];
    const f = Math.max(0, Math.min(1, (t - from.at) / (to.at - from.at)));
    const rgb = from.rgb.map((v, j) => Math.round(v + (to.rgb[j] - v) * f));
    return `\x1b[38;2;${rgb.join(';')}m`;
  });
}
const LOGO_PALETTE = logoGradient();
export function logoRow(row) {
  if (noColor) return row;
  let out = C.bold;
  for (let i = 0; i < row.length; i++) {
    const at = Math.min(LOGO_PALETTE.length - 1, Math.floor(i / Math.max(1, row.length) * LOGO_PALETTE.length));
    out += LOGO_PALETTE[at] + row[i];
  }
  return out + C.reset;
}

let grabbed = false;
export function begin() {
  if (!interactive || grabbed) return;
  t.grabInput({ mouse: 'button' });
  grabbed = true;
}
export function end() {
  if (!interactive || !grabbed) return;
  try { t.grabInput(false); } catch {}
  grabbed = false;
}
export function quit(code = 0) {
  try { end(); } catch {}
  if (t && typeof t.processExit === 'function') {
    try { t.processExit(code); return; } catch {}
  }
  process.exit(code);
}
export function clear() { if (interactive) t.clear(); }

export function header(title, phase, step = 1, total = 4) {
  const w = W();
  const pad = Math.max(0, Math.floor((w - 72) / 2));
  for (const row of WAGENTS_LOGO) plain((' '.repeat(pad)) + logoRow(row) + '\n');
  plain(paint('─'.repeat(w), C.pink) + '\n');
  const label = String(title || '').replace(/^WAGENTS\s*/i, '') || 'SETUP';
  plain(`${accent(label)} ${dim('·')} ${paint(phase, C.violet)} ${dim('·')} ${dim(`${step}/${total}`)}\n\n`);
}

export function note(text) { plain(paint('  ' + text, C.cyan) + '\n'); }

// Build panel lines without writing, so width math is testable.
export function panelLines(title, rows) {
  const w = W();
  const titleText = truncate(title, Math.max(0, w - 6));
  const head = `╭─ ${titleText} `;
  const fill = Math.max(0, w - 1 - strWidth(head));
  const top = head + '─'.repeat(fill) + '╮';
  const lines = [paint(top, C.pink)];
  for (const row of rows) {
    const text = truncate(row, Math.max(0, w - 4));
    const pad = Math.max(0, w - 3 - strWidth(text));
    lines.push('│ ' + text + ' '.repeat(pad) + '│');
  }
  lines.push(accent('╰' + '─'.repeat(Math.max(0, w - 2)) + '╯'));
  return lines;
}

export function panel(title, rows) {
  for (const line of panelLines(title, rows)) plain(line + '\n');
}

export function tag(status) {
  const map = { PASS: good, RUN: warn, DEFER: warn, FAIL: bad, DONE: good, SKIP: dim };
  return (map[status] || dim)(`[${status}]`.padEnd(7));
}

function labelFor(item, index) {
  const label = item.label ?? String(item);
  const key = item.key ? String(item.key) : null;
  let marked = label;
  if (key) {
    const at = label.toLowerCase().indexOf(key.toLowerCase());
    marked = at < 0
      ? `[${key.toUpperCase()}] ${label}`
      : `${label.slice(0, at)}[${label[at]}]${label.slice(at + 1)}`;
  }
  return `${index + 1}  ${marked}`;
}

export async function menu(title, items, opts = {}) {
  const normalized = items.map(it => (typeof it === 'string' ? { label: it, value: it } : it));
  const labels = normalized.map(labelFor);
  const hint = opts.hint ?? '↑↓ move   Enter select   Esc back   q quit';
  if (!interactive || !t) {
    plain(paint(title, C.pink) + '\n');
    normalized.forEach((it, i) => plain(`  ${labels[i]}\n`));
    return null;
  }

  plain(paint(title, C.pink) + '\n');
  plain(dim(`  ${hint}`) + '\n\n');

  const controller = t.singleColumnMenu(labels, {
    selectedIndex: opts.selected || 0,
    cancelable: true,
    leftPadding: '  ',
    selectedLeftPadding: '> ',
    itemMaxWidth: Math.max(20, W() - 6),
  });

  let canceledBy = null;
  const onKey = (key) => {
    const k = String(key);
    if (k === 'q' || k === 'Q' || k === 'CTRL_C') {
      canceledBy = k === 'CTRL_C' ? 'ctrlc' : 'q';
      // controller.cancel() only un-submits an item; stop() ends the menu.
      try { controller.stop(true); } catch {}
      return;
    }
    if (k === 'j' || k === 'J' || k === 'k' || k === 'K') {
      const state = controller.getState?.() || {};
      const at = Number.isInteger(state.selectedIndex) ? state.selectedIndex : 0;
      const next = k.toLowerCase() === 'j' ? Math.min(at + 1, normalized.length - 1) : Math.max(at - 1, 0);
      try { controller.select(next); } catch {}
      return;
    }
    if (/^[1-9]$/.test(k)) {
      const at = Number(k) - 1;
      if (at < normalized.length) {
        try { controller.select(at); controller.submit(); } catch {}
      }
    }
    if ((k === ' ' || k === 'SPACE' || k === 'SPACE_') && opts.spaceSelects) {
      try { controller.submit(); } catch {}
    }
  };
  t.on('key', onKey);
  try {
    const res = await controller.promise;
    if (canceledBy) return { canceled: true, key: canceledBy, value: null };
    if (!res || res.canceled || res.selectedIndex === undefined) {
      return { canceled: true, key: 'escape', value: null };
    }
    return { index: res.selectedIndex, value: normalized[res.selectedIndex].value, label: labels[res.selectedIndex], canceled: false };
  } finally {
    t.removeListener('key', onKey);
    plain('\n');
  }
}

export async function multi(title, items, selected = []) {
  const { checkbox } = await import('@inquirer/prompts');
  plain(dim(title) + '\n');
  return checkbox({
    message: 'Toggle with SPACE, move with ↑/↓, Enter to continue',
    choices: items.map(it => ({ name: it.label ?? it.id, value: it.value ?? it.id, checked: selected.includes(it.value ?? it.id) })),
  });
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
  return r && !r.canceled ? r.value : fallback;
}

export async function pause(message = 'Press Enter to return to the main menu') {
  if (!interactive || !t) return null;
  const was = grabbed;
  if (!was) begin();
  plain('\n' + dim('  ' + message) + '\n');
  const key = await new Promise((resolve) => {
    const onKey = (k) => {
      try { t.removeListener('key', onKey); } catch {}
      resolve(String(k));
    };
    t.on('key', onKey);
  }).catch(() => null);
  if (!was) end();
  return key;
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
  const rows = [];
  for (const r of results) {
    const status = r.status === 'done' ? 'PASS' : r.status === 'needs-config' ? 'DEFER' : r.status === 'skipped' ? 'SKIP' : 'FAIL';
    rows.push(`${tag(status)} ${r.step.padEnd(24)} ${r.status}`);
    for (const c of r.details?.checks || []) {
      rows.push(`   ${c.ok ? '[PASS]' : '[FAIL]'} ${c.name}${c.detail ? ` - ${c.detail}` : ''}`);
    }
    if (r.error) rows.push(`   ${dim('error: ' + r.error)}`);
  }
  rows.push('', `${counts.done || 0} PASS / ${counts['needs-config'] || 0} DEFER / ${counts.failed || 0} FAIL`);
  const shortState = statePath.length > 60 ? '…' + statePath.slice(-59) : statePath;
  rows.push(`State: ${shortState}`);
  panel('RESULT', rows);
  plain('\n');
}
