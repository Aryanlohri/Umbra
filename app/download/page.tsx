import type { Metadata } from 'next';
import { DownloadLanding } from '@/components/DownloadLanding';

export const metadata: Metadata = {
  title: 'Download Umbra for Windows — Drafting Desk & Voice Typewriter',
  description:
    'Download the lightweight ~2.7 MB native Tauri v2 Windows desktop app for Umbra, complete with system tray access and global Ctrl+Shift+Space hotkey.',
};

export default function DownloadPage() {
  return <DownloadLanding />;
}
