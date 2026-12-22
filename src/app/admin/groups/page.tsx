import { requireAdminPageAuth } from '@/lib/auth/guards';
import { createClient } from '@/lib/supabase/server';
import { GroupsManagementClient } from './groups-management-client';

export const metadata = {
  title: 'Quản lý nhóm',
};

export default async function AdminGroupsPage() {
  await requireAdminPageAuth();
  const supabase = await createClient();

  const [
    { data: groups },
    { data: groupMembers },
    { data: activeProfiles },
    { data: assignments },
  ] = await Promise.all([
    supabase.from('groups').select('*').order('name', { ascending: true }),
    supabase.from('group_members').select('group_id, user_id'),
    supabase
      .from('profiles')
      .select('id, display_name, username, personal_tag, avatar_url, account_status')
      .eq('account_status', 'active')
      .order('display_name', { ascending: true }),
    supabase
      .from('task_assignments')
      .select('user_id, is_completed, is_active')
      .eq('is_active', true),
  ]);

  const assignsByUser = new Map<string, { assigned: number; completed: number }>();
  for (const a of assignments ?? []) {
    const cur = assignsByUser.get(a.user_id) ?? { assigned: 0, completed: 0 };
    cur.assigned += 1;
    if (a.is_completed) cur.completed += 1;
    assignsByUser.set(a.user_id, cur);
  }

  const profileMap = new Map((activeProfiles ?? []).map((p) => [p.id, p]));

  const enrichedGroups = (groups ?? []).map((g) => {
    const memberIds = (groupMembers ?? [])
      .filter((gm) => gm.group_id === g.id)
      .map((gm) => gm.user_id);

    const members = memberIds
      .map((id) => profileMap.get(id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    let assigned = 0;
    let completed = 0;
    for (const m of members) {
      const st = assignsByUser.get(m.id);
      if (st) {
        assigned += st.assigned;
        completed += st.completed;
      }
    }

    const progressRate =
      assigned === 0 ? 0 : Math.round((completed / assigned) * 1000) / 10;

    return {
      ...g,
      members,
      assigned,
      completed,
      progressRate,
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Quản lý Nhóm & Ban chuyên môn
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Tạo nhóm với @group_tag duy nhất để giao nhiệm vụ nhanh theo từng ban và theo dõi tiến độ nhóm.
        </p>
      </div>

      <GroupsManagementClient
        groups={enrichedGroups}
        activeProfiles={activeProfiles ?? []}
      />
    </div>
  );
}
