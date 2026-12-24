import type { Metadata } from 'next';
import { NotFoundDesk } from '@/components/NotFoundDesk';

export const metadata: Metadata = {
  title: '404 — Misplaced Folio · Umbra',
  description: 'This sheet slipped past the platen into the shadows. Return to your Umbra drafting desk.',
  openGraph: {
    title: '404 — Misplaced Folio · Umbra',
    description: 'This sheet slipped past the platen into the shadows.',
    images: [{ url: '/og-desk.png', width: 1200, height: 630, alt: 'Umbra drafting desk' }],
  },
};

export default function NotFound() {
  return <NotFoundDesk />;
}
