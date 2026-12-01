// DPAPI via PowerShell, CurrentUser scope. No plaintext in argv.
// Secret travels on stdin; only ciphertext is written to disk.
import fs from 'node:fs';
import path from 'node:path';
import { runPS } from './exec.mjs';
import { ensureDir } from './util.mjs';

const PS_PROTECT = `
$bytes = [Console]::In.ReadToEnd() | ConvertTo-Json -Compress
$secure = ConvertFrom-Json $bytes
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
  const r = runPS('Add-Type -AssemblyName System.Security; ' + PS_PROTECT, { input: JSON.stringify(secret) });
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
  const r = runPS('Add-Type -AssemblyName System.Security; ' + PS_UNPROTECT, { input: data[name].value });
  return r.code === 0 ? r.stdout.trim() : null;
}

export function hydrateLauncher(storeFile, outFile, targets) {
  // targets: [{ env: 'TAVILY_API_KEY', ref: 'dpapi:tavily' }]
  const lines = ['# WAgents setup launcher: hydrate env before starting OpenCode',
    '$ErrorActionPreference = "Stop"',
    ` $store = '${storeFile.replace(/'/g, "''")}'`,
    ' $data = if (Test-Path $store) { Get-Content $store -Raw | ConvertFrom-Json } else { @{} }'];
  for (const t of targets) {
    const name = t.ref.replace(/^dpapi:/, '');
    lines.push(` if ($data.${name}) {`,
      `   $enc = [Convert]::FromBase64String($data.${name}.value)`,
      '   $pb = [Security.Cryptography.ProtectedData]::Unprotect($enc, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)',
      `   $env:${t.env} = [Text.Encoding]::UTF8.GetString($pb)`,
      ' }');
  }
  lines.push(' opencode');
  fs.writeFileSync(outFile, 'Add-Type -AssemblyName System.Security\n' + lines.join('\n') + '\n', { mode: 0o700 });
  return outFile;
}
