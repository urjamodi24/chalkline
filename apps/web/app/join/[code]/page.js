import AppHeader from '@/components/AppHeader';
import JoinTutor from '@/components/JoinTutor';

export const metadata = { title: 'Join your tutor · Chalkline' };

export default function JoinPage() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <JoinTutor />
    </div>
  );
}
