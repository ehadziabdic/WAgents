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

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Best-effort parse of the in-flight text (edits produced by modify stay valid
// JSONC, so this only fails for inputs readJSONC would already have rejected).
function tryParseJsonc(text) {
  try { return parseJsonc(text, [], { allowTrailingComma: true, disallowComments: false }); }
  catch { return undefined; }
}

function valueAtPath(data, jsonPath) {
  let node = data;
  for (const seg of jsonPath) {
    if (!isPlainObject(node) || !Object.prototype.hasOwnProperty.call(node, seg)) return undefined;
    node = node[seg];
  }
  return node;
}

// Surgical patch: keeps comments and formatting.
// Parent-seed before each modify: for set patches, walk the parent path and
// create a {} chain wherever a segment is missing or not a plain object, so
// nested sets on partial configs (e.g. {}) never throw. For delete patches
// (value undefined) whose parent path is absent, skip silently instead of
// letting jsonc-parser throw "Can not delete in empty document".
export function patchJSONC(p, patches, dryRun = false) {
  if (!fs.existsSync(p)) return false; // dry-run never creates files
  const { text } = readJSONC(p);
  let current = text;
  let edits = [];
  const fmt = { formattingOptions: { insertSpaces: true, tabSize: 2, eol: '\n' } };
  const applyOne = (jsonPath, value) => {
    const e = modify(current, jsonPath, value, fmt);
    edits.push(...e);
    current = applyEdits(current, e);
  };
  for (const [jsonPath, value] of patches) {
    if (!Array.isArray(jsonPath) || jsonPath.length === 0) { applyOne(jsonPath, value); continue; }
    const parent = jsonPath.slice(0, -1);
    if (value === undefined) {
      // Delete: parent path (and leaf) must exist, otherwise skip silently.
      const data = tryParseJsonc(current);
      const parentVal = valueAtPath(data, parent);
      if (!isPlainObject(parentVal)) continue;
      if (!Object.prototype.hasOwnProperty.call(parentVal, jsonPath[jsonPath.length - 1])) continue;
      applyOne(jsonPath, value);
      continue;
    }
    // Set: seed any missing/non-object parent segment with {} first.
    for (let i = 0; i < parent.length; i++) {
      const prefix = parent.slice(0, i + 1);
      const data = tryParseJsonc(current);
      if (isPlainObject(valueAtPath(data, prefix))) continue;
      applyOne(prefix, {});
    }
    applyOne(jsonPath, value);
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
