import type { Metadata, Viewport } from 'next';
import { Geologica, IBM_Plex_Mono } from 'next/font/google';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import Start from '@/components/Start';
import './globals.css';

const text = Geologica({ subsets: ['latin', 'cyrillic', 'cyrillic-ext'], variable: '--text' });
const mono = IBM_Plex_Mono({ subsets: ['latin', 'cyrillic', 'cyrillic-ext'], weight: ['500'], variable: '--mono' });

// Галочка Enforce HTTPS в GitHub Pages делает то же на стороне сервера. Локально (localhost) перехода нет.
const HTTPS = "if(location.protocol==='http:'&&location.hostname.endsWith('smogbishkek.info'))location.replace('https:'+location.href.slice(5))";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'smog-bishkek.vercel.app'}`),
  title: { default: 'Смог Бишкека', template: '%s · Смог Бишкека' },
  description: 'Живая 3D-карта смога в четырёх районах Бишкека: PM2.5 с датчиков Кыргызгидромета, архив по часам, анализ, Air Lab и совет, что делать сегодня.',
  twitter: { card: 'summary_large_image', images: ['/og.jpg'] },
  openGraph: { title: 'Смог Бишкека', description: 'Чем дышит город прямо сейчас. И что с этим делать.', type: 'website', images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Смог Бишкека' }], locale: 'ru_RU', alternateLocale: ['ky_KG', 'en_GB'] },
};
export const viewport: Viewport = { themeColor: '#080d13', colorScheme: 'dark' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" data-scroll-behavior="smooth" className={`${text.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: HTTPS }} /></head>
      <body><Start /><Header /><main id="top">{children}</main><Footer /></body>
    </html>
  );
}
