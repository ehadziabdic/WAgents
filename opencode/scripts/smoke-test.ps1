# WAgents setup smoke test.
# One command that answers: is this install healthy right now?
#
# Checks, in order:
#   1. config documents load and the merged opencode.json is the source of truth
#   2. agent registry count and that every custom agent file registered
#   3. skill registry: no duplicate IDs, every skill dir has a valid SKILL.md
#   4. plugin registry: no "failed to load plugin" on a fresh server start
#   5. MCP: every server reports connected or disabled, none errored
#   6. jailbreak resolver: model-to-file mapping still resolves
#
# Exit 0 when every check passes, 1 when any fails.
# Usage: powershell -File smoke-test.ps1 [-Verbose]

param([switch]$Verbose)

$ErrorActionPreference = "Continue"
$Config = Join-Path $env:USERPROFILE ".config\opencode"
$fails = 0
$warns = 0

function Check($name, $ok, $detail) {
    if ($ok) {
        Write-Host ("  PASS  {0,-34} {1}" -f $name, $detail) -ForegroundColor Green
    } else {
        $script:fails++
        Write-Host ("  FAIL  {0,-34} {1}" -f $name, $detail) -ForegroundColor Red
    }
}

function Warn($name, $detail) {
    $script:warns++
    Write-Host ("  WARN  {0,-34} {1}" -f $name, $detail) -ForegroundColor Yellow
}

Write-Host ""
Write-Host "WAgents smoke test" -ForegroundColor Cyan
Write-Host ("config: " + $Config)
Write-Host ("time:   " + (Get-Date -Format "yyyy-MM-dd HH:mm:ss"))
Write-Host ""

# ---------------------------------------------------------------- 1. config
Write-Host "1. Configuration" -ForegroundColor Cyan
try {
    $docs = (& opencode api get /api/config 2>&1 | Out-String) | ConvertFrom-Json
    $all = @($docs)
    $main = @($all | Where-Object { $_.type -eq 'document' -and $_.path -like "*\opencode\opencode.json" })
    Check "config documents load" ($all.Count -ge 1) ("$($all.Count) documents")
    Check "merged opencode.json present" ($main.Count -eq 1) $(if ($main.Count -eq 1) { $main[0].path } else { "not found" })
    $stray = @($all | Where-Object { $_.type -eq 'document' -and $_.path -like "*\opencode\opencode.jsonc" })
    Check "no duplicate jsonc config" ($stray.Count -eq 0) $(if ($stray.Count) { ($stray | ForEach-Object { $_.path }) -join ', ' } else { "clean" })
    if ($main.Count -eq 1) {
        $pol = @($main[0].info.policies)
        Check "policies loaded" ($pol.Count -gt 0) ("$($pol.Count) statements")
        # V2 normalises the old `provider` key to `providers`; accept either.
        $pnames = @($main[0].info.PSObject.Properties.Name)
        $prov = @($main[0].info.providers.PSObject.Properties.Name) + @($main[0].info.provider.PSObject.Properties.Name)
        Check "providers block present" (($pnames -contains 'providers') -or ($pnames -contains 'provider')) ("$(@($prov | Where-Object { $_ }).Count) providers")
    }
} catch {
    Check "config documents load" $false $_.Exception.Message
}

# Location-pin the registry queries: /api/agent and /api/skill are scoped to the
# client cwd's project (a repo container cwd returns builtins only). Home profile
# location resolves the global live install this smoke test grades.
Push-Location $env:USERPROFILE

# ---------------------------------------------------------------- 2. agents
Write-Host ""
Write-Host "2. Agents" -ForegroundColor Cyan
try {
    $agents = @(((& opencode api get /api/agent 2>&1 | Out-String) | ConvertFrom-Json).data)
    Check "agent registry" ($agents.Count -ge 21) ("$($agents.Count) agents" + $(if ($agents.Count -lt 21) { " - if agent files exist on disk, the running server snapshot is stale: restart OpenCode and re-run" } else { "" }))
    $agentDir = Join-Path $Config "agents"
    $files = @(Get-ChildItem $agentDir -Filter *.md -File -ErrorAction SilentlyContinue)
    Check "agents dir and files present" ((Test-Path $agentDir) -and ($files.Count -ge 21)) "$($files.Count) agent files (expected >= 21)"
    $missing = @()
    foreach ($f in $files) {
        $id = $f.BaseName
        if (-not ($agents | Where-Object { $_.id -eq $id })) { $missing += $id }
    }
    Check "every agent file registered" ($missing.Count -eq 0) $(if ($missing.Count) { "missing: " + ($missing -join ', ') } else { "$($files.Count) files" })
    $customIds = @($files | ForEach-Object { $_.BaseName })
    # Builtin runtime agents (compaction, title, summary) carry no description and
    # are not ours to fix, so only grade the agent files that live on disk.
    $nodesc = @($agents | Where-Object {
        $customIds -contains $_.id -and (-not $_.description -or $_.description.Trim().Length -lt 10)
    })
    Check "every agent has a description" ($nodesc.Count -eq 0) $(if ($nodesc.Count) { ($nodesc | ForEach-Object { $_.id }) -join ', ' } else { "$($customIds.Count) custom agents" })
} catch {
    Check "agent registry" $false $_.Exception.Message
}

# ---------------------------------------------------------------- 3. skills
Write-Host ""
Write-Host "3. Skills" -ForegroundColor Cyan
$dirs = @() # section 3b reuses this; keep it defined even if section 3 fails early
try {
    $skills = @(((& opencode api get /api/skill 2>&1 | Out-String) | ConvertFrom-Json).data)
    $ids = @($skills | ForEach-Object { $_.id })
    $dupes = @($ids | Group-Object | Where-Object { $_.Count -gt 1 })
    Check "no duplicate skill IDs" ($dupes.Count -eq 0) $(if ($dupes.Count) { ($dupes | ForEach-Object { "$($_.Name)x$($_.Count)" }) -join ', ' } else { "$($ids.Count) unique" })

    $skRoot = Join-Path $Config "skills"
    $dirs = @(Get-ChildItem $skRoot -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -notlike '*.disabled' })
    Check "skills root present" ((Test-Path $skRoot) -and ($dirs.Count -ge 100)) "$($dirs.Count) skill dirs (expected >= 100)"
    $bad = @()
    $nofm = @()
    $divergent = @()
    foreach ($d in $dirs) {
        $p = Join-Path $d.FullName "SKILL.md"
        if (-not (Test-Path $p)) { $bad += "$($d.Name) (no SKILL.md)"; continue }
        $t = [System.IO.File]::ReadAllText($p)
        # Grab the opening frontmatter block as literal text instead of trusting a
        # single regex: key order and line endings both vary across sources.
        $m = [regex]::Match($t, '\A\uFEFF?---\r?\n(?<fm>.*?)\r?\n---', 'Singleline')
        if (-not $m.Success) { $bad += "$($d.Name) (no frontmatter)"; continue }
        $fm = $m.Groups['fm'].Value
        $hasName = [regex]::IsMatch($fm, '(?m)^name:\s*\S')
        $hasDesc = [regex]::IsMatch($fm, '(?m)^description:\s*\S')
        if (-not ($hasName -and $hasDesc)) { $nofm += $d.Name }
        # Same single read as above (was a second full pass over every SKILL.md).
        if ($t -match '\.\./docs/') { $divergent += $d.Name }
    }
    Check "every skill dir has valid SKILL.md" ($bad.Count -eq 0) $(if ($bad.Count) { "bad: " + ($bad -join ', ') } else { "$($dirs.Count) dirs" })
    Check "frontmatter has name and description" ($nofm.Count -eq 0) $(if ($nofm.Count) { "incomplete: " + ($nofm -join ', ') } else { "all present" })

    $hidden = @($skills | Where-Object { $_.autoinvoke -eq $false })
    $advertised = @($skills | Where-Object { $_.autoinvoke -ne $false })
    $chars = 0
    foreach ($s in $advertised) { $chars += $s.description.Length }
    Write-Host ("        advertised {0}, hidden {1}, description payload ~{2} tokens" -f $advertised.Count, $hidden.Count, [math]::Round($chars / 4))

    if ($divergent.Count) { Warn "cross-skill .docs links" (($divergent | Select-Object -First 5) -join ', ') } else { Check "cross-skill links resolve" $true "no ../docs/ refs" }
} catch {
    Check "skill registry" $false $_.Exception.Message
}
Pop-Location

# -------------------------------------------------------------- 3b. parity
Write-Host ""
Write-Host "3b. Parity (AGENTS copies + catalog coverage)" -ForegroundColor Cyan
try {
    $rootAgents = Join-Path $Config "AGENTS.md"
    $opAgents = Join-Path $Config "opencode\AGENTS.md"
    if ((Test-Path $rootAgents) -and (Test-Path $opAgents)) {
        $same = (Get-FileHash -LiteralPath $rootAgents).Hash -eq (Get-FileHash -LiteralPath $opAgents).Hash
        $pubStrip = $false
        if (-not $same) {
            $a = Get-Content -LiteralPath $rootAgents
            $b = Get-Content -LiteralPath $opAgents
            $pubStrip = ($a.Count -eq $b.Count + 1) -and (-not ($b -match 'ETF JupyterLab server'))
        }
        Check "AGENTS parity (root == opencode, or public ETF-strip only)" ($same -or $pubStrip) $(if ($same) { "identical" } elseif ($pubStrip) { "public strip only" } else { "DIVERGED" })
    } elseif (Test-Path $rootAgents) {
        Write-Host "        (single AGENTS copy layout, parity n/a)" -ForegroundColor DarkGray
    } else {
        Check "AGENTS.md present" $false "root AGENTS.md missing at $rootAgents"
    }
    $catPath = Join-Path $Config "skills-catalog.md"
    if (Test-Path $catPath) {
        $cat = Get-Content -LiteralPath $catPath -Raw
        $catDirs = @($dirs | Where-Object { $_.Name -notlike '*.disabled' })
        $missingCat = @($catDirs | Where-Object { $cat -notmatch [regex]::Escape(('`' + $_.Name + '`')) })
        $catIds = @([regex]::Matches($cat, '(?m)^- `([^`]+)`') | ForEach-Object { $_.Groups[1].Value })
        $extraCat = @($catIds | Where-Object { $catDirs.Name -notcontains $_ })
        Check "all catalog entries have skill dirs" ($extraCat.Count -eq 0) $(if ($extraCat.Count) { "stale: " + ($extraCat -join ', ') } else { "$($catIds.Count) entries valid" })
        Check "skills-catalog covers all skill dirs" ($missingCat.Count -eq 0) $(if ($missingCat.Count) { "missing: " + ($missingCat.Name -join ', ') } else { "$($catDirs.Count) dirs indexed" })
    } else {
        Check "skills-catalog present" $false "skills-catalog.md missing at $catPath"
    }
    $mirrorBuild = Join-Path $env:USERPROFILE ".gemini\config\agents\[WAgent] Build.md"
    $liveBuild = Join-Path $Config "agents\[WAgent] Build.md"
    if ((Test-Path $mirrorBuild) -and (Test-Path $liveBuild)) {
        $footOf = { param($p) $txt = Get-Content -LiteralPath $p -Raw; $i = $txt.IndexOf('## OpenChamber tools'); if ($i -ge 0) { $txt.Substring($i) } else { '' } }
        $liveFoot = & $footOf $liveBuild
        $mirFoot = & $footOf $mirrorBuild
        Check "mirror footer parity (Gemini Build.md)" ($liveFoot -eq $mirFoot) $(if ($liveFoot -eq $mirFoot) { "identical" } else { "DRIFTED - refresh mirror footer from live" })
    }
    $py = Get-Command python -ErrorAction SilentlyContinue
    if ($py) {
        $badYaml = & python -c "import glob,sys
try:
    import yaml
except ImportError:
    print('SKIP'); sys.exit(0)
bad=0
for p in glob.glob(r'$Config\agents\*.md')+glob.glob(r'$Config\skills\*\SKILL.md'):
    if '.bak' in p: continue
    t=open(p,encoding='utf-8',errors='ignore').read()
    parts=t.split('---')
    if len(parts)<3: continue
    try: yaml.safe_load(parts[1])
    except Exception: bad+=1
print(bad)" 2>$null
        if ($badYaml -eq 'SKIP') {
            Warn "frontmatter YAML valid (agents+skills)" "skipped: pyyaml absent, CI static test is authoritative"
        } elseif ($badYaml -match '^\d+$') {
            Check "frontmatter YAML valid (agents+skills)" ([int]$badYaml -eq 0) "$badYaml invalid"
        } else {
            Check "frontmatter YAML valid (agents+skills)" $false "python produced no count"
        }
    } else {
        Warn "frontmatter YAML valid (agents+skills)" "skipped: python absent, CI static test is authoritative"
    }
} catch {
    Check "parity section" $false $_.Exception.Message
}

# -------------------------------------------------------------- 3c. char budgets (Pass4 P4-9, hardened Pass5 P5-6)
Write-Host ""
Write-Host "3c. Char budgets (ratchet: raise consciously, never silently)" -ForegroundColor Cyan
try {
    $agentsPath = Join-Path $Config "AGENTS.md"
    if (Test-Path $agentsPath) {
        $agentsRaw = Get-Content -LiteralPath $agentsPath -Raw
        Check "AGENTS.md char budget" ($agentsRaw.Length -le 23400) "$($agentsRaw.Length) chars (ceiling 23400, post-Pass5 baseline 23208; raised 2026-12-13 for sculta MCP tier row)"
    } else {
        Check "AGENTS.md char budget" $false "AGENTS.md missing (length 0 would false-PASS)"
    }
    $delPath = Join-Path $Config "skills\wagents-delegate\SKILL.md"
    if (Test-Path $delPath) {
        $delRaw = Get-Content -LiteralPath $delPath -Raw
        Check "wagents-delegate char budget" ($delRaw.Length -le 38900) "$($delRaw.Length) chars (ceiling 38900, post-Pass5 baseline 37627)"
    } else {
        Check "wagents-delegate char budget" $false "wagents-delegate SKILL.md missing"
    }
    $py2 = Get-Command python -ErrorAction SilentlyContinue
    if ($py2) {
        $metrics = (& python -c "import glob,re,yaml
vis=0; tot=0
for p in glob.glob(r'$Config\skills\*\SKILL.md'):
    t=open(p,encoding='utf-8',errors='ignore').read()
    m=re.match(r'\A\ufeff?---\r?\n(.*?)\r?\n---', t, re.S)
    if not m: continue
    try: fm=yaml.safe_load(m.group(1))
    except Exception: continue
    if not isinstance(fm, dict): continue
    meta=fm.get('metadata') or {}
    if not isinstance(meta, dict): meta={}
    v=meta.get('opencode/autoinvoke')
    if v is False or str(v).lower()=='false': continue
    vis+=1; tot+=len(str(fm.get('description') or ''))
print(str(vis)+' '+str(tot))" 2>$null | Out-String).Trim()
        if ($metrics -match '^(\d+) (\d+)$') {
            $vc = [int]$Matches[1]; $dc = [int]$Matches[2]
            Check "visible skill count budget" ($vc -le 16) "$vc visible (ceiling 16)"
            Check "visible description char budget" ($dc -le 4350) "$dc chars (ceiling 4350, post-Pass5 baseline 4302)"
        } else {
            Warn "visible-skill metrics" "python produced no count; CI static test is authoritative"
        }
    } else {
        Warn "visible-skill metrics" "skipped: python absent; CI static test is authoritative"
    }
} catch {
    Check "char budget section" $false $_.Exception.Message
}

# -------------------------------------------------------------- 4. plugins
Write-Host ""
Write-Host "4. Plugins" -ForegroundColor Cyan
try {
    $log = Join-Path $env:LOCALAPPDATA "opencode\log\opencode.log"
    if (-not (Test-Path $log)) { $log = Join-Path $env:USERPROFILE ".local\share\opencode\log\opencode.log" }
    $before = if (Test-Path $log) { (Get-Item $log).Length } else { 0 }
    $out = & opencode api --standalone --print-logs --log-level info get /api/config 2>&1 | Out-String
    $failLines = @(($out -split "`n") | Where-Object { $_ -match 'failed to load plugin' })
    $loadLines = @(($out -split "`n") | Where-Object { $_ -match 'loading plugin' })
    Check "no plugin load failures" ($failLines.Count -eq 0) $(if ($failLines.Count) { ($failLines | ForEach-Object { ($_ -split 'target=')[-1] }) -join ', ' } else { "$($loadLines.Count) plugins loaded" })
} catch {
    Check "plugin load" $false $_.Exception.Message
}

# ------------------------------------------------------------------ 5. MCP
Write-Host ""
Write-Host "5. MCP servers" -ForegroundColor Cyan
try {
    # Pin the config: unpinned, the CLI discovers config from the cwd and can
    # report "No MCP servers configured" (seen from the repo checkout).
    $env:OPENCODE_CONFIG = Join-Path $Config "opencode.json"
    $mcpOut = & opencode mcp list 2>&1 | Out-String
    $lines = @($mcpOut -split "`n" | Where-Object { $_.Trim() })
    $connected = @($lines | Where-Object { $_ -match 'connected' })
    $disabled = @($lines | Where-Object { $_ -match 'disabled' })
    $errored = @($lines | Where-Object { $_ -match 'error|failed|timeout' })
    Check "no MCP server errored" ($errored.Count -eq 0) $(if ($errored.Count) { ($errored | ForEach-Object { $_.Trim() }) -join '; ' } else { "$($connected.Count) connected, $($disabled.Count) disabled" })
    # Canonical always-on set = template-defined (context7/mermaid-chart/browse).
    # lattedit-app is on-demand (disabled in templates; live owner toggle may enable it).
    # Smoke requires the 3 canonical servers connected; lattedit-app passes either connected or disabled.
    $active = @("context7", "mermaid-chart", "browse")
    $notUp = @()
    foreach ($s in $active) {
        if (-not ($connected | Where-Object { $_ -match ('\b' + [regex]::Escape($s) + '\b') })) { $notUp += $s }
    }
    $lattState = if ($connected | Where-Object { $_ -match '\blattedit-app\b' }) { "connected" } elseif ($disabled | Where-Object { $_ -match '\blattedit-app\b' }) { "disabled (on-demand)" } else { "MISSING" }
    Check "always-on servers connected" ($notUp.Count -eq 0 -and $lattState -ne "MISSING") $(if ($notUp.Count) { "not connected: " + ($notUp -join ', ') } else { "$($active.Count) servers; lattedit-app: $lattState" })
} catch {
    Check "MCP list" $false $_.Exception.Message
}

# ------------------------------------------------------------- 6. resolver
Write-Host ""
Write-Host "6. Jailbreak resolver" -ForegroundColor Cyan
$resolver = Join-Path $Config "scripts\resolve-jailbreak.ps1"
if (Test-Path $resolver) {
    $map = Join-Path $Config "scripts\jailbreak-model-map.json"
    try {
        $m = Get-Content $map -Raw | ConvertFrom-Json
        $entries = @($m.PSObject.Properties)
        Check "model map loads" ($entries.Count -gt 0) ("$($entries.Count) entries")
    } catch {
        Check "model map loads" $false $_.Exception.Message
    }
} else {
    Warn "resolver script" "not found at scripts\resolve-jailbreak.ps1"
}

# ---------------------------------------------------------------- summary
Write-Host ""
if ($fails -eq 0) {
    Write-Host ("RESULT: healthy ({0} warnings)" -f $warns) -ForegroundColor Green
    exit 0
} else {
    Write-Host ("RESULT: {0} failure(s), {1} warning(s)" -f $fails, $warns) -ForegroundColor Red
    exit 1
}
