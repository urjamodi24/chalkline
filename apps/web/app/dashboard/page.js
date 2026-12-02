import AppHeader from '@/components/AppHeader';
import Dashboard from '@/components/Dashboard';

export const metadata = { title: 'Progress · Chalkline' };

export default function DashboardPage() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <Dashboard />
    </div>
  );
}
