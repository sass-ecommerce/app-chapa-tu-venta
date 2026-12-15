#!/usr/bin/env bash
# Bumpea la versión, genera un IPA ad hoc con EAS (build local) y lo sube a Firebase App Distribution.
#
# Uso:
#   ./scripts/distribute-ios.sh [profile] [groups] ["release notes"] [bump]
#
# Ejemplos:
#   ./scripts/distribute-ios.sh
#   ./scripts/distribute-ios.sh preview testers
#   ./scripts/distribute-ios.sh preview "testers,qa" "Fix login con Google"
#   ./scripts/distribute-ios.sh preview testers "" minor   # bump minor en vez de patch
#
# Requiere: eas-cli logueado (npx eas login), firebase-tools logueado (firebase login),
# fastlane + CocoaPods instalados, y cuenta de Apple Developer con los UDIDs de los
# testers registrados (npx eas device:create). El perfil debe usar "distribution": "internal"
# (ad hoc); un build de store no se puede instalar desde Firebase.

set -euo pipefail

PROFILE="${1:-preview}"
GROUPS="${2:-testers}"
RELEASE_NOTES_INPUT="${3:-}"
BUMP_TYPE="${4:-patch}"

FIREBASE_PROJECT="chapa-tu-venta"
FIREBASE_APP_ID="${FIREBASE_IOS_APP_ID:-1:24588556096:ios:ccb931ead71cf769cb0ca5}"

cd "$(dirname "$0")/.."

if [[ -z "$FIREBASE_APP_ID" ]]; then
  echo "ERROR: falta el App ID de iOS en Firebase (FIREBASE_APP_ID en este script o env FIREBASE_IOS_APP_ID)." >&2
  exit 1
fi

echo "==> Bumpeando versión ($BUMP_TYPE)..."
NEW_VERSION="$(node scripts/bump-version.js "$BUMP_TYPE")"
echo "==> Nueva versión: $NEW_VERSION"

RELEASE_NOTES="${RELEASE_NOTES_INPUT:-Build $PROFILE $NEW_VERSION - $(date '+%Y-%m-%d %H:%M')}"

OUTPUT_IPA="build-$(date +%s).ipa"

echo "==> Generando IPA (perfil: $PROFILE)..."
npx eas build --platform ios --profile "$PROFILE" --local --non-interactive --output "$OUTPUT_IPA"

echo "==> Subiendo $OUTPUT_IPA a Firebase App Distribution..."
firebase appdistribution:distribute "$OUTPUT_IPA" \
  --app "$FIREBASE_APP_ID" \
  --project "$FIREBASE_PROJECT" \
  --groups "$GROUPS" \
  --release-notes "$RELEASE_NOTES"

echo "==> Listo. Versión $NEW_VERSION distribuida. IPA local: $OUTPUT_IPA"
echo "==> Recordá commitear el bump de versión (app.json / package.json)."
