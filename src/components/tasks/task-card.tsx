'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Calendar, Clock, ExternalLink, Pin, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge, PriorityBadge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { TaskImageGallery } from './image-lightbox';
import { CompletionButton } from './completion-button';
import { AdminProgressDialog } from './admin-progress-dialog';
import {
  cn,
  formatCountdownVN,
  formatDateTimeVN,
  formatRelativeVN,
} from '@/lib/utils/cn';
import type { TaskFeedItem } from '@/types/database';

export function TaskCard({
  task,
  isAdmin,
}: {
  task: TaskFeedItem;
  isAdmin: boolean;
}) {
  const [progressOpen, setProgressOpen] = useState(false);

  const isCompleted = Boolean(task.my_assignment?.is_completed);
  const isAssigned = Boolean(task.my_assignment);
  const countdown = formatCountdownVN(task.deadline);
  const progressPct =
    task.assigned_count === 0
      ? 0
      : Math.round((task.completed_count / task.assigned_count) * 100);

  return (
    <>
      <Card
        className={cn(
          'transition-colors hover:border-indigo-300 dark:hover:border-indigo-500/50',
          task.is_pinned && 'border-indigo-300 ring-1 ring-indigo-500/15 dark:border-indigo-500/40'
        )}
      >
        <CardContent className="p-5 space-y-4">
          {/* Author & Badges Row */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserAvatar
                name={task.author_name}
                avatarUrl={task.author_avatar_url}
                size="sm"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {task.author_name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatRelativeVN(task.published_at ?? task.created_at)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {task.is_pinned ? (
                <Badge variant="default">
                  <Pin className="h-3 w-3" />
                  Đã ghim
                </Badge>
              ) : null}
              <PriorityBadge priority={task.priority} />
            </div>
          </div>

          {/* Title & Short Description */}
          <div>
            <Link
              href={`/tasks/${task.id}`}
              className="group block focus-visible:outline-none"
            >
              <h3 className="text-lg font-bold text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                {task.title}
              </h3>
            </Link>
            {task.description_text ? (
              <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {task.description_text}
              </p>
            ) : null}
          </div>

          {/* Tags */}
          {task.display_tags.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {task.display_tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-indigo-700 dark:bg-slate-800 dark:text-indigo-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}

          {/* Attached Images */}
          {task.attachments.length > 0 ? (
            <TaskImageGallery attachments={task.attachments} />
          ) : null}

          {/* Attached External HTTPS Links */}
          {task.links.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {task.links.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-indigo-500/50"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span className="truncate max-w-[220px]">{link.title}</span>
                </a>
              ))}
            </div>
          ) : null}

          {/* Deadline & Countdown */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/60">
            <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Deadline: <strong>{formatDateTimeVN(task.deadline)}</strong>
            </span>

            <span
              className={cn(
                'flex items-center gap-1 font-semibold',
                isCompleted
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : countdown.isOverdue
                    ? 'text-rose-600 dark:text-rose-400'
                    : countdown.isDueSoon
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-indigo-600 dark:text-indigo-400'
              )}
            >
              <Clock className="h-3.5 w-3.5" />
              {isCompleted ? 'Bạn đã hoàn thành' : countdown.text}
            </span>
          </div>

          {/* Community Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setProgressOpen(true)}
                  className="inline-flex items-center gap-1.5 font-medium text-indigo-600 hover:underline cursor-pointer dark:text-indigo-400"
                >
                  <Users className="h-3.5 w-3.5" />
                  Tiến độ: {task.completed_count}/{task.assigned_count} người hoàn thành (Xem chi tiết)
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <Users className="h-3.5 w-3.5" />
                  Tiến độ: {task.completed_count}/{task.assigned_count} người hoàn thành
                </span>
              )}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {progressPct}%
              </span>
            </div>
            <div
              onClick={isAdmin ? () => setProgressOpen(true) : undefined}
              className={cn(isAdmin && 'cursor-pointer')}
            >
              <Progress value={progressPct} />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Link
              href={`/tasks/${task.id}`}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Xem chi tiết nhiệm vụ →
            </Link>

            <CompletionButton
              taskId={task.id}
              deadline={task.deadline}
              isCompleted={isCompleted}
              isArchived={task.is_archived}
              isAssigned={isAssigned}
              isAdmin={isAdmin}
              size="sm"
            />
          </div>
        </CardContent>
      </Card>

      {isAdmin ? (
        <AdminProgressDialog
          taskId={task.id}
          taskTitle={task.title}
          open={progressOpen}
          onOpenChange={setProgressOpen}
        />
      ) : null}
    </>
  );
}
