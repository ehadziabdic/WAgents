// Turn placeholder-bearing MCP templates into OpenCode env-reference configs.
const PLACEHOLDER = /(PUT[-_ ]?YOUR|REPLACE_ME|CHANGE-ME|YOUR_[A-Z_]+|<[^>]+>)/i;

export function withEnvRef(server, envName) {
  if (!server || !envName) return server;
  const clone = structuredClone(server);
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
