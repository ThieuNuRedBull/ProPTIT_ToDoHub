import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/guards';

export default async function HomePage() {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (ctx.profile.account_status !== 'active') {
    redirect(`/account-status?state=${ctx.profile.account_status}`);
  }
  redirect('/dashboard');
}
