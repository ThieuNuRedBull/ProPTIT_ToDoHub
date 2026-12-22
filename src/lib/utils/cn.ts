import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow, differenceInMinutes, isPast } from 'date-fns';
import { vi } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateTimeVN(isoDate: string | Date): string {
  const date = typeof isoDate === 'string' ? new Date(isoDate) : isoDate;
  if (Number.isNaN(date.getTime())) return 'Không xác định';
  return format(date, 'dd/MM/yyyy - HH:mm', { locale: vi });
}

export function formatDateVN(isoDate: string | Date): string {
  const date = typeof isoDate === 'string' ? new Date(isoDate) : isoDate;
  if (Number.isNaN(date.getTime())) return 'Không xác định';
  return format(date, 'dd/MM/yyyy', { locale: vi });
}

export function formatRelativeVN(isoDate: string | Date): string {
  const date = typeof isoDate === 'string' ? new Date(isoDate) : isoDate;
  if (Number.isNaN(date.getTime())) return '';
  return formatDistanceToNow(date, { addSuffix: true, locale: vi });
}

export type DeadlineUrgency = 'completed' | 'overdue' | 'due_soon' | 'upcoming';

export function getDeadlineUrgency(
  deadlineIso: string | Date,
  isCompleted: boolean,
  now: Date = new Date()
): DeadlineUrgency {
  if (isCompleted) return 'completed';
  const deadline = typeof deadlineIso === 'string' ? new Date(deadlineIso) : deadlineIso;
  const diffMins = differenceInMinutes(deadline, now);
  if (diffMins <= 0) return 'overdue';
  if (diffMins <= 48 * 60) return 'due_soon';
  return 'upcoming';
}

export function formatCountdownVN(
  deadlineIso: string | Date,
  now: Date = new Date()
): { text: string; isOverdue: boolean; isDueSoon: boolean } {
  const deadline = typeof deadlineIso === 'string' ? new Date(deadlineIso) : deadlineIso;
  const totalMinutes = differenceInMinutes(deadline, now);

  if (totalMinutes <= 0) {
    const absMins = Math.abs(totalMinutes);
    const days = Math.floor(absMins / (60 * 24));
    const hours = Math.floor((absMins % (60 * 24)) / 60);
    if (days > 0) {
      return { text: `Quá hạn ${days} ngày ${hours} giờ`, isOverdue: true, isDueSoon: false };
    }
    if (hours > 0) {
      return { text: `Quá hạn ${hours} giờ`, isOverdue: true, isDueSoon: false };
    }
    return { text: `Quá hạn ${Math.max(absMins, 1)} phút`, isOverdue: true, isDueSoon: false };
  }

  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  const isDueSoon = totalMinutes <= 48 * 60;

  if (days > 0) {
    return { text: `Còn ${days} ngày ${hours} giờ`, isOverdue: false, isDueSoon };
  }
  if (hours > 0) {
    return { text: `Còn ${hours} giờ ${minutes} phút`, isOverdue: false, isDueSoon: true };
  }
  return { text: `Còn ${Math.max(minutes, 1)} phút`, isOverdue: false, isDueSoon: true };
}

export function isDeadlinePassed(deadlineIso: string | Date): boolean {
  const deadline = typeof deadlineIso === 'string' ? new Date(deadlineIso) : deadlineIso;
  return isPast(deadline);
}

/**
 * Tính tỷ lệ chuyên cần chuẩn xác theo SPEC mục 18:
 * - Completion Rate = Completed Tasks / Assigned Tasks * 100
 * - On-time Completion Rate = Tasks Completed Before (or At) Deadline / Assigned Tasks With Deadline Reached * 100
 * Không tính nhiệm vụ chưa đến hạn là nhiệm vụ trễ hạn; xử lý an toàn mẫu số = 0.
 */
export interface AttendanceInputRecord {
  deadline: string;
  is_completed: boolean;
  completed_at: string | null;
}

export interface AttendanceMetrics {
  assignedCount: number;
  completedCount: number;
  completedOnTimeCount: number;
  deadlineReachedCount: number;
  overdueIncompleteCount: number;
  completionRate: number;
  onTimeCompletionRate: number;
}

export function calculateAttendanceMetrics(
  records: AttendanceInputRecord[],
  now: Date = new Date()
): AttendanceMetrics {
  const nowMs = now.getTime();
  const assignedCount = records.length;
  let completedCount = 0;
  let completedOnTimeCount = 0;
  let deadlineReachedCount = 0;
  let overdueIncompleteCount = 0;

  for (const r of records) {
    const deadlineMs = new Date(r.deadline).getTime();
    const isReached = deadlineMs <= nowMs;
    if (isReached) {
      deadlineReachedCount += 1;
    }

    if (r.is_completed) {
      completedCount += 1;
      const completedMs = r.completed_at ? new Date(r.completed_at).getTime() : deadlineMs;
      if (completedMs <= deadlineMs) {
        if (isReached) {
          completedOnTimeCount += 1;
        }
      }
    } else if (isReached) {
      overdueIncompleteCount += 1;
    }
  }

  const completionRate =
    assignedCount === 0 ? 0 : Math.round((completedCount / assignedCount) * 1000) / 10;

  const onTimeCompletionRate =
    deadlineReachedCount === 0
      ? 0
      : Math.round((completedOnTimeCount / deadlineReachedCount) * 1000) / 10;

  return {
    assignedCount,
    completedCount,
    completedOnTimeCount,
    deadlineReachedCount,
    overdueIncompleteCount,
    completionRate,
    onTimeCompletionRate,
  };
}
