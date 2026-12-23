// Turn placeholder-bearing MCP templates into OpenCode env-reference configs.
const PLACEHOLDER = /(PUT[-_ ]?YOUR|REPLACE_ME|CHANGE-ME|YOUR_[A-Z_]+|<[^>]+>)/i;

export function withEnvRef(server, envName) {
  if (!server || !envName) return server;
  const clone = structuredClone(server);
  // File references are terminal: a server entry already carrying a
  // {file:...} secret reference is returned unchanged, never rewritten to
  // a Bearer {env:...} header (batch 3 context7 live-truth guard).
  const hasFileRef = (node) => typeof node === 'string'
    ? /\{file:[^}]+\}/.test(node)
    : Array.isArray(node) ? node.some(hasFileRef)
    : (node && typeof node === 'object') ? Object.values(node).some(hasFileRef)
    : false;
  if (hasFileRef(clone)) return clone;
  const ref = `{env:${envName}}`;
  const state = { found: false };
  const walk = (node) => {
    if (typeof node === 'string') {
      if (PLACEHOLDER.test(node)) {
        state.found = true;
        // Keep an existing Bearer scheme: "Bearer PUT-YOUR-..." -> "Bearer {env:X}".
        return /^Bearer\s+/i.test(node) ? `Bearer ${ref}` : ref;
      }
      return node;
    }
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === 'object') {
      for (const k of Object.keys(node)) node[k] = walk(node[k]);
    }
    return node;
  };
  const result = walk(clone);
  if (!state.found && result.type === 'remote') {
    result.headers = { ...(result.headers || {}), Authorization: `Bearer ${ref}` };
  }
  return result;
}

// Env names deferred for manual entry (dead bundled DPAPI copies, batch 2A).
// Reads state.deferred (mixed shapes: step06 {id,reason} MCP entries are NOT
// env markers and are ignored) plus state.steps.secrets_links.deferred.
export function deferredEnvNames(state) {
  const names = new Set();
  const collect = (list) => {
    if (!Array.isArray(list)) return;
    for (const e of list) {
      if (typeof e === 'string') {
        const m = e.match(/needs manual entry:\s*([A-Za-z0-9_]+)/i);
        names.add(m ? m[1] : e.trim());
      } else if (e && typeof e === 'object') {
        if (e.env || e.name) names.add(String(e.env || e.name));
        else if (e.reason) {
          const m = String(e.reason).match(/needs manual entry:\s*([A-Za-z0-9_]+)/i);
          if (m) names.add(m[1]);
        }
      }
    }
  };
  collect(state?.deferred);
  collect(state?.steps?.secrets_links?.deferred);
  return names;
}

export function hasPlaceholder(server) {
  const found = { value: false };
  const walk = (node) => {
    if (typeof node === 'string') { if (PLACEHOLDER.test(node)) found.value = true; return; }
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === 'object') Object.values(node).forEach(walk);
  };
  walk(server);
  return found.value;
}
