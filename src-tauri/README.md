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
# 1. Install Tauri CLI (once, globally or as devDependency)
npm install -D @tauri-apps/cli@^2

# 2. Generate Windows .ico/.png assets from public/icon.svg
npx tauri icon public/icon.svg

# 3. Run in desktop dev mode
npx tauri dev

# 4. Build native Windows .msi / .exe installer
npx tauri build
```

Note: This scaffold has not been compiled with `cargo build` inside this web-first pass yet because `icons/icon.ico` is generated from `public/icon.svg` via `npx tauri icon public/icon.svg`. Next enhancements once built: OS Credential Manager (`keyring`) for API keys and Win32 auto-paste into the active cursor.
