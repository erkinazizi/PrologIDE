#!/usr/bin/env bash
# Downloads the official SWI-Prolog macOS package and unpacks it into
# vendor/swipl, so it can be shipped inside Prolog Studio.app.
# Users then don't have to install SWI-Prolog themselves.
#
# Runs automatically before `npm run dist`. Safe to run again: it does nothing
# when the right version is already there.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="11.0.1-1"
SHA256="28e54d8f9dbb500a101eed44fa620b6a95567f8d058f921075f215c28f2db711"
URL="https://www.swi-prolog.org/download/stable/bin/swipl-${VERSION}.fat.pkg"

DEST="vendor/swipl"
CACHE="build/cache"
PKG="${CACHE}/swipl-${VERSION}.fat.pkg"
EXE="${DEST}/Applications/swipl-win.app/Contents/MacOS/swipl"
HOME_DIR="${DEST}/Library/Frameworks/swipl.framework/Versions/A/Resources/swipl"

[[ "$(uname)" == "Darwin" ]] || { echo "fetch-swipl: needs macOS (pkgutil)"; exit 1; }

if [[ -x "${EXE}" && "$(cat "${DEST}/VERSION" 2>/dev/null)" == "${VERSION}" ]]; then
  echo "▸ SWI-Prolog ${VERSION} already in ${DEST}"
  exit 0
fi

mkdir -p "${CACHE}"
if [[ ! -f "${PKG}" ]] || ! echo "${SHA256}  ${PKG}" | shasum -a 256 -c --status; then
  echo "▸ Downloading SWI-Prolog ${VERSION}…"
  curl -fL --progress-bar -o "${PKG}.part" "${URL}"
  mv "${PKG}.part" "${PKG}"
fi
echo "${SHA256}  ${PKG}" | shasum -a 256 -c --status \
  || { echo "✗ Checksum mismatch for ${PKG} — refusing to bundle it."; rm -f "${PKG}"; exit 1; }

echo "▸ Unpacking…"
TMP="$(mktemp -d)"
trap 'rm -rf "${TMP}"' EXIT
pkgutil --expand-full "${PKG}" "${TMP}/x"
PAYLOAD="$(find "${TMP}/x" -maxdepth 2 -type d -name Payload | head -1)"
[[ -d "${PAYLOAD}/Applications/swipl-win.app" && -d "${PAYLOAD}/Library/Frameworks/swipl.framework" ]] \
  || { echo "✗ Unexpected package layout in ${PAYLOAD}"; exit 1; }

rm -rf "${DEST}"
mkdir -p "${DEST}"
# Keep the Applications/ + Library/Frameworks/ layout: the swipl binary finds
# its framework through @executable_path/../../../../Library/Frameworks.
ditto "${PAYLOAD}/Applications" "${DEST}/Applications"
ditto "${PAYLOAD}/Library" "${DEST}/Library"

# Strip Finder/iCloud metadata — codesign refuses files that carry it.
find "${DEST}" \( -name '._*' -o -name '.DS_Store' \) -delete
xattr -cr "${DEST}"
cp "${HOME_DIR}/LICENSE" "${DEST}/LICENSE-SWI-Prolog" 2>/dev/null || true
echo "${VERSION}" > "${DEST}/VERSION"

echo "▸ Testing the bundled swipl…"
SWI_HOME_DIR="${HOME_DIR}" "${EXE}" --version
SWI_HOME_DIR="${HOME_DIR}" "${EXE}" -q -g "use_module(library(http/json)), halt" \
  || { echo "✗ The bundled SWI-Prolog could not load its libraries"; exit 1; }
echo "✓ SWI-Prolog ${VERSION} ready in ${DEST} ($(du -sh "${DEST}" | cut -f1))"
