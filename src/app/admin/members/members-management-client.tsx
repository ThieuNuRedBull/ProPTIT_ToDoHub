'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Layers,
  Lock,
  Search,
  Shield,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  addGroupMemberAction,
  adminCreateMemberAction,
  removeGroupMemberAction,
  updateMemberRoleAction,
  updateMemberStatusAction,
} from '@/lib/actions/admin-actions';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { UserAvatar } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/skeleton';
import { formatDateTimeVN, formatDateVN } from '@/lib/utils/cn';
import type { AdminMemberRow } from '@/lib/queries/admin';
import type { AccountStatus, Group, UserRole } from '@/types/database';

export function MembersManagementClient({
  currentAdminId,
  members,
  allGroups,
  totalCount,
  page,
  pageSize,
  currentQuery,
  currentStatus,
  currentRole,
  currentGroupId,
}: {
  currentAdminId: string;
  members: AdminMemberRow[];
  allGroups: Group[];
  totalCount: number;
  page: number;
  pageSize: number;
  currentQuery: string;
  currentStatus: AccountStatus | 'all';
  currentRole: UserRole | 'all';
  currentGroupId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [q, setQ] = useState(currentQuery);

  // Dialog states
  const [historyMember, setHistoryMember] = useState<AdminMemberRow | null>(null);
  const [groupDialogMember, setGroupDialogMember] = useState<AdminMemberRow | null>(null);
  const [lockTarget, setLockTarget] = useState<AdminMemberRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Create member form
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('member');

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const navigateWith = (updates: {
    q?: string;
    status?: string;
    role?: string;
    groupId?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    const nq = updates.q !== undefined ? updates.q : currentQuery;
    const ns = updates.status !== undefined ? updates.status : currentStatus;
    const nr = updates.role !== undefined ? updates.role : currentRole;
    const ng = updates.groupId !== undefined ? updates.groupId : currentGroupId;
    const np = updates.page ?? 1;

    if (nq.trim()) params.set('q', nq.trim());
    if (ns !== 'all') params.set('status', ns);
    if (nr !== 'all') params.set('role', nr);
    if (ng !== 'all') params.set('groupId', ng);
    if (np > 1) params.set('page', String(np));

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/admin/members?${qs}` : '/admin/members');
    });
  };

  const handleStatusChange = (memberId: string, nextStatus: AccountStatus) => {
    startTransition(async () => {
      const res = await updateMemberStatusAction(memberId, nextStatus);
      if (res.ok) {
        toast.success(res.message);
        setLockTarget(null);
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleToggleRole = (m: AdminMemberRow) => {
    const nextRole: UserRole = m.role === 'admin' ? 'member' : 'admin';
    startTransition(async () => {
      const res = await updateMemberRoleAction(m.id, nextRole);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };

  const handleCreateAccount = () => {
    startTransition(async () => {
      const res = await adminCreateMemberAction({
        email: newEmail,
        password: newPassword,
        displayName: newName,
        username: newUsername,
        role: newRole,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setCreateOpen(false);
      setNewEmail('');
      setNewPassword('');
      setNewName('');
      setNewUsername('');
    });
  };

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateWith({ q, page: 1 });
          }}
          className="relative flex-1 max-w-md"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tên, @username hoặc email..."
            className="pl-9"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc trạng thái tài khoản"
            value={currentStatus}
            onChange={(e) => navigateWith({ status: e.target.value, page: 1 })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="pending">Chờ duyệt (Pending)</option>
            <option value="active">Đang hoạt động (Active)</option>
            <option value="suspended">Đã khóa (Suspended)</option>
          </select>

          <select
            aria-label="Lọc vai trò"
            value={currentRole}
            onChange={(e) => navigateWith({ role: e.target.value, page: 1 })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
          >
            <option value="all">Mọi vai trò</option>
            <option value="admin">Admin</option>
            <option value="member">Member</option>
          </select>

          <select
            aria-label="Lọc theo nhóm"
            value={currentGroupId}
            onChange={(e) => navigateWith({ groupId: e.target.value, page: 1 })}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
          >
            <option value="all">Tất cả nhóm</option>
            {allGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Tạo tài khoản
          </Button>
        </div>
      </div>

      {members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Không tìm thấy thành viên"
          description="Không có thành viên nào khớp với bộ lọc tìm kiếm."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Thành viên</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Vai trò & Trạng thái</th>
                    <th className="px-4 py-3">Nhóm</th>
                    <th className="px-4 py-3">Ngày tham gia</th>
                    <th className="px-4 py-3 min-w-[140px]">Tỷ lệ hoàn thành</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={m.display_name} avatarUrl={m.avatar_url} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 dark:text-white">
                              {m.display_name}
                            </p>
                            <p className="truncate font-mono text-xs text-indigo-600 dark:text-indigo-400">
                              {m.personal_tag ?? `@${m.username}`}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {m.email}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant={m.role === 'admin' ? 'default' : 'secondary'}>
                            {m.role === 'admin' ? 'Admin' : 'Member'}
                          </Badge>
                          <Badge
                            variant={
                              m.account_status === 'active'
                                ? 'success'
                                : m.account_status === 'pending'
                                  ? 'warning'
                                  : 'danger'
                            }
                          >
                            {m.account_status === 'active'
                              ? 'Hoạt động'
                              : m.account_status === 'pending'
                                ? 'Chờ duyệt'
                                : 'Đã khóa'}
                          </Badge>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {m.groups.length === 0 ? (
                            <span className="text-xs text-slate-400">Chưa có</span>
                          ) : (
                            m.groups.map((g) => (
                              <Badge key={g.id} variant="outline" className="text-[11px]">
                                {g.name}
                              </Badge>
                            ))
                          )}
                          <button
                            type="button"
                            aria-label={`Quản lý nhóm cho ${m.display_name}`}
                            onClick={() => setGroupDialogMember(m)}
                            className="ml-1 rounded-md p-1 text-indigo-600 hover:bg-indigo-50 cursor-pointer dark:text-indigo-400 dark:hover:bg-indigo-500/10"
                          >
                            <Layers className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                        {formatDateVN(m.created_at)}
                      </td>

                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">
                              {m.completedCount}/{m.assignedCount}
                            </span>
                            <span className="font-semibold">{m.completionRate}%</span>
                          </div>
                          <Progress value={m.completionRate} className="h-1.5" />
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {m.account_status === 'pending' ? (
                            <Button
                              type="button"
                              variant="success"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleStatusChange(m.id, 'active')}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Duyệt
                            </Button>
                          ) : null}

                          {m.account_status === 'suspended' ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleStatusChange(m.id, 'active')}
                            >
                              <Unlock className="h-3.5 w-3.5" />
                              Mở khóa
                            </Button>
                          ) : null}

                          {m.account_status === 'active' && m.id !== currentAdminId ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Khóa tài khoản"
                              disabled={isPending}
                              onClick={() => setLockTarget(m)}
                            >
                              <Lock className="h-4 w-4 text-rose-500" />
                            </Button>
                          ) : null}

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Đổi vai trò Admin / Member"
                            title={
                              m.role === 'admin'
                                ? 'Chuyển về Member'
                                : 'Cấp quyền Admin'
                            }
                            disabled={isPending}
                            onClick={() => handleToggleRole(m)}
                          >
                            <Shield
                              className={
                                m.role === 'admin'
                                  ? 'h-4 w-4 text-indigo-600'
                                  : 'h-4 w-4 text-slate-400'
                              }
                            />
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Xem lịch sử nhiệm vụ"
                            onClick={() => setHistoryMember(m)}
                          >
                            <History className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                          </Button>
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

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Trang {page}/{totalPages} (Tổng {totalCount} thành viên)
          </span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || isPending}
              onClick={() => navigateWith({ page: page - 1 })}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Trước
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isPending}
              onClick={() => navigateWith({ page: page + 1 })}
            >
              Sau <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* Confirm Suspend Dialog */}
      <ConfirmDialog
        open={Boolean(lockTarget)}
        onOpenChange={(open) => {
          if (!open) setLockTarget(null);
        }}
        title="Khóa tài khoản thành viên?"
        description={`Tài khoản của ${lockTarget?.display_name ?? ''} sẽ bị tạm khóa (Suspended) và không thể truy cập dữ liệu nội bộ cho tới khi mở khóa lại.`}
        confirmLabel="Khóa tài khoản"
        variant="danger"
        loading={isPending}
        onConfirm={() => {
          if (lockTarget) handleStatusChange(lockTarget.id, 'suspended');
        }}
      />

      {/* Manage Member Groups Dialog */}
      <Dialog
        open={Boolean(groupDialogMember)}
        onOpenChange={(open) => {
          if (!open) setGroupDialogMember(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Phân nhóm cho {groupDialogMember?.display_name}</DialogTitle>
            <DialogDescription>
              Thêm hoặc xóa thành viên khỏi các nhóm trong cộng đồng.
            </DialogDescription>
          </DialogHeader>
          {allGroups.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">
              Chưa có nhóm nào. Vui lòng tạo nhóm tại mục Quản lý nhóm trước.
            </p>
          ) : (
            <div className="space-y-2">
              {allGroups.map((g) => {
                const inGroup = groupDialogMember?.groups.some((ug) => ug.id === g.id);
                return (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-800"
                  >
                    <div>
                      <p className="font-semibold">{g.name}</p>
                      <p className="font-mono text-xs text-slate-500">{g.group_tag}</p>
                    </div>
                    {inGroup ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => {
                          if (!groupDialogMember) return;
                          startTransition(async () => {
                            const res = await removeGroupMemberAction(
                              g.id,
                              groupDialogMember.id
                            );
                            if (res.ok) {
                              toast.success(res.message);
                              setGroupDialogMember((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      groups: prev.groups.filter((x) => x.id !== g.id),
                                    }
                                  : null
                              );
                            } else toast.error(res.error);
                          });
                        }}
                      >
                        <X className="h-3.5 w-3.5 text-rose-500" /> Xóa khỏi nhóm
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        onClick={() => {
                          if (!groupDialogMember) return;
                          startTransition(async () => {
                            const res = await addGroupMemberAction(
                              g.id,
                              groupDialogMember.id
                            );
                            if (res.ok) {
                              toast.success(res.message);
                              setGroupDialogMember((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      groups: [
                                        ...prev.groups,
                                        {
                                          id: g.id,
                                          name: g.name,
                                          group_tag: g.group_tag,
                                        },
                                      ],
                                    }
                                  : null
                              );
                            } else toast.error(res.error);
                          });
                        }}
                      >
                        Thêm vào nhóm
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Member Task History Dialog */}
      <Dialog
        open={Boolean(historyMember)}
        onOpenChange={(open) => {
          if (!open) setHistoryMember(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Lịch sử nhiệm vụ — {historyMember?.display_name}
            </DialogTitle>
            <DialogDescription>
              Đã hoàn thành {historyMember?.completedCount ?? 0}/
              {historyMember?.assignedCount ?? 0} nhiệm vụ ({historyMember?.completionRate ?? 0}%)
            </DialogDescription>
          </DialogHeader>
          {historyMember && historyMember.recentHistory.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Thành viên này chưa được giao nhiệm vụ nào.
            </p>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {historyMember?.recentHistory.map((h) => (
                <div
                  key={h.taskId}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/tasks/${h.taskId}`}
                      className="block truncate font-medium hover:text-indigo-600"
                    >
                      {h.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      Deadline: {formatDateTimeVN(h.deadline)}
                    </p>
                  </div>
                  <Badge variant={h.isCompleted ? 'success' : 'secondary'}>
                    {h.isCompleted ? 'Đã hoàn thành' : 'Chưa hoàn thành'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Admin Direct Create Member Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tạo tài khoản thành viên trực tiếp</DialogTitle>
            <DialogDescription>
              Tài khoản được Admin tạo sẽ được kích hoạt ngay. Bạn cũng có thể tạo Mã mời tại mục Mã mời.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="adm-name">Họ và tên</Label>
              <Input
                id="adm-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Trần Hoàng Nam"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="adm-username">Username (@tag)</Label>
              <Input
                id="adm-username"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="hoangnam"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="adm-email">Email</Label>
              <Input
                id="adm-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="hoangnam@community.vn"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="adm-password">Mật khẩu khởi tạo</Label>
              <Input
                id="adm-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="adm-role">Vai trò</Label>
              <select
                id="adm-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <option value="member">Thành viên (Member)</option>
                <option value="admin">Quản trị viên (Admin)</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleCreateAccount}
            >
              {isPending ? 'Đang tạo...' : 'Tạo tài khoản'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
