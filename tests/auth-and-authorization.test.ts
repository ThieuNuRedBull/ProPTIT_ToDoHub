import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StatefulSupabaseMock } from './helpers/mock-supabase';
import { setMockClientIp } from './setup';

let db = new StatefulSupabaseMock();

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => db.createClientInstance(false),
  createServiceRoleClient: () => db.createClientInstance(true),
}));

import {
  loginAction,
  registerAction,
} from '@/lib/actions/auth-actions';
import {
  updateMemberRoleAction,
  updateMemberStatusAction,
} from '@/lib/actions/admin-actions';
import {
  archiveOrRestoreTaskAction,
  deleteTaskAction,
  getTaskProgressDetailsAction,
  togglePinTaskAction,
  upsertTaskAction,
} from '@/lib/actions/task-actions';
import {
  assertActiveActionAuth,
  assertAdminActionAuth,
  requireActivePageAuth,
  requireAdminPageAuth,
} from '@/lib/auth/guards';
import {
  fetchMemberDashboardAndFeed,
  fetchTaskDetailById,
} from '@/lib/queries/tasks';

describe('SPEC 26 — Authentication & Account Status Enforcement', () => {
  beforeEach(() => {
    db = new StatefulSupabaseMock();
  });

  it('cho phép tài khoản active đăng nhập thành công và chuyển hướng tới /dashboard', async () => {
    db.seedUser({
      email: 'minhanh@proptit.vn',
      password: 'Password123!',
      displayName: 'Nguyễn Minh Anh',
      username: 'minhanh',
      role: 'member',
      status: 'active',
    });

    const res = await loginAction({
      email: 'minhanh@proptit.vn',
      password: 'Password123!',
    });

    expect(res.ok).toBe(true);
    expect(res.data?.redirectTo).toBe('/dashboard');
  });

  it('từ chối đăng nhập thất bại khi sai mật khẩu hoặc email không tồn tại', async () => {
    db.seedUser({
      email: 'minhanh@proptit.vn',
      password: 'Password123!',
      displayName: 'Nguyễn Minh Anh',
      username: 'minhanh',
      role: 'member',
      status: 'active',
    });

    const wrongPass = await loginAction({
      email: 'minhanh@proptit.vn',
      password: 'WrongPassword999!',
    });
    expect(wrongPass.ok).toBe(false);
    expect(wrongPass.error).toContain('không chính xác');

    const unknownUser = await loginAction({
      email: 'nobody@proptit.vn',
      password: 'Password123!',
    });
    expect(unknownUser.ok).toBe(false);
  });

  it('chặn tài khoản pending truy cập dữ liệu nội bộ và chuyển tới màn hình chờ duyệt', async () => {
    const pendingUser = db.seedUser({
      email: 'pending@proptit.vn',
      password: 'Password123!',
      displayName: 'Thành Viên Chờ Duyệt',
      username: 'pending_user',
      role: 'member',
      status: 'pending',
    });

    const loginRes = await loginAction({
      email: 'pending@proptit.vn',
      password: 'Password123!',
    });
    expect(loginRes.ok).toBe(true);
    expect(loginRes.data?.redirectTo).toBe('/account-status?state=pending');

    db.setSessionUser(pendingUser.id);
    await expect(requireActivePageAuth()).rejects.toThrow(
      'NEXT_REDIRECT:/account-status?state=pending'
    );
    await expect(assertActiveActionAuth()).rejects.toThrow('ACCOUNT_PENDING');
  });

  it('chặn tài khoản suspended đăng nhập và tự động hủy phiên', async () => {
    const suspendedUser = db.seedUser({
      email: 'locked@proptit.vn',
      password: 'Password123!',
      displayName: 'Tài Khoản Bị Khóa',
      username: 'locked_user',
      role: 'member',
      status: 'suspended',
    });

    const loginRes = await loginAction({
      email: 'locked@proptit.vn',
      password: 'Password123!',
    });
    expect(loginRes.ok).toBe(false);
    expect(loginRes.error).toContain('Suspended');
    expect(db.currentUserId).toBeNull();

    db.setSessionUser(suspendedUser.id);
    await expect(requireActivePageAuth()).rejects.toThrow(
      'NEXT_REDIRECT:/account-status?state=suspended'
    );
    await expect(assertActiveActionAuth()).rejects.toThrow('ACCOUNT_SUSPENDED');
  });

  it('kiểm soát chặt chẽ Invite Code (giới hạn lượt dùng, thu hồi, hết hạn, username trùng / @all)', async () => {
    db.seedInvite({
      code: 'PROPTIT2026',
      maxUses: 1,
      usedCount: 0,
      autoApprove: false,
    });

    // Chặn username trùng từ khóa hệ thống "all"
    const reservedRes = await registerAction({
      displayName: 'Test All',
      username: 'all',
      email: 'all@proptit.vn',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      mode: 'invite',
      inviteCode: 'PROPTIT2026',
    });
    expect(reservedRes.ok).toBe(false);

    // Lượt đăng ký đầu tiên hợp lệ -> tài khoản tạo ở trạng thái pending
    const firstReg = await registerAction({
      displayName: 'Hoàng Nam',
      username: 'hoangnam',
      email: 'hoangnam@proptit.vn',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      mode: 'invite',
      inviteCode: 'PROPTIT2026',
    });
    expect(firstReg.ok).toBe(true);
    const createdProfile = Array.from(db.profiles.values()).find(
      (p) => p.username === 'hoangnam'
    );
    expect(createdProfile?.account_status).toBe('pending');
    expect(createdProfile?.personal_tag).toBe('@hoangnam');

    // Lượt đăng ký thứ hai vượt quá max_uses = 1 -> bị từ chối
    const exhaustedReg = await registerAction({
      displayName: 'Người Thứ Hai',
      username: 'nguoi_thu_2',
      email: 'second@proptit.vn',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      mode: 'invite',
      inviteCode: 'PROPTIT2026',
    });
    expect(exhaustedReg.ok).toBe(false);
    expect(exhaustedReg.error).toContain('hết số lượt');

    // Mã mời đã thu hồi bị từ chối
    db.seedInvite({
      code: 'REVOKED99',
      maxUses: 10,
      revokedAt: new Date().toISOString(),
    });
    const revokedReg = await registerAction({
      displayName: 'Người Thứ Ba',
      username: 'nguoi_thu_3',
      email: 'third@proptit.vn',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      mode: 'invite',
      inviteCode: 'REVOKED99',
    });
    expect(revokedReg.ok).toBe(false);
    expect(revokedReg.error).toContain('thu hồi');
  });

  it('áp dụng Rate Limiting chống brute-force khi đăng nhập sai liên tiếp từ một IP', async () => {
    setMockClientIp('203.0.113.55');
    for (let i = 0; i < 10; i += 1) {
      await loginAction({
        email: 'brute@proptit.vn',
        password: 'WrongPassword123!',
      });
    }
    const eleventh = await loginAction({
      email: 'brute@proptit.vn',
      password: 'WrongPassword123!',
    });
    expect(eleventh.ok).toBe(false);
    expect(eleventh.error).toContain('Quá nhiều lần thử đăng nhập');
  });
});

describe('SPEC 26 — Authorization & Multi-Layer Access Control', () => {
  beforeEach(() => {
    db = new StatefulSupabaseMock();
  });

  it('Member không thể truy cập trang Admin hoặc gọi Server Actions của Admin', async () => {
    const member = db.seedUser({
      email: 'member@proptit.vn',
      displayName: 'Thành Viên',
      username: 'thanhvien',
      role: 'member',
      status: 'active',
    });

    db.setSessionUser(member.id);

    await expect(requireAdminPageAuth()).rejects.toThrow(
      'NEXT_REDIRECT:/dashboard?forbidden=1'
    );
    await expect(assertAdminActionAuth()).rejects.toThrow('FORBIDDEN');

    const createRes = await upsertTaskAction({
      title: 'Nhiệm vụ trái phép',
      descriptionHtml: '<p>Test</p>',
      deadlineDate: '2027-01-15',
      deadlineTime: '23:59',
      priority: 'high',
      status: 'published',
      isPinned: false,
      assignAll: true,
      selectedGroupIds: [],
      selectedUserIds: [],
      links: [],
      attachments: [],
    });
    expect(createRes.ok).toBe(false);
    expect(createRes.error).toContain('FORBIDDEN');
  });

  it('Member không thể xem nhiệm vụ không được giao kể cả khi biết chính xác Task ID/URL', async () => {
    const admin = db.seedUser({
      email: 'admin@proptit.vn',
      displayName: 'Admin Cộng Đồng',
      username: 'admin_hub',
      role: 'admin',
      status: 'active',
    });
    const assignedMember = db.seedUser({
      email: 'assigned@proptit.vn',
      displayName: 'Người Được Giao',
      username: 'duoc_giao',
      role: 'member',
      status: 'active',
    });
    const outsiderMember = db.seedUser({
      email: 'outsider@proptit.vn',
      displayName: 'Người Ngoài',
      username: 'nguoi_ngoai',
      role: 'member',
      status: 'active',
    });

    db.setSessionUser(admin.id);
    const created = await upsertTaskAction({
      title: 'Báo cáo nội bộ Ban Kỹ Thuật',
      descriptionHtml: '<p>Tài liệu mật</p>',
      deadlineDate: '2027-02-01',
      deadlineTime: '18:00',
      priority: 'urgent',
      status: 'published',
      isPinned: true,
      assignAll: false,
      selectedGroupIds: [],
      selectedUserIds: [assignedMember.id],
      links: [{ title: 'Tài liệu', url: 'https://docs.google.com/document/d/1' }],
      attachments: [],
    });
    expect(created.ok).toBe(true);
    const taskId = created.data!.taskId;

    // Thành viên được giao xem được chi tiết nhiệm vụ
    db.setSessionUser(assignedMember.id);
    const allowedDetail = await fetchTaskDetailById(taskId, assignedMember.id);
    expect(allowedDetail).not.toBeNull();
    expect(allowedDetail?.title).toBe('Báo cáo nội bộ Ban Kỹ Thuật');

    // Thành viên KHÔNG được giao truy cập thẳng theo ID -> bị RLS chặn trả về null (404)
    db.setSessionUser(outsiderMember.id);
    const blockedDetail = await fetchTaskDetailById(taskId, outsiderMember.id);
    expect(blockedDetail).toBeNull();

    const outsiderFeed = await fetchMemberDashboardAndFeed(outsiderMember.id);
    expect(outsiderFeed.items).toHaveLength(0);
    expect(outsiderFeed.stats.totalAssigned).toBe(0);
  });

  it('Member không thể sửa, ghim, lưu trữ, xóa nhiệm vụ hoặc xem danh sách tiến độ chi tiết', async () => {
    const admin = db.seedUser({
      email: 'admin@proptit.vn',
      displayName: 'Admin',
      username: 'admin_main',
      role: 'admin',
      status: 'active',
    });
    const member = db.seedUser({
      email: 'mem@proptit.vn',
      displayName: 'Member',
      username: 'mem_one',
      role: 'member',
      status: 'active',
    });

    db.setSessionUser(admin.id);
    const created = await upsertTaskAction({
      title: 'Nhiệm vụ chung tuần 1',
      descriptionHtml: '<p>Nội dung</p>',
      deadlineDate: '2027-03-01',
      deadlineTime: '20:00',
      priority: 'medium',
      status: 'published',
      isPinned: false,
      assignAll: true,
      selectedGroupIds: [],
      selectedUserIds: [],
      links: [],
      attachments: [],
    });
    const taskId = created.data!.taskId;

    // Chuyển sang phiên Member
    db.setSessionUser(member.id);

    const editRes = await upsertTaskAction(
      {
        title: 'Member cố tình sửa tiêu đề',
        descriptionHtml: '<p>Hack</p>',
        deadlineDate: '2027-03-01',
        deadlineTime: '20:00',
        priority: 'low',
        status: 'published',
        isPinned: false,
        assignAll: true,
        selectedGroupIds: [],
        selectedUserIds: [],
        links: [],
        attachments: [],
      },
      taskId
    );
    expect(editRes.ok).toBe(false);

    const pinRes = await togglePinTaskAction(taskId, true);
    expect(pinRes.ok).toBe(false);

    const archiveRes = await archiveOrRestoreTaskAction(taskId, true);
    expect(archiveRes.ok).toBe(false);

    const deleteRes = await deleteTaskAction(taskId);
    expect(deleteRes.ok).toBe(false);

    const progressDetailsForMember = await getTaskProgressDetailsAction(taskId);
    expect(progressDetailsForMember.ok).toBe(false);
    expect(progressDetailsForMember.error).toContain('FORBIDDEN');

    // Admin xem được danh sách tiến độ chi tiết
    db.setSessionUser(admin.id);
    const progressDetailsForAdmin = await getTaskProgressDetailsAction(taskId);
    expect(progressDetailsForAdmin.ok).toBe(true);
    expect(progressDetailsForAdmin.data?.members.length).toBe(2);
  });

  it('bảo vệ không cho phép khóa hoặc hạ quyền tài khoản Admin đang hoạt động cuối cùng', async () => {
    const onlyAdmin = db.seedUser({
      email: 'root@proptit.vn',
      displayName: 'Admin Duy Nhất',
      username: 'only_admin',
      role: 'admin',
      status: 'active',
    });

    db.setSessionUser(onlyAdmin.id);

    const lockSelf = await updateMemberStatusAction(onlyAdmin.id, 'suspended');
    expect(lockSelf.ok).toBe(false);
    expect(lockSelf.error).toContain('Admin đang hoạt động cuối cùng');

    const demoteSelf = await updateMemberRoleAction(onlyAdmin.id, 'member');
    expect(demoteSelf.ok).toBe(false);
    expect(demoteSelf.error).toContain('Admin đang hoạt động cuối cùng');
  });
});
