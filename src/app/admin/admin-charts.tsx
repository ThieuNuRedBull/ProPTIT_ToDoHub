'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/skeleton';

export function AdminOverviewCharts({
  hasAnyTaskData,
  monthlyChart,
  statusChart,
  groupProgressChart,
}: {
  hasAnyTaskData: boolean;
  monthlyChart: { month: string; rate: number; total: number; completed: number }[];
  statusChart: { name: string; value: number; color: string }[];
  groupProgressChart: {
    groupName: string;
    groupTag: string;
    rate: number;
    completed: number;
    assigned: number;
  }[];
}) {
  if (!hasAnyTaskData) {
    return (
      <EmptyState
        icon={BarChart3}
        title="Chưa có dữ liệu biểu đồ nhiệm vụ"
        description="Hệ thống chỉ hiển thị biểu đồ từ dữ liệu thực tế trong cơ sở dữ liệu. Hãy đăng nhiệm vụ đầu tiên để bắt đầu theo dõi thống kê."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* 1. Monthly Completion Rate */}
      <Card>
        <CardHeader>
          <CardTitle>Tỷ lệ hoàn thành theo tháng (%)</CardTitle>
          <CardDescription>Thống kê 6 tháng gần nhất theo deadline nhiệm vụ</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(val) => [`${String(val)}%`, 'Tỷ lệ hoàn thành']}
              />
              <Bar dataKey="rate" name="Tỷ lệ hoàn thành" fill="#4F46E5" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* 2. Tasks by Status */}
      <Card>
        <CardHeader>
          <CardTitle>Phân bố nhiệm vụ theo trạng thái</CardTitle>
          <CardDescription>Số lượng nhiệm vụ hiện có trong hệ thống</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {statusChart.length === 0 ? (
            <p className="flex h-full items-center justify-center text-sm text-slate-500">
              Chưa có dữ liệu trạng thái nhiệm vụ.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={86}
                  innerRadius={48}
                  paddingAngle={3}
                >
                  {statusChart.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* 3. Group Progress */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Tiến độ hoàn thành theo từng Nhóm (%)</CardTitle>
          <CardDescription>
            So sánh tỷ lệ hoàn thành nhiệm vụ của các thành viên trong từng ban/nhóm
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          {groupProgressChart.length === 0 ? (
            <p className="flex h-full items-center justify-center text-sm text-slate-500">
              Chưa có nhóm nào được tạo. Hãy tạo nhóm tại mục Quản lý nhóm.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupProgressChart} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                <YAxis
                  type="category"
                  dataKey="groupName"
                  width={140}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip
                  formatter={(val) => [`${String(val)}%`, 'Tiến độ nhóm']}
                />
                <Bar dataKey="rate" name="Tiến độ hoàn thành" fill="#10B981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
