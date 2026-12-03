import type { Metadata } from 'next';
import './globals.css';
import { Sprite } from '@/components/sprite';

export const metadata: Metadata = {
  title: 'tb — рабочее пространство',
  description: 'Трекер проектов, задач и финансов команды',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Montserrat:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Sprite />
        {children}
      </body>
    </html>
  );
}
