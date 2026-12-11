[CmdletBinding()]
param(
    [string]$SourceDirectory,
    [string]$GitShellDirectory = 'C:/PROGRA~1/Git/usr/bin',
    [ValidateRange(1, 32)][int]$Jobs = [Math]::Min([Environment]::ProcessorCount, 6),
    [switch]$Install
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$recipe = Join-Path $root 'third-party/build-ffmpeg.sh'
$manifest = Get-Content -LiteralPath (Join-Path $root 'third-party/ffmpeg-build-inputs.json') -Raw | ConvertFrom-Json
$work = Join-Path $root '.tmp/ffmpeg-source-build'
$build = Join-Path $work 'build'
$cache = Join-Path $work 'downloads'
$toolDir = Join-Path $work 'tools'
$unpackCommand = Get-Command 7z.exe -ErrorAction SilentlyContinue
$unpack = @(
    $unpackCommand.Source
    (Join-Path $env:ProgramFiles '7-Zip/7z.exe')
    (Join-Path $root 'node_modules/electron-winstaller/vendor/7z.exe')
) | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -First 1
$bash = Join-Path $GitShellDirectory 'bash.exe'
$sh = Join-Path $GitShellDirectory 'sh.exe'

if (!(Test-Path -LiteralPath $bash) -or !(Test-Path -LiteralPath $sh) -or $GitShellDirectory.Contains(' ')) {
    throw 'Set -GitShellDirectory to the space-free path to Git for Windows usr/bin.'
}
if (!$unpack) {
    throw 'Install 7-Zip or run npm ci to obtain the project build dependencies.'
}

New-Item -ItemType Directory -Force -Path $cache, $toolDir, $build | Out-Null
foreach ($item in @($manifest.inputs) + @($manifest.tools)) {
    $local = if ($SourceDirectory) { Join-Path $SourceDirectory $item.file } else { $null }
    $file = Join-Path $cache $item.file
    if ($local -and (Test-Path -LiteralPath $local)) {
        Copy-Item -LiteralPath $local -Destination $file -Force
    } elseif (!(Test-Path -LiteralPath $file)) {
        & curl.exe -fLSs --retry 2 --max-time 180 -o ($file + '.part') $item.url
        if ($LASTEXITCODE) { throw "Download failed: $($item.file)" }
        Move-Item -LiteralPath ($file + '.part') -Destination $file
    }
    if ((Get-FileHash -LiteralPath $file).Hash.ToLowerInvariant() -ne $item.sha256) {
        throw "SHA-256 mismatch: $file"
    }
}

$compiler = Join-Path $toolDir 'w64devkit/bin'
$nasmRoot = Join-Path $toolDir 'nasm'
$nasm = Join-Path $nasmRoot 'nasm-3.02'
if (!(Test-Path -LiteralPath (Join-Path $compiler 'gcc.exe'))) {
    & $unpack x (Join-Path $cache 'w64devkit-x64-2.12.0.7z.exe') ('-o' + $toolDir) -y
    if ($LASTEXITCODE) { throw 'Compiler extraction failed.' }
}
if (!(Test-Path -LiteralPath (Join-Path $nasm 'nasm.exe'))) {
    Expand-Archive -LiteralPath (Join-Path $cache 'nasm-3.02-win64.zip') -DestinationPath $nasmRoot -Force
}

foreach ($item in $manifest.inputs) {
    $source = Join-Path $build $item.directory
    $archiveHash = Join-Path $source '.source-sha256'
    if (Test-Path -LiteralPath $archiveHash) {
        if ((Get-Content -LiteralPath $archiveHash -Raw).Trim() -ne $item.sha256) {
            throw "Existing source tree has a different version: $source"
        }
        continue
    }
    New-Item -ItemType Directory -Force -Path $source | Out-Null
    & tar.exe -xf (Join-Path $cache $item.file) -C $source --strip-components 1
    if ($LASTEXITCODE) { throw "Source extraction failed: $($item.file)" }
    Set-Content -LiteralPath $archiveHash -Value $item.sha256 -Encoding ascii
}

$oldPath = $env:Path
$oldShell = $env:SHELL
$oldJobs = $env:JOBS
Push-Location $build
try {
    $env:Path = "$GitShellDirectory;$compiler;$nasm;$oldPath"
    $env:SHELL = $sh.Replace('\', '/')
    $env:JOBS = "$Jobs"
    & $bash $recipe.Replace('\', '/')
    if ($LASTEXITCODE) { throw 'FFmpeg build failed.' }
} finally {
    $env:Path = $oldPath
    $env:SHELL = $oldShell
    $env:JOBS = $oldJobs
    Pop-Location
}

$binaryDir = Join-Path $build 'ffmpeg'
$hashes = [ordered]@{}
$builtVersions = foreach ($name in @('ffmpeg.exe', 'ffprobe.exe')) {
    $binary = Join-Path $binaryDir $name
    if (!(Test-Path -LiteralPath $binary)) { throw "Build output missing: $binary" }
    $versionOutput = @(& $binary -version 2>&1 | ForEach-Object { "$_" })
    $versionExitCode = $LASTEXITCODE
    $versionLine = $versionOutput | Select-String '^(ffmpeg|ffprobe) version (\S+)' | Select-Object -First 1
    $actualVersion = if ($versionLine) { $versionLine.Matches[0].Groups[2].Value } else { 'unavailable' }
    if ($versionExitCode -ne 0 -or $actualVersion -ne $manifest.version) {
        $diagnostic = ($versionOutput | Select-Object -First 2) -join ' '
        throw "$name reported version '$actualVersion', expected '$($manifest.version)' (exit $versionExitCode). $diagnostic"
    }
    $hashes[$name] = (Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash.ToLowerInvariant()
    "## $name"
    "SHA-256: $($hashes[$name])"
    $versionOutput
    ''
}

$hashes | Format-Table
if ($Install) {
    $runtimeDir = Join-Path $root 'portable/bin'
    $runtimeFile = Join-Path $runtimeDir 'ffmpeg-runtime.json'
    $runtime = Get-Content -LiteralPath $runtimeFile -Raw | ConvertFrom-Json
    if ($runtime.build -ne $manifest.version) { throw 'Runtime and source manifest versions differ.' }
    foreach ($name in $hashes.Keys) {
        Copy-Item -LiteralPath (Join-Path $binaryDir $name) -Destination $runtimeDir -Force
    }
    # libvpx records configure arguments, including the local build prefix.
    # Record the hashes of the binaries installed by this verified build.
    $runtime.binaries = $hashes
    $runtime | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $runtimeFile -Encoding utf8
    $infoFile = Join-Path $root 'third-party/ffmpeg-build-info.txt'
    $intro = Get-Content -LiteralPath $infoFile | Select-Object -First 8
    @($intro) + @($builtVersions) | Set-Content -LiteralPath $infoFile -Encoding utf8
}
