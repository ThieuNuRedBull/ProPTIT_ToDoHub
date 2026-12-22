import { requireAdminPageAuth } from '@/lib/auth/guards';
import { createClient } from '@/lib/supabase/server';
import { InvitesManagementClient } from './invites-management-client';

export const metadata = {
  title: 'Quản lý mã mời',
};

export default async function AdminInvitesPage() {
  await requireAdminPageAuth();
  const supabase = await createClient();

  const { data: invites } = await supabase
    .from('invite_codes')
    .select('*')
    .order('created_at', { ascending: false });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Quản lý Mã mời (Invite Codes)
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Tạo mã tham gia cộng đồng kín có giới hạn lượt dùng, hạn sử dụng và thu hồi bất cứ lúc nào.
        </p>
      </div>

      <InvitesManagementClient invites={invites ?? []} />
    </div>
  );
}
