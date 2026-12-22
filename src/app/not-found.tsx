import Link from 'next/link';
import { FileQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
        <FileQuestion className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
        Không tìm thấy trang hoặc không có quyền truy cập
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
        Trang hoặc nhiệm vụ bạn yêu cầu không tồn tại, đã bị thu hồi hoặc không nằm trong danh sách được giao cho bạn.
      </p>
      <div className="mt-6">
        <Button asChild>
          <Link href="/dashboard">Quay về Tổng quan</Link>
        </Button>
      </div>
    </div>
  );
}
