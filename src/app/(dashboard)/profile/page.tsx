import { requireActivePageAuth } from '@/lib/auth/guards';
import { createClient } from '@/lib/supabase/server';
import { ProfileEditForm } from './profile-form';

export const metadata = {
  title: 'Hồ sơ cá nhân',
};

export default async function ProfilePage() {
  const ctx = await requireActivePageAuth();
  const supabase = await createClient();

  const { data: gmRows } = await supabase
    .from('group_members')
    .select('groups(id, name, group_tag)')
    .eq('user_id', ctx.userId);

  const myGroups = (gmRows ?? [])
    .map(
      (r) =>
        r.groups as unknown as {
          id: string;
          name: string;
          group_tag: string;
        } | null
    )
    .filter((g): g is NonNullable<typeof g> => g !== null);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Hồ sơ cá nhân
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Quản lý tên hiển thị, ảnh đại diện và định danh @tag cá nhân của bạn.
        </p>
      </div>

      <ProfileEditForm profile={ctx.profile} groups={myGroups} />
    </div>
  );
}
