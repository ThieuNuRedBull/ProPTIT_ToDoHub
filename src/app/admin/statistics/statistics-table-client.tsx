'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { format, subMonths } from 'date-fns';
import { BarChart3, Download, Info, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { UserAvatar } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { EmptyState } from '@/components/ui/skeleton';
import type { AttendanceMemberStatRow } from '@/lib/queries/admin';
import type { Group } from '@/types/database';

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  // Prevent CSV formula injection (=, +, -, @ at beginning of cell)
  const neutralized = /^[=+\-@]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function StatisticsTableClient({
  rows,
  groups,
  selectedMonth,
  selectedGroupId,
  currentQuery,
}: {
  rows: AttendanceMemberStatRow[];
  groups: Group[];
  selectedMonth: string;
  selectedGroupId: string;
  currentQuery: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(currentQuery);

  const monthOptions = Array.from({ length: 12 }, (_, idx) => {
    const d = subMonths(new Date(), idx);
    return {
      value: format(d, 'yyyy-MM'),
      label: format(d, "'Tháng' MM / yyyy"),
    };
  });

  const navigateWith = (updates: { month?: string; groupId?: string; q?: string }) => {
    const params = new URLSearchParams();
    const nm = updates.month !== undefined ? updates.month : selectedMonth;
    const ng = updates.groupId !== undefined ? updates.groupId : selectedGroupId;
    const nq = updates.q !== undefined ? updates.q : currentQuery;

    if (nm) params.set('month', nm);
    if (ng && ng !== 'all') params.set('groupId', ng);
    if (nq.trim()) params.set('q', nq.trim());

    startTransition(() => {
      router.push(`/admin/statistics?${params.toString()}`);
    });
  };

  const handleExportCsv = () => {
    if (rows.length === 0) {
      toast.error('Không có dữ liệu để xuất CSV.');
      return;
    }

    const headers = [
      'Họ và tên',
      'Username',
      'Email',
      'Nhóm',
      'Tổng nhiệm vụ được giao',
      'Số nhiệm vụ hoàn thành',
      'Hoàn thành đúng hạn (đã tới hạn)',
      'Nhiệm vụ đã đến deadline',
      'Quá hạn chưa hoàn thành',
      'Completion Rate (%)',
      'On-time Completion Rate (%)',
    ];

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) =>
        [
          r.displayName,
          r.username,
          r.email,
          r.groupNames.join('; '),
          r.metrics.assignedCount,
          r.metrics.completedCount,
          r.metrics.completedOnTimeCount,
          r.metrics.deadlineReachedCount,
          r.metrics.overdueIncompleteCount,
          r.metrics.completionRate,
          r.metrics.onTimeCompletionRate,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    // UTF-8 BOM để mở trực tiếp trên Microsoft Excel không lỗi tiếng Việt
    const csvBlob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(csvBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `thong-ke-chuyen-can-${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Đã xuất tệp báo cáo CSV thành công!');
  };

  return (
    <div className="space-y-4">
      {/* Formula Explanation Banner (SPEC Section 18) */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-950 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
        <div className="space-y-1 leading-relaxed">
          <p>
            <strong>Completion Rate</strong> = <code>Số nhiệm vụ hoàn thành / Tổng nhiệm vụ được giao × 100%</code> (Nếu mẫu số = 0 thì hiển thị 0%).
          </p>
          <p>
            <strong>On-time Completion Rate</strong> = <code>Số nhiệm vụ hoàn thành trước hoặc đúng hạn (trong tập đã đến hạn) / Tổng nhiệm vụ được giao đã đến thời điểm deadline × 100%</code>. Các nhiệm vụ chưa đến hạn không bị tính là trễ hạn; khi mẫu số = 0 hiển thị 0%.
          </p>
        </div>
      </div>

      {/* Filters & CSV Export */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateWith({ q });
          }}
          className="relative flex-1 max-w-md"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm thành viên theo tên, username, email..."
            className="pl-9"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Chọn tháng thống kê"
            value={selectedMonth}
            onChange={(e) => navigateWith({ month: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
          >
            <option value="all">Toàn thời gian</option>
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo nhóm"
            value={selectedGroupId}
            onChange={(e) => navigateWith({ groupId: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
          >
            <option value="all">Tất cả nhóm</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Xuất CSV
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Chưa có dữ liệu thống kê"
          description="Không tìm thấy thành viên active nào khớp với bộ lọc hiện tại."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Thành viên</th>
                    <th className="px-4 py-3 text-center">Được giao</th>
                    <th className="px-4 py-3 text-center">Hoàn thành</th>
                    <th className="px-4 py-3 text-center">Đúng hạn / Đã tới hạn</th>
                    <th className="px-4 py-3 text-center">Quá hạn chưa làm</th>
                    <th className="px-4 py-3 min-w-[140px]">Completion Rate</th>
                    <th className="px-4 py-3 min-w-[140px]">On-time Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={r.displayName} avatarUrl={r.avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{r.displayName}</p>
                            <p className="truncate font-mono text-xs text-slate-500">
                              @{r.username}
                              {r.groupNames.length > 0 ? ` • ${r.groupNames.join(', ')}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-center font-semibold">
                        {r.metrics.assignedCount}
                      </td>

                      <td className="px-4 py-3 text-center font-semibold text-emerald-600 dark:text-emerald-400">
                        {r.metrics.completedCount}
                      </td>

                      <td className="px-4 py-3 text-center text-xs">
                        <strong>{r.metrics.completedOnTimeCount}</strong> /{' '}
                        {r.metrics.deadlineReachedCount}
                      </td>

                      <td className="px-4 py-3 text-center">
                        {r.metrics.overdueIncompleteCount > 0 ? (
                          <Badge variant="danger">{r.metrics.overdueIncompleteCount}</Badge>
                        ) : (
                          <span className="text-xs text-slate-400">0</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span>{r.metrics.completionRate}%</span>
                          </div>
                          <Progress value={r.metrics.completionRate} className="h-1.5" />
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span>{r.metrics.onTimeCompletionRate}%</span>
                          </div>
                          <Progress value={r.metrics.onTimeCompletionRate} className="h-1.5" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
