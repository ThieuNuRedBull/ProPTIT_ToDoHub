import Link from 'next/link';
import { Plus } from 'lucide-react';
import { requireAdminPageAuth } from '@/lib/auth/guards';
import { fetchAdminTasksList } from '@/lib/queries/admin';
import { Button } from '@/components/ui/button';
import { AdminTasksTableClient } from './admin-tasks-table';
import type { TaskStatus } from '@/types/database';

export const metadata = {
  title: 'Quản lý nhiệm vụ',
};

export default async function AdminTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdminPageAuth();
  const sp = await searchParams;
  const status = (['published', 'draft', 'archived'].includes(sp.status ?? '')
    ? sp.status
    : 'all') as TaskStatus | 'all';

  const { tasks, totalCount, page, pageSize } = await fetchAdminTasksList({
    q: sp.q,
    status,
    page: sp.page ? Number(sp.page) : 1,
    pageSize: 15,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Quản lý nhiệm vụ
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Tạo mới, chỉnh sửa, ghim, lưu trữ và theo dõi chi tiết người hoàn thành của mọi nhiệm vụ.
          </p>
        </div>

        <Button asChild>
          <Link href="/admin/tasks/new">
            <Plus className="h-4 w-4" />
            Tạo nhiệm vụ mới
          </Link>
        </Button>
      </div>

      <AdminTasksTableClient
        tasks={tasks}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        currentQuery={sp.q ?? ''}
        currentStatus={status}
      />
    </div>
  );
}
