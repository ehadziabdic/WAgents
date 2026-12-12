# pc-commands.ps1 - the pinned PC command surface for agents.
#
# One entry point, no prompts, always exits with a short human status line.
# Agents map a natural-language phrase to one of these verbs (see the
#
#   .\pc-commands.ps1 stremio-start [-SkipGist]
#   .\pc-commands.ps1 stremio-stop [-KeepEngine]
#   .\pc-commands.ps1 stremio-status
#   .\pc-commands.ps1 health
#   .\pc-commands.ps1 training-status
#   .\pc-commands.ps1 docker-status
#   .\pc-commands.ps1 autostart-status
#
# Exit codes are propagated from the underlying script (0 ok, non-zero failed).
param(
    [Parameter(Position = 0, Mandatory = $true)]
    [ValidateSet(
        "stremio-start", "stremio-stop", "stremio-status",
        "health", "training-status", "docker-status"
    )]
    [string]$Command,
    [string]$Text = "",
    [switch]$SkipGist,
    [switch]$KeepEngine
)
$ErrorActionPreference = "Continue"
$Root = $PSScriptRoot
$ConfigRoot = Split-Path -Parent $Root
function Get-TrainingProcesses {
    Get-CimInstance Win32_Process -Filter "Name='python.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match "train\.py" }
}
function Show-TrainingStatus {
    $procs = @(Get-TrainingProcesses)
    if ($procs.Count -eq 0) {
        Write-Output "[training] no train.py process is running"
    } else {
        foreach ($p in $procs) {
            $elapsed = ""
            if ($p.CreationDate) {
                $span = (Get-Date) - $p.CreationDate
                $elapsed = (" up " + [int]$span.TotalHours + "h " + $span.Minutes + "m")
            }
            Write-Output ("[training] running: pid " + $p.ProcessId + $elapsed)
        }
    }
    $alarm = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match "stall_alarm" })
    Write-Output ("[training] stall alarm: " + $(if ($alarm.Count -gt 0) { "armed (pid " + (($alarm | ForEach-Object { $_.ProcessId }) -join ", ") + ")" } else { "not running" }))
    $alive = @(Get-CimInstance Win32_Process -Filter "Name='python.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match "keep_windows_alive" })
    Write-Output ("[training] sleep guard: " + $(if ($alive.Count -gt 0) { "active" } else { "not running" }))
    $watchFile = Join-Path $ConfigRoot "schedules\training_check\watch.json"
    if (Test-Path $watchFile) {
        try {
            $watch = Get-Content $watchFile -Raw | ConvertFrom-Json
            $log = $watch.logPath
            if ($log -and (Test-Path $log)) {
                $info = Get-Item $log
                Write-Output ("[training] watched log: " + $log)
                Write-Output ("[training] last write: " + $info.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss"))
                $tail = Get-Content $log -Tail 5 -ErrorAction SilentlyContinue
                foreach ($line in $tail) { Write-Output ("  " + $line) }
            }
        } catch {
            Write-Output ("[training] could not read watch.json: " + $_.Exception.Message)
        }
    }
}
switch ($Command) {
    "stremio-start" {
        if ($SkipGist) {
            & (Join-Path $Root "stremio-control.ps1") -Action Start -SkipGist
        } else {
            & (Join-Path $Root "stremio-control.ps1") -Action Start
        }
        exit $LASTEXITCODE
    }
    "stremio-stop" {
        if ($KeepEngine) {
            & (Join-Path $Root "stremio-control.ps1") -Action Stop -KeepEngine
        } else {
            & (Join-Path $Root "stremio-control.ps1") -Action Stop
        }
        exit $LASTEXITCODE
    }
    "stremio-status" {
        & (Join-Path $Root "stremio-control.ps1") -Action Status
        exit $LASTEXITCODE
    }
    "health" {
        & (Join-Path $Root "smoke-test.ps1")
        exit $LASTEXITCODE
    }
    "training-status" {
        Show-TrainingStatus
        exit 0
    }
    "docker-status" {
        $out = docker info --format "engine {{.ServerVersion}} | containers {{.Containers}} running {{.ContainersRunning}}" 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Output "[docker] engine not reachable"
            exit 1
        }
        Write-Output ("[docker] " + (($out | Out-String).Trim()))
        exit 0
    }
}