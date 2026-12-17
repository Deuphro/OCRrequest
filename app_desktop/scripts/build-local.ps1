# ============================================================
#  build-local.ps1
#  Compile l'application desktop en .exe portable.
#
#  Pourquoi un dossier local ? npm (install, dependances natives)
#  et electron-builder fonctionnent mal directement sur un chemin
#  reseau UNC (\\serveur\partage). Ce script copie donc le projet
#  dans %LOCALAPPDATA%, y lance le build, puis ramene le .exe
#  dans le dossier partage.
#
#  Prerequis : Node.js installe + acces internet (npm + GitHub
#  pour telecharger Electron et les outils de packaging).
#
#  Usage :
#     powershell -ExecutionPolicy Bypass -File .\scripts\build-local.ps1
# ============================================================

$ErrorActionPreference = 'Stop'

$shareApp = Split-Path -Parent $PSScriptRoot   # ...\app_desktop (sur le partage)
$localApp = Join-Path $env:LOCALAPPDATA 'AlbertOCR_Desktop_build'

Write-Host "Source (partage) : $shareApp"
Write-Host "Build local      : $localApp"

# Nettoie l'ancien build local (dossier dedie sous LOCALAPPDATA - sans risque)
if (Test-Path -LiteralPath $localApp) {
    Remove-Item -LiteralPath $localApp -Recurse -Force
}
New-Item -ItemType Directory -Path $localApp -Force | Out-Null

# Copie du projet (sans node_modules, release, logs)
robocopy $shareApp $localApp /E /XD node_modules release .git /XF *.log /NFL /NDL /NJH /NJS /NP
if ($LASTEXITCODE -gt 7) {
    Write-Host "Echec de la copie du projet." -ForegroundColor Red
    exit 1
}

Set-Location $localApp

Write-Host ""
Write-Host "npm install (peut prendre plusieurs minutes)..."
npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) {
    Write-Host "Echec de npm install. Verifier le reseau / l'acces a npm." -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Packaging du .exe portable..."
npm run dist
if ($LASTEXITCODE -ne 0) {
    Write-Host "Echec du packaging (electron-builder)." -ForegroundColor Red
    exit 1
}

# Copie le .exe final dans le dossier partage
$dest = Join-Path $shareApp 'release'
if (-not (Test-Path -LiteralPath $dest)) {
    New-Item -ItemType Directory -Path $dest -Force | Out-Null
}
$exe = Get-ChildItem -LiteralPath (Join-Path $localApp 'release') -Filter '*.exe' -ErrorAction Stop | Select-Object -First 1
Copy-Item -LiteralPath $exe.FullName -Destination $dest -Force

Write-Host ""
Write-Host "======================================================" -ForegroundColor Green
Write-Host " .exe portable construit :" -ForegroundColor Green
Write-Host "   $(Join-Path $dest $exe.Name)" -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Green
Write-Host "Distribuez ce fichier aux collegues : double-clic, aucune installation requise."
