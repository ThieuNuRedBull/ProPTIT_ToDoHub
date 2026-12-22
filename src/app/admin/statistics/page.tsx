import { requireAdminPageAuth } from '@/lib/auth/guards';
import { fetchAttendanceStatistics } from '@/lib/queries/admin';
import { StatisticsTableClient } from './statistics-table-client';

export const metadata = {
  title: 'Thống kê chuyên cần',
};

export default async function AdminStatisticsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; groupId?: string; q?: string }>;
}) {
  await requireAdminPageAuth();
  const sp = await searchParams;

  const data = await fetchAttendanceStatistics({
    month: sp.month,
    groupId: sp.groupId,
    q: sp.q,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Thống kê chuyên cần theo tháng
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Đánh giá tỷ lệ hoàn thành nhiệm vụ và tỷ lệ hoàn thành đúng hạn của từng thành viên, hỗ trợ xuất báo cáo CSV.
        </p>
      </div>

      <StatisticsTableClient
        rows={data.rows}
        groups={data.groups}
        selectedMonth={data.selectedMonth}
        selectedGroupId={sp.groupId ?? 'all'}
        currentQuery={sp.q ?? ''}
      />
    </div>
  );
}
