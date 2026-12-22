import { requireActivePageAuth } from '@/lib/auth/guards';
import { fetchUserCalendarTasks } from '@/lib/queries/tasks';
import { TaskCalendarView } from '@/components/calendar/task-calendar';

export const metadata = {
  title: 'Lịch công việc',
};

export default async function CalendarPage() {
  const ctx = await requireActivePageAuth();
  const tasks = await fetchUserCalendarTasks(ctx.userId);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Lịch deadline cá nhân
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Quan sát lịch hạn nhiệm vụ theo Tháng hoặc Tuần để chủ động sắp xếp thời gian.
        </p>
      </div>

      <TaskCalendarView tasks={tasks} />
    </div>
  );
}
