<#
 Network Simulator - mise a jour des fichiers locaux depuis GitHub.
 - Compare la version locale (package.json) a celle du depot ; -Force reinstalle meme si identique.
 - Depot prive : un jeton d'acces personnel (lecture « Contents ») est demande une fois, puis
   enregistre dans github.json, chiffre pour votre compte Windows (DPAPI).
 - Sauvegarde les fichiers actuels dans _sauvegarde\ avant de les remplacer.
 Usage : Mettre-a-jour.bat [-Force] [-Repo proprietaire/depot] [-Branch main] [-ResetToken]
#>
param(
    [switch]$Force,
    [switch]$ResetToken,
    [string]$Repo = "",
    [string]$Branch = ""
)
$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
$ProgressPreference = 'SilentlyContinue'

$root = Split-Path -Parent $PSScriptRoot
$cfgPath = Join-Path $root 'github.json'
$api = if ($env:RZ_API_BASE) { $env:RZ_API_BASE.TrimEnd('/') } else { 'https://api.github.com' }

function Fail($msg) { Write-Host ""; Write-Host "ERREUR : $msg" -ForegroundColor Red; exit 1 }

function Unprotect($protected) {
    $sec = ConvertTo-SecureString $protected
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

# --- Configuration (depot, branche, jeton) ---------------------------------------------------
$cfg = @{ repo = "agentia-GIT/RZ-Simulator"; branch = "main"; token = "" }
if (Test-Path $cfgPath) {
    try {
        $j = Get-Content $cfgPath -Raw | ConvertFrom-Json
        if ($j.repo) { $cfg.repo = [string]$j.repo }
        if ($j.branch) { $cfg.branch = [string]$j.branch }
        if ($j.tokenProtected -and -not $ResetToken) { $cfg.token = Unprotect ([string]$j.tokenProtected) }
    } catch { Write-Host "github.json illisible, il sera recree." -ForegroundColor Yellow }
}
if ($Repo) { $cfg.repo = $Repo }
if ($Branch) { $cfg.branch = $Branch }

if (-not (Test-Path $cfgPath) -or $ResetToken) {
    Write-Host "Connexion GitHub (premiere utilisation)" -ForegroundColor Cyan
    $r = Read-Host "Depot [$($cfg.repo)]"
    if ($r) { $cfg.repo = $r.Trim() }
    Write-Host "Depot PRIVE : collez un jeton d'acces personnel (permission Contents : Read-only)."
    Write-Host "Depot public : laissez vide."
    $sec = Read-Host "Jeton GitHub" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try { $cfg.token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    $out = @{ repo = $cfg.repo; branch = $cfg.branch }
    if ($cfg.token) { $out.tokenProtected = (ConvertFrom-SecureString $sec) }
    $out | ConvertTo-Json | Set-Content -Path $cfgPath -Encoding UTF8
    Write-Host "Configuration enregistree dans github.json (jeton chiffre pour votre compte Windows)." -ForegroundColor Green
}
if ($cfg.repo -notmatch '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$') { Fail "Depot invalide : $($cfg.repo) (format attendu : proprietaire/depot)" }

$headers = @{ 'User-Agent' = 'NetworkSimulator-Updater'; 'X-GitHub-Api-Version' = '2022-11-28' }
if ($cfg.token) { $headers['Authorization'] = "Bearer $($cfg.token)" }

function Explain($ex) {
    $code = 0
    try { $code = [int]$ex.Exception.Response.StatusCode } catch {}
    if ($code -eq 401) { return "GitHub a refuse le jeton (invalide ou expire). Relancez avec -ResetToken." }
    if ($code -eq 404) { return "Depot introuvable. S'il est prive, verifiez le jeton et ses droits (Contents : Read-only) : relancez avec -ResetToken." }
    if ($code -eq 403) { return "Acces refuse ou limite de requetes GitHub atteinte (HTTP 403). Utilisez un jeton ou reessayez plus tard." }
    return "Impossible de joindre GitHub : $($ex.Exception.Message)"
}

# --- Versions --------------------------------------------------------------------------------
$localPkg = Join-Path $root 'package.json'
if (-not (Test-Path $localPkg)) { Fail "package.json introuvable dans $root : lancez le script depuis le dossier du simulateur." }
$localVersion = [string]((Get-Content $localPkg -Raw | ConvertFrom-Json).version)

Write-Host "Depot : $($cfg.repo) (branche $($cfg.branch))"
Write-Host "Version locale : $localVersion"
try {
    $h = $headers.Clone(); $h['Accept'] = 'application/vnd.github.raw+json'
    $resp = Invoke-WebRequest -UseBasicParsing -Uri "$api/repos/$($cfg.repo)/contents/package.json?ref=$($cfg.branch)" -Headers $h
    $content = $resp.Content
    if ($content -is [byte[]]) { $content = [Text.Encoding]::UTF8.GetString($content) }
    $remoteVersion = [string](($content | ConvertFrom-Json).version)
} catch { Fail (Explain $_) }
Write-Host "Version GitHub : $remoteVersion"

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
        Invoke-WebRequest -UseBasicParsing -Uri "$api/repos/$($cfg.repo)/zipball/$($cfg.branch)" -Headers $h -OutFile $zip
    } catch { Fail (Explain $_) }
    $ex = Join-Path $tmp 'src'
    Expand-Archive -Path $zip -DestinationPath $ex -Force
    $src = (Get-ChildItem $ex -Directory | Select-Object -First 1).FullName
    if (-not $src -or -not (Test-Path (Join-Path $src 'simulator.html'))) { Fail "L'archive telechargee ne contient pas le simulateur (simulator.html introuvable)." }

    # --- Sauvegarde puis remplacement -----------------------------------------------------------
    $bk = Join-Path $root ("_sauvegarde\v{0}_{1}" -f $localVersion, (Get-Date -Format 'yyyyMMdd-HHmmss'))
    Write-Host "Sauvegarde des fichiers actuels : $bk"
    $null = robocopy $root $bk /E /XD node_modules _sauvegarde .git /XF github.json /NFL /NDL /NJH /NJS /NP
    if ($LASTEXITCODE -ge 8) { Fail "La sauvegarde a echoue (robocopy code $LASTEXITCODE). Aucun fichier n'a ete modifie." }

    Write-Host "Remplacement des fichiers locaux..."
    $null = robocopy $src $root /E /XD node_modules _sauvegarde .git /XF github.json /NFL /NDL /NJH /NJS /NP
    if ($LASTEXITCODE -ge 8) { Fail "Le remplacement a echoue (robocopy code $LASTEXITCODE). Restaurez depuis $bk" }
}
finally { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }

Write-Host ""
Write-Host "Mise a jour terminee : $localVersion -> $remoteVersion" -ForegroundColor Green
Write-Host "Ancienne version sauvegardee dans : $bk"
Write-Host "Rouvrez simulator.html (Ctrl+F5 pour vider le cache du navigateur)."
exit 0
