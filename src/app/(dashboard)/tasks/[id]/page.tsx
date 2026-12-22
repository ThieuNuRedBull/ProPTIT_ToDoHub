import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  Pin,
  Archive,
} from 'lucide-react';
import { requireActivePageAuth } from '@/lib/auth/guards';
import { fetchTaskDetailById } from '@/lib/queries/tasks';
import { sanitizeRichTextHtml } from '@/lib/utils/sanitize';
import {
  cn,
  formatCountdownVN,
  formatDateTimeVN,
  formatRelativeVN,
} from '@/lib/utils/cn';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge, PriorityBadge } from '@/components/ui/badge';
import { UserAvatar } from '@/components/ui/avatar';
import { TaskImageGallery } from '@/components/tasks/image-lightbox';
import { CompletionButton } from '@/components/tasks/completion-button';
import { TaskDetailAdminBar } from './task-detail-admin-bar';

export const metadata = {
  title: 'Chi tiết nhiệm vụ',
};

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireActivePageAuth();
  const { id } = await params;

  const task = await fetchTaskDetailById(id, ctx.userId);
  if (!task) {
    notFound();
  }

  const isAdmin = ctx.profile.role === 'admin';
  const isCompleted = Boolean(task.my_assignment?.is_completed);
  const isAssigned = Boolean(task.my_assignment);
  const countdown = formatCountdownVN(task.deadline);
  const progressPct =
    task.assigned_count === 0
      ? 0
      : Math.round((task.completed_count / task.assigned_count) * 100);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/tasks"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại danh sách nhiệm vụ
        </Link>
      </div>

      <Card>
        <CardHeader className="space-y-4 border-b border-slate-100 pb-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <UserAvatar
                name={task.author_name}
                avatarUrl={task.author_avatar_url}
              />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {task.author_name}
                </p>
                <p className="text-xs text-slate-500">
                  Đăng {formatRelativeVN(task.published_at ?? task.created_at)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {task.status === 'draft' ? (
                <Badge variant="warning">Bản nháp (Draft)</Badge>
              ) : null}
              {task.is_archived ? (
                <Badge variant="secondary">
                  <Archive className="h-3 w-3" /> Đã lưu trữ
                </Badge>
              ) : null}
              {task.is_pinned ? (
                <Badge>
                  <Pin className="h-3 w-3" /> Đã ghim
                </Badge>
              ) : null}
              <PriorityBadge priority={task.priority} />
            </div>
          </div>

          <h1 className="text-2xl font-bold leading-snug text-slate-900 dark:text-white">
            {task.title}
          </h1>

          {task.display_tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {task.display_tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-indigo-700 dark:bg-slate-800 dark:text-indigo-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-6 pt-6">
          {/* Deadline Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>
                Hạn hoàn thành: <strong>{formatDateTimeVN(task.deadline)}</strong>
              </span>
            </div>

            <div
              className={cn(
                'flex items-center gap-1.5 text-sm font-semibold',
                isCompleted
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : countdown.isOverdue
                    ? 'text-rose-600 dark:text-rose-400'
                    : countdown.isDueSoon
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-indigo-600 dark:text-indigo-400'
              )}
            >
              <Clock className="h-4 w-4" />
              <span>
                {isCompleted && task.my_assignment?.completed_at
                  ? `Đã hoàn thành lúc ${formatDateTimeVN(task.my_assignment.completed_at)}`
                  : countdown.text}
              </span>
            </div>
          </div>

          {/* Rich Text Body */}
          {task.description_html ? (
            <div
              className="rich-text-content text-sm text-slate-700 dark:text-slate-200"
              dangerouslySetInnerHTML={{
                __html: sanitizeRichTextHtml(task.description_html),
              }}
            />
          ) : (
            <p className="text-sm italic text-slate-400">
              Nhiệm vụ này không có mô tả chi tiết bổ sung.
            </p>
          )}

          {/* External HTTPS Links */}
          {task.links.length > 0 ? (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Tài liệu & Liên kết đính kèm ({task.links.length})
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {task.links.map((link) => (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 transition-colors hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500/50"
                  >
                    <span className="truncate">{link.title}</span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  </a>
                ))}
              </div>
            </div>
          ) : null}

          {/* Private Storage Images with Lightbox */}
          {task.attachments.length > 0 ? (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Hình ảnh đính kèm ({task.attachments.length})
              </h2>
              <TaskImageGallery attachments={task.attachments} />
            </div>
          ) : null}

          {/* Progress & Action Bar */}
          <TaskDetailAdminBar
            task={task}
            progressPct={progressPct}
            isAdmin={isAdmin}
            completionSlot={
              <CompletionButton
                taskId={task.id}
                deadline={task.deadline}
                isCompleted={isCompleted}
                isArchived={task.is_archived}
                isAssigned={isAssigned}
                isAdmin={isAdmin}
              />
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
