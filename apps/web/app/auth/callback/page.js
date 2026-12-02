import { Suspense } from 'react';
import AuthCallback from '@/components/AuthCallback';

export const metadata = { title: 'Signing in · Chalkline' };

export default function Callback() {
  return (
    <Suspense>
      <AuthCallback />
    </Suspense>
  );
}
