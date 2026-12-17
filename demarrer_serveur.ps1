# ============================================================
#  demarrer_serveur.ps1
#  Lance le serveur OCR Albert sur http://localhost:3000
#  Utilise le lecteur mappe Y: -> \\10.8.0.1\Pont-en-Royans
#  (Node ne supporte pas un lancement direct en chemin UNC)
#  Usage :  powershell -ExecutionPolicy Bypass -File .\demarrer_serveur.ps1
# ============================================================

$ErrorActionPreference = 'Stop'

$share = '\\10.8.0.1\Pont-en-Royans'
$drive = 'Y:'
$rel   = 'Frod\OCRrequest'

# Mappe le lecteur si besoin (permet de repartir apres un reboot)
$mapped = net use 2>$null | Select-String -SimpleMatch $share
if (-not $mapped) {
    net use $drive $share | Out-Null
    Write-Host "Lecteur $drive mappe sur $share"
}

$work = Join-Path ($drive + '\') $rel
if (-not (Test-Path $work)) {
    Write-Host "Chemin introuvable : $work" -ForegroundColor Red
    exit 1
}
Set-Location $work

if (-not $env:ALBERT_API_KEY) {
    Write-Warning 'ALBERT_API_KEY n est pas definie dans cette session. Les scans echoueront tant qu elle manque.'
}

Write-Host "Demarrage du serveur OCR (port 3000) depuis $work ..."
Write-Host "Ouvre ensuite : http://localhost:3000" -ForegroundColor Cyan
Write-Host "(Ctrl+C pour arreter) " -ForegroundColor DarkGray
node albert_ocr_gui.js
