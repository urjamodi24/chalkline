import { Fraunces, Geist_Mono, Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });
const fraunces = Fraunces({
  variable: '--font-fraunces',
  subsets: ['latin'],
  axes: ['SOFT', 'opsz'],
});
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata = {
  title: 'Chalkline',
  description: 'A shared whiteboard for live lessons, with stroke-by-stroke replay.',
};

export const viewport = {
  themeColor: '#faf8f5',
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${fraunces.variable} ${geistMono.variable} antialiased`}
    >
      <body className="min-h-dvh bg-cream font-sans text-ink">{children}</body>
    </html>
  );
}
