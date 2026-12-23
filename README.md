# Umbra

[![CI](https://github.com/Aryanlohri/Umbra/actions/workflows/check.yml/badge.svg)](https://github.com/Aryanlohri/Umbra/actions/workflows/check.yml)

**A warm, tactile drafting desk and voice typewriter for the browser.**  
Speak your thoughts into live graphite pencil, watch them strike into ink above a precision brass platen roller, and drop obsidian ink across the page when dusk arrives.

No account. No Umbra server. Local-first by design.

---

## Highlights

### Drafting Desk & Precision Platen
- **Original mechanical platen:** Framed cotton paper emerges upward out of a matte knurled rubber and aged-brass platen roller with **interactive fluted thumb knobs** (click either knob to feed a line forward), rotating knurled tread texture, brushed-brass glint sweeps, curved paper-emergence shadow, etched millimeter scale, and a **gliding brass sighting guide** with carriage-return flyback easing and audio-reactive glow.
- **Exposed twin spools & woven two-tone ribbon:** Both ribbon spools rotate forward with every character struck and spin live with voice amplitude while recording. Flip between **Iron-gall Black** and **Terracotta Red** (`Ctrl+Shift+R`, the `BLK / RED` lever, or clicking either spool) to shift the physical fabric ribbon band inside the platen slot with a bespoke mechanical lever click.
- **Right-margin bell & double chime ripple:** A brass margin stop emits dual concentric golden ripples in sync with the Web Audio bell right before the line wraps.
- **Swappable desk mats, rulings & props:**
  - **Desk mats:** Smoked walnut · Olive felt · Charcoal slate · Cognac leather
  - **Paper rulings:** Blank cotton · Dot grid · Ledger ruled · Graph *(mirrored live across stacked Tray cards)*
  - **Sheet fasteners:** Brass clip · Binder clip · Cloth tape · Eclipse wax seal · Punched edge
  - **Daylight paper tones:** Cream · Ivory · Grey · Kraft · Airmail · Obsidian
  - **Diagonal window-blind shadow**, **auto-dim writing focus**, and optional **Skip opening eclipse** setting
- **Stacked Card Tray:** Saved sheets fan out on the desk mat as tilted miniature paper cards with staggered entrance choreography, drifting backing sheets, live ruling previews, folio stamps (`NO. 01 · 22.12.26`), pinned state, **sheet tags & filter chips**, **full keyboard navigation** (`↑ ↓ ← →` / `Enter`), quick search, and an **Undo** toast when moving a sheet to Recently Deleted.
- **Brass Command Palette (`Ctrl/Cmd + K`):** Jump instantly to any saved sheet or run desk actions (new sheet, flip ribbon, drop ink, toggle writing view, mute sound, open Desk settings, export Markdown) without leaving the keyboard.
- **Responsive Mobile & Tablet Layout:** Tailored breakpoints (`<= 720px` / `<= 500px`), `viewport-fit=cover` safe-area insets, compact dock, and single-column Tray grid on phones with zero horizontal overflow.
- **Tactile Micro-Interactions & Overlays:** Cinematic eclipse splash dissolve into the lit desk, `rAF`-throttled cursor-tracking warm lamp glow across the desk mat, golden sighting-needle **strike sparks** on every keystroke, horizontal silk sheen sweep across the ribbon, smooth breathing fountain-pen nib caret, clickable `chars` / `words` / `min read` counter, one-click dock mute toggle, right-sliding **History** drawer with clickable timeline dots & char deltas, **Desk reference** modal with beveled vintage keycaps, segmented 18-LED analog **VU meter** in `Speech & AI`, coordinated pen-draw SVG diagrams (outline → ghost pass → curve → arrowhead), hover-straightening margin notes, and shrinking hairline progress bars inside flash toasts — all honoring `prefers-reduced-motion`.

### Organic Ink-Spread Dark Mode
Press the **Ink / Dawn** eclipse button in the top bar (or hit `Ctrl+Shift+D`) to watch the full-canvas multi-lobed liquid obsidian ink blot bloom organically from the click point across the entire viewport — complete with capillary bleed, satellite droplets, wet meniscus sheen, midpoint swap, soft paper absorption, and a synthesized wet-ink drop sound. Pressing **Dawn** clears the shadow back to daylight linen. Respects `prefers-reduced-motion`.

### Synthesized Mechanical Sound Engine
Zero audio files to download — every sound is synthesized via Web Audio with 4 deterministic variations per sound:
- `key`, `space`, `backspace`, `return` ratchet, margin `bell`, `feed` roller, `page` turn, wet `ink` drop, `ribbon` lever click, and `clip` detent tick
- Three tunable machine profiles: **Heavy Desktop**, **Travel Portable**, and **Soft Felt Desk**

### Voice-to-Ink Dictation & AI Composition
- **Zero-key default:** Built-in Browser Speech API gives instant live italic **graphite pencil** drafts that strike into ink when finalized.
- **Deepgram real-time streaming:** Connect a Deepgram key for low-latency WebSocket streaming interim drafts in any modern browser.
- **On-device Offline Whisper (WebGPU / WASM):** Lazy-loads `onnx-community/whisper-tiny.en` directly in the browser on first use — zero bundle bloat, zero audio leaving your laptop once cached.
- **BYOK Whisper + LLM:** Connect **Groq** (`whisper-large-v3` + `openai/gpt-oss-20b`, free tier available) or any OpenAI-compatible server (**Ollama**, **LM Studio**) for:
  - Accurate transcription with `MediaRecorder` + live audio metering, mic signal test widget, and 24 MB upload guard
  - Hardened transcript guards: Whisper `no_speech_prob` hallucination & multilingual subtitle-credit filtering, `<think>` tag stripping, 12-word prompt-echo rejection, `EMPTY` distrust threshold, and rate-limit cooldown with fallback model switching
  - Structured composition into `title`, `text`, `quote`, `code`, `table`, `checklist`, and hand-drawn `diagram` blocks
  - Offline developer syntax (`"underscore"` → `_`, `"dash dash fix"` → `--fix`) and **auto-learning custom vocabulary** chips when you correct an AI-spelled word
- **Hands-free machine voice commands:** Say `"red ribbon"`, `"black ribbon"`, `"drop ink"`, `"clear eclipse"`, `"margin note: …"`, `"new heading …"`, `"undo that"`, `"redo"`, or `"fresh sheet"`.
- **Carbon Copy raw recovery & Revision History:** Every AI-composed block retains its original spoken transcript for one-click peek/revert, and the **History** timeline drawer lets you scrub and restore checkpoints anytime.
- **Voice Edit Mode:** Click the mic icon on any block to rewrite or convert it by voice with a before/after diff preview before accepting.

### Directly Editable Structured Blocks & Power Features
- **Full-paper default + Desk view toggle:** Write edge-to-edge on cotton paper with an adaptive top bar, or zoom back out to the framed walnut desk view anytime.
- **Titles, prose, quotes, code blocks, tables, checklists & hand-drawn SVG diagrams** — plus **drag-and-drop block reordering** (`⋮⋮` grip), **smart Markdown paste** (Slack/Notion/GitHub → Umbra blocks), **gutter Margin Notes**, and a keyboard-navigable **`/` slash menu** (`↑` / `↓` / `Enter`).
- **Custom sound packs:** Load your own recorded WAV/MP3 samples for `key`, `return`, and `bell` in **Desk → Machine sound**, or use the 3 synthesized machine profiles.
- **Installable Offline PWA:** Includes `manifest.json`, eclipse SVG icon, and a shell-caching service worker (`sw.js`) so Umbra installs as a standalone frameless app window.
- **Zero-backend Shareable Links (`#s=...`):** Open the Export menu → **Copy share link** to compress the active sheet (deflate-raw via `CompressionStream` with base64url fallback) right into the URL hash fragment. Recipients open a clean read-only preview with one-click **Copy .md** or **Save copy to my desk** — nothing is ever uploaded to a server.
- **Platen-framed Exports:** Copy share link · Copy plain text · Copy / Download **Markdown** (with GFM tables, Mermaid diagrams & margin notes) · **Copy PNG Card to clipboard** · Save **4:5**, **16:9**, **9:16 Stories** cards (with the Brass Platen roller rendered right beneath the sheet!) · Save full sheet PNG · **Print / Save as PDF** (`@media print` stylesheet).

---

## Getting Started

### Prerequisites
- Node.js 18+ and npm
- Chrome or Edge recommended for the zero-key Browser Speech API (Groq Whisper / local Ollama work in any modern browser with `MediaRecorder`)

### Run locally

```bash
git clone https://github.com/Aryanlohri/Umbra.git
cd Umbra
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verify, test & build

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e   # Playwright Desktop Chrome + Pixel 7 mobile against static out/
npm start          # Serves static out/ on http://127.0.0.1:3000
```

Unit tests run via Node's native `node:test` runner (zero test-framework dependencies), and Playwright E2E tests verify the built static bundle on both desktop and mobile viewports automatically in GitHub Actions on every push and pull request to `main`.

### Deploy to Vercel or Cloudflare Pages
Umbra exports as a pure static site (`output: 'export'` → `out/`):
- **Vercel:** Import the repo directly — `vercel.json` is preconfigured (`outputDirectory: "out"`).
- **Cloudflare Pages:** Build command `npm run build`, output directory `out`.

### Windows Desktop App (Tauri v2)
Umbra compiles to a lightweight native Windows desktop app (`2.70 MiB` NSIS setup `.exe` / `3.72 MiB` `.msi`) with a system tray menu, global hotkey (`Ctrl+Shift+Space`), clipboard plugin, and zero-dependency runtime bridge (`lib/desktop.ts`).
- **End-user download page:** `/download/` (linked quietly from the web Tray header & Desk → About, automatically hidden inside the installed desktop app) pulls the latest installers from [GitHub Releases](https://github.com/Aryanlohri/Umbra/releases/latest).
- **Automated release workflow:** Pushing a version tag (`git tag v0.1.0 && git push origin v0.1.0`) triggers `.github/workflows/release-windows.yml` to build and publish both `.exe` and `.msi` installers automatically.
- **Build locally:** Run `npm run desktop:dev` or `npm run desktop:build` — see [src-tauri/README.md](src-tauri/README.md).

### Optional: Enable Groq Whisper & AI Composition
1. Open **Desk → Speech & AI**.
2. Choose **Groq Whisper** (or **OpenAI-compatible / Local** for Ollama / LM Studio).
3. Paste your API key (from [console.groq.com/keys](https://console.groq.com/keys)) or enter a `http://localhost:...` base URL.
4. Click **Test connection** and return to any sheet.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl` / `Cmd` + `K` | Open brass command palette |
| Hold `Space` *(outside inputs)* | Push-to-talk dictation |
| Type directly *(outside inputs)* | Strike keys onto the active sheet |
| `/` *(outside inputs)* | Open block insert palette (`/title`, `/code`, `/table`, `/todo`, `/quote`, `/diagram`) |
| `↑ ↓ ← →` / `Enter` *(on Tray)* | Navigate and open saved sheets |
| `Ctrl` / `Cmd` + `Shift` + `D` | Drop ink / clear eclipse (dark & light mode transition) |
| `Ctrl` / `Cmd` + `Shift` + `R` | Flip two-tone ribbon (`BLK` ↔ `RED`) |
| `Ctrl` / `Cmd` + `N` | Roll in a fresh blank sheet |
| `Ctrl` / `Cmd` + `Z` / `Shift+Z` | Undo / Redo |
| `Esc` | Close menus / cancel reveal / return to Tray |

---

## Architecture

Zero extra runtime dependencies beyond `next`, `react`, and `react-dom`:

```text
app/
  layout.tsx                  # Self-hosted Fraunces, Courier Prime & IBM Plex Mono fonts
  globals.css                 # Desk mats, rulings, keycap bevels, animations & print CSS
  page.tsx                    # Entry point mounting UmbraApp
components/
  UmbraApp.tsx                # App shell, state, IndexedDB hydration, Undo/Redo & shortcuts
  StudioView.tsx              # Stacked Card Tray (Home) & folio Desk settings
  LetterView.tsx              # Active drafting sheet, direct typing, auto-dim focus & voice
  PlatenMechanism.tsx         # Rubber/brass platen roller, twin spools, fabric ribbon & guide
  InkSpreadOverlay.tsx        # Full-viewport Canvas liquid ink-bleed theme transition
  SharedSheetView.tsx         # Read-only preview for zero-backend #s=… share links
  PaperChrome.tsx             # Desk backdrop, cursor lamp glow, paper surface & fasteners
  MiniWidget.tsx              # Corner 3×5 quick index card
  CommandPalette.tsx          # Ctrl/Cmd+K brass command & sheet jump palette
  SlashMenu.tsx               # Keyboard-navigable / block insert palette
  HistoryDrawer.tsx           # Revision checkpoint timeline drawer
  ShortcutSheet.tsx           # Keyboard & voice command reference overlay
  MicTester.tsx               # Live microphone level calibration widget
  Icons.tsx                   # Crisp thin-stroke inline SVG icon set
  blocks/
    LetterBlockView.tsx       # Inline-editable blocks, ribbon ink & Carbon Copy raw toggle
    DiagramBlock.tsx          # Deterministic hand-drawn SVG flowchart layout & editor
lib/
  types.ts                    # Domain types, palettes, presets, Markdown helpers & welcome note
  store.ts                    # IndexedDB persistence with localStorage fallback & 30-day trash
  paper.ts                    # Seamless procedural cotton-paper grain generator
  audio.ts                    # Multi-take Web Audio synthesizer, profiles & custom sample loader
  speech.ts                   # Pluggable Browser, Deepgram, Local Whisper & Groq/Ollama hook
  commands.ts                 # Hands-free voice command parser & vocabulary learning detector
  markdown.ts                 # Smart Markdown paste detection & block converter
  transcript.ts               # Hallucination/subtitle filters, prompt-echo guard & slash parser
  composer.ts                 # Structured LLM composer, fallback cooldown & Voice Edit Mode
  export.ts                   # Canvas PNG/Stories renderer, Markdown, print & JSON/notype import
  share.ts                    # Zero-backend #s=… deflate/base64url share-link codec
  desktop.ts                  # Optional Tauri v2 runtime bridge (safe no-op on web)
scripts/
  serve-out.mjs               # Zero-dependency static server for out/ & Playwright E2E
src-tauri/                    # Tauri v2 Windows desktop app scaffold (tray + hotkey)
tests/
  core.test.ts                # Native node:test unit suite for pure domain & codec modules
  e2e/umbra.spec.ts           # Playwright E2E smoke tests (Desktop Chrome + Pixel 7)
```

---

## Privacy & Security

- **Local-first storage:** All letters and preferences stay in your browser's IndexedDB and `localStorage`.
- **Direct provider requests:** Audio and text go strictly to the speech/LLM endpoint you configure — there is no Umbra backend, analytics, or hidden run log.
- **Endpoint hardening:** Remote API base URLs require HTTPS (`http://` is restricted to `localhost`, `127.0.0.1`, and `::1`), redirects are disabled (`redirect: 'error'`), and provider error bodies are never echoed directly into the UI.
- **Browser Speech API note:** Chrome's built-in speech recognition streams audio to Google's servers over the internet. If you want full local privacy, configure a local OpenAI-compatible server (Ollama / LM Studio / local Whisper) in **Desk → Speech & AI**.
- **API keys:** When using BYOK cloud mode in the browser, keys are stored in local browser storage on your device — avoid entering sensitive keys on shared computers.

---

## Roadmap

1. **Web product (complete):** Static export (`out/`), full-canvas ink-spread dark mode, tactile micro-interactions, `Ctrl+K` command palette, sheet tags, Tray keyboard navigation, mobile/tablet responsiveness, offline PWA, zero-backend `#s=…` share links, unit tests, Playwright E2E suite, and GitHub Actions CI.
2. **Windows desktop app (built!):** Compiled with Tauri v2 (`2.70 MiB` NSIS `.exe` & `3.72 MiB` `.msi`) with system tray icon, global `Ctrl+Shift+Space` hotkey, and `lib/desktop.ts` bridge — optional next upgrades are OS Credential Manager (`keyring`), Win32 auto-paste, and a GitHub Release installer workflow.
3. **Public deploy & media:** Deploy `out/` to Vercel / Cloudflare Pages and embed a short ink-spread + typing demo GIF here.

## Credits & Inspiration

Inspired by the tactile analog spirit and open-source dictation safeguards of [notype](https://github.com/nishant-Tiwari24/notype) by Nishant Tiwari — reimagined around a lit drafting desk, bottom brass platen roller, visible two-tone ribbon, organic ink-spread dark mode, and a local-first TypeScript/Next.js architecture.

## License

[MIT](LICENSE)
