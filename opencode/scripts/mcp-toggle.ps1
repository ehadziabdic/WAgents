[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [ValidateSet('connect', 'disconnect', 'status', 'list')]
    [string]$Action,

    [Parameter(Position = 1)]
    [string]$Name,

    [string]$Directory = (Get-Location).Path
)

$ErrorActionPreference = 'Stop'

$statePath = Join-Path $env:USERPROFILE '.local\state\opencode\service.json'
if (-not (Test-Path -LiteralPath $statePath)) {
    Write-Error "Shared OpenCode service state not found at $statePath. Start OpenChamber or run 'opencode serve --service'."
    exit 1
}

$state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
if (-not $state.url -or -not $state.password) {
    Write-Error "Service state is incomplete (missing url or password)."
    exit 1
}

$base = [string]$state.url
$base = $base -replace '://0\.0\.0\.0:', '://127.0.0.1:'
$base = $base.TrimEnd('/')

$pair = 'opencode:' + [string]$state.password
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($pair))
$headers = @{ Authorization = "Basic $b64" }

function Get-AbsoluteDirectory([string]$Path) {
    if ([string]::IsNullOrWhiteSpace($Path)) { return (Get-Location).Path }
    try { return (Resolve-Path -LiteralPath $Path -ErrorAction Stop).Path }
    catch { return [IO.Path]::GetFullPath($Path) }
}

$absDir = Get-AbsoluteDirectory $Directory
$query = 'location%5Bdirectory%5D=' + [uri]::EscapeDataString($absDir)

function Get-McpList {
    $uri = "$base/api/mcp?$query"
    $resp = Invoke-RestMethod -Uri $uri -Headers $headers -Method Get -TimeoutSec 30
    return @($resp.data)
}

function Get-McpStatus([string]$ServerName) {
    $item = Get-McpList | Where-Object { $_.name -eq $ServerName } | Select-Object -First 1
    if (-not $item) { return $null }
    return [string]$item.status.status
}

function Invoke-McpAction([string]$Verb, [string]$ServerName) {
    $uri = "$base/api/experimental/mcp/$([uri]::EscapeDataString($ServerName))/${Verb}?${query}"
    $resp = Invoke-WebRequest -Uri $uri -Method Post -Headers $headers -TimeoutSec 60 -UseBasicParsing
    return [int]$resp.StatusCode
}

function Wait-McpStatus([string]$ServerName, [string[]]$Expected, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    $last = $null
    while ((Get-Date) -lt $deadline) {
        $last = Get-McpStatus $ServerName
        if ($last -and ($Expected -contains $last)) { return $last }
        Start-Sleep -Milliseconds 500
    }
    return $last
}

switch ($Action) {
    'list' {
        $list = Get-McpList
        $list | Sort-Object name | ForEach-Object { "{0}`t{1}" -f $_.name, $_.status.status }
        exit 0
    }

    'status' {
        if ([string]::IsNullOrWhiteSpace($Name)) {
            $list = Get-McpList
            $list | Sort-Object name | ForEach-Object { "{0}`t{1}" -f $_.name, $_.status.status }
            exit 0
        }
        $status = Get-McpStatus $Name
        if (-not $status) {
            Write-Error "MCP server '$Name' is not configured."
            exit 1
        }
        "{0}`t{1}" -f $Name, $status
        if ($status -eq 'connected' -or $status -eq 'disabled') { exit 0 }
        exit 2
    }

    'connect' {
        if ([string]::IsNullOrWhiteSpace($Name)) {
            Write-Error 'connect requires a server name.'
            exit 1
        }
        $before = Get-McpStatus $Name
        if (-not $before) {
            Write-Error "MCP server '$Name' is not configured."
            exit 1
        }
        if ($before -eq 'connected') {
            "{0}`tconnected (already)" -f $Name
            exit 0
        }
        [void](Invoke-McpAction 'connect' $Name)
        $status = Wait-McpStatus $Name @('connected', 'failed', 'needs_auth', 'needs_client_registration') 75
        "{0}`t{1}" -f $Name, $status
        if ($status -eq 'connected') { exit 0 }
        exit 1
    }

    'disconnect' {
        if ([string]::IsNullOrWhiteSpace($Name)) {
            Write-Error 'disconnect requires a server name.'
            exit 1
        }
        $before = Get-McpStatus $Name
        if (-not $before) {
            Write-Error "MCP server '$Name' is not configured."
            exit 1
        }
        if ($before -eq 'disabled') {
            "{0}`tdisabled (already)" -f $Name
            exit 0
        }
        [void](Invoke-McpAction 'disconnect' $Name)
        $status = Wait-McpStatus $Name @('disabled', 'failed') 15
        "{0}`t{1}" -f $Name, $status
        if ($status -eq 'disabled') { exit 0 }
        exit 1
    }
}
