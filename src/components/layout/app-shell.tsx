'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  CheckSquare,
  Clock,
  CheckCircle2,
  CalendarDays,
  Bell,
  User,
  Settings,
  Shield,
  ClipboardList,
  Users,
  Layers,
  BarChart3,
  Ticket,
  Sliders,
  Plus,
  Menu,
  LogOut,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from './theme-toggle';
import { PwaInstallButton } from './pwa-install-prompt';
import { NotificationBell } from '@/components/notifications/notification-bell';
import type { AppNotification, Profile } from '@/types/database';

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  matchExact?: boolean;
  tabMatch?: string;
}

const MEMBER_NAV_ITEMS: NavItem[] = [
  { label: 'Tổng quan', href: '/dashboard', icon: LayoutDashboard, matchExact: true },
  { label: 'Nhiệm vụ của tôi', href: '/tasks', icon: CheckSquare, matchExact: true },
  { label: 'Sắp hết hạn', href: '/tasks?tab=due_soon', icon: Clock, tabMatch: 'due_soon' },
  { label: 'Đã hoàn thành', href: '/tasks?tab=completed', icon: CheckCircle2, tabMatch: 'completed' },
  { label: 'Lịch công việc', href: '/calendar', icon: CalendarDays },
  { label: 'Thông báo', href: '/notifications', icon: Bell },
  { label: 'Hồ sơ cá nhân', href: '/profile', icon: User },
  { label: 'Cài đặt', href: '/settings', icon: Settings },
];

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'Tổng quan Admin', href: '/admin', icon: Shield, matchExact: true },
  { label: 'Quản lý nhiệm vụ', href: '/admin/tasks', icon: ClipboardList },
  { label: 'Quản lý thành viên', href: '/admin/members', icon: Users },
  { label: 'Quản lý nhóm', href: '/admin/groups', icon: Layers },
  { label: 'Thống kê chuyên cần', href: '/admin/statistics', icon: BarChart3 },
  { label: 'Mã mời', href: '/admin/invites', icon: Ticket },
  { label: 'Cài đặt hệ thống', href: '/admin/settings', icon: Sliders },
];

export function AppShell({
  profile,
  communityName,
  unreadCount,
  recentNotifications,
  children,
}: {
  profile: Profile;
  communityName: string;
  unreadCount: number;
  recentNotifications: AppNotification[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get('tab');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = profile.role === 'admin';

  const isItemActive = (item: NavItem): boolean => {
    if (item.tabMatch) {
      return pathname === '/tasks' && currentTab === item.tabMatch;
    }
    if (item.href === '/tasks') {
      return pathname === '/tasks' && !currentTab;
    }
    if (item.matchExact) {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const renderNavContent = (onNavigate?: () => void) => (
    <div className="flex flex-col gap-6">
      <div>
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Không gian cá nhân
        </p>
        <nav className="space-y-1" aria-label="Điều hướng thành viên">
          {MEMBER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.href === '/notifications' && unreadCount > 0 ? (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {isAdmin ? (
        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Quản trị cộng đồng
          </p>
          <nav className="space-y-1" aria-label="Điều hướng quản trị viên">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold shadow-xs">
            ✓
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {communityName}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {profile.personal_tag ?? `@${profile.username}`}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {renderNavContent()}
        </div>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
              <span>Đăng xuất</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-64 flex min-h-screen flex-col">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/dashboard" className="flex items-center gap-2.5 lg:hidden min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
                ✓
              </div>
              <span className="truncate text-sm font-bold">{communityName}</span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isAdmin ? (
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/admin/tasks/new">
                  <Plus className="h-4 w-4" />
                  <span>Tạo nhiệm vụ</span>
                </Link>
              </Button>
            ) : null}

            <PwaInstallButton />
            <ThemeToggle />
            <NotificationBell
              unreadCount={unreadCount}
              recentNotifications={recentNotifications}
            />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Mở menu tài khoản"
                  className="flex items-center gap-2 rounded-full p-1 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer dark:hover:bg-slate-800"
                >
                  <UserAvatar
                    name={profile.display_name}
                    avatarUrl={profile.avatar_url}
                    size="sm"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-semibold">{profile.display_name}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {profile.personal_tag ?? `@${profile.username}`}
                  </p>
                  <div className="mt-1.5">
                    <Badge variant={isAdmin ? 'default' : 'secondary'}>
                      {isAdmin ? 'Quản trị viên' : 'Thành viên'}
                    </Badge>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile">Hồ sơ cá nhân</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">Cài đặt & Thông báo</Link>
                </DropdownMenuItem>
                {isAdmin ? (
                  <DropdownMenuItem asChild>
                    <Link href="/admin">Bảng điều khiển Admin</Link>
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuSeparator />
                <form action="/auth/signout" method="post">
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-rose-600 hover:bg-rose-50 cursor-pointer dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    <LogOut className="h-4 w-4" />
                    Đăng xuất
                  </button>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 ergonomic >=44px targets) */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed bottom-0 inset-x-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white/95 px-1 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        <Link
          href="/dashboard"
          className={cn(
            'flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-medium',
            pathname === '/dashboard'
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span>Tổng quan</span>
        </Link>
        <Link
          href="/tasks"
          className={cn(
            'flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-medium',
            pathname.startsWith('/tasks')
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <CheckSquare className="h-5 w-5" />
          <span>Nhiệm vụ</span>
        </Link>
        <Link
          href="/calendar"
          className={cn(
            'flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-medium',
            pathname.startsWith('/calendar')
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <CalendarDays className="h-5 w-5" />
          <span>Lịch</span>
        </Link>
        <Link
          href="/notifications"
          className={cn(
            'relative flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-medium',
            pathname.startsWith('/notifications')
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 ? (
            <span className="absolute right-2.5 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          ) : null}
          <span>Thông báo</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Mở menu đầy đủ"
          className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-medium text-slate-500 cursor-pointer dark:text-slate-400"
        >
          <Menu className="h-5 w-5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Mobile Drawer Dialog */}
      <Dialog open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{communityName}</DialogTitle>
          </DialogHeader>
          {isAdmin ? (
            <Button asChild className="w-full" onClick={() => setMobileMenuOpen(false)}>
              <Link href="/admin/tasks/new">
                <Plus className="h-4 w-4" />
                Tạo nhiệm vụ mới
              </Link>
            </Button>
          ) : null}
          {renderNavContent(() => setMobileMenuOpen(false))}
        </DialogContent>
      </Dialog>
    </div>
  );
}
