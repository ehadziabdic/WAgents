import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const tk = createRequire(import.meta.url)('terminal-kit');
const { WAGENTS_LOGO } = await import('../lib/logo.mjs');

// Force the colored code path even when this test runs without a TTY.
process.stdin.isTTY = true;
delete process.env.NO_COLOR;
process.env.TERM = 'xterm-256color';
const { panelLines, tag, logoGradient, logoRow } = await import('../lib/ui.mjs');

assert.ok(WAGENTS_LOGO.length > 0, 'logo has rows');
assert.equal(new Set(WAGENTS_LOGO.map(l => tk.stringWidth(l))).size, 1, 'logo rows align');

const lines = panelLines('DETECTED ENVIRONMENT', ['[x] OpenCode CLI        opencode v2.4.3']);
assert.equal(lines.length, 3, 'panel has top, one row and bottom');
assert.equal(new Set(lines.map(l => tk.stringWidth(l))).size, 1, 'panel rows align');
assert.ok(lines[0].includes('\x1b['), 'panel is colored when color is available');
assert.ok(tag('PASS').includes('\x1b[38;5;'), 'tags use the neon 256-color palette');
const gradient = logoGradient();
assert.ok(gradient.length >= 8, 'horizontal gradient has several stops');
assert.ok(gradient.every(c => c.startsWith('\x1b[38;2;')), 'gradient uses truecolor');
const rgb = (s) => { const m = s && s.match(/\x1b\[38;2;(\d+);(\d+);(\d+)m/); return m ? m.slice(1).map(Number) : null; };
const first = rgb(gradient[0]);
const mid = rgb(gradient[Math.floor(gradient.length / 2)]);
const last = rgb(gradient[gradient.length - 1]);
assert.ok(first && first[0] > 120 && first[2] > 150 && first[1] < 120, 'gradient starts purple');
assert.ok(last && last[1] > 180 && last[2] > 180 && last[0] < 120, 'gradient ends cyan');
assert.ok(mid && mid[0] > mid[1] + 80, 'gradient passes through rose');
const colored = logoRow(WAGENTS_LOGO[0]);
assert.ok(colored.includes('\x1b[38;2;'), 'logo row is colored');
assert.ok(new Set(colored.match(/\x1b\[38;2;[^m]*m/g)).size > 5, 'colors vary across one row');
console.log('PASS theme and logo');
