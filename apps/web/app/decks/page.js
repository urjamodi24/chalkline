import AppHeader from '@/components/AppHeader';
import DecksHome from '@/components/DecksHome';

export const metadata = { title: 'Flashcards · Chalkline' };

export default function DecksPage() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <DecksHome />
    </div>
  );
}
