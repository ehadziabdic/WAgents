# verify-release.ps1 - release gate for WAgents. Fails (exit 1) on any problem.
$ErrorActionPreference = "Stop"
$Repo = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$fail = 0
function Fail($msg) { Write-Host ("FAIL: " + $msg); $script:fail = 1 }

# 1. Required files
foreach ($f in @("README.md","LICENSE","SECURITY.md","VERSION","CHANGELOG.md","package.json","install.ps1","AGENTS.md",".claude-plugin/plugin.json",".claude-plugin/marketplace.json","pictures/logo.png","pictures/banner.png",".github/FUNDING.yml")) {
  if (-not (Test-Path -LiteralPath (Join-Path $Repo $f))) { Fail ("missing " + $f) }
}

# 2. Version consistency
$ver = (Get-Content -LiteralPath (Join-Path $Repo "VERSION") -Raw).Trim()
foreach ($p in @("package.json", ".claude-plugin/plugin.json", ".claude-plugin/marketplace.json")) {
  $t = Get-Content -LiteralPath (Join-Path $Repo $p) -Raw
  if ($t -notmatch ('"version"\s*:\s*"' + [regex]::Escape($ver) + '"')) { Fail ("version mismatch in " + $p) }
}

# 3. Skill hygiene: every skill dir has SKILL.md with matching name.
# devops-docs is templates-only by design; scientific-* is the vendored
# K-Dense set, kept upstream-verbatim including upstream short names.
# duckdb-query and react-best-practices keep their upstream frontmatter names
# ("query" and "vercel-react-best-practices") but are invoked by directory ID.
$upstreamNameMismatch = @("duckdb-query", "react-best-practices")
Get-ChildItem -LiteralPath (Join-Path $Repo "opencode/skills") -Directory | Where-Object { $_.Name -ne "devops-docs" -and $_.Name -notlike "scientific-*" -and $_.Name -notin $upstreamNameMismatch } | ForEach-Object {
  $sk = Join-Path $_.FullName "SKILL.md"
  if (-not (Test-Path -LiteralPath $sk)) { Fail ("no SKILL.md in " + $_.Name); return }
  $head = (Get-Content -LiteralPath $sk -TotalCount 5) -join "`n"
  if ($head -notmatch ("name:\s*[`"']?" + [regex]::Escape($_.Name))) { Fail ("name mismatch in " + $_.Name) }
}

# 4. Main agent files present - edition-aware (manifest is source of truth;
#    absent "edition" means public).
$edition = "public"
$mfPath = Join-Path $Repo "setup/manifest.json"
if (Test-Path -LiteralPath $mfPath) {
  $eid = (Get-Content -LiteralPath $mfPath -Raw | ConvertFrom-Json).edition
  if ($eid) { $edition = $eid }
}
$requiredAgents = @("opencode/agents/[WAgent] Build.md","opencode/agents/[WAgent] Plan.md")
if ($edition -eq "private") { $requiredAgents += "opencode/agents/[WAgent] Unrestricted.md" }
foreach ($a in $requiredAgents) {
  if (-not (Test-Path -LiteralPath (Join-Path $Repo $a))) { Fail ("missing " + $a) }
}
# 4b. Hard exclusions: PII and the separate prompt collection never ship public.
foreach ($banned in @("opencode/aboutme.md", "opencode/jailbreaks")) {
  if (Test-Path -LiteralPath (Join-Path $Repo $banned)) { Fail ("banned path present: " + $banned) }
}
if ($edition -eq "public") {
  # Private-only offensive files must never be tracked in the public tree
  # (untracked at HEAD 2026-12-12; history may still contain old SHAs).
  foreach ($priv in @("opencode/agents/[WAgent] Unrestricted.md","opencode/scripts/jailbreak-model-map.json","opencode/scripts/resolve-jailbreak.ps1","opencode/agents/cybersec.md")) {
    if (Test-Path -LiteralPath (Join-Path $Repo $priv)) { Fail ("private-only file present in public tree: " + $priv) }
  }
}

# 5. Secret sweep over config, docs, agents, scripts, AND skills with a narrow
# allowlist for known vendored fake-key fixtures (no blanket skills exclusion).
$scanRoots = @("opencode", "local-share", "rclone", "docs", "AGENTS.md", "README.md", "SECURITY.md", "install.ps1", "import-credentials.ps1")
$files = foreach ($r in $scanRoots) {
  $p = Join-Path $Repo $r
  if (Test-Path -LiteralPath $p -PathType Container) {
    Get-ChildItem -LiteralPath $p -Recurse -File -ErrorAction SilentlyContinue
  } elseif (Test-Path -LiteralPath $p) {
    Get-Item -LiteralPath $p
  }
}
$files = $files | Where-Object { $_.Extension -in @(".md",".json",".jsonc",".ps1",".py",".js",".mjs",".cjs",".txt",".yml",".yaml",".env",".conf",".example",".toml") }
# Tracked files only: untracked local secret stores (gitignored) must not
# block the gate, and CI checks out exactly the tracked set.
try { $tracked = @(git -C $Repo ls-files 2>$null) } catch { $tracked = @() }
if ($tracked.Count) {
  $trackedSet = @{}
  foreach ($t in $tracked) { $trackedSet[($t -replace '/', '\')] = $true }
  $files = $files | Where-Object { $trackedSet.ContainsKey($_.FullName.Substring($Repo.Length + 1)) }
}

$patterns = @(
  "-----BEGIN [A-Z ]*PRIVATE KEY-----",
  "vck_[A-Za-z0-9]{20,}",
  "ctx7sk-[A-Za-z0-9-]{10,}",
  "ghp_[A-Za-z0-9]{20,}",
  "oc_sk_[A-Za-z0-9_-]{20,}",
  "nvapi-[A-Za-z0-9_-]{20,}",
  "tvly-[A-Za-z0-9-]{20,}",
  "sntryu_[A-Za-z0-9]{20,}",
  "figu_[A-Za-z0-9_-]{10,}",
  "ya29\.[0-9A-Za-z_-]{20,}",
  "\b\d{7,10}:[A-Za-z0-9_-]{30,}",
  "AIza[0-9A-Za-z_-]{30,}",
  "sk-or-v1-[A-Za-z0-9]{20,}",
  "hf_oauth_[A-Za-z0-9_-]{10,}",
  "pat[A-Za-z0-9]{10,}\.[0-9a-f]{20,}",
  "\bsk-[A-Za-z0-9]{20,}",
  '\\?"client_secret\\?"\s*:\s*\\?"[^"\\]{20,}',
  '\\?"clientSecret\\?"\s*:\s*\\?"[^"\\]{20,}'
)
$hits = $files | Select-String -Pattern $patterns -ErrorAction SilentlyContinue |
  Where-Object { $_.Line -notmatch "REPLACE_ME|PUT-YOUR|CHANGE-ME|example|your_|your-|\.\.\.|<|\\u003c" -and $_.Path -notmatch 'test.*fake|fake.*test|fixture|EXAMPLE|sample.*key|dummy' -and $_.Path -notmatch 'vuln-categories\.md' }
foreach ($h in $hits) { Fail ("possible secret " + $h.Path + ":" + $h.LineNumber) }

# 5b. Password fields must be placeholders.
$svc = Join-Path $Repo "opencode/service.json"
if (Test-Path -LiteralPath $svc) {
  $pw = (Get-Content -LiteralPath $svc -Raw | ConvertFrom-Json).password
  if ($pw -and $pw -notin @("CHANGE-ME", "REPLACE_ME")) { Fail ("service.json password is not a placeholder") }
}

if ($fail -eq 0) { Write-Host "VERIFY-RELEASE: PASS" } else { Write-Host "VERIFY-RELEASE: HOLD" }
exit $fail
