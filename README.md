<p align="center">
  <img src="build/icon.png" width="112" alt="Prolog Studio icon">
</p>

<h1 align="center">Prolog Studio</h1>

<p align="center">
  <b>English</b> ·
  <a href="README.fa.md">فارسی</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.az.md">Azərbaycanca</a> ·
  <a href="README.ar.md">العربية</a> ·
  <a href="README.de.md">Deutsch</a>
</p>

<p align="center">
  A small, VS Code-style IDE for <a href="https://www.swi-prolog.org/">SWI-Prolog</a> on macOS.
</p>

<p align="center">
  <a href="https://github.com/erkinazizi/PrologIDE/releases/latest"><b>⬇ Download for Mac</b></a>
  &nbsp;·&nbsp; Apple Silicon &amp; Intel &nbsp;·&nbsp; macOS 12+
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Prolog Studio — editor, outline and Prolog console" width="900">
</p>

---

## Features

- **Prolog editor** built on Monaco (the editor inside VS Code): syntax highlighting, bracket matching, tabs, dark and light themes
- **Built-in Prolog console**: load a file with ⌘R, type queries, step through answers with `;` like the real toplevel; `read/1` works too
- **Errors as you type**: syntax errors and singleton variables are underlined live; load errors show up in the console with clickable `file:line` links
- **Autocomplete and docs**: your own predicates plus SWI-Prolog built-ins, with signatures and short explanations on hover
- **Explorer and outline**: open a folder, jump to any predicate, ⌘-click to go to a definition
- **Safe stop**: ⌘. stops an infinite loop, restarts Prolog and reloads your file
- **SWI-Prolog built in**: the app comes with SWI-Prolog 11, so there is nothing else to install

## Install

1. Download **Prolog-Studio-…-mac.dmg** from the [latest release](https://github.com/erkinazizi/PrologIDE/releases/latest).
2. Open it and drag **Prolog Studio** into **Applications**.
3. **First launch:** this version isn't notarized by Apple yet, so macOS blocks it the first time.
   Open **System Settings ▸ Privacy & Security**, scroll down and click **Open Anyway**.
   <details><summary>Or use Terminal</summary>

   ```bash
   xattr -dr com.apple.quarantine "/Applications/Prolog Studio.app"
   ```
   </details>
4. That's it. **SWI-Prolog is included** in the app, so you don't need to install anything else.
   <sub>Version 0.1.0 doesn't include it yet: there, install it with `brew install swi-prolog` or from [swi-prolog.org](https://www.swi-prolog.org/download/stable).</sub>

## Getting started

1. Click **Open Example** on the welcome screen, or open your own `.pl` file.
2. Press **⌘R** to load it.
3. Type a query in the console, for example `parent(ali, X).`, and press **Enter**.

| Key | What it does |
|---|---|
| ⌘R | Save and load (consult) the current file |
| Enter (console) | Run the query |
| `;` / `.` (console, empty input) | Next answer / finish |
| ⌘. | Stop a running query |
| ⌘Enter (editor) | Run the selected text or current line as a query |
| ⌘/ | Toggle `%` comment |
| ⇧⌥F | Tidy up (format) the file |
| ⌘J / ⌘B | Show/hide console / sidebar |
| ⌘ click | Go to a predicate's definition |
| ↑ / ↓ (console) | Query history |

While a query is running, the console prompt changes to `|:`. Whatever you type there goes to your program's `read/1`.

---

## Development

```bash
brew install swi-prolog node
git clone https://github.com/erkinazizi/PrologIDE.git
cd PrologIDE
npm install
npm start
```

### Building the installer

Every build command first runs `npm run fetch-swipl`. It downloads the official SWI-Prolog macOS package (version and SHA-256 are pinned in `scripts/fetch-swipl.sh`), checks it and unpacks it into `vendor/swipl`, which ships inside the app as `Resources/swipl`. `npm start` uses that copy too once it exists. Otherwise it falls back to a SWI-Prolog installed on the Mac.

Keep the project **outside Desktop and Documents**. iCloud syncing adds file attributes there that break code signing.

| Command | Result |
|---|---|
| `npm run dist:unsigned` | universal `.dmg` in `dist/`, ad-hoc signed (users need *Open Anyway*) |
| `./scripts/build-mac.sh` | signed with a **Developer ID Application** certificate and notarized by Apple: opens with no warning |

`build-mac.sh` asks for your Apple ID, Team ID and an app-specific password the first time. It can save them in `.env.signing`, which is git-ignored.

**GitHub Actions:** `.github/workflows/release.yml` builds the `.dmg` on a GitHub Mac and attaches it to the release whenever a `v*` tag is pushed. Without the secrets below it makes an unsigned build. With them it signs and notarizes.

| Secret | Value |
|---|---|
| `MAC_CERT_P12_BASE64` | Developer ID certificate exported from Keychain Access as `.p12`, then `base64 -i cert.p12 \| pbcopy` |
| `MAC_CERT_PASSWORD` | the password of that `.p12` |
| `APPLE_ID` | your Apple ID email |
| `APPLE_APP_SPECIFIC_PASSWORD` | from account.apple.com ▸ App-Specific Passwords |
| `APPLE_TEAM_ID` | your 10-character Team ID |

### Project layout

```
prolog/bridge.pl        JSON protocol between the editor and swipl
src/main.js             Electron main process: window, menus, files, the swipl process
src/preload.js          the small API the window is allowed to use
src/renderer/           editor UI: Monaco, tabs, explorer, console
samples/family.pl       example program
scripts/build-mac.sh    signed + notarized build
scripts/fetch-swipl.sh  downloads SWI-Prolog to bundle inside the app
build/                  app icon and macOS entitlements
```

## License

[MIT](LICENSE) © 2026 Erkin Azizi

The app bundles [SWI-Prolog](https://www.swi-prolog.org/), which is distributed under the BSD-2-Clause license. Its license file is included in the app.
