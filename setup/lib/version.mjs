// Minimal semver-ish compare: "2.8.2-canary.1" vs "2.8.0".
export function parseVersion(v) {
  if (!v) return null;
  const m = String(v).match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3] || 0)];
}
export function satisfies(version, min) {
  const a = parseVersion(version), b = parseVersion(min);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return true;
}
