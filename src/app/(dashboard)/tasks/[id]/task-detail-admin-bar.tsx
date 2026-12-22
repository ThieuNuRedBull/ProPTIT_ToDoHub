'use client';

import { useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  ArchiveRestore,
  Edit3,
  Pin,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  archiveOrRestoreTaskAction,
  deleteTaskAction,
  syncTaskAssignmentsExplicitAction,
  togglePinTaskAction,
} from '@/lib/actions/task-actions';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ConfirmDialog } from '@/components/ui/dialog';
import { AdminProgressDialog } from '@/components/tasks/admin-progress-dialog';
import type { TaskFeedItem } from '@/types/database';

export function TaskDetailAdminBar({
  task,
  progressPct,
  isAdmin,
  completionSlot,
}: {
  task: TaskFeedItem;
  progressPct: number;
  isAdmin: boolean;
  completionSlot: ReactNode;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [progressOpen, setProgressOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleTogglePin = () => {
    startTransition(async () => {
      const res = await togglePinTaskAction(task.id, !task.is_pinned);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };

  const handleToggleArchive = () => {
    startTransition(async () => {
      const res = await archiveOrRestoreTaskAction(task.id, !task.is_archived);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };

  const handleExplicitSync = () => {
    startTransition(async () => {
      const res = await syncTaskAssignmentsExplicitAction(task.id);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const res = await deleteTaskAction(task.id);
      if (!res.ok) {
        toast.error(res.error ?? 'Không thể xóa nhiệm vụ.');
        return;
      }
      toast.success('Đã xóa nhiệm vụ.');
      router.push('/admin/tasks');
      router.refresh();
    });
  };

  return (
    <div className="space-y-5 border-t border-slate-100 pt-5 dark:border-slate-800">
      {/* Progress Section */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          {isAdmin ? (
            <button
              type="button"
              onClick={() => setProgressOpen(true)}
              className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:underline cursor-pointer dark:text-indigo-400"
            >
              <Users className="h-4 w-4" />
              Tiến độ cộng đồng: {task.completed_count}/{task.assigned_count} người hoàn thành (Nhấn xem chi tiết)
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
              <Users className="h-4 w-4 text-slate-400" />
              Tiến độ cộng đồng: {task.completed_count}/{task.assigned_count} người hoàn thành
            </span>
          )}
          <span className="font-bold text-slate-900 dark:text-white">
            {progressPct}%
          </span>
        </div>
        <Progress value={progressPct} className="h-3" />
      </div>

      {/* Member Completion + Admin Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>{completionSlot}</div>

        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/admin/tasks/${task.id}/edit`}>
                <Edit3 className="h-3.5 w-3.5" />
                Chỉnh sửa
              </Link>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={handleExplicitSync}
              title="Đồng bộ bổ sung thành viên active mới gia nhập nhóm/cộng đồng vào nhiệm vụ này"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Cập nhật người được giao
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending || task.is_archived}
              onClick={handleTogglePin}
            >
              <Pin className="h-3.5 w-3.5" />
              {task.is_pinned ? 'Bỏ ghim' : 'Ghim'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={handleToggleArchive}
            >
              {task.is_archived ? (
                <>
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  Khôi phục
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5" />
                  Lưu trữ
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isPending}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa
            </Button>
          </div>
        ) : null}
      </div>

      {isAdmin ? (
        <>
          <AdminProgressDialog
            taskId={task.id}
            taskTitle={task.title}
            open={progressOpen}
            onOpenChange={setProgressOpen}
          />
          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title="Xác nhận xóa vĩnh viễn nhiệm vụ?"
            description="Nếu chỉ muốn ẩn nhiệm vụ cũ nhưng giữ lại dữ liệu thống kê chuyên cần, bạn nên dùng chức năng Lưu trữ (Archive) thay vì Xóa."
            confirmLabel="Xóa nhiệm vụ"
            variant="danger"
            loading={isPending}
            onConfirm={handleDelete}
          />
        </>
      ) : null}
    </div>
  );
}
