'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/lib/actions/notification-actions';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/ui/skeleton';
import { cn, formatDateTimeVN, formatRelativeVN } from '@/lib/utils/cn';
import type { AppNotification, NotificationType } from '@/types/database';

function getNotificationBadge(type: NotificationType) {
  switch (type) {
    case 'task_assigned':
      return <Badge variant="default">Nhiệm vụ mới</Badge>;
    case 'deadline_reminder':
      return <Badge variant="warning">Nhắc hạn deadline</Badge>;
    case 'task_updated':
      return <Badge variant="secondary">Cập nhật nhiệm vụ</Badge>;
    case 'task_cancelled':
      return <Badge variant="danger">Đã thu hồi</Badge>;
  }
}

export function NotificationsListClient({
  notifications,
}: {
  notifications: AppNotification[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const displayed =
    filter === 'unread'
      ? notifications.filter((n) => !n.is_read)
      : notifications;

  const handleMarkAll = () => {
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (res.ok) toast.success('Đã đánh dấu đọc tất cả thông báo.');
      else toast.error(res.error ?? 'Lỗi cập nhật.');
    });
  };

  const handleClickItem = (n: AppNotification) => {
    startTransition(async () => {
      if (!n.is_read) {
        await markNotificationReadAction(n.id);
      }
      if (n.task_id) {
        router.push(`/tasks/${n.task_id}`);
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as 'all' | 'unread')}
        >
          <TabsList>
            <TabsTrigger value="all">
              Tất cả ({notifications.length})
            </TabsTrigger>
            <TabsTrigger value="unread">
              Chưa đọc ({unreadCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {unreadCount > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleMarkAll}
          >
            <CheckCheck className="h-4 w-4" />
            Đánh dấu tất cả đã đọc
          </Button>
        ) : null}
      </div>

      {displayed.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Không có thông báo nào"
          description={
            filter === 'unread'
              ? 'Bạn đã đọc toàn bộ thông báo!'
              : 'Khi được giao nhiệm vụ mới hoặc sắp đến deadline, thông báo sẽ lưu tại đây.'
          }
        />
      ) : (
        <div className="space-y-2.5">
          {displayed.map((n) => (
            <Card
              key={n.id}
              className={cn(
                'transition-colors',
                !n.is_read &&
                  'border-indigo-300 bg-indigo-50/40 dark:border-indigo-500/40 dark:bg-indigo-500/10'
              )}
            >
              <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {getNotificationBadge(n.type)}
                    <span className="text-xs text-slate-400" title={formatDateTimeVN(n.created_at)}>
                      {formatRelativeVN(n.created_at)}
                    </span>
                    {!n.is_read ? (
                      <span className="inline-block h-2 w-2 rounded-full bg-indigo-600" />
                    ) : null}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {n.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {n.body}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2 pt-1 sm:pt-0">
                  {n.task_id ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleClickItem(n)}
                    >
                      <span>Mở nhiệm vụ</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  ) : !n.is_read ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleClickItem(n)}
                    >
                      Đánh dấu đã đọc
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
