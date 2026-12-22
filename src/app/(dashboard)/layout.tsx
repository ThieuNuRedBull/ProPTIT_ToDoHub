import { Suspense, type ReactNode } from 'react';
import { requireActivePageAuth } from '@/lib/auth/guards';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/layout/app-shell';

export default async function DashboardGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  const ctx = await requireActivePageAuth();
  const supabase = await createClient();

  const [
    { count: unreadCount },
    { data: recentNotifications },
    { data: communitySetting },
  ] = await Promise.all([
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', ctx.userId)
      .eq('is_read', false),
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'community_name')
      .maybeSingle(),
  ]);

  const communityName =
    typeof communitySetting?.value === 'string' && communitySetting.value.trim()
      ? communitySetting.value
      : 'Community Task Hub';

  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 dark:bg-slate-950" />}>
      <AppShell
        profile={ctx.profile}
        communityName={communityName}
        unreadCount={unreadCount ?? 0}
        recentNotifications={recentNotifications ?? []}
      >
        {children}
      </AppShell>
    </Suspense>
  );
}
