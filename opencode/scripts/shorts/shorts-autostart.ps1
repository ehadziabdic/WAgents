# Bring the SHORTS pipeline up at logon: Docker Desktop, then the compose stack.
# Safe to re-run; `docker compose up -d` is idempotent.
$project = "C:\Users\eminha\Documents\Projects\SHORTS"
$log = "C:\Users\eminha\.config\opencode\scripts\shorts\shorts-autostart.log"

function Log([string]$message) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $message" | Out-File -Append -FilePath $log -Encoding utf8
}

Log "autostart triggered"
try {
    $docker = Get-Command docker -ErrorAction SilentlyContinue
    $dockerDesktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    if (-not (Get-Process "Docker Desktop" -ErrorAction SilentlyContinue)) {
        if (Test-Path $dockerDesktop) {
            Log "starting Docker Desktop"
            Start-Process $dockerDesktop
        } else {
            Log "Docker Desktop missing at $dockerDesktop"
            exit 1
        }
    } else {
        Log "Docker Desktop process present"
    }

    # Docker Desktop + WSL usually take 30-90 s to become usable on a cold boot.
    $deadline = (Get-Date).AddSeconds(300)
    do {
        Start-Sleep -Seconds 5
        try {
            $status = & docker info --format "{{.ServerVersion}}" 2>$null
            if ($LASTEXITCODE -eq 0 -and $status) { break }
        } catch {}
        Log "waiting for docker engine"
    } while ((Get-Date) -lt $deadline)

    if ($status) {
        Log "docker engine up ($status); running compose"
        Push-Location $project
        try {
            & docker compose up -d *>> $log
            Log "compose up -d exit code $($LASTEXITCODE)"
        } finally { Pop-Location }
    } else {
        Log "docker engine did not come up in 300 s"
    }
} catch {
    Log ("error: " + $_.Exception.Message)
    exit 1
}
Log "autostart finished"
