# Run after package-windows.mjs has checked the regular build and its icon resources.
param([string] $ShortcutDirectory = [Environment]::GetFolderPath('DesktopDirectory'))
$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $project 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid Daybreak version.' }

$root = Join-Path $project 'artifacts\windows-x64'
$release = Join-Path $root "Daybreak-$version-react"
$active = Join-Path $root 'Daybreak'
$exe = Join-Path $active 'Daybreak.exe'
$link = Join-Path $ShortcutDirectory 'Daybreak.lnk'
$iconName = "Daybreak-$version.ico"
$icon = Join-Path $active $iconName

function Confirm-LocalFolder([string] $path) {
    $item = Get-Item -LiteralPath $path -Force
    if (!$item.PSIsContainer -or $item.FullName -ne $path -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Unexpected folder or link: $path"
    }
}

function Get-DaybreakProgramFiles([string] $path) {
    Confirm-LocalFolder $path
    foreach ($file in (Get-ChildItem -LiteralPath $path -Force)) {
        if ($file.PSIsContainer -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
            $file.Name -notmatch '^(Daybreak\.exe|WebView2Loader\.dll|Daybreak-\d+\.\d+\.\d+\.ico|licenses\.md|photography\.json|[^\\]+\.txt)$') {
            throw "Unexpected file in program directory: $($file.Name)"
        }
        $file
    }
}

Confirm-LocalFolder (Join-Path $project 'artifacts')
Confirm-LocalFolder $root
$files = @{}
foreach ($file in (Get-DaybreakProgramFiles $release)) { $files[$file.Name] = $file.FullName }
if (!$files['Daybreak.exe'] -or (Get-Item -LiteralPath $files['Daybreak.exe']).VersionInfo.ProductVersion -ne $version) {
    throw 'The regular package is missing or out of date. Rebuild it first.'
}
$files[$iconName] = Join-Path $project 'src-tauri\icons\icon.ico'
$shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
if ((Test-Path -LiteralPath $link) -and ($shortcut.TargetPath -ne $exe -or $shortcut.Arguments -or
        ((Get-Item -LiteralPath $link -Force).Attributes -band [IO.FileAttributes]::ReparsePoint))) {
    throw "Keep the existing shortcut. It belongs to a different entry: $link"
}

$previous = Test-Path -LiteralPath $active
$changed = !$previous
if ($previous) {
    foreach ($file in (Get-DaybreakProgramFiles $active)) {
        if (!$files.ContainsKey($file.Name) -and $file.Extension -ne '.ico') {
            throw "Keep the existing folder. It contains an additional file: $($file.Name)"
        }
    }
    $oldVersion = (Get-Item -LiteralPath $exe).VersionInfo.ProductVersion
    if ($oldVersion -notmatch '^\d+\.\d+\.\d+$' -or [version]$oldVersion -gt [version]$version) {
        throw 'Cannot replace an unknown or newer application.'
    }
    foreach ($name in $files.Keys) {
        $dest = Join-Path $active $name
        if (!(Test-Path -LiteralPath $dest) -or (Get-FileHash -LiteralPath $dest).Hash -ne (Get-FileHash -LiteralPath $files[$name]).Hash) {
            $changed = $true
            break
        }
    }
}
if ($changed) {
    if (Get-Process -Name Daybreak -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) {
        throw 'Save your work and exit the desktop copy of Daybreak before updating.'
    }
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
    $stage = Join-Path $root ".Daybreak-$stamp"
    $null = New-Item -ItemType Directory -Path $stage
    Confirm-LocalFolder $stage
    foreach ($name in $files.Keys) {
        $dest = Join-Path $stage $name
        [IO.File]::Copy($files[$name], $dest, $false)
        if ((Get-FileHash -LiteralPath $dest).Hash -ne (Get-FileHash -LiteralPath $files[$name]).Hash) {
            throw "Staged file mismatch: $name"
        }
    }
    # Both renames stay inside the checked artifact directory. Preserve the old program for recovery.
    if ($previous) {
        $archive = Join-Path $root "Daybreak-$oldVersion-$stamp"
        Confirm-LocalFolder $active
        Rename-Item -LiteralPath $active -NewName (Split-Path -Leaf $archive)
    }
    try {
        Rename-Item -LiteralPath $stage -NewName 'Daybreak'
    } catch {
        if ($previous -and !(Test-Path -LiteralPath $active)) {
            Confirm-LocalFolder $archive
            Rename-Item -LiteralPath $archive -NewName 'Daybreak'
        }
        throw
    }
}

$shortcut.TargetPath = $exe
$shortcut.WorkingDirectory = $active
$shortcut.IconLocation = "$icon,0"
$shortcut.Description = "Daybreak $version"
$shortcut.WindowStyle = 1
$shortcut.Save()
$saved = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
if ($saved.TargetPath -ne $exe -or $saved.WorkingDirectory -ne $active -or
    $saved.IconLocation -notmatch ('^' + [regex]::Escape($icon) + ',\s*0$')) {
    throw "The desktop shortcut did not point to the installed program and icon: $link"
}
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class DaybreakIcon {
    [DllImport("shell32.dll", CharSet=CharSet.Unicode)]
    public static extern void SHChangeNotify(uint change, uint flags, string path, IntPtr unused);
}
"@
foreach ($path in @($icon, $exe, $link)) { [DaybreakIcon]::SHChangeNotify(0x2000, 5, $path, [IntPtr]::Zero) }
Write-Output "Daybreak $version  $link -> $exe"
