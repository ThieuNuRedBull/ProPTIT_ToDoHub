import { notFound } from 'next/navigation';
import { requireAdminPageAuth } from '@/lib/auth/guards';
import { createClient } from '@/lib/supabase/server';
import { fetchTaskDetailById } from '@/lib/queries/tasks';
import { TaskForm } from '@/components/tasks/task-form';

export const metadata = {
  title: 'Chỉnh sửa nhiệm vụ',
};

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAdminPageAuth();
  const { id } = await params;
  const supabase = await createClient();

  const [task, { data: activeMembers }, { data: groups }, { data: maxAttachSetting }] =
    await Promise.all([
      fetchTaskDetailById(id, ctx.userId),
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

  if (!task) {
    notFound();
  }

  const maxAttachments =
    typeof maxAttachSetting?.value === 'number' ? maxAttachSetting.value : 6;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Chỉnh sửa nhiệm vụ
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Cập nhật nội dung, thời hạn hoặc bổ sung danh sách người được giao.
        </p>
      </div>

      <TaskForm
        mode="edit"
        existingTask={task}
        activeMembers={activeMembers ?? []}
        groups={groups ?? []}
        maxAttachments={maxAttachments}
      />
    </div>
  );
}
