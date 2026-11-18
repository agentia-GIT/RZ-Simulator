#!/usr/bin/env bash
# Network Simulator - mise à jour des fichiers locaux (Linux / macOS).
# Compare la version locale à la dernière version disponible, sauvegarde les fichiers actuels dans
# _sauvegarde/ puis les remplace. L'adresse du dépôt est lue dans js/Globals.js (repositoryUrl).
# Usage : ./mettre-a-jour.sh [--force] [--repo proprietaire/depot] [--branch main]
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API="${RZ_API_BASE:-https://api.github.com}"; API="${API%/}"
REPO=""; BRANCH="main"; FORCE=0
while [ $# -gt 0 ]; do
  case "$1" in
    --force) FORCE=1;; --repo) REPO="$2"; shift;; --branch) BRANCH="$2"; shift;;
    *) echo "Option inconnue : $1"; exit 2;;
  esac; shift
done
fail() { echo; echo "ERREUR : $*" >&2; exit 1; }
command -v curl >/dev/null || fail "curl est requis."
command -v python3 >/dev/null || fail "python3 est requis."
jget() { python3 -c 'import json,sys
try: print(json.load(open(sys.argv[1])).get(sys.argv[2],""))
except Exception: print("")' "$1" "$2"; }

if [ -z "$REPO" ] && [ -f "$ROOT/js/Globals.js" ]; then
  REPO="$(sed -n 's#.*repositoryUrl:[[:space:]]*"https://github.com/\([A-Za-z0-9_.-]*/[A-Za-z0-9_.-]*\)".*#\1#p' "$ROOT/js/Globals.js" | head -n1)"
  REPO="${REPO%.git}"
fi
echo "$REPO" | grep -Eq '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$' || fail "Adresse de mise à jour introuvable : utilisez --repo proprietaire/depot."

explain() {
  case "$1" in
    404) echo "Version introuvable sur le serveur de mise à jour (HTTP 404).";;
    403) echo "Limite de requêtes atteinte (HTTP 403). Réessayez plus tard.";;
    000) echo "Impossible de joindre le serveur de mise à jour (réseau).";;
    *)   echo "Erreur HTTP $1.";;
  esac
}
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
LOCAL="$(jget "$ROOT/package.json" version)"; [ -n "$LOCAL" ] || fail "package.json introuvable ou illisible dans $ROOT."
echo "Version locale : $LOCAL"

code="$(curl -sS -o "$TMP/pkg.json" -w '%{http_code}' -L -H 'Accept: application/vnd.github.raw+json' -H 'X-GitHub-Api-Version: 2022-11-28' -A NetworkSimulator-Updater "$API/repos/$REPO/contents/package.json?ref=$BRANCH" || true)"
[ "$code" = 200 ] || fail "$(explain "$code")"
REMOTE="$(jget "$TMP/pkg.json" version)"; echo "Dernière version : $REMOTE"
newer() { [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | tail -n1)" = "$1" ] && [ "$1" != "$2" ]; }
if [ "$FORCE" = 0 ] && ! newer "$REMOTE" "$LOCAL"; then echo; echo "Vous utilisez déjà la dernière version. (--force pour réinstaller.)"; exit 0; fi

echo "Téléchargement..."
code="$(curl -sS -o "$TMP/update.zip" -w '%{http_code}' -L -H 'Accept: application/vnd.github+json' -H 'X-GitHub-Api-Version: 2022-11-28' -A NetworkSimulator-Updater "$API/repos/$REPO/zipball/$BRANCH" || true)"
[ "$code" = 200 ] || fail "$(explain "$code")"
mkdir -p "$TMP/x"
if command -v unzip >/dev/null; then unzip -q "$TMP/update.zip" -d "$TMP/x"; else python3 -m zipfile -e "$TMP/update.zip" "$TMP/x"; fi
SRC="$(find "$TMP/x" -mindepth 1 -maxdepth 1 -type d | head -n1)"
[ -f "$SRC/simulator.html" ] || fail "L'archive téléchargée ne contient pas le simulateur (simulator.html introuvable)."

BK="$ROOT/_sauvegarde/v${LOCAL}_$(date +%Y%m%d-%H%M%S)"
echo "Sauvegarde des fichiers actuels : $BK"
mkdir -p "$BK"
( cd "$ROOT" && tar --exclude=./node_modules --exclude=./_sauvegarde --exclude=./.git -cf - . ) | tar -xf - -C "$BK" || fail "La sauvegarde a échoué. Aucun fichier n'a été modifié."
echo "Remplacement des fichiers locaux..."
( cd "$SRC" && tar --exclude=./node_modules --exclude=./.git -cf - . ) | tar -xf - -C "$ROOT" || fail "Le remplacement a échoué. Restaurez depuis $BK"
chmod +x "$ROOT/mettre-a-jour.sh" 2>/dev/null || true
echo; echo "Mise à jour terminée : $LOCAL -> $REMOTE"; echo "Ancienne version sauvegardée dans : $BK"
echo "Rouvrez simulator.html (Ctrl+F5 pour vider le cache du navigateur)."
