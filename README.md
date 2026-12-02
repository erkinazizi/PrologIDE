<p align="center">
  <img src="build/icon.png" width="112" alt="Prolog Studio icon">
</p>

<h1 align="center">Prolog Studio</h1>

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
- **Setup screen**: if SWI-Prolog isn't installed yet, the app tells you how to get it

## Install

1. Download **Prolog-Studio-0.1.0-mac.dmg** from the [latest release](https://github.com/erkinazizi/PrologIDE/releases/latest).
2. Open it and drag **Prolog Studio** into **Applications**.
3. **First launch:** this version isn't notarized by Apple yet, so macOS blocks it the first time.
   Open **System Settings ▸ Privacy & Security**, scroll down and click **Open Anyway**.
   <details><summary>Or use Terminal</summary>

   ```bash
   xattr -dr com.apple.quarantine "/Applications/Prolog Studio.app"
   ```
   </details>
4. Install **SWI-Prolog** (free) if you don't have it. Either download it from
   [swi-prolog.org](https://www.swi-prolog.org/download/stable) or run:
   ```bash
   brew install swi-prolog
   ```
   Prolog Studio finds it automatically. If it doesn't, use **Run ▸ Choose swipl Executable…**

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

## راهنمای فارسی

**Prolog Studio** یک محیط برنامه‌نویسی ساده و شبیه VS Code برای زبان پرولوگ (SWI-Prolog) روی مک است.

**نصب:**
۱. فایل `Prolog-Studio-0.1.0-mac.dmg` را از [صفحهٔ Releases](https://github.com/erkinazizi/PrologIDE/releases/latest) دانلود کنید.
۲. فایل را باز کنید و **Prolog Studio** را به پوشهٔ **Applications** بکشید.
۳. بار اول macOS اجازهٔ اجرا نمی‌دهد. به **System Settings ▸ Privacy & Security** بروید و **Open Anyway** را بزنید.
۴. اگر SWI-Prolog نصب نیست، از [swi-prolog.org](https://www.swi-prolog.org/download/stable) دانلودش کنید یا در Terminal بزنید: `brew install swi-prolog`

**استفاده:** فایل `.pl` را باز کنید، با **⌘R** آن را بارگذاری کنید، و در کنسول پایین query بنویسید و Enter بزنید. برای جواب بعدی `;` و برای پایان `.` را بزنید.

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
build/                  app icon and macOS entitlements
```

## License

[MIT](LICENSE) © 2026 Erkin Azizi
