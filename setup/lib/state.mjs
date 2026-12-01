import fs from 'node:fs';
import path from 'node:path';
import { readJSON, writeJSONAtomic, hashObject } from './util.mjs';

export function loadState(p) {
  const empty = { version: 1, run_id: null, updated: null, steps: {}, secrets: {}, links: [] };
  return fs.existsSync(p) ? { ...empty, ...readJSON(p, empty) } : empty;
}
export function saveState(p, state) {
  state.updated = new Date().toISOString();
  writeJSONAtomic(p, state);
}
export function shouldSkip(state, id, hash) {
  return state.steps[id]?.status === 'done' && state.steps[id]?.hash === hash;
}
export function mark(state, id, status, hash, extra = {}) {
  state.steps[id] = { status, hash, attempts: (state.steps[id]?.attempts || 0) + 1, last_error: null, ...extra };
}
