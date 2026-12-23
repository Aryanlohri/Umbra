'use client';

import React, { useEffect, useState } from 'react';
import { DeskBackdrop } from './PaperChrome';
import { IconArrowLeft, IconCheck, IconSparkle } from './Icons';

const REPO_RELEASES_URL = 'https://github.com/Aryanlohri/Umbra/releases/latest';
const REPO_API_LATEST = 'https://api.github.com/repos/Aryanlohri/Umbra/releases/latest';

interface ReleaseInfo {
  tag: string;
  exeUrl: string;
  msiUrl: string;
  exeSizeLabel: string;
  msiSizeLabel: string;
  hasLiveAssets: boolean;
}

const DEFAULT_RELEASE: ReleaseInfo = {
  tag: 'v0.1.0',
  exeUrl: REPO_RELEASES_URL,
  msiUrl: REPO_RELEASES_URL,
  exeSizeLabel: '2.7 MB',
  msiSizeLabel: '3.7 MB',
  hasLiveAssets: false,
};

function formatMB(bytes?: number, fallback = ''): string {
  if (!bytes || bytes <= 0) return fallback;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DownloadLanding() {
  const [release, setRelease] = useState<ReleaseInfo>(DEFAULT_RELEASE);

  useEffect(() => {
    let active = true;
    fetch(REPO_API_LATEST, { headers: { Accept: 'application/vnd.github+json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tag_name?: string; assets?: { name?: string; browser_download_url?: string; size?: number }[] } | null) => {
        if (!active || !data?.assets?.length) return;
        const exe = data.assets.find((a) => a.name?.endsWith('-setup.exe') || a.name?.endsWith('.exe'));
        const msi = data.assets.find((a) => a.name?.endsWith('.msi'));
        if (!exe && !msi) return;
        setRelease({
          tag: data.tag_name || 'latest',
          exeUrl: exe?.browser_download_url || REPO_RELEASES_URL,
          msiUrl: msi?.browser_download_url || REPO_RELEASES_URL,
          exeSizeLabel: formatMB(exe?.size, '2.7 MB'),
          msiSizeLabel: formatMB(msi?.size, '3.7 MB'),
          hasLiveAssets: true,
        });
      })
      .catch(() => {
        // Offline or no published release yet — keep graceful link to /releases/latest.
      });
    return () => {
      active = false;
    };
  }, []);

  const rows: [string, string, string][] = [
    ['Footprint', 'Instant in browser (70 kB route)', '2.7 MB native Tauri v2 installer'],
    ['System tray icon', '—', 'Included (Show, New sheet, Ink/Dawn)'],
    ['Global shortcut', 'Inside tab only', 'Ctrl + Shift + Space from anywhere'],
    ['Storage & privacy', 'IndexedDB / localStorage', 'Local WebView2 storage (no server)'],
    ['Voice & AI engines', 'Browser, Deepgram, Groq, Whisper', 'Browser, Deepgram, Groq, Whisper'],
    ['Ink-spread dark mode', 'Full-canvas liquid wash', 'Full-canvas liquid wash'],
  ];

  return (
    <DeskBackdrop mat="walnut" darkMode={true} windowShadow={true}>
      {/* Slim header */}
      <header
        className="no-print studio-header"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 58,
          zIndex: 25,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          padding: '0 26px',
          background: 'linear-gradient(180deg, rgba(16,13,11,0.92) 0%, rgba(16,13,11,0.62) 66%, rgba(16,13,11,0) 100%)',
          color: '#efe8db',
        }}
      >
        <a
          href="/"
          className="tactile"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#efe8db', textDecoration: 'none' }}
        >
          <span className="font-brand" style={{ fontSize: 25, fontWeight: 500, letterSpacing: '-0.02em', fontStyle: 'italic' }}>
            umbra
          </span>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#e0765a', marginTop: 3 }} />
        </a>

        <span style={{ flex: 1 }} />

        <a
          href="/"
          className="font-ui tactile"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            borderRadius: 999,
            border: '1px solid rgba(212,180,115,0.34)',
            background: 'rgba(212,180,115,0.1)',
            color: '#f0daa6',
            fontSize: 11.5,
            textDecoration: 'none',
          }}
        >
          <IconArrowLeft size={13} /> Open web desk
        </a>
      </header>

      {/* Scrollable landing canvas */}
      <div
        className="paper-scroll dark studio-scroll"
        style={{
          position: 'relative',
          zIndex: 5,
          height: '100%',
          overflowY: 'auto',
          padding: '96px 24px 72px',
        }}
      >
        <main className="view-enter" style={{ maxWidth: 820, margin: '0 auto' }}>
          {/* Hero */}
          <div style={{ textAlign: 'center', marginBottom: 44 }}>
            <svg width="64" height="64" viewBox="0 0 512 512" style={{ marginBottom: 18, filter: 'drop-shadow(0 12px 28px rgba(0,0,0,0.55))' }} aria-hidden="true">
              <rect width="512" height="512" rx="108" fill="#201a16" />
              <rect x="34" y="34" width="444" height="444" rx="82" fill="none" stroke="rgba(212,180,115,0.35)" strokeWidth="6" />
              <circle cx="256" cy="240" r="118" fill="none" stroke="rgba(212,180,115,0.42)" strokeWidth="6" />
              <path d="M266 128a112 112 0 1 0 0 224 84 84 0 1 1 0-224z" fill="#d4b473" />
              <rect x="116" y="388" width="280" height="22" rx="6" fill="#0e0d0c" stroke="#b59352" strokeWidth="4" />
              <rect x="150" y="395" width="212" height="8" rx="2" fill="#b84a32" />
              <circle cx="136" cy="399" r="6" fill="#d4b473" />
              <circle cx="376" cy="399" r="6" fill="#d4b473" />
            </svg>

            <div className="font-ui" style={{ fontSize: 10.5, letterSpacing: '0.22em', textTransform: 'uppercase', color: '#d4b473', marginBottom: 10 }}>
              Windows 10 / 11 (x64) · {release.tag} · MIT Open Source
            </div>
            <h1
              className="font-brand"
              style={{
                margin: '0 auto 14px',
                fontSize: 'clamp(36px, 6vw, 56px)',
                fontWeight: 400,
                lineHeight: 1.06,
                letterSpacing: '-0.025em',
                color: '#f5efe3',
              }}
            >
              Umbra for <em>Windows</em>
            </h1>
            <p
              className="font-type"
              style={{
                maxWidth: 560,
                margin: '0 auto 28px',
                fontSize: 16,
                lineHeight: 1.62,
                color: 'rgba(237,228,211,0.78)',
              }}
            >
              The tactile drafting desk and voice typewriter, packaged as a featherweight native app with system tray access and a global hotkey.
            </p>

            {/* Primary Download CTAs */}
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
              <a
                href={release.exeUrl}
                target={release.hasLiveAssets ? undefined : '_blank'}
                rel="noopener noreferrer"
                className="font-ui tactile"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 9,
                  padding: '12px 24px',
                  borderRadius: 999,
                  border: '1px solid rgba(224,118,90,0.65)',
                  background: '#b84a32',
                  color: '#fff6ee',
                  fontSize: 13,
                  fontWeight: 500,
                  textDecoration: 'none',
                  boxShadow: '0 10px 28px rgba(184,74,50,0.34), inset 0 1px 0 rgba(255,244,230,0.2)',
                }}
              >
                <IconSparkle size={14} /> Download .exe ({release.exeSizeLabel})
              </a>

              <a
                href={release.msiUrl}
                target={release.hasLiveAssets ? undefined : '_blank'}
                rel="noopener noreferrer"
                className="font-ui tactile"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '12px 20px',
                  borderRadius: 999,
                  border: '1px solid rgba(212,180,115,0.4)',
                  background: 'rgba(212,180,115,0.1)',
                  color: '#f0daa6',
                  fontSize: 12.5,
                  textDecoration: 'none',
                }}
              >
                Download .msi ({release.msiSizeLabel})
              </a>
            </div>

            {!release.hasLiveAssets && (
              <p className="font-ui" style={{ marginTop: 14, fontSize: 11, color: 'rgba(237,228,211,0.52)' }}>
                Download buttons open GitHub Releases. First tagged release (<code style={{ color: '#d4b473' }}>v0.1.0</code>) publishes installers automatically via GitHub Actions.
              </p>
            )}
          </div>

          {/* Brass-trimmed comparison card */}
          <section
            style={{
              borderRadius: 8,
              background: '#19161b',
              border: '1px solid rgba(212,180,115,0.24)',
              boxShadow: '0 22px 54px rgba(0,0,0,0.52)',
              overflow: 'hidden',
              marginBottom: 28,
            }}
          >
            <div style={{ padding: '18px 22px', borderBottom: '1px solid rgba(212,180,115,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <span className="font-ui" style={{ fontSize: 10.5, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#d4b473' }}>
                Web Desk vs Native Windows
              </span>
              <span className="font-ui" style={{ fontSize: 11, color: 'rgba(237,228,211,0.55)' }}>
                Same sheet format · Export/Import JSON anytime
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(212,180,115,0.14)', color: 'rgba(237,228,211,0.58)' }}>
                    <th className="font-ui" style={{ padding: '11px 22px', textAlign: 'left', fontWeight: 500, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Capability</th>
                    <th className="font-ui" style={{ padding: '11px 16px', textAlign: 'left', fontWeight: 500, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Web App</th>
                    <th className="font-ui" style={{ padding: '11px 22px', textAlign: 'left', fontWeight: 500, fontSize: 10.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#e0765a' }}>Windows App</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, web, win]) => (
                    <tr key={label} style={{ borderBottom: '1px solid rgba(212,180,115,0.08)', color: '#ede4d3' }}>
                      <td className="font-type" style={{ padding: '12px 22px', fontSize: 14 }}>{label}</td>
                      <td className="font-ui" style={{ padding: '12px 16px', opacity: 0.65, fontSize: 11.5 }}>{web}</td>
                      <td className="font-ui" style={{ padding: '12px 22px', fontSize: 11.5, color: '#f3dfb0' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <IconCheck size={12} /> {win}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Honest Windows SmartScreen note */}
          <div
            style={{
              padding: '16px 20px',
              borderRadius: 8,
              border: '1px dashed rgba(212,180,115,0.28)',
              background: 'rgba(212,180,115,0.05)',
              color: 'rgba(237,228,211,0.78)',
              fontSize: 12,
              lineHeight: 1.6,
            }}
            className="font-ui"
          >
            <strong style={{ color: '#f0daa6' }}>Windows SmartScreen note:</strong> Because Umbra is open-source and currently unsigned, Windows Defender may show &ldquo;Windows protected your PC&rdquo; on first launch. Click <strong style={{ color: '#efe8db' }}>More info → Run anyway</strong>, or verify/build from source via <code style={{ color: '#e0765a' }}>npm run desktop:build</code>.
          </div>

          {/* Quiet footer */}
          <div className="font-ui" style={{ marginTop: 40, textAlign: 'center', fontSize: 10.5, color: 'rgba(239,232,219,0.42)', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 18 }}>
            <a href="/" style={{ color: 'inherit', textDecoration: 'underline' }}>Open Web App</a>
            <a href={REPO_RELEASES_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>All GitHub Releases</a>
            <a href="https://github.com/Aryanlohri/Umbra" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>Source on GitHub (MIT)</a>
          </div>
        </main>
      </div>
    </DeskBackdrop>
  );
}
