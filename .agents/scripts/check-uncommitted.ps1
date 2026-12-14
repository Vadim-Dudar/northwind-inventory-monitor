$ErrorActionPreference = "SilentlyContinue"

$rawInput = [Console]::In.ReadToEnd()
if ([string]::IsNullOrWhiteSpace($rawInput)) {
    Write-Output "{}"
    exit 0
}

try {
    $payload = $rawInput | ConvertFrom-Json
} catch {
    Write-Output "{}"
    exit 0
}

# Only enforce on normal turn completion and avoid infinite continuation loops
if ($payload.terminationReason -ne "NO_TOOL_CALL" -or $payload.continuationActive -eq $true) {
    Write-Output "{}"
    exit 0
}

$repoDir = $null
if ($payload.workspacePaths -and $payload.workspacePaths.Count -gt 0) {
    $repoDir = $payload.workspacePaths[0]
} else {
    $repoDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
}

$status = git -C $repoDir status --porcelain 2>$null
if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace(($status | Out-String))) {
    $result = @{
        decision = "continue"
        reason   = "Uncommitted changes detected in the working tree. Please stage and commit your changes before finishing."
    }
    $result | ConvertTo-Json -Compress
} else {
    Write-Output "{}"
}
