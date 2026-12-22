'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-white p-10 text-center dark:border-rose-500/30 dark:bg-slate-900">
      <AlertTriangle className="mb-3 h-8 w-8 text-rose-600" />
      <h2 className="text-lg font-semibold">Lỗi tải trang Quản trị</h2>
      <p className="mt-1 text-sm text-slate-500">{error.message}</p>
      <Button type="button" onClick={reset} className="mt-4">
        <RotateCcw className="h-4 w-4" /> Thử lại
      </Button>
    </div>
  );
}
