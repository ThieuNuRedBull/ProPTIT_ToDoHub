'use client';

import { useState, useTransition } from 'react';
import { Check, Lock, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { toggleTaskCompletionAction } from '@/lib/actions/task-actions';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { isDeadlinePassed } from '@/lib/utils/cn';

export function CompletionButton({
  taskId,
  deadline,
  isCompleted,
  isArchived,
  isAssigned,
  isAdmin,
  size = 'default',
}: {
  taskId: string;
  deadline: string;
  isCompleted: boolean;
  isArchived: boolean;
  isAssigned: boolean;
  isAdmin: boolean;
  size?: 'sm' | 'default';
}) {
  const [isPending, startTransition] = useTransition();
  const [confirmUncompleteOpen, setConfirmUncompleteOpen] = useState(false);

  if (!isAssigned) {
    return null;
  }

  const pastDeadline = isDeadlinePassed(deadline);
  const lockedForMember = !isAdmin && (pastDeadline || isArchived);

  const executeToggle = (nextVal: boolean) => {
    startTransition(async () => {
      const res = await toggleTaskCompletionAction(taskId, nextVal);
      if (!res.ok) {
        toast.error(res.error ?? 'Không thể cập nhật trạng thái hoàn thành.');
        return;
      }
      toast.success(res.message ?? 'Đã cập nhật tiến độ.');
      setConfirmUncompleteOpen(false);
    });
  };

  if (isCompleted) {
    return (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="success"
            size={size}
            disabled={isPending || lockedForMember}
            onClick={(e) => {
              e.stopPropagation();
              if (!lockedForMember) {
                setConfirmUncompleteOpen(true);
              }
            }}
            title={
              lockedForMember
                ? 'Đã quá hạn deadline, không thể hủy hoàn thành'
                : 'Nhấn để hủy đánh dấu hoàn thành (trước deadline)'
            }
          >
            <span>Đã hoàn thành ✓</span>
            {!lockedForMember ? <RotateCcw className="h-3.5 w-3.5 opacity-80" /> : null}
          </Button>
        </div>

        <ConfirmDialog
          open={confirmUncompleteOpen}
          onOpenChange={setConfirmUncompleteOpen}
          title="Hủy đánh dấu hoàn thành?"
          description="Bạn có chắc muốn chuyển nhiệm vụ này về trạng thái chưa hoàn thành?"
          confirmLabel="Xác nhận hủy"
          variant="danger"
          loading={isPending}
          onConfirm={() => executeToggle(false)}
        />
      </>
    );
  }

  if (lockedForMember) {
    return (
      <Button type="button" variant="outline" size={size} disabled>
        <Lock className="h-3.5 w-3.5" />
        <span>Đã khóa sau deadline</span>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size={size}
      disabled={isPending}
      onClick={(e) => {
        e.stopPropagation();
        executeToggle(true);
      }}
    >
      <Check className="h-4 w-4" />
      <span>{isPending ? 'Đang lưu...' : 'Đánh dấu hoàn thành'}</span>
    </Button>
  );
}
