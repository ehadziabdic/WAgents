import { parse as parseJsonc, modify, applyEdits, printParseErrorCode } from 'jsonc-parser';
import fs from 'node:fs';
import path from 'node:path';
import { backupOnce, log } from './util.mjs';

export function readJSONC(p) {
  const text = fs.readFileSync(p, 'utf8');
  const errors = [];
  const data = parseJsonc(text, errors, { allowTrailingComma: true, disallowComments: false });
  if (errors.length) throw new Error(`JSONC parse errors in ${p}: ${errors.map(e => printParseErrorCode(e.error)).join(', ')}`);
  return { text, data };
}

// Surgical patch: keeps comments and formatting.
export function patchJSONC(p, patches, dryRun = false) {
  if (!fs.existsSync(p)) return false; // dry-run never creates files
  const { text } = readJSONC(p);
  let current = text;
  let edits = [];
  for (const [jsonPath, value] of patches) {
    const e = modify(current, jsonPath, value, { formattingOptions: { insertSpaces: true, tabSize: 2, eol: '\n' } });
    edits.push(...e);
    current = applyEdits(current, e);
  }
  if (current === text) return false;
  if (!dryRun) { backupOnce(p); fs.writeFileSync(p, current); }
  return true;
}

export function mergeJSON(p, patches, dryRun = false) {
  if (!fs.existsSync(p)) return false;
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  let changed = false;
  for (const [key, value] of Object.entries(patches)) {
    if (JSON.stringify(data[key]) !== JSON.stringify(value)) { data[key] = value; changed = true; }
  }
  if (changed && !dryRun) {
    backupOnce(p);
    const tmp = p + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(tmp, p);
  }
  return changed;
}

export function configRoot(cliRoot, configRoot) {
  return path.resolve(configRoot || cliRoot || process.env.USERPROFILE + '/.config/opencode');
}
