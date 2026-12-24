// DPAPI via PowerShell, CurrentUser scope. No plaintext in argv.
// Secret travels on stdin; only ciphertext is written to disk.
import fs from 'node:fs';
import path from 'node:path';
import { runPS } from './exec.mjs';
import { ensureDir } from './util.mjs';

// Raw stdin bytes are the secret. (Pre-2026-12-12 stores JSON-quoted the
// value first; unprotect/hydrate unquote once for those legacy entries.)
const PS_PROTECT = `
$secure = [Console]::In.ReadToEnd()
$pb = [Text.Encoding]::UTF8.GetBytes($secure)
$enc = [Security.Cryptography.ProtectedData]::Protect($pb, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
[Convert]::ToBase64String($enc)
`;
const PS_UNPROTECT = `
$enc = [Convert]::FromBase64String([Console]::In.ReadToEnd().Trim())
$pb = [Security.Cryptography.ProtectedData]::Unprotect($enc, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
[Text.Encoding]::UTF8.GetString($pb)
`;

export function protect(secret, storeFile, name) {
  const r = runPS('Add-Type -AssemblyName System.Security; ' + PS_PROTECT, { input: String(secret), timeout: 30000 });
  if (r.code !== 0 || !r.stdout.trim()) return null;
  ensureDir(path.dirname(storeFile));
  let data = {};
  try { data = JSON.parse(fs.readFileSync(storeFile, 'utf8')); } catch {}
  data[name] = { scope: 'dpapi-current-user', value: r.stdout.trim() };
  fs.writeFileSync(storeFile, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  return `dpapi:${name}`;
}

export function unprotect(storeFile, name) {
  let data;
  try { data = JSON.parse(fs.readFileSync(storeFile, 'utf8')); } catch { return null; }
  if (!data[name]) return null;
  const r = runPS('Add-Type -AssemblyName System.Security; ' + PS_UNPROTECT, { input: data[name].value, timeout: 30000 });
  if (r.code !== 0) return null;
  const v = r.stdout.trim();
  // Legacy stores protected the JSON-quoted form ("token" incl. quotes); unquote once.
  if (v.length >= 2 && v.startsWith('"') && v.endsWith('"')) {
    try { const u = JSON.parse(v); if (typeof u === 'string') return u; } catch {}
  }
  return v;
}

// Semantic probe: plaintext on success, null on any failure. Wraps unprotect
// (which already returns null when decryption fails) and additionally treats
// an empty plaintext as failure, so callers can distinguish "decryptable
// here" from "dead on this machine" without ambiguity.
export function tryDecrypt(storeFile, name) {
  const v = unprotect(storeFile, name);
  return v ? v : null;
}

export function hydrateLauncher(storeFile, outFile, targets) {
  // targets: [{ env: 'EXA_API_KEY', ref: 'dpapi:exa' }]
  const lines = ['# WAgents setup launcher: hydrate env before starting OpenCode',
    '$ErrorActionPreference = "Stop"',
    ` $store = '${storeFile.replace(/'/g, "''")}'`,
    ' $data = if (Test-Path $store) { Get-Content $store -Raw | ConvertFrom-Json } else { @{} }'];
  for (const t of targets) {
    const name = t.ref.replace(/^dpapi:/, '');
    lines.push(` if ($data.${name}) {`,
      `   $enc = [Convert]::FromBase64String($data.${name}.value)`,
      '   $pb = [Security.Cryptography.ProtectedData]::Unprotect($enc, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)',
      `   $v = [Text.Encoding]::UTF8.GetString($pb)`,
      '   if ($v.Length -ge 2 -and $v.StartsWith(\'"\') -and $v.EndsWith(\'"\')) { try { $v = $v | ConvertFrom-Json } catch {} }',
      `   $env:${t.env} = $v`,
      ' }');
  }
  lines.push(' opencode');
  fs.writeFileSync(outFile, 'Add-Type -AssemblyName System.Security\n' + lines.join('\n') + '\n', { mode: 0o700 });
  return outFile;
}
