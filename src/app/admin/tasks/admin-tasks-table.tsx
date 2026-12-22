'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Edit3,
  Eye,
  Pin,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  archiveOrRestoreTaskAction,
  bulkArchiveOverdueTasksAction,
  deleteTaskAction,
  togglePinTaskAction,
} from '@/lib/actions/task-actions';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge, PriorityBadge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/skeleton';
import { AdminProgressDialog } from '@/components/tasks/admin-progress-dialog';
import { formatDateTimeVN } from '@/lib/utils/cn';
import type { Task, TaskStatus } from '@/types/database';

export function AdminTasksTableClient({
  tasks,
  totalCount,
  page,
  pageSize,
  currentQuery,
  currentStatus,
}: {
  tasks: Task[];
  totalCount: number;
  page: number;
  pageSize: number;
  currentQuery: string;
  currentStatus: TaskStatus | 'all';
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [q, setQ] = useState(currentQuery);
  const [progressTask, setProgressTask] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const navigateWith = (updates: { q?: string; status?: string; page?: number }) => {
    const params = new URLSearchParams();
    const nextQ = updates.q !== undefined ? updates.q : currentQuery;
    const nextStatus = updates.status !== undefined ? updates.status : currentStatus;
    const nextPage = updates.page ?? 1;

    if (nextQ.trim()) params.set('q', nextQ.trim());
    if (nextStatus && nextStatus !== 'all') params.set('status', nextStatus);
    if (nextPage > 1) params.set('page', String(nextPage));

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/admin/tasks?${qs}` : '/admin/tasks');
    });
  };

  const handleBulkArchive = () => {
    startTransition(async () => {
      const res = await bulkArchiveOverdueTasksAction(30);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteTaskAction(deleteTarget.id);
      if (res.ok) {
        toast.success('Đã xóa nhiệm vụ.');
        setDeleteTarget(null);
      } else {
        toast.error(res.error ?? 'Lỗi xóa nhiệm vụ.');
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateWith({ q, page: 1 });
          }}
          className="relative flex-1 max-w-md"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tiêu đề nhiệm vụ..."
            className="pl-9"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc trạng thái nhiệm vụ"
            value={currentStatus}
            onChange={(e) => navigateWith({ status: e.target.value, page: 1 })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
          >
            <option value="all">Tất cả trạng thái ({totalCount})</option>
            <option value="published">Đã xuất bản</option>
            <option value="draft">Bản nháp (Draft)</option>
            <option value="archived">Đã lưu trữ (Archived)</option>
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleBulkArchive}
          >
            <Archive className="h-3.5 w-3.5" />
            Lưu trữ quá hạn &gt; 30 ngày
          </Button>
        </div>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Chưa có nhiệm vụ nào"
          description="Nhấn nút Tạo nhiệm vụ mới để đăng bài giao việc cho cộng đồng."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Nhiệm vụ</th>
                    <th className="px-4 py-3">Trạng thái & Ưu tiên</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3 min-w-[170px]">Tiến độ</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tasks.map((t) => {
                    const pct =
                      t.assigned_count === 0
                        ? 0
                        : Math.round((t.completed_count / t.assigned_count) * 100);

                    return (
                      <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3.5 max-w-xs">
                          <div className="flex items-center gap-1.5">
                            {t.is_pinned ? (
                              <Pin className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                            ) : null}
                            <Link
                              href={`/tasks/${t.id}`}
                              className="truncate font-semibold text-slate-900 hover:text-indigo-600 dark:text-white"
                            >
                              {t.title}
                            </Link>
                          </div>
                          {t.display_tags.length > 0 ? (
                            <p className="mt-0.5 truncate font-mono text-xs text-indigo-600 dark:text-indigo-400">
                              {t.display_tags.join(' ')}
                            </p>
                          ) : null}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            <Badge
                              variant={
                                t.status === 'published'
                                  ? 'success'
                                  : t.status === 'draft'
                                    ? 'warning'
                                    : 'secondary'
                              }
                            >
                              {t.status === 'published'
                                ? 'Đã xuất bản'
                                : t.status === 'draft'
                                  ? 'Bản nháp'
                                  : 'Lưu trữ'}
                            </Badge>
                            <PriorityBadge priority={t.priority} />
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                          {formatDateTimeVN(t.deadline)}
                        </td>

                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setProgressTask(t)}
                            className="w-full text-left space-y-1 cursor-pointer group"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="inline-flex items-center gap-1 font-medium text-indigo-600 group-hover:underline dark:text-indigo-400">
                                <Users className="h-3 w-3" />
                                {t.completed_count}/{t.assigned_count}
                              </span>
                              <span className="font-semibold">{pct}%</span>
                            </div>
                            <Progress value={pct} className="h-2" />
                          </button>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <Button asChild variant="ghost" size="icon" aria-label="Xem nhiệm vụ">
                              <Link href={`/tasks/${t.id}`}>
                                <Eye className="h-4 w-4" />
                              </Link>
                            </Button>
                            <Button asChild variant="ghost" size="icon" aria-label="Chỉnh sửa nhiệm vụ">
                              <Link href={`/admin/tasks/${t.id}/edit`}>
                                <Edit3 className="h-4 w-4" />
                              </Link>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t.is_pinned ? 'Bỏ ghim' : 'Ghim nhiệm vụ'}
                              disabled={isPending || t.is_archived}
                              onClick={() =>
                                startTransition(async () => {
                                  const res = await togglePinTaskAction(t.id, !t.is_pinned);
                                  if (res.ok) toast.success(res.message);
                                  else toast.error(res.error);
                                })
                              }
                            >
                              <Pin
                                className={
                                  t.is_pinned ? 'h-4 w-4 text-indigo-600' : 'h-4 w-4 text-slate-400'
                                }
                              />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t.is_archived ? 'Khôi phục nhiệm vụ' : 'Lưu trữ nhiệm vụ'}
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  const res = await archiveOrRestoreTaskAction(t.id, !t.is_archived);
                                  if (res.ok) toast.success(res.message);
                                  else toast.error(res.error);
                                })
                              }
                            >
                              {t.is_archived ? (
                                <ArchiveRestore className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <Archive className="h-4 w-4 text-slate-500" />
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Xóa nhiệm vụ"
                              disabled={isPending}
                              onClick={() => setDeleteTarget(t)}
                            >
                              <Trash2 className="h-4 w-4 text-rose-500" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Trang {page}/{totalPages} (Tổng {totalCount} nhiệm vụ)
          </span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || isPending}
              onClick={() => navigateWith({ page: page - 1 })}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Trước
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isPending}
              onClick={() => navigateWith({ page: page + 1 })}
            >
              Sau <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}

      {progressTask ? (
        <AdminProgressDialog
          taskId={progressTask.id}
          taskTitle={progressTask.title}
          open={Boolean(progressTask)}
          onOpenChange={(open) => {
            if (!open) setProgressTask(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Xóa nhiệm vụ này?"
        description={`Nhiệm vụ "${deleteTarget?.title ?? ''}" sẽ bị xóa vĩnh viễn. Để giữ lại dữ liệu chuyên cần, bạn nên dùng nút Lưu trữ.`}
        confirmLabel="Xóa vĩnh viễn"
        variant="danger"
        loading={isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
