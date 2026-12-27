# Offline by default. Only -Upload grants this script permission to write repository secrets.
param([switch]$Upload)
$ErrorActionPreference = 'Stop'
$repository = 'QunfengLiao/Daybreak-Public'
$root = Split-Path -Parent $PSScriptRoot
$config = Get-Content -LiteralPath (Join-Path $root 'src-tauri\tauri.conf.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$expected = "https://github.com/$repository/releases/latest/download/latest.json"
if ($config.identifier -cne 'app.daybreak.notebook' -or $config.plugins.updater.endpoints[0] -cne $expected) {
    throw 'Unexpected application or update repository.'
}
$dir = Join-Path $HOME '.tauri\daybreak'
$public = (Get-Content -LiteralPath (Join-Path $dir 'updater.key.pub') -Raw).Trim()
if ($public -cne $config.plugins.updater.pubkey) { throw 'Wrong local signing key.' }
$keyPath = Join-Path $dir 'updater.key'
if (!(Test-Path -LiteralPath $keyPath -PathType Leaf)) { throw 'Missing private key.' }
$password = Get-Content -LiteralPath (Join-Path $dir 'password.dpapi') -Raw | ConvertTo-SecureString
if (!$password.Length) { throw 'Missing signing password.' }

if (!$Upload) {
    Write-Output "Local configuration ready for $repository. Nothing uploaded."
    return
}

$gh = (Get-Command gh.exe -CommandType Application -ErrorAction Stop).Source
$repo = & $gh repo view "github.com/$repository" --json nameWithOwner,isPrivate,isArchived,viewerPermission | ConvertFrom-Json
if ($LASTEXITCODE -or $repo.nameWithOwner -cne $repository -or $repo.isPrivate -or $repo.isArchived -or $repo.viewerPermission -ne 'ADMIN') {
    throw "Expected admin access to the active public repository $repository on github.com."
}
function Get-ReleaseSecretNames {
    $items = & $gh secret list --repo "github.com/$repository" --json name | ConvertFrom-Json
    if ($LASTEXITCODE) { throw 'Cannot check repository secrets.' }
    $items.name
}

$keyName = 'TAURI_SIGNING_PRIVATE_KEY'
$passwordName = 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD'
$existing = @(Get-ReleaseSecretNames)
if ($existing -contains $keyName -or $existing -contains $passwordName) {
    throw 'A signing secret already exists. Check it in GitHub Actions settings. No changes made.'
}

# Keep both values off the command line, off disk in the checkout and out of the console.
function Set-ReleaseSecret([string]$Name, [string]$Value) {
    $Value | & $gh secret set $Name --repo "github.com/$repository"
    if ($LASTEXITCODE) { throw "Could not set $Name. Check the repository secrets before retrying." }
}
Set-ReleaseSecret $keyName (Get-Content -LiteralPath $keyPath -Raw).Trim()
Set-ReleaseSecret $passwordName ([System.Net.NetworkCredential]::new('', $password).Password)
$confirmed = @(Get-ReleaseSecretNames)
if ($confirmed -notcontains $keyName -or $confirmed -notcontains $passwordName) {
    throw 'Could not confirm both signing secrets. Check GitHub Actions settings.'
}
Write-Output "Configured signing secrets for $repository. No release was created."
