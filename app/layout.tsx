import type { Metadata } from 'next';
import { Courier_Prime, Fraunces, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-brand',
  display: 'swap',
});

const courierPrime = Courier_Prime({
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-type',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  weight: ['400', '500', '600'],
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://umbra-desk.vercel.app'),
  title: 'Umbra — Drafting Desk & Voice Typewriter',
  description: 'A warm analog drafting desk and voice typewriter with an organic ink-spread dark mode, two-tone ribbon, editable blocks, live voice creation, and time-lapse replay.',
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg' },
  openGraph: {
    title: 'Umbra — Drafting Desk & Voice Typewriter',
    description: 'Speak into live graphite. Strike into wet iron-gall ink above a precision brass platen.',
    type: 'website',
    images: [{ url: '/og-desk.png', width: 1200, height: 630, alt: 'Umbra drafting desk with brass platen and eclipse mark' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Umbra — Drafting Desk & Voice Typewriter',
    description: 'Speak into live graphite. Strike into wet iron-gall ink above a precision brass platen.',
    images: ['/og-desk.png'],
  },
};

export const viewport = {
  themeColor: '#201a16',
  viewportFit: 'cover' as const,
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${courierPrime.variable} ${ibmPlexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
