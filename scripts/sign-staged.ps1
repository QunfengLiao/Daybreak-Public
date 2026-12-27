# Sign only the packages verified against the selected Actions run. Keep
# updater credentials on the Windows maintainer's machine, off the command line.
param(
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$WindowsSha256,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$MacUpdateSha256,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$MacDmgSha256
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
$originalPath = $env:TAURI_SIGNING_PRIVATE_KEY_PATH
$originalKey = $env:TAURI_SIGNING_PRIVATE_KEY
$originalPassword = $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD
try {
    $tag = & node scripts/release.mjs validate
    if ($LASTEXITCODE -or $tag -notmatch '^v\d+\.\d+\.\d+$') { throw 'Check the release version.' }
    $version = $tag.Substring(1)
    $out = Join-Path $root "artifacts/releases/$tag"
    $windows = "Daybreak_${version}_x64-setup.exe"
    $update = "Daybreak_${version}_universal.app.tar.gz"
    $dmg = "Daybreak_${version}_universal.dmg"
    $expected = @{ $windows = $WindowsSha256; $update = $MacUpdateSha256; $dmg = $MacDmgSha256 }
    $files = @(Get-ChildItem -LiteralPath $out -Force)
    if ($files.Count -ne 3) { throw 'Stage only the three original build files.' }
    foreach ($file in $files) {
        if ($file.PSIsContainer -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
            !$expected.ContainsKey($file.Name) -or $file.Length -le 0 -or
            (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash -ne $expected[$file.Name]) {
            throw "Unexpected file or digest: $($file.Name)"
        }
    }
    & (Join-Path $PSScriptRoot 'configure-update-secrets.ps1')
    $dir = Join-Path $HOME '.tauri\daybreak'
    $env:TAURI_SIGNING_PRIVATE_KEY = $null
    $env:TAURI_SIGNING_PRIVATE_KEY_PATH = Join-Path $dir 'updater.key'
    $password = Get-Content -LiteralPath (Join-Path $dir 'password.dpapi') -Raw | ConvertTo-SecureString
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
    foreach ($name in $windows, $update) {
        & node node_modules/@tauri-apps/cli/tauri.js signer sign --app-version $version (Join-Path $out $name) | Out-Null
        if ($LASTEXITCODE) { throw "Signing failed: $name" }
    }
} finally {
    $env:TAURI_SIGNING_PRIVATE_KEY_PATH = $originalPath
    $env:TAURI_SIGNING_PRIVATE_KEY = $originalKey
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $originalPassword
    Pop-Location
}
Push-Location -LiteralPath $root
try {
    & node scripts/release.mjs manifest
    if ($LASTEXITCODE) { throw 'Signature or release manifest verification failed.' }
    Write-Output "Verified $tag. Review $out before publishing."
} finally {
    Pop-Location
}
