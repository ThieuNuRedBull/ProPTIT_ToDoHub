'use client';

import { useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/lib/actions/notification-actions';
import { cn, formatRelativeVN } from '@/lib/utils/cn';
import type { AppNotification } from '@/types/database';

export function NotificationBell({
  unreadCount,
  recentNotifications,
}: {
  unreadCount: number;
  recentNotifications: AppNotification[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleOpenNotification = (n: AppNotification) => {
    startTransition(async () => {
      if (!n.is_read) {
        await markNotificationReadAction(n.id);
      }
      if (n.task_id) {
        router.push(`/tasks/${n.task_id}`);
      } else {
        router.push('/notifications');
      }
    });
  };

  const handleMarkAllRead = () => {
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (res.ok) {
        toast.success('Đã đánh dấu đọc tất cả thông báo.');
      } else {
        toast.error(res.error ?? 'Không thể cập nhật thông báo.');
      }
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={
            unreadCount > 0
              ? `Thông báo (${unreadCount} chưa đọc)`
              : 'Thông báo'
          }
          className="relative"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 sm:w-96 p-2">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Thông báo ({unreadCount} chưa đọc)
          </span>
          {unreadCount > 0 ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer dark:text-indigo-400"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Đọc tất cả
            </button>
          ) : null}
        </div>
        <DropdownMenuSeparator />

        {recentNotifications.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Chưa có thông báo nào.
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto space-y-1">
            {recentNotifications.map((n) => (
              <DropdownMenuItem
                key={n.id}
                onSelect={() => handleOpenNotification(n)}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-lg px-3 py-2.5 cursor-pointer',
                  !n.is_read && 'bg-indigo-50/70 dark:bg-indigo-500/10'
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                    {n.title}
                  </span>
                  {!n.is_read ? (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                  ) : null}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  {n.body}
                </p>
                <span className="text-[11px] text-slate-400">
                  {formatRelativeVN(n.created_at)}
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}

        <DropdownMenuSeparator />
        <Link
          href="/notifications"
          className="block rounded-lg py-2 text-center text-xs font-semibold text-indigo-600 hover:bg-slate-50 dark:text-indigo-400 dark:hover:bg-slate-800"
        >
          Xem tất cả thông báo
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
