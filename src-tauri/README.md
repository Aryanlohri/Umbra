# Umbra Windows Desktop Shell (Tauri v2)

Scaffold for packaging Umbra's static Next.js build (`../out`) as a lightweight native Windows desktop app with:

- System tray menu (`Show Umbra`, `New blank sheet`, `Drop ink / Clear eclipse`, `Quit`)
- Global hotkey (`Ctrl+Shift+Space`) to focus Umbra and roll in a fresh sheet
- Native clipboard plugin & least-privilege Tauri v2 capabilities
- Zero runtime dependency changes in the web app (`lib/desktop.ts` talks safely to `window.__TAURI_INTERNALS__`)

## Prerequisites (Windows)
- Node.js 18+ and npm
- Rust (`rustc` / `cargo` — detected `1.94.1` locally)
- Microsoft C++ Build Tools (Desktop development with C++) & WebView2 Runtime (preinstalled on Windows 11)

## Build locally

```bash
# Install JS deps (includes @tauri-apps/cli)
npm install

# Run in desktop dev mode
npm run desktop:dev

# Build native Windows .exe / .msi / NSIS setup installers
npm run desktop:build
```

Verified outputs (`tauri build` on Windows x64, Rust `1.94.1`):
- `src-tauri/target/release/umbra-desktop.exe` (release binary)
- `src-tauri/target/release/bundle/nsis/Umbra_0.1.0_x64-setup.exe` (`2.70 MiB`)
- `src-tauri/target/release/bundle/msi/Umbra_0.1.0_x64_en-US.msi` (`3.72 MiB`)

Icons under `src-tauri/icons/` were generated from `public/icon.svg` via `npx tauri icon public/icon.svg`.

### Planned native enhancements
- OS Credential Manager (`keyring`) for API keys instead of `localStorage`
- Win32 auto-paste into the active cursor
- Always-on-top native 3×5 quick-card window
