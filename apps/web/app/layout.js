import { Fraunces, Geist_Mono, Inter, Nunito, Patrick_Hand } from 'next/font/google';
import './globals.css';
import { TopLoader } from '@/components/Loader';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });
const fraunces = Fraunces({
  variable: '--font-fraunces',
  subsets: ['latin'],
  axes: ['SOFT', 'opsz'],
});
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
// Fonts only quiz and deck themes use (lib/theme.js). Not preloaded: the browser downloads
// them only on a page whose theme uses them.
const nunito = Nunito({ variable: '--font-nunito', subsets: ['latin'], preload: false });
const patrickHand = Patrick_Hand({
  variable: '--font-patrick-hand',
  weight: '400',
  subsets: ['latin'],
  preload: false,
});

const title = 'Chalkline: live whiteboard, replay and flashcards';
const description =
  'A free shared whiteboard for live lessons. Draw together, replay every lesson stroke by stroke, then turn it into flashcards and quizzes.';

export const metadata = {
  // Link previews need absolute image URLs. On Vercel the deployment URL is
  // used automatically; set NEXT_PUBLIC_SITE_URL to use a custom domain.
  ...(process.env.NEXT_PUBLIC_SITE_URL && {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL),
  }),
  title,
  description,
  applicationName: 'Chalkline',
  keywords: ['whiteboard', 'online tutoring', 'live lessons', 'flashcards', 'quizzes', 'replay'],
  openGraph: { title, description, siteName: 'Chalkline', type: 'website', locale: 'en_US' },
  twitter: { card: 'summary_large_image', title, description },
};

export const viewport = {
  themeColor: '#faf8f5',
};

const TOOLBAR_SCRIPT =
  "try{var t=localStorage.getItem('chalkline:toolbar');if(t==='side'||t==='bottom')document.documentElement.dataset.toolbar=t}catch(e){}";

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${fraunces.variable} ${geistMono.variable} ${nunito.variable} ${patrickHand.variable} antialiased`}
      // The script below may set data-toolbar before React loads.
      suppressHydrationWarning
    >
      <head>
        {/* Puts the board's toolbar where this person chose, before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: TOOLBAR_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-cream font-sans text-ink">
        <TopLoader />
        {children}
      </body>
    </html>
  );
}
