import { Suspense } from 'react';
import AppHeader from '@/components/AppHeader';
import LoginPage from '@/components/LoginPage';

export const metadata = { title: 'Sign in · Chalkline' };

export default function Login() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <Suspense>
        <LoginPage />
      </Suspense>
    </div>
  );
}
