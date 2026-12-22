import { requireAdminPageAuth } from '@/lib/auth/guards';
import { createClient } from '@/lib/supabase/server';
import { TaskForm } from '@/components/tasks/task-form';

export const metadata = {
  title: 'Tạo nhiệm vụ mới',
};

export default async function NewTaskPage() {
  await requireAdminPageAuth();
  const supabase = await createClient();

  const [{ data: activeMembers }, { data: groups }, { data: maxAttachSetting }] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, username, personal_tag, avatar_url')
        .eq('account_status', 'active')
        .order('display_name', { ascending: true }),
      supabase.from('groups').select('*').order('name', { ascending: true }),
      supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'max_attachments_per_task')
        .maybeSingle(),
    ]);

  const maxAttachments =
    typeof maxAttachSetting?.value === 'number' ? maxAttachSetting.value : 6;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Tạo nhiệm vụ mới
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Soạn thảo nhiệm vụ, gắn tag thành viên / nhóm / @all và đính kèm liên kết, hình ảnh.
        </p>
      </div>

      <TaskForm
        mode="create"
        activeMembers={activeMembers ?? []}
        groups={groups ?? []}
        maxAttachments={maxAttachments}
      />
    </div>
  );
}
