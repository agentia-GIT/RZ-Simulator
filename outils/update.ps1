<#
 Network Simulator - mise a jour des fichiers locaux.
 - Compare la version locale (package.json) a la derniere version disponible ; -Force reinstalle meme si identique.
 - Sauvegarde les fichiers actuels dans _sauvegarde\ avant de les remplacer.
 - L'adresse du depot est lue dans js\Globals.js (repositoryUrl) ; -Repo proprietaire/depot et -Branch la remplacent.
 Usage : Mettre-a-jour.bat [-Force] [-Repo proprietaire/depot] [-Branch main]
#>
param(
    [switch]$Force,
    [string]$Repo = "",
    [string]$Branch = "main"
)
$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
$ProgressPreference = 'SilentlyContinue'

$root = Split-Path -Parent $PSScriptRoot
$api = if ($env:RZ_API_BASE) { $env:RZ_API_BASE.TrimEnd('/') } else { 'https://api.github.com' }

function Fail($msg) { Write-Host ""; Write-Host "ERREUR : $msg" -ForegroundColor Red; exit 1 }

# --- Depot : lu dans js\Globals.js sauf si -Repo est fourni -------------------------------------
if (-not $Repo) {
    $globals = Join-Path $root 'js\Globals.js'
    if (Test-Path $globals) {
        $m = [regex]::Match((Get-Content $globals -Raw), 'repositoryUrl:\s*"https://github\.com/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+?)(?:\.git)?/?"')
        if ($m.Success) { $Repo = $m.Groups[1].Value }
    }
}
if ($Repo -notmatch '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$') { Fail "Adresse de mise a jour introuvable : utilisez -Repo proprietaire/depot." }

$headers = @{ 'User-Agent' = 'NetworkSimulator-Updater'; 'X-GitHub-Api-Version' = '2022-11-28' }

function Explain($ex) {
    $code = 0
    try { $code = [int]$ex.Exception.Response.StatusCode } catch {}
    if ($code -eq 404) { return "Version introuvable sur le serveur de mise a jour (HTTP 404)." }
    if ($code -eq 403) { return "Limite de requetes atteinte (HTTP 403). Reessayez plus tard." }
    return "Impossible de joindre le serveur de mise a jour : $($ex.Exception.Message)"
}

# --- Versions --------------------------------------------------------------------------------
$localPkg = Join-Path $root 'package.json'
if (-not (Test-Path $localPkg)) { Fail "package.json introuvable dans $root : lancez le script depuis le dossier du simulateur." }
$localVersion = [string]((Get-Content $localPkg -Raw | ConvertFrom-Json).version)

Write-Host "Version locale : $localVersion"
try {
    $h = $headers.Clone(); $h['Accept'] = 'application/vnd.github.raw+json'
    $resp = Invoke-WebRequest -UseBasicParsing -Uri "$api/repos/$Repo/contents/package.json?ref=$Branch" -Headers $h
    $content = $resp.Content
    if ($content -is [byte[]]) { $content = [Text.Encoding]::UTF8.GetString($content) }
    $remoteVersion = [string](($content | ConvertFrom-Json).version)
} catch { Fail (Explain $_) }
Write-Host "Derniere version : $remoteVersion"

function ToVer($v) { try { return [version]($v -replace '^v','') } catch { return [version]'0.0' } }
if (-not $Force -and ((ToVer $remoteVersion) -le (ToVer $localVersion))) {
    Write-Host ""
    Write-Host "Vous utilisez deja la derniere version. (Utilisez -Force pour reinstaller.)" -ForegroundColor Green
    exit 0
}

# --- Telechargement --------------------------------------------------------------------------
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("ns-update-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
    $zip = Join-Path $tmp 'update.zip'
    Write-Host "Telechargement..."
    try {
        $h = $headers.Clone(); $h['Accept'] = 'application/vnd.github+json'
        Invoke-WebRequest -UseBasicParsing -Uri "$api/repos/$Repo/zipball/$Branch" -Headers $h -OutFile $zip
    } catch { Fail (Explain $_) }
    $ex = Join-Path $tmp 'src'
    Expand-Archive -Path $zip -DestinationPath $ex -Force
    $src = (Get-ChildItem $ex -Directory | Select-Object -First 1).FullName
    if (-not $src -or -not (Test-Path (Join-Path $src 'simulator.html'))) { Fail "L'archive telechargee ne contient pas le simulateur (simulator.html introuvable)." }

    # --- Sauvegarde puis remplacement -----------------------------------------------------------
    $bk = Join-Path $root ("_sauvegarde\v{0}_{1}" -f $localVersion, (Get-Date -Format 'yyyyMMdd-HHmmss'))
    Write-Host "Sauvegarde des fichiers actuels : $bk"
    $null = robocopy $root $bk /E /XD node_modules _sauvegarde .git /NFL /NDL /NJH /NJS /NP
    if ($LASTEXITCODE -ge 8) { Fail "La sauvegarde a echoue (robocopy code $LASTEXITCODE). Aucun fichier n'a ete modifie." }

    Write-Host "Remplacement des fichiers locaux..."
    $null = robocopy $src $root /E /XD node_modules _sauvegarde .git /NFL /NDL /NJH /NJS /NP
    if ($LASTEXITCODE -ge 8) { Fail "Le remplacement a echoue (robocopy code $LASTEXITCODE). Restaurez depuis $bk" }
}
finally { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }

Write-Host ""
Write-Host "Mise a jour terminee : $localVersion -> $remoteVersion" -ForegroundColor Green
Write-Host "Ancienne version sauvegardee dans : $bk"
Write-Host "Rouvrez simulator.html (Ctrl+F5 pour vider le cache du navigateur)."
exit 0
