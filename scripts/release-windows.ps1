# Local packaging only. Pass the signing key to the bundler, never to the web build.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
$originalKey = $env:TAURI_SIGNING_PRIVATE_KEY
$originalPassword = $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD
try {
    $env:TAURI_SIGNING_PRIVATE_KEY = $null
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $null
    & node scripts/release.mjs build windows-x86_64
    if ($LASTEXITCODE) { throw 'Daybreak build failed.' }
    if ($originalKey) {
        $env:TAURI_SIGNING_PRIVATE_KEY = $originalKey
        $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $originalPassword
    } else {
        $dir = Join-Path $HOME '.tauri\daybreak'
        $env:TAURI_SIGNING_PRIVATE_KEY = (Join-Path $dir 'updater.key')
        $password = Get-Content -LiteralPath (Join-Path $dir 'password.dpapi') -Raw | ConvertTo-SecureString
        $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
    }
    & node scripts/release.mjs bundle windows-x86_64
    if ($LASTEXITCODE) { throw 'Daybreak packaging or signature verification failed.' }
} finally {
    $env:TAURI_SIGNING_PRIVATE_KEY = $originalKey
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $originalPassword
    Pop-Location
}
