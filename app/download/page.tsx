import type { Metadata } from 'next';
import { DownloadLanding } from '@/components/DownloadLanding';

export const metadata: Metadata = {
  title: 'Download Umbra for Windows — Drafting Desk & Voice Typewriter',
  description:
    'Download the lightweight ~2.7 MB native Tauri v2 Windows desktop app for Umbra, complete with system tray access and global Ctrl+Shift+Space hotkey.',
  openGraph: {
    title: 'Umbra for Windows (2.7 MB)',
    description: 'Native Tauri v2 desktop drafting desk with system tray and global Ctrl+Shift+Space hotkey.',
    images: [{ url: '/og-download.png', width: 1200, height: 630, alt: 'Umbra for Windows desktop edition' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Umbra for Windows (2.7 MB)',
    description: 'Native Tauri v2 desktop drafting desk with system tray and global Ctrl+Shift+Space hotkey.',
    images: ['/og-download.png'],
  },
};

export default function DownloadPage() {
  return <DownloadLanding />;
}
