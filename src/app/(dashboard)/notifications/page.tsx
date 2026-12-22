import { requireActivePageAuth } from '@/lib/auth/guards';
import { createClient } from '@/lib/supabase/server';
import { NotificationsListClient } from './notifications-list';

export const metadata = {
  title: 'Thông báo',
};

export default async function NotificationsPage() {
  const ctx = await requireActivePageAuth();
  const supabase = await createClient();

  const { data: notifications } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', ctx.userId)
    .order('created_at', { ascending: false })
    .limit(60);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Trung tâm thông báo
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Lịch sử thông báo nhiệm vụ mới, cập nhật nhiệm vụ và nhắc hạn tự động.
        </p>
      </div>

      <NotificationsListClient notifications={notifications ?? []} />
    </div>
  );
}
