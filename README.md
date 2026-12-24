<div align="center">

<a href="https://github.com/Aryanlohri/Umbra">
  <img src="public/icon.svg" alt="Umbra icon — golden eclipse over a brass platen and terracotta ribbon" width="96" height="96" />
</a>

<h1><em>umbra</em></h1>

<p>
  <strong>A warm, tactile drafting desk and voice typewriter for the browser &amp; Windows.</strong><br />
  Speak into live graphite pencil. Strike into iron-gall ink above a precision brass platen roller.<br />
  Drop obsidian ink across the entire page when dusk arrives.
</p>

<p>
  <a href="https://github.com/Aryanlohri/Umbra/actions/workflows/check.yml"><img src="https://img.shields.io/github/actions/workflow/status/Aryanlohri/Umbra/check.yml?branch=main&style=flat-square&label=CI&color=b59352&labelColor=201a16" alt="CI status" /></a>
  <a href="https://github.com/Aryanlohri/Umbra/releases/latest"><img src="https://img.shields.io/github/v/release/Aryanlohri/Umbra?style=flat-square&label=release&color=b84a32&labelColor=201a16" alt="Latest release" /></a>
  <img src="https://img.shields.io/badge/Windows-3.5%20MB%20Tauri%20v2-d4b473?style=flat-square&labelColor=201a16" alt="Windows 3.5 MB Tauri v2" />
  <img src="https://img.shields.io/badge/Next.js-15.5%20static-ede4d3?style=flat-square&labelColor=201a16" alt="Next.js 15.5 static export" />
  <img src="https://img.shields.io/badge/runtime%20deps-0%20extra-8a6b32?style=flat-square&labelColor=201a16" alt="Zero extra runtime dependencies" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-b59352?style=flat-square&labelColor=201a16" alt="MIT License" /></a>
</p>

<p>
  <sub>
    <a href="#highlights">Highlights</a> &nbsp;·&nbsp;
    <a href="#web-vs-windows">Web vs Windows</a> &nbsp;·&nbsp;
    <a href="#getting-started">Getting Started</a> &nbsp;·&nbsp;
    <a href="#shortcuts--voice-commands">Shortcuts &amp; Voice</a> &nbsp;·&nbsp;
    <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
    <a href="#privacy--security">Privacy</a>
  </sub>
</p>

<br />

> *No account. No Umbra server. Local-first by design.*

</div>

---

## Highlights

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>Brass Platen &amp; Ribbon</h3>
      <p>Framed cotton paper emerges out of a knurled rubber and aged-brass platen with <strong>interactive fluted knobs</strong> (click to feed a line), rotating tread texture, twin ink spools, a woven <strong>Black ↔ Terracotta Red</strong> silk ribbon, double golden bell ripples, and a sighting needle that kicks with strike sparks.</p>
    </td>
    <td width="33%" valign="top">
      <h3>Liquid Ink-Spread Dark Mode</h3>
      <p>Press <strong>Ink / Dawn</strong> or <code>Ctrl+Shift+D</code> to watch a full-canvas multi-lobed obsidian ink blot bloom organically from the click point — with origin drop ring, capillary bleed, satellite droplets, wet meniscus sheen, and a synthesized wet-ink drop sound. Honors <code>prefers-reduced-motion</code>.</p>
    </td>
    <td width="33%" valign="top">
      <h3>Voice-to-Ink &amp; AI</h3>
      <p>Start zero-key with <strong>Browser Speech</strong> (live graphite pencil drafts), or connect <strong>Deepgram</strong> streaming, <strong>on-device Whisper</strong> (WebGPU/WASM), <strong>Groq Whisper</strong>, or local <strong>Ollama / LM Studio</strong> for hardened cleanup, structured blocks, and Voice Edit diffs.</p>
    </td>
  </tr>
</table>

### The Voice-to-Ink Pipeline

```mermaid
flowchart LR
  A(("Mic / Typing")) --> B["Graphite Pencil Draft"]
  B --> C{"Provider & Guards"}
  C -->|"Browser / Deepgram"| D["Offline Dev Syntax"]
  C -->|"Whisper + LLM"| E["Hallucination & Echo Guards"]
  E --> F["Structured Blocks"]
  D --> G["Iron-Gall / Terracotta Ink"]
  F --> G
  G --> H(("Carbon Copy · Exports · #s=… Share"))
```

### Everything Inside the Desk

<details open>
<summary><strong>Tactile Craft, Motion &amp; Audio</strong></summary>

- **Full-paper default + Framed Desk toggle:** Write edge-to-edge on cotton paper with an adaptive top scroll scrim, or zoom out to the smoked-walnut desk with backing sheets and fasteners.
- **Swappable surfaces & stationery:**
  - **Desk mats:** Smoked walnut · Olive felt · Charcoal slate · Cognac leather
  - **Paper tones:** Cream · Ivory · Grey · Kraft · Airmail · Obsidian
  - **Rulings:** Blank cotton · Dot grid · Ledger ruled · Graph *(mirrored live across stacked Tray cards)*
  - **Fasteners:** Brass clip · Binder clip · Cloth tape · Eclipse wax seal · Punched edge
- **Bespoke Web Audio synthesizer (zero audio files):** `key`, `space`, `backspace`, `return` ratchet, margin `bell`, `feed` roller, `page` turn, wet `ink` drop, two-stage `ribbon` lever click, and `clip` detent tick — 4 deterministic takes per sound, 3 profiles (**Heavy Desktop**, **Travel Portable**, **Soft Felt Desk**), plus custom WAV/MP3 sample uploads.
- **Crafted motion & tactile physics:** Eclipse splash curtain dissolve (*optional Skip setting*), **wet iron-gall ink drying** on struck glyphs, **folded dog-ear corners** & specular brass parallax on Tray cards, `rAF`-throttled cursor-tracking warm lamp glow, carriage-return flyback easing, breathing fountain-pen nib caret, bouncing `[x]` checkboxes, right-sliding **History** drawer with timeline ticks, beveled vintage keycaps, 18-segment analog **VU meter**, synchronized pen-draw SVG diagrams, and auto-dismiss toast progress bars.

</details>

<details>
<summary><strong>Organization, Blocks, Exports &amp; Sharing</strong></summary>

- **Brass Command Palette (`Ctrl/Cmd + K`):** Jump to any sheet or trigger actions (new sheet, flip ribbon, drop ink, toggle view, mute sound, open Desk settings, export Markdown) without leaving the keyboard.
- **Stacked Card Tray:** Staggered tilted cards with folio stamps (`NO. 01 · 23.12.26`), pinned state, **tags & filter chips**, **full arrow-key navigation** (`↑ ↓ ← →` / `Enter`), quick search, live rulings, an **Undo** toast for Recently Deleted, and a subtle bottom-anchored Windows download footer.
- **Directly editable structured blocks:** `title`, `text`, `quote`, `code` (with copy button), `table`, wrapping `checklist`, and hand-drawn SVG `diagram` — with **drag-and-drop reordering** (`⋮⋮`), **smart Markdown paste** (Slack/Notion/GitHub → Umbra blocks), **gutter Margin Notes**, and a keyboard-navigable **`/` slash menu**.
- **Carbon Copy & History:** Every AI-composed block preserves its raw spoken transcript for one-click peek/revert, and checkpoints can be scrubbed and restored anytime.
- **Voice Edit Mode:** Click the mic on any block to rewrite or convert it by voice with a before/after diff preview.
- **Zero-backend Shareable Links (`#s=…`):** Compresses the active sheet (`deflate-raw` via `CompressionStream` with base64url fallback) straight into the URL hash fragment. Recipients view a read-only sheet with **Copy .md**, **Ink / Dawn**, and **Save copy to my desk** — nothing touches a server.
- **Platen-framed Exports & Time-Lapse Replay:** **9:16 Time-Lapse Video Replay** (`.webm` reel export with live brass platen, sighting needle & wet-ink drying) · Copy plain text · Copy / Download **Markdown** (GFM tables, Mermaid diagrams & margin notes) · **Copy PNG card** · Save **4:5**, **16:9**, **9:16 Stories** cards · Save full-sheet PNG · **Print / Save as PDF** · custom Open Graph preview cards.
- **Installable Offline PWA + Responsive Mobile Layout:** `manifest.json`, eclipse SVG icon, shell-caching `sw.js`, `viewport-fit=cover` safe-area insets, and clean mobile/tablet breakpoints with zero horizontal overflow.

</details>

---

## Web vs Windows

| Capability | Web App (`out/`) | Windows App (Tauri v2) |
| :--- | :--- | :--- |
| **Footprint** | `68.5 kB` route *(static prerendered)* | **`3.45 MiB`** NSIS `.exe` · **`4.56 MiB`** `.msi` |
| **Download page** | `/` *(instant desk + Specimen Folio)* | `/download/` *(live platen demo & same-origin downloads)* |
| **Time-lapse replay** | 9:16 `.webm` video reel export | 9:16 `.webm` video reel export |
| **Voice & margin math** | Live blocks, mutations & `=` calc | Live blocks, mutations & `=` calc |
| **Custom 404 & OG** | Folio 404 + monograph social cards | Built-in native desktop bundle |
| **System tray menu** | — | Show, New sheet, Ink / Dawn, Quit |
| **Global shortcut** | Inside tab | **`Ctrl + Shift + Space`** from anywhere |
| **Storage & privacy** | IndexedDB / `localStorage` | Local WebView2 storage *(no Umbra server)* |
| **Voice & AI engines** | Browser, Deepgram, Groq, Whisper, Ollama | Browser, Deepgram, Groq, Whisper, Ollama |
| **Offline support** | PWA shell service worker (`v3`) | Built-in native desktop bundle |

> **Latest installers:** Download directly from `/downloads/Umbra-Setup.exe` & `/downloads/Umbra.msi` on the deployed site (streamed via [`api/download.js`](api/download.js)), or grab them from [GitHub Releases](https://github.com/Aryanlohri/Umbra/releases/latest) / `/download/`. Because builds are open-source and currently unsigned, Windows SmartScreen may prompt *"Windows protected your PC"* on first run — click **More info → Run anyway**, or build from source yourself.

---

## Getting Started

### Run Locally

```bash
git clone https://github.com/Aryanlohri/Umbra.git
cd Umbra
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). *(Chrome or Edge recommended for the zero-key Browser Speech API; Groq Whisper, Deepgram, local Whisper, and Ollama work in any modern browser with `MediaRecorder`.)*

### Verify, Test & Build

```bash
npm run typecheck      # Strict TypeScript check
npm test               # Native node:test unit suite (zero test framework deps)
npm run build          # Static export -> out/
npm run test:e2e       # Playwright E2E (Desktop Chrome + Pixel 7 mobile)
npm start              # Zero-dependency static preview server for out/
```

### Build the Native Windows App (`src-tauri/`)

```bash
npm run desktop:dev    # Live Tauri v2 desktop window
npm run desktop:build  # Release .exe, .msi & NSIS setup installers
```

See [src-tauri/README.md](src-tauri/README.md) for Windows prerequisites and outputs. Pushing a version tag (`git tag v0.1.2 && git push origin v0.1.2`) triggers [`.github/workflows/release-windows.yml`](.github/workflows/release-windows.yml) to build and publish both installers automatically.

### Deploy the Web App

Umbra exports as a pure static site (`output: 'export'` → `out/`):
- **Vercel:** Import `Aryanlohri/Umbra` directly — [`vercel.json`](vercel.json) is preconfigured (`"framework": null`, `"outputDirectory": "out"`, `"cleanUrls": true`) and rewrites `/downloads/Umbra-Setup.exe` and `/downloads/Umbra.msi` through [`api/download.js`](api/download.js) so Windows installers stream straight from your site domain.
- **Cloudflare Pages:** Build command `npm run build` · Output directory `out`.

### Optional: Connect Groq Whisper & AI Composition

1. Open **Desk → Speech & AI**.
2. Choose **Groq Whisper** *(free tier at [console.groq.com/keys](https://console.groq.com/keys))*, **Deepgram Streaming**, **Local Whisper (Offline)**, or **OpenAI-compatible / Ollama**.
3. Paste your API key or `http://localhost:...` endpoint, test your mic with the 18-segment VU meter, click **Test connection**, and return to any sheet.

---

## Shortcuts & Voice Commands

| Shortcut | Action |
| :--- | :--- |
| `Ctrl` / `Cmd` + `K` | Open brass command palette |
| Hold `Space` *(outside inputs)* | Push-to-talk dictation |
| Type directly *(outside inputs)* | Strike keys onto the active sheet |
| `/` *(outside inputs)* | Open block insert palette (`/title`, `/code`, `/table`, `/todo`, `/quote`, `/diagram`) |
| `↑ ↓ ← →` / `Enter` *(on Tray)* | Navigate and open saved sheets |
| `Ctrl` / `Cmd` + `Shift` + `D` | Drop ink / clear eclipse (dark & light mode wash) |
| `Ctrl` / `Cmd` + `Shift` + `R` | Flip two-tone ribbon (`BLK` ↔ `RED`) |
| `Ctrl` / `Cmd` + `N` | Roll in a fresh blank sheet |
| `Ctrl` / `Cmd` + `Z` / `Shift+Z` | Undo / Redo |
| `Ctrl` + `Shift` + `Space` *(Windows app)* | Bring Umbra to front & roll in a fresh sheet |
| `?` / `Esc` | Toggle Desk reference / close active overlay (or return to Tray) |

**Hands-free voice commands & mutations:**
- **Create live on paper** *(zero-key previews as you speak, upgraded in-place if AI is connected)*: `"make a table …"` (columns/rows or `"3 by 2"`) · `"write python code …"` · `"make a checklist …"` · `"draw a diagram A to B"` · `"add a quote …"` · `"make a title …"`
- **Edit existing blocks hands-free:** `"add a row …"` · `"check off …"` / `"uncheck …"` · `"add task …"` · `"connect A to B"` · `"add step …"` · `"turn that into a checklist / table / quote"`
- **Graphite Margin Calculator:** Say `"calculate 15% of 4,200"` / `"what is 240 times 1.18"` — or type any trailing `=` (`240 * 1.18 =`) and click the whispered graphite chip to strike it into ink.
- **Desk control:** `"red ribbon"` · `"black ribbon"` · `"drop ink"` · `"clear eclipse"` · `"margin note: …"` · `"new heading …"` · `"undo that"` · `"redo"` · `"fresh sheet"`

---

## Architecture

Zero extra runtime dependencies beyond `next`, `react`, and `react-dom`.

<details>
<summary><strong>Expand repository tree</strong></summary>

```text
app/
  layout.tsx                    # Self-hosted Fraunces, Courier Prime & IBM Plex Mono + OG metadata
  globals.css                   # Desk mats, rulings, wet-ink drying, dog-ear pins, 404 & print CSS
  page.tsx                      # Entry point mounting UmbraApp
  not-found.tsx                 # Custom Folio 404 route (exports out/404.html)
  download/page.tsx             # Static Windows download landing route (/download/)
api/
  download.js                   # Streaming same-origin Vercel release proxy (rate-limit-free)
public/
  og-desk.png                   # 1200×630 Open Graph monograph preview for /
  og-download.png               # 1200×630 Open Graph monograph preview for /download/
  sw.js                         # Network-first HTML PWA service worker (v3)
components/
  UmbraApp.tsx                  # App shell, IndexedDB hydration, Undo/Redo, splash & desktop events
  StudioView.tsx                # Stacked Card Tray, tags, keyboard nav & folio Desk settings
  LetterView.tsx                # Active drafting sheet, metrics, auto-dim focus & dictation
  DownloadLanding.tsx           # Interactive /download/ showcase with live platen & Dawn/Ink wash
  PlatenMechanism.tsx           # Rubber/brass platen roller, fluted knobs, spools & silk ribbon
  InkSpreadOverlay.tsx          # Full-viewport Canvas liquid ink-bleed theme transition
  SharedSheetView.tsx           # Read-only preview for zero-backend #s=… share links
  PaperChrome.tsx               # Desk backdrop, cursor lamp glow, cotton paper & fasteners
  CommandPalette.tsx            # Ctrl/Cmd+K brass command & sheet jump palette
  SlashMenu.tsx                 # Keyboard-navigable / block insert palette
  HistoryDrawer.tsx             # Sliding revision timeline drawer with char deltas
  ReplayModal.tsx               # 9:16 Canvas time-lapse replay & .webm video reel export
  NotFoundDesk.tsx              # Interactive Folio 404 page with eclipse wash & platen
  ShortcutSheet.tsx             # Desk reference modal with beveled vintage keycaps
  MiniWidget.tsx                # Corner 3×5 quick index card
  MicTester.tsx                 # 18-segment analog VU meter widget
  Icons.tsx                     # Crisp thin-stroke inline SVG icon set
  blocks/
    LetterBlockView.tsx         # Editable blocks, wrapping todos, ribbon ink & Carbon Copy
    DiagramBlock.tsx            # Deterministic hand-drawn SVG flowchart layout & editor
lib/
  types.ts                      # Domain types, palettes, tags, word/read-time & Markdown helpers
  store.ts                      # IndexedDB persistence with localStorage fallback & 30-day trash
  paper.ts                      # Seamless procedural cotton-paper grain generator
  audio.ts                      # Multi-take Web Audio synthesizer, profiles & custom sample loader
  speech.ts                     # Pluggable Browser, Deepgram, Local Whisper & Groq/Ollama hook
  commands.ts                   # Hands-free voice command parser & vocabulary learning detector
  voiceIntent.ts                # Real-time spoken intent & hands-free mutation parser
  marginCalc.ts                 # Safe recursive-descent graphite margin calculator
  markdown.ts                   # Smart Markdown paste detection & block converter
  transcript.ts                 # Hallucination/subtitle guards, prompt-echo filter & slash parser
  composer.ts                   # Structured LLM composer, fallback cooldown & Voice Edit Mode
  export.ts                     # Canvas PNG/Stories renderer, Markdown, print & JSON import
  share.ts                      # Zero-backend #s=… deflate-raw/base64url share-link codec
  desktop.ts                    # Optional Tauri v2 runtime bridge (no-op on web)
scripts/
  serve-out.mjs                 # Zero-dependency static server for out/ & Playwright E2E
src-tauri/                      # Tauri v2 Windows desktop app (tray icon, hotkey, icons)
tests/
  core.test.ts                  # Native node:test unit suite (15 tests across 9 suites)
  e2e/umbra.spec.ts             # Playwright E2E suite (12 tests: Desktop Chrome + Pixel 7 mobile)
.github/workflows/
  check.yml                     # CI: typecheck, unit tests, static build & Playwright E2E
  release-windows.yml           # Tag-triggered Tauri v2 Windows installer release
```

</details>

---

## Privacy & Security

- **Local-first storage:** Sheets and settings stay on your device in IndexedDB / `localStorage` (or local WebView2 storage in the desktop app).
- **Direct provider calls:** Audio and text go strictly to the speech/LLM endpoint you configure — no Umbra backend, analytics, or telemetry.
- **Endpoint hardening:** Remote API base URLs require HTTPS (`http://` is limited to `localhost`, `127.0.0.1`, and `::1`), redirects are disabled (`redirect: 'error'`), and raw provider error bodies are never echoed into the UI.
- **Browser Speech API note:** Chrome's built-in speech recognition streams audio to Google's servers. For full offline privacy, choose **Local Whisper (Offline)** or a local Ollama / LM Studio endpoint in **Desk → Speech & AI**.
- **API keys:** In BYOK browser mode, keys live in local browser storage on your device — avoid entering sensitive keys on shared computers.

---

## Roadmap

- [x] **Web product** — static export, ink-spread dark mode, tactile micro-interactions, `Ctrl+K` palette, tags, keyboard nav, mobile layout, offline PWA, `#s=…` share links, unit tests, Playwright E2E, and CI
- [x] **Windows desktop app & distribution** — Tauri v2 build (`3.45 MiB` NSIS / `4.56 MiB` MSI), `/download/` showcase page, same-origin Vercel download proxy, subtle Tray footer link, and automated GitHub Release workflow
- [ ] **Windows native polish** — OS Credential Manager (`keyring`) for API keys, Win32 auto-paste into the active cursor, and an always-on-top native 3×5 quick card
- [ ] **Showcase media** — embed a short ink-spread + platen typing demo GIF

---

<div align="center">

<sub>Released under the <a href="LICENSE"><strong>MIT License</strong></a> · Crafted by <a href="https://github.com/Aryanlohri">Aryanlohri</a></sub>

</div>
