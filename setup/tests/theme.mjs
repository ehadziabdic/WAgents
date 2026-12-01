import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const tk = createRequire(import.meta.url)('terminal-kit');
const { WAGENTS_LOGO } = await import('../lib/logo.mjs');

// Force the colored code path even when this test runs without a TTY.
process.stdin.isTTY = true;
delete process.env.NO_COLOR;
process.env.TERM = 'xterm-256color';
const { panelLines, tag, logoGradient, logoRow } = await import('../lib/ui.mjs');

assert.equal(WAGENTS_LOGO.length, 9, 'logo has nine rows');
for (const line of WAGENTS_LOGO) assert.equal(tk.stringWidth(line), 72, 'logo row is 72 columns');

const lines = panelLines('DETECTED ENVIRONMENT', ['[x] OpenCode CLI        opencode v2.4.3']);
assert.equal(lines.length, 3, 'panel has top, one row and bottom');
for (const line of lines) assert.equal(tk.stringWidth(line), 76, 'panel row is 76 columns');
assert.ok(lines[0].includes('\x1b['), 'panel is colored when color is available');
assert.ok(tag('PASS').includes('\x1b[38;5;'), 'tags use the neon 256-color palette');
const gradient = logoGradient();
assert.equal(gradient.length, 32, 'horizontal gradient has 32 stops');
assert.ok(gradient.every(c => c.startsWith('\x1b[38;2;')), 'gradient uses truecolor');
assert.ok(!gradient.join('').includes('38;5;45'), 'gradient has no light blue');
assert.ok(!gradient.join('').includes('38;5;46') && !gradient.join('').includes('38;5;208'), 'gradient has no green or orange');
assert.ok(gradient[0].startsWith('\x1b[38;2;170;70;255m'), 'gradient starts purple');
assert.ok(gradient[gradient.length - 1].startsWith('\x1b[38;2;0;255;255m'), 'gradient ends cyan');
const rose = gradient[12].match(/\x1b\[38;2;(\d+);(\d+);(\d+)m/);
assert.ok(rose && Number(rose[1]) > 200 && Number(rose[2]) < 70, 'gradient passes through rose');
const colored = logoRow(WAGENTS_LOGO[0]);
assert.ok(colored.includes('\x1b[38;2;'), 'logo row is colored');
assert.ok(new Set(colored.match(/\x1b\[38;2;[^m]*m/g)).size > 5, 'colors vary across one row');
console.log('PASS theme and logo');
