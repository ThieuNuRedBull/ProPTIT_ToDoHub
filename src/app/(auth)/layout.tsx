import type { ReactNode } from 'react';
import { ThemeToggle } from '@/components/layout/theme-toggle';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
          ✓
        </div>
        <div>
          <p className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Community Task Hub
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Quản lý nhiệm vụ & tiến độ cộng đồng
          </p>
        </div>
      </div>

      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
