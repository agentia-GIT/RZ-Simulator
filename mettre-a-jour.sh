#!/usr/bin/env bash
# Network Simulator - mise à jour des fichiers locaux depuis GitHub (Linux / macOS).
# Dépôt privé : jeton d'accès personnel (permission « Contents : Read-only »), demandé une fois et
# enregistré dans github.json (droits 600, en clair : ne partagez pas ce fichier).
# Usage : ./mettre-a-jour.sh [--force] [--reset-token] [--repo proprietaire/depot] [--branch main]
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CFG="$ROOT/github.json"
API="${RZ_API_BASE:-https://api.github.com}"; API="${API%/}"
REPO="agentia-GIT/RZ-Simulator"; BRANCH="main"; TOKEN=""; FORCE=0; RESET=0; ARG_REPO=""; ARG_BRANCH=""
while [ $# -gt 0 ]; do
  case "$1" in
    --force) FORCE=1;; --reset-token) RESET=1;;
    --repo) ARG_REPO="$2"; shift;; --branch) ARG_BRANCH="$2"; shift;;
    *) echo "Option inconnue : $1"; exit 2;;
  esac; shift
done
fail() { echo; echo "ERREUR : $*" >&2; exit 1; }
command -v curl >/dev/null || fail "curl est requis."
command -v python3 >/dev/null || fail "python3 est requis."
jget() { python3 -c 'import json,sys
try: print(json.load(open(sys.argv[1])).get(sys.argv[2],""))
except Exception: print("")' "$1" "$2"; }

if [ -f "$CFG" ]; then
  v="$(jget "$CFG" repo)"; [ -n "$v" ] && REPO="$v"
  v="$(jget "$CFG" branch)"; [ -n "$v" ] && BRANCH="$v"
  [ "$RESET" = 0 ] && TOKEN="$(jget "$CFG" token)"
fi
[ -n "$ARG_REPO" ] && REPO="$ARG_REPO"; [ -n "$ARG_BRANCH" ] && BRANCH="$ARG_BRANCH"

if [ ! -f "$CFG" ] || [ "$RESET" = 1 ]; then
  echo "Connexion GitHub (première utilisation)"
  read -r -p "Dépôt [$REPO] : " r; [ -n "$r" ] && REPO="$r"
  echo "Dépôt PRIVÉ : collez un jeton d'accès personnel (Contents : Read-only). Dépôt public : laissez vide."
  read -r -s -p "Jeton GitHub : " TOKEN; echo
  ( umask 077; python3 -c 'import json,sys; json.dump({"repo":sys.argv[1],"branch":sys.argv[2],"token":sys.argv[3]},open(sys.argv[4],"w"),indent=2)' "$REPO" "$BRANCH" "$TOKEN" "$CFG" )
  chmod 600 "$CFG"; echo "Configuration enregistrée dans github.json."
fi
echo "$REPO" | grep -Eq '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$' || fail "Dépôt invalide : $REPO (format attendu : proprietaire/depot)"

AUTH=(); [ -n "$TOKEN" ] && AUTH=(-H "Authorization: Bearer $TOKEN")
explain() {
  case "$1" in
    401) echo "GitHub a refusé le jeton (invalide ou expiré). Relancez avec --reset-token.";;
    404) echo "Dépôt introuvable. S'il est privé, vérifiez le jeton et ses droits (Contents : Read-only) : --reset-token.";;
    403) echo "Accès refusé ou limite de requêtes GitHub atteinte (HTTP 403).";;
    000) echo "Impossible de joindre GitHub (réseau).";;
    *)   echo "Erreur HTTP $1.";;
  esac
}
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
LOCAL="$(jget "$ROOT/package.json" version)"; [ -n "$LOCAL" ] || fail "package.json introuvable ou illisible dans $ROOT."
echo "Dépôt : $REPO (branche $BRANCH)"; echo "Version locale : $LOCAL"

code="$(curl -sS -o "$TMP/pkg.json" -w '%{http_code}' -L "${AUTH[@]}" -H 'Accept: application/vnd.github.raw+json' -H 'X-GitHub-Api-Version: 2022-11-28' -A NetworkSimulator-Updater "$API/repos/$REPO/contents/package.json?ref=$BRANCH" || true)"
[ "$code" = 200 ] || fail "$(explain "$code")"
REMOTE="$(jget "$TMP/pkg.json" version)"; echo "Version GitHub : $REMOTE"
newer() { [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | tail -n1)" = "$1" ] && [ "$1" != "$2" ]; }
if [ "$FORCE" = 0 ] && ! newer "$REMOTE" "$LOCAL"; then echo; echo "Vous utilisez déjà la dernière version. (--force pour réinstaller.)"; exit 0; fi

echo "Téléchargement..."
code="$(curl -sS -o "$TMP/update.zip" -w '%{http_code}' -L "${AUTH[@]}" -H 'Accept: application/vnd.github+json' -H 'X-GitHub-Api-Version: 2022-11-28' -A NetworkSimulator-Updater "$API/repos/$REPO/zipball/$BRANCH" || true)"
[ "$code" = 200 ] || fail "$(explain "$code")"
mkdir -p "$TMP/x"
if command -v unzip >/dev/null; then unzip -q "$TMP/update.zip" -d "$TMP/x"; else python3 -m zipfile -e "$TMP/update.zip" "$TMP/x"; fi
SRC="$(find "$TMP/x" -mindepth 1 -maxdepth 1 -type d | head -n1)"
[ -f "$SRC/simulator.html" ] || fail "L'archive téléchargée ne contient pas le simulateur (simulator.html introuvable)."

BK="$ROOT/_sauvegarde/v${LOCAL}_$(date +%Y%m%d-%H%M%S)"
echo "Sauvegarde des fichiers actuels : $BK"
mkdir -p "$BK"
( cd "$ROOT" && tar --exclude=./node_modules --exclude=./_sauvegarde --exclude=./.git --exclude=./github.json -cf - . ) | tar -xf - -C "$BK" || fail "La sauvegarde a échoué. Aucun fichier n'a été modifié."
echo "Remplacement des fichiers locaux..."
( cd "$SRC" && tar --exclude=./node_modules --exclude=./.git --exclude=./github.json -cf - . ) | tar -xf - -C "$ROOT" || fail "Le remplacement a échoué. Restaurez depuis $BK"
chmod +x "$ROOT/mettre-a-jour.sh" 2>/dev/null || true
echo; echo "Mise à jour terminée : $LOCAL -> $REMOTE"; echo "Ancienne version sauvegardée dans : $BK"
echo "Rouvrez simulator.html (Ctrl+F5 pour vider le cache du navigateur)."
