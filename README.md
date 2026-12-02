# Prolog Studio

A small VS Code-style IDE for SWI-Prolog on macOS (Electron + Monaco).

## Run it

```bash
brew install swi-prolog      # once, if you don't have it
cd ~/PrologIDE
npm install                  # once
npm start
```

## Make the installer (.dmg) for other people

The installer is one universal `.dmg` (Apple Silicon + Intel, macOS 12+),
signed with your Developer ID and notarized by Apple, so it opens without
any security warning on other Macs.

**On your Mac:**

```bash
./scripts/build-mac.sh
```

The first time it asks for your Apple ID, Team ID and an app-specific password
(it can remember them in `.env.signing`, which is never committed). The result
is `dist/Prolog-Studio-0.1.0-mac.dmg`.

You need a **Developer ID Application** certificate in your keychain:
Xcode ▸ Settings ▸ Accounts ▸ your team ▸ Manage Certificates ▸ + ▸ Developer ID Application.

**Or let GitHub build it:** push the project to GitHub, add these repository
secrets (Settings ▸ Secrets and variables ▸ Actions), then push a tag
(`git tag v0.1.0 && git push --tags`). The `.dmg` is attached to the release.

| Secret | Value |
|---|---|
| `MAC_CERT_P12_BASE64` | your Developer ID certificate exported from Keychain Access as .p12, then `base64 -i cert.p12 \| pbcopy` |
| `MAC_CERT_PASSWORD` | the password you gave the .p12 |
| `APPLE_ID` | your Apple ID email |
| `APPLE_APP_SPECIFIC_PASSWORD` | from account.apple.com ▸ App-Specific Passwords |
| `APPLE_TEAM_ID` | your 10-character Team ID |

Users still need SWI-Prolog itself — on first launch Prolog Studio shows a
setup screen that links to the download and finds it automatically afterwards.

Quick local build without signing (only for your own Mac): `npm run dist:unsigned`.

## Using it

| Key | What it does |
|---|---|
| ⌘R | Save and consult (load) the current file |
| Enter (console) | Run the query |
| `;` / `.` (console, empty input) | Next answer / finish |
| ⌘. | Stop a running query (restarts Prolog and reloads your file) |
| ⌘Enter (editor) | Run the selected text or current line as a query |
| ⌘/ | Toggle `%` comment |
| ⇧⌥F | Tidy up (format) the file |
| ⌘J / ⌘B | Show/hide console / sidebar |
| ⌘ click | Go to a predicate's definition |
| ↑ / ↓ (console) | Query history |

While a query runs, the console prompt turns into `|:` — whatever you type
there goes to `read/1`.

Errors and singleton-variable warnings are underlined as you type; errors
from loading the file appear in the console with clickable `file:line` links.

If swipl isn't found automatically: **Run ▸ Choose swipl Executable…**

## Layout

```
prolog/bridge.pl         JSON protocol between the editor and swipl
src/main.js              Electron main process (window, menus, files, swipl process)
src/preload.js           safe API exposed to the window
src/renderer/            editor UI (Monaco, tabs, explorer, console)
samples/family.pl        example program
```
# PrologIDE
