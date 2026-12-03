#!/usr/bin/env bash
# Builds "Prolog Studio" as a signed + notarized universal .dmg
# (runs on Apple Silicon and Intel Macs).
#
#   ./scripts/build-mac.sh            signed + notarized (needs your Apple Developer account)
#   ./scripts/build-mac.sh --unsigned quick local build, not for sharing
set -euo pipefail
cd "$(dirname "$0")/.."

[[ "$(uname)" == "Darwin" ]] || { echo "This has to run on a Mac."; exit 1; }
command -v npm >/dev/null || { echo "Node.js is missing:  brew install node"; exit 1; }

echo "▸ Installing dependencies…"
npm ci --no-audit --no-fund

if [[ "${1:-}" == "--unsigned" ]]; then
  npm run dist:unsigned
  ls -lh dist/*.dmg
  exit 0
fi

# 1. signing certificate
IDENTITY=$(security find-identity -v -p codesigning | grep "Developer ID Application" | head -1 || true)
if [[ -z "${IDENTITY}" ]]; then
  cat <<'MSG'
✗ No "Developer ID Application" certificate in your keychain.
  Create one: Xcode ▸ Settings ▸ Accounts ▸ (your team) ▸ Manage Certificates ▸ + ▸ Developer ID Application
  Then run this script again.  (Or use --unsigned for a local-only build.)
MSG
  exit 1
fi
echo "▸ Signing with: $(echo "${IDENTITY}" | sed 's/.*"\(.*\)"/\1/')"

# 2. notarization credentials (kept in .env.signing, which is git-ignored)
[[ -f .env.signing ]] && set -a && source .env.signing && set +a
if [[ -z "${APPLE_ID:-}" || -z "${APPLE_TEAM_ID:-}" || -z "${APPLE_APP_SPECIFIC_PASSWORD:-}" ]]; then
  echo "▸ Notarization needs your Apple ID and an app-specific password"
  echo "  (make one at https://account.apple.com ▸ Sign-In and Security ▸ App-Specific Passwords)"
  read -rp "  Apple ID email: " APPLE_ID
  read -rp "  Team ID (10 characters, developer.apple.com ▸ Membership): " APPLE_TEAM_ID
  read -rsp "  App-specific password: " APPLE_APP_SPECIFIC_PASSWORD; echo
  read -rp "  Save these in .env.signing for next time? [y/N] " SAVE
  if [[ "${SAVE}" =~ ^[Yy]$ ]]; then
    printf 'APPLE_ID=%q\nAPPLE_TEAM_ID=%q\nAPPLE_APP_SPECIFIC_PASSWORD=%q\n' \
      "${APPLE_ID}" "${APPLE_TEAM_ID}" "$APPLE_APP_SPECIFIC_PASSWORD" > .env.signing
    chmod 600 .env.signing
  fi
  export APPLE_ID APPLE_TEAM_ID APPLE_APP_SPECIFIC_PASSWORD
fi

echo "▸ Building, signing and notarizing (notarization can take a few minutes)…"
npm run dist -- --publish never

DMG=$(ls -t dist/*.dmg | head -1)
echo "▸ Checking the result…"
xcrun stapler validate "${DMG}" || true
spctl -a -vv -t install "dist/mac-universal/Prolog Studio.app" || true
echo
echo "✓ Ready to share: ${DMG} ($(du -h "${DMG}" | cut -f1))"
open -R "${DMG}"
