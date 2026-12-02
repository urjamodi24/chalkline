import AppHeader from '@/components/AppHeader';
import MyBoards from '@/components/MyBoards';

export const metadata = { title: 'My boards · Chalkline' };

export default function BoardsPage() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <MyBoards />
    </div>
  );
}
