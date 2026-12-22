import Link from 'next/link';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  ListTodo,
  Plus,
  Shield,
} from 'lucide-react';
import { requireActivePageAuth } from '@/lib/auth/guards';
import {
  fetchMemberDashboardAndFeed,
  type FeedTab,
} from '@/lib/queries/tasks';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/skeleton';
import { TaskCard } from '@/components/tasks/task-card';
import { TaskFeedControls } from '@/components/tasks/task-feed-filters';

export const metadata = {
  title: 'Tổng quan',
};

export default async function DashboardPage({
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
      {/* Greeting Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Xin chào, {ctx.profile.display_name}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Theo dõi tiến độ các nhiệm vụ cộng đồng được giao cho{' '}
            <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">
              {ctx.profile.personal_tag ?? `@${ctx.profile.username}`}
            </span>
          </p>
        </div>

        {isAdmin ? (
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/admin">
                <Shield className="h-4 w-4" />
                Bảng điều khiển Admin
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/admin/tasks/new">
                <Plus className="h-4 w-4" />
                Tạo nhiệm vụ
              </Link>
            </Button>
          </div>
        ) : null}
      </div>

      {/* 4 KPI Cards (SPEC Section 5) */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Tổng nhiệm vụ được giao
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {stats.totalAssigned}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <ClipboardList className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Chưa hoàn thành
              </p>
              <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">
                {stats.incomplete}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <ListTodo className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Sắp hết hạn (&lt; 48h)
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {stats.dueSoon}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4 sm:p-5">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Đã hoàn thành
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats.completed}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Task Feed Controls & List */}
      <div className="space-y-4">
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
            title="Chưa có nhiệm vụ nào trong mục này"
            description={
              stats.totalAssigned === 0
                ? 'Hiện tại bạn chưa được giao nhiệm vụ nào. Khi có nhiệm vụ mới, hệ thống sẽ gửi thông báo cho bạn.'
                : 'Không có nhiệm vụ nào khớp với bộ lọc hiện tại.'
            }
            action={
              isAdmin && stats.totalAssigned === 0 ? (
                <Button asChild size="sm">
                  <Link href="/admin/tasks/new">
                    <Plus className="h-4 w-4" />
                    Đăng nhiệm vụ đầu tiên
                  </Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {items.map((task) => (
              <TaskCard key={task.id} task={task} isAdmin={isAdmin} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
