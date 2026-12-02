import type {Metadata, Viewport} from 'next';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#f8fafc',
  colorScheme: 'light dark',
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'رهام | آزمایشگاه امنیت و دفاع سایبری',
  description: 'آزمایشگاه امنیت و دفاع سایبری رهام؛ پژوهش، توسعهٔ محصول، آموزش و همکاری سازمانی. آنتی‌استیلر ویندوزی برای مقابله با سرقت دسترسی‌ها و اطلاعات سیستم در حال توسعه است.',
  openGraph: {
    title: 'رهام | Roham Cyber Defense Lab',
    description: 'آنتی‌استیلر ویندوزی در حال توسعه، مشاوره و آموزش سازمانی، کتابخانه و رسانه امنیت سایبری.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'رهام | Roham Cyber Defense Lab',
    description: 'آنتی‌استیلر ویندوزی در حال توسعه، مشاوره و آموزش سازمانی، کتابخانه و رسانه امنیت سایبری.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&family=Merriweather:ital,wght@0,300;0,400;0,700;1,300&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Vazirmatn:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning className="h-full font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
