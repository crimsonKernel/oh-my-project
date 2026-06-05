$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$TargetTriple = if ($env:TAURI_ENV_TARGET_TRIPLE) {
    $env:TAURI_ENV_TARGET_TRIPLE
} else {
    "x86_64-pc-windows-msvc"
}
$BinariesDir = Resolve-Path "..\src-tauri\binaries"
$PlainSidecar = Join-Path $BinariesDir "ohmyproduct-engine.exe"
$ReleaseSidecar = Join-Path $BinariesDir "ohmyproduct-engine-$TargetTriple.exe"

python -m pip install "pyinstaller==6.20.0"
if ($LASTEXITCODE -ne 0) { throw "PyInstaller installation failed." }

python -m PyInstaller ohmyproduct-engine.spec --distpath $BinariesDir --clean --noconfirm
if ($LASTEXITCODE -ne 0) { throw "PyInstaller sidecar build failed." }
if (-not (Test-Path -LiteralPath $PlainSidecar)) { throw "PyInstaller did not produce $PlainSidecar." }

Copy-Item -LiteralPath $PlainSidecar -Destination $ReleaseSidecar -Force
Write-Host "Release sidecar built at $ReleaseSidecar"
