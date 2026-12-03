# Focus Mode — Companion Agent

Local companion desktop agent for **Focus Mode — Distraction Lockdown Dashboard (PS14)**.

## Architecture (`Web ↔ Local Agent ↔ OS`)

- **Local-only WebSocket Bridge (`127.0.0.1:4545`)**: The web dashboard connects to `ws://127.0.0.1:4545`. The agent never binds to `0.0.0.0` and is never reachable from the internet.
- **OS Interface (`FocusController`)**: All OS-level work is isolated behind `enterFocus()`, `exitFocus()`, and `getState()` in `src/focus/focusManager.js`:
  - **Windows (`src/focus/windows.js`)**: Enumerates visible top-level windows via Win32 `user32.dll` (`EnumWindows`, `IsWindowVisible`, `IsIconic`, `IsZoomed`), minimizes non-allow-listed windows (`SW_MINIMIZE`), continuously watches for distracting windows opened mid-session, and restores their exact state (`SW_RESTORE` / `SW_SHOWMAXIMIZED`) on exit.
  - **macOS (`src/focus/macos.js`)**: Uses `osascript` / `System Events` to hide non-allow-listed apps and unhide them on exit.
- **Safety & Consent**:
  - **Explicit 6-digit Pairing**: Cryptographically random, short-lived (10 min), single-use, verified via SHA-256 hash (`src/pairing/pairing.js`).
  - **Protected Allow-list (`src/allowlist/allowlist.js`)**: Browsers, the agent itself, and OS-critical processes can never be removed.
  - **Fail-safe Recovery (`src/state/state.js`, `src/focus/restore.js`)**: Persists minimized window handles to disk; if the agent crashes mid-session, it automatically restores all windows on next launch.
  - **Sleep/Wake Reconciliation**: Uses Electron `powerMonitor` to reconcile active session timers on wake.
  - **Escape Hatch**: User can always click **End Focus Now** from the system tray menu or companion window, even if the browser dashboard is closed.

## Setup & Run

```bash
cd agent
npm install
npm test      # run automated unit & WebSocket protocol tests
npm start     # launch the Electron companion agent
```

## Building Downloadable Installers (for Website Distribution)

To generate the downloadable builds in `agent/dist/` that your web dashboard's `/settings` and `/` pages link to:

```bash
# Windows NSIS Installer (FocusModeAgent-Setup-1.0.0.exe) + Portable EXE
npm run build:win

# macOS DMG (run on macOS)
npm run build:mac
```
