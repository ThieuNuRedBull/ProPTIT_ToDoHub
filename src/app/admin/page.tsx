import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  ListTodo,
  Plus,
  UserCheck,
  Users,
} from 'lucide-react';
import { requireAdminPageAuth } from '@/lib/auth/guards';
import { fetchAdminOverviewData } from '@/lib/queries/admin';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { UserAvatar } from '@/components/ui/avatar';
import { AdminOverviewCharts } from './admin-charts';

export const metadata = {
  title: 'Bảng điều khiển Admin',
};

export default async function AdminDashboardPage() {
  await requireAdminPageAuth();
  const data = await fetchAdminOverviewData();
  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Bảng điều khiển Quản trị
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Toàn cảnh hoạt động, tỷ lệ hoàn thành nhiệm vụ và mức độ chuyên cần của cộng đồng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {kpis.pendingMembers > 0 ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/members?status=pending">
                Duyệt {kpis.pendingMembers} tài khoản mới
              </Link>
            </Button>
          ) : null}
          <Button asChild size="sm">
            <Link href="/admin/tasks/new">
              <Plus className="h-4 w-4" />
              Tạo nhiệm vụ mới
            </Link>
          </Button>
        </div>
      </div>

      {/* 6 Required KPI Cards (SPEC Section 15) */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">1. Tổng số thành viên</p>
              <p className="mt-1 text-2xl font-bold">{kpis.totalMembers}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">2. Thành viên đang hoạt động</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {kpis.activeMembers}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <UserCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">3. Tổng số nhiệm vụ</p>
              <p className="mt-1 text-2xl font-bold">{kpis.totalTasks}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <ClipboardList className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">4. Nhiệm vụ chưa hoàn thành</p>
              <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">
                {kpis.incompleteTasks}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <ListTodo className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">5. Nhiệm vụ quá hạn</p>
              <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {kpis.overdueTasks}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-slate-500">6. Tỷ lệ hoàn thành cộng đồng</p>
              <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {kpis.communityCompletionRate}%
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recharts Analytics */}
      <AdminOverviewCharts
        hasAnyTaskData={data.hasAnyTaskData}
        monthlyChart={data.monthlyChart}
        statusChart={data.statusChart}
        groupProgressChart={data.groupProgressChart}
      />

      {/* Top Members On-time */}
      <Card>
        <CardHeader>
          <CardTitle>Top thành viên hoàn thành đúng hạn</CardTitle>
          <CardDescription>
            Xếp hạng dựa trên dữ liệu hoàn thành thực tế trong cơ sở dữ liệu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.topOnTimeMembers.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Chưa có bản ghi hoàn thành đúng hạn nào trong hệ thống.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.topOnTimeMembers.map((m, idx) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {idx + 1}
                    </span>
                    <UserAvatar name={m.displayName} avatarUrl={m.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{m.displayName}</p>
                      <p className="truncate font-mono text-xs text-slate-500">
                        {m.personalTag}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="success">{m.onTimeCount} đúng hạn</Badge>
                    <Badge variant="outline">{m.onTimeRate}%</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
