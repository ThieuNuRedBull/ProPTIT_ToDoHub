import { requireAdminPageAuth } from '@/lib/auth/guards';
import { fetchAdminMembersPage } from '@/lib/queries/admin';
import { MembersManagementClient } from './members-management-client';
import type { AccountStatus, UserRole } from '@/types/database';

export const metadata = {
  title: 'Quản lý thành viên',
};

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    role?: string;
    groupId?: string;
    page?: string;
  }>;
}) {
  const ctx = await requireAdminPageAuth();
  const sp = await searchParams;

  const status = (['pending', 'active', 'suspended'].includes(sp.status ?? '')
    ? sp.status
    : 'all') as AccountStatus | 'all';
  const role = (['admin', 'member'].includes(sp.role ?? '')
    ? sp.role
    : 'all') as UserRole | 'all';

  const data = await fetchAdminMembersPage({
    q: sp.q,
    status,
    role,
    groupId: sp.groupId,
    page: sp.page ? Number(sp.page) : 1,
    pageSize: 15,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Quản lý thành viên
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Duyệt tài khoản mới, khóa/mở khóa, phân nhóm và theo dõi lịch sử thực hiện nhiệm vụ.
        </p>
      </div>

      <MembersManagementClient
        currentAdminId={ctx.userId}
        members={data.members}
        allGroups={data.allGroups}
        totalCount={data.totalCount}
        page={data.page}
        pageSize={data.pageSize}
        currentQuery={sp.q ?? ''}
        currentStatus={status}
        currentRole={role}
        currentGroupId={sp.groupId ?? 'all'}
      />
    </div>
  );
}
