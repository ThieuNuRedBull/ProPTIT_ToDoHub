import { ClipboardList } from 'lucide-react';
import { requireActivePageAuth } from '@/lib/auth/guards';
import {
  fetchMemberDashboardAndFeed,
  type FeedTab,
} from '@/lib/queries/tasks';
import { EmptyState } from '@/components/ui/skeleton';
import { TaskCard } from '@/components/tasks/task-card';
import { TaskFeedControls } from '@/components/tasks/task-feed-filters';

export const metadata = {
  title: 'Nhiệm vụ của tôi',
};

export default async function MyTasksPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    priority?: string;
    groupId?: string;
    created?: string;
    page?: string;
  }>;
}) {
  const ctx = await requireActivePageAuth();
  const sp = await searchParams;
  const tab = (['all', 'todo', 'due_soon', 'completed', 'overdue'].includes(
    sp.tab ?? ''
  )
    ? sp.tab
    : 'all') as FeedTab;

  const { stats, items, groups, totalFiltered, page, pageSize } =
    await fetchMemberDashboardAndFeed(ctx.userId, {
      tab,
      q: sp.q,
      priority: sp.priority,
      groupId: sp.groupId,
      createdRange:
        sp.created === '7d' || sp.created === '30d' ? sp.created : 'all',
      page: sp.page ? Number(sp.page) : 1,
    });

  const isAdmin = ctx.profile.role === 'admin';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Nhiệm vụ của tôi
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Danh sách các nhiệm vụ được giao trực tiếp, qua nhóm hoặc @all.
        </p>
      </div>

      <TaskFeedControls
        currentTab={tab}
        currentQuery={sp.q ?? ''}
        currentPriority={sp.priority ?? 'all'}
        currentGroupId={sp.groupId ?? 'all'}
        currentCreatedRange={sp.created ?? 'all'}
        groups={groups}
        stats={stats}
        page={page}
        pageSize={pageSize}
        totalFiltered={totalFiltered}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Không tìm thấy nhiệm vụ"
          description="Không có nhiệm vụ nào phù hợp với tab hoặc bộ lọc bạn đã chọn."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {items.map((task) => (
            <TaskCard key={task.id} task={task} isAdmin={isAdmin} />
          ))}
        </div>
      )}
    </div>
  );
}
