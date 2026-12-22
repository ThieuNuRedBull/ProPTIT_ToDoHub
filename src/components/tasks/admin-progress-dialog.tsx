'use client';

import { useState, useTransition } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  getTaskProgressDetailsAction,
  toggleTaskCompletionAction,
} from '@/lib/actions/task-actions';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTimeVN } from '@/lib/utils/cn';

export function AdminProgressDialog({
  taskId,
  taskTitle,
  open,
  onOpenChange,
}: {
  taskId: string;
  taskTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<'completed' | 'incomplete'>('completed');

  const { data, isLoading, error } = useQuery({
    queryKey: ['task-progress-details', taskId],
    queryFn: async () => {
      const res = await getTaskProgressDetailsAction(taskId);
      if (!res.ok || !res.data) {
        throw new Error(res.error ?? 'Không thể tải danh sách tiến độ.');
      }
      return {
        ...res.data,
        deadlinePassed: new Date(res.data.deadline).getTime() <= Date.now(),
      };
    },
    enabled: open,
  });

  const members = data?.members ?? [];
  const completedList = members.filter((m) => m.isCompleted);
  const incompleteList = members.filter((m) => !m.isCompleted);
  const deadlinePassed = data?.deadlinePassed ?? false;

  const handleAdminToggleMember = (userId: string, nextCompleted: boolean) => {
    startTransition(async () => {
      const res = await toggleTaskCompletionAction(taskId, nextCompleted, userId);
      if (!res.ok) {
        toast.error(res.error ?? 'Không thể điều chỉnh trạng thái.');
        return;
      }
      toast.success('Đã điều chỉnh trạng thái hoàn thành của thành viên.');
      queryClient.invalidateQueries({ queryKey: ['task-progress-details', taskId] });
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            Chi tiết tiến độ thực hiện
          </DialogTitle>
          <DialogDescription className="line-clamp-1">
            Nhiệm vụ: <strong>{taskTitle}</strong>
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : error ? (
          <p className="py-6 text-center text-sm text-rose-600">
            {error instanceof Error ? error.message : 'Lỗi tải dữ liệu.'}
          </p>
        ) : (
          <Tabs value={tab} onValueChange={(v) => setTab(v as 'completed' | 'incomplete')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="completed">
                Đã hoàn thành ({completedList.length})
              </TabsTrigger>
              <TabsTrigger value="incomplete">
                Chưa hoàn thành ({incompleteList.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="completed">
              {completedList.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Chưa có thành viên nào hoàn thành nhiệm vụ này.
                </p>
              ) : (
                <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {completedList.map((m) => (
                    <div
                      key={m.userId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar name={m.displayName} avatarUrl={m.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {m.displayName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {m.personalTag} • Hoàn thành:{' '}
                            {m.completedAt ? formatDateTimeVN(m.completedAt) : '—'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge variant={m.isOnTime === false ? 'warning' : 'success'}>
                          {m.isOnTime === false ? 'Trễ hạn (Admin duyệt)' : 'Đúng hạn'}
                        </Badge>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleAdminToggleMember(m.userId, false)}
                        >
                          Hủy hoàn thành
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="incomplete">
              {incompleteList.length === 0 ? (
                <div className="py-8 text-center text-sm text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="mx-auto mb-2 h-8 w-8" />
                  Tuyệt vời! 100% thành viên được giao đã hoàn thành.
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {incompleteList.map((m) => (
                    <div
                      key={m.userId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar name={m.displayName} avatarUrl={m.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {m.displayName}
                          </p>
                          <p className="truncate text-xs text-slate-500">{m.personalTag}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge variant={deadlinePassed ? 'danger' : 'secondary'}>
                          <Clock className="h-3 w-3" />
                          {deadlinePassed ? 'Quá hạn' : 'Chưa hoàn thành'}
                        </Badge>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleAdminToggleMember(m.userId, true)}
                        >
                          Đánh dấu giúp
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
