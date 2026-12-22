'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { FeedTab, MemberKpiStats } from '@/lib/queries/tasks';
import type { Group } from '@/types/database';

export function TaskFeedControls({
  currentTab,
  currentQuery,
  currentPriority,
  currentGroupId,
  currentCreatedRange,
  groups,
  stats,
  page,
  pageSize,
  totalFiltered,
}: {
  currentTab: FeedTab;
  currentQuery: string;
  currentPriority: string;
  currentGroupId: string;
  currentCreatedRange: string;
  groups: Group[];
  stats: MemberKpiStats;
  page: number;
  pageSize: number;
  totalFiltered: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(currentQuery);

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (!v || v === 'all') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    if (!('page' in updates)) {
      next.delete('page');
    }
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname);
    });
  };

  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

  return (
    <div className="space-y-4">
      {/* Status Tabs */}
      <Tabs
        value={currentTab}
        onValueChange={(v) => updateParams({ tab: v === 'all' ? null : v })}
      >
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="all">Tất cả ({stats.totalAssigned})</TabsTrigger>
          <TabsTrigger value="todo">Cần làm ({stats.incomplete})</TabsTrigger>
          <TabsTrigger value="due_soon">Sắp hết hạn ({stats.dueSoon})</TabsTrigger>
          <TabsTrigger value="completed">Đã hoàn thành ({stats.completed})</TabsTrigger>
          <TabsTrigger value="overdue">Quá hạn ({stats.overdue})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Search & Filters Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateParams({ q: searchInput.trim() || null });
          }}
          className="relative flex-1"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tiêu đề, nội dung hoặc @tag..."
            className="pl-9"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Filter className="hidden h-4 w-4 text-slate-400 sm:inline" />
          <select
            aria-label="Lọc theo mức độ ưu tiên"
            value={currentPriority}
            onChange={(e) => updateParams({ priority: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">Mọi mức ưu tiên</option>
            <option value="urgent">Khẩn cấp</option>
            <option value="high">Ưu tiên cao</option>
            <option value="medium">Trung bình</option>
            <option value="low">Thấp</option>
          </select>

          <select
            aria-label="Lọc theo nhóm"
            value={currentGroupId}
            onChange={(e) => updateParams({ groupId: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">Tất cả nhóm</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.group_tag})
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo thời gian đăng"
            value={currentCreatedRange}
            onChange={(e) => updateParams({ created: e.target.value })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">Mọi thời gian tạo</option>
            <option value="7d">7 ngày gần nhất</option>
            <option value="30d">30 ngày gần nhất</option>
          </select>
        </div>
      </div>

      {/* Pagination info */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Trang {page}/{totalPages} ({totalFiltered} nhiệm vụ)
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || isPending}
              onClick={() => updateParams({ page: String(page - 1) })}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Trước
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isPending}
              onClick={() => updateParams({ page: String(page + 1) })}
            >
              Sau <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
