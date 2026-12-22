'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { vi } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/ui/skeleton';
import { cn, getDeadlineUrgency } from '@/lib/utils/cn';
import type { CalendarTaskEntry } from '@/lib/queries/tasks';

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function getStatusPillStyle(deadline: string, isCompleted: boolean): string {
  const state = getDeadlineUrgency(deadline, isCompleted);
  switch (state) {
    case 'completed':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/30';
    case 'overdue':
      return 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/30';
    case 'due_soon':
      return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/30';
    default:
      return 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/30';
  }
}

export function TaskCalendarView({ tasks }: { tasks: CalendarTaskEntry[] }) {
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());

  const calendarDays = useMemo(() => {
    if (viewMode === 'week') {
      const start = startOfWeek(cursorDate, { weekStartsOn: 1 });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }

    const monthStart = startOfMonth(cursorDate);
    const monthEnd = endOfMonth(monthStart);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const days: Date[] = [];
    let d = gridStart;
    while (d <= gridEnd) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursorDate, viewMode]);

  const tasksByDayKey = useMemo(() => {
    const map = new Map<string, CalendarTaskEntry[]>();
    for (const t of tasks) {
      const key = format(new Date(t.deadline), 'yyyy-MM-dd');
      const arr = map.get(key) ?? [];
      arr.push(t);
      map.set(key, arr);
    }
    return map;
  }, [tasks]);

  const headerTitle =
    viewMode === 'month'
      ? format(cursorDate, "'Tháng' MM / yyyy", { locale: vi })
      : `${format(calendarDays[0]!, 'dd/MM')} – ${format(calendarDays[6]!, 'dd/MM/yyyy')}`;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Kỳ trước"
            onClick={() =>
              setCursorDate((d) =>
                viewMode === 'month' ? subMonths(d, 1) : subWeeks(d, 1)
              )
            }
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursorDate(new Date())}
          >
            Hôm nay
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Kỳ tiếp theo"
            onClick={() =>
              setCursorDate((d) =>
                viewMode === 'month' ? addMonths(d, 1) : addWeeks(d, 1)
              )
            }
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="ml-1 text-base font-bold text-slate-900 dark:text-white">
            {headerTitle}
          </h2>
        </div>

        <Tabs
          value={viewMode}
          onValueChange={(v) => setViewMode(v as 'month' | 'week')}
        >
          <TabsList>
            <TabsTrigger value="month">Theo tháng</TabsTrigger>
            <TabsTrigger value="week">Theo tuần</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Color Legend (SPEC Section 14) */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Chưa hoàn thành
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Sắp hết hạn (&lt; 48h)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Quá hạn
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Đã hoàn thành
        </span>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Chưa có lịch deadline nào"
          description="Các nhiệm vụ được giao cho bạn sẽ tự động hiển thị trên lịch công việc tại đây."
        />
      ) : null}

      {/* Calendar Grid */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
            {WEEKDAY_LABELS.map((label) => (
              <div
                key={label}
                className="py-2.5 text-center text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 dark:divide-slate-800">
            {calendarDays.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const dayTasks = tasksByDayKey.get(key) ?? [];
              const isToday = isSameDay(day, new Date());
              const inCurrentMonth =
                viewMode === 'week' || isSameMonth(day, cursorDate);

              return (
                <div
                  key={key}
                  className={cn(
                    'flex flex-col p-1.5 sm:p-2',
                    viewMode === 'week' ? 'min-h-[220px]' : 'min-h-[104px] sm:min-h-[128px]',
                    !inCurrentMonth && 'bg-slate-50/70 opacity-50 dark:bg-slate-900/40'
                  )}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                        isToday
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-700 dark:text-slate-300'
                      )}
                    >
                      {format(day, 'd')}
                    </span>
                    {dayTasks.length > 0 ? (
                      <span className="hidden text-[10px] font-medium text-slate-400 sm:inline">
                        {dayTasks.length} việc
                      </span>
                    ) : null}
                  </div>

                  <div className="space-y-1 overflow-y-auto">
                    {dayTasks.map((t) => (
                      <Link
                        key={t.id}
                        href={`/tasks/${t.id}`}
                        title={`${t.title} (${format(new Date(t.deadline), 'HH:mm')})`}
                        className={cn(
                          'block truncate rounded-md border px-1.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-85',
                          getStatusPillStyle(t.deadline, t.isCompleted)
                        )}
                      >
                        <span className="font-semibold">
                          {format(new Date(t.deadline), 'HH:mm')}
                        </span>{' '}
                        {t.title}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
