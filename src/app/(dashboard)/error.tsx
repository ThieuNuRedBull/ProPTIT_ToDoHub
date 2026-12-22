'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white p-10 text-center dark:border-rose-500/30 dark:bg-slate-900">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
        Đã xảy ra lỗi khi tải dữ liệu
      </h2>
      <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
        {error.message || 'Vui lòng kiểm tra kết nối mạng và thử lại.'}
      </p>
      <Button type="button" onClick={reset} className="mt-5">
        <RotateCcw className="h-4 w-4" />
        Thử tải lại
      </Button>
    </div>
  );
}
