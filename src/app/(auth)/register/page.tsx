import { createClient } from '@/lib/supabase/server';
import { RegisterForm } from './register-form';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.rpc('check_bootstrap_status');
  const status = (data as { has_admin?: boolean; bootstrap_ready?: boolean } | null) ?? {
    has_admin: true,
    bootstrap_ready: false,
  };

  return (
    <RegisterForm
      canBootstrapAdmin={!status.has_admin && Boolean(status.bootstrap_ready)}
      initialInviteCode={sp.code ?? ''}
    />
  );
}
