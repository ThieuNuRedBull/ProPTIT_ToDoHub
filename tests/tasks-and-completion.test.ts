import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StatefulSupabaseMock } from './helpers/mock-supabase';

let db = new StatefulSupabaseMock();

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => db.createClientInstance(false),
  createServiceRoleClient: () => db.createClientInstance(true),
}));

vi.mock('@/lib/notifications/web-push-server', () => ({
  dispatchWebPushNotifications: vi.fn(async () => ({
    configured: true,
    attempted: 0,
    sent: 0,
    failed: 0,
    expiredSubscriptionIds: [],
  })),
}));

import {
  archiveOrRestoreTaskAction,
  bulkArchiveOverdueTasksAction,
  syncTaskAssignmentsExplicitAction,
  toggleTaskCompletionAction,
  upsertTaskAction,
} from '@/lib/actions/task-actions';
import { addGroupMemberAction } from '@/lib/actions/admin-actions';
import { calculateAttendanceMetrics } from '@/lib/utils/cn';

describe('SPEC 26 — Task Management, Tag System & Deduplicated Snapshot Assignments', () => {
  beforeEach(() => {
    db = new StatefulSupabaseMock();
  });

  it('hỗ trợ giao nhiệm vụ cho nhiều thành viên cá nhân, nhiều nhóm, và khử trùng lặp (task_id, user_id)', async () => {
    const admin = db.seedUser({
      email: 'admin@proptit.vn',
      displayName: 'Admin',
      username: 'admin_cth',
      role: 'admin',
      status: 'active',
    });
    const minhAnh = db.seedUser({
      email: 'minhanh@proptit.vn',
      displayName: 'Nguyễn Minh Anh',
      username: 'minhanh',
      role: 'member',
      status: 'active',
    });
    const hoangNam = db.seedUser({
      email: 'hoangnam@proptit.vn',
      displayName: 'Hoàng Nam',
      username: 'hoangnam',
      role: 'member',
      status: 'active',
    });
    const thuHa = db.seedUser({
      email: 'thuha@proptit.vn',
      displayName: 'Thu Hà',
      username: 'thuha',
      role: 'member',
      status: 'active',
    });
    const pendingMember = db.seedUser({
      email: 'pending@proptit.vn',
      displayName: 'Chưa Duyệt',
      username: 'chua_duyet',
      role: 'member',
      status: 'pending',
    });

    // Minh Anh thuộc CẢ 2 nhóm VÀ được gắn tag cá nhân -> chỉ được tạo ĐÚNG 1 dòng task_assignments
    const mediaGroup = db.seedGroup({
      name: 'Ban Truyền Thông',
      groupTag: '@ban_truyen_thong',
      memberIds: [minhAnh.id, hoangNam.id, pendingMember.id],
    });
    const techGroup = db.seedGroup({
      name: 'Ban Kỹ Thuật',
      groupTag: '@ban_ky_thuat',
      memberIds: [minhAnh.id, thuHa.id],
    });

    db.setSessionUser(admin.id);

    const res = await upsertTaskAction({
      title: 'Triển khai sự kiện Chào Tân Sinh Viên',
      descriptionHtml: '<p>Hoàn thành <b>checklist</b> truyền thông và kỹ thuật.</p>',
      deadlineDate: '2027-05-20',
      deadlineTime: '23:59',
      priority: 'high',
      status: 'published',
      isPinned: true,
      assignAll: false,
      selectedGroupIds: [mediaGroup.id, techGroup.id],
      selectedUserIds: [minhAnh.id, hoangNam.id],
      links: [{ title: 'Google Form Đăng Ký', url: 'https://forms.gle/example123' }],
      attachments: [],
    });

    expect(res.ok).toBe(true);
    // Chỉ 3 thành viên active (minhAnh, hoangNam, thuHa) được giao; pendingMember bị loại bỏ; không ai bị trùng
    expect(res.data?.assignedCount).toBe(3);

    const taskId = res.data!.taskId;
    const rowsForTask = db.taskAssignments.filter((a) => a.task_id === taskId);
    expect(rowsForTask).toHaveLength(3);

    const uniqueUserIds = new Set(rowsForTask.map((a) => a.user_id));
    expect(uniqueUserIds.size).toBe(3);
    expect(uniqueUserIds.has(minhAnh.id)).toBe(true);
    expect(uniqueUserIds.has(hoangNam.id)).toBe(true);
    expect(uniqueUserIds.has(thuHa.id)).toBe(true);
    expect(uniqueUserIds.has(pendingMember.id)).toBe(false);

    const savedTask = db.tasks.get(taskId)!;
    expect(savedTask.display_tags).toEqual(
      expect.arrayContaining(['@ban_truyen_thong', '@ban_ky_thuat', '@minhanh', '@hoangnam'])
    );
  });

  it('gắn tag @all giao cho toàn bộ thành viên đang active và cố định snapshot tại thời điểm xuất bản', async () => {
    const admin = db.seedUser({
      email: 'admin@proptit.vn',
      displayName: 'Admin',
      username: 'admin_all',
      role: 'admin',
      status: 'active',
    });
    const m1 = db.seedUser({
      email: 'm1@proptit.vn',
      displayName: 'Member 1',
      username: 'member_1',
      role: 'member',
      status: 'active',
    });
    const m2 = db.seedUser({
      email: 'm2@proptit.vn',
      displayName: 'Member 2',
      username: 'member_2',
      role: 'member',
      status: 'active',
    });
    db.seedUser({
      email: 'susp@proptit.vn',
      displayName: 'Suspended',
      username: 'suspended_1',
      role: 'member',
      status: 'suspended',
    });

    const group = db.seedGroup({
      name: 'Ban Nội Dung',
      groupTag: '@ban_noi_dung',
      memberIds: [m1.id],
    });

    db.setSessionUser(admin.id);

    // 1. Test @all
    const allTaskRes = await upsertTaskAction({
      title: 'Họp toàn thể CLB tháng 12',
      descriptionHtml: '<p>Điểm danh đầy đủ</p>',
      deadlineDate: '2027-06-01',
      deadlineTime: '19:30',
      priority: 'urgent',
      status: 'published',
      isPinned: false,
      assignAll: true,
      selectedGroupIds: [],
      selectedUserIds: [],
      links: [],
      attachments: [],
    });
    expect(allTaskRes.ok).toBe(true);
    // admin + m1 + m2 = 3 thành viên active (tài khoản suspended không được nhận)
    expect(allTaskRes.data?.assignedCount).toBe(3);

    // 2. Test Snapshot cố định: giao cho @ban_noi_dung lúc chỉ có m1
    const groupTaskRes = await upsertTaskAction({
      title: 'Viết bài truyền thông tuần 2',
      descriptionHtml: '<p>Nộp bản nháp</p>',
      deadlineDate: '2027-06-10',
      deadlineTime: '21:00',
      priority: 'medium',
      status: 'published',
      isPinned: false,
      assignAll: false,
      selectedGroupIds: [group.id],
      selectedUserIds: [],
      links: [],
      attachments: [],
    });
    const groupTaskId = groupTaskRes.data!.taskId;
    expect(groupTaskRes.data?.assignedCount).toBe(1);

    // Sau đó m2 mới gia nhập @ban_noi_dung -> KHÔNG tự động bị gán nhiệm vụ cũ
    const addMemRes = await addGroupMemberAction(group.id, m2.id);
    expect(addMemRes.ok).toBe(true);
    expect(db.tasks.get(groupTaskId)?.assigned_count).toBe(1);

    // Chỉ khi Admin chủ động bấm đồng bộ danh sách người thực hiện, m2 mới được bổ sung
    const explicitSync = await syncTaskAssignmentsExplicitAction(groupTaskId);
    expect(explicitSync.ok).toBe(true);
    expect(explicitSync.data?.newlyAssigned).toBe(1);
    expect(explicitSync.data?.totalAssigned).toBe(2);
  });
});

describe('SPEC 26 — Completion System, Archive Preservation & Attendance Formulas', () => {
  beforeEach(() => {
    db = new StatefulSupabaseMock();
  });

  it('cho phép tick hoàn thành, hủy tick trước deadline và cập nhật tiến độ chính xác', async () => {
    const admin = db.seedUser({
      email: 'admin@proptit.vn',
      displayName: 'Admin',
      username: 'admin_comp',
      role: 'admin',
      status: 'active',
    });
    const member1 = db.seedUser({
      email: 'm1@proptit.vn',
      displayName: 'Member 1',
      username: 'mem_c1',
      role: 'member',
      status: 'active',
    });
    const member2 = db.seedUser({
      email: 'm2@proptit.vn',
      displayName: 'Member 2',
      username: 'mem_c2',
      role: 'member',
      status: 'active',
    });

    db.setSessionUser(admin.id);
    const created = await upsertTaskAction({
      title: 'Điền khảo sát định kỳ',
      descriptionHtml: '<p>Khảo sát</p>',
      deadlineDate: '2027-08-15',
      deadlineTime: '23:59',
      priority: 'medium',
      status: 'published',
      isPinned: false,
      assignAll: false,
      selectedGroupIds: [],
      selectedUserIds: [member1.id, member2.id],
      links: [],
      attachments: [],
    });
    const taskId = created.data!.taskId;

    // Member 1 đánh dấu hoàn thành -> tiến độ 1/2 (50%)
    db.setSessionUser(member1.id);
    const tickRes = await toggleTaskCompletionAction(taskId, true);
    expect(tickRes.ok).toBe(true);
    expect(tickRes.data?.is_completed).toBe(true);
    expect(tickRes.data?.completed_at).toBeTruthy();
    expect(tickRes.data?.completed_count).toBe(1);
    expect(tickRes.data?.assigned_count).toBe(2);

    // Member 1 hủy đánh dấu hoàn thành trước deadline -> tiến độ 0/2 (0%)
    const untickRes = await toggleTaskCompletionAction(taskId, false);
    expect(untickRes.ok).toBe(true);
    expect(untickRes.data?.is_completed).toBe(false);
    expect(untickRes.data?.completed_at).toBeNull();
    expect(untickRes.data?.completed_count).toBe(0);
    expect(untickRes.data?.assigned_count).toBe(2);
  });

  it('chặn Member tick hoặc hủy tick sau deadline nhưng cho phép Admin điều chỉnh khi cần', async () => {
    const admin = db.seedUser({
      email: 'admin@proptit.vn',
      displayName: 'Admin',
      username: 'admin_dl',
      role: 'admin',
      status: 'active',
    });
    const member = db.seedUser({
      email: 'member@proptit.vn',
      displayName: 'Member',
      username: 'mem_dl',
      role: 'member',
      status: 'active',
    });

    db.setSessionUser(admin.id);
    const created = await upsertTaskAction({
      title: 'Nhiệm vụ đã quá hạn',
      descriptionHtml: '<p>Test deadline</p>',
      deadlineDate: '2020-01-01',
      deadlineTime: '12:00',
      priority: 'high',
      status: 'published',
      isPinned: false,
      assignAll: false,
      selectedGroupIds: [],
      selectedUserIds: [member.id],
      links: [],
      attachments: [],
    });
    const taskId = created.data!.taskId;

    // Member bấm hoàn thành sau deadline -> bị từ chối với thông báo quá hạn
    db.setSessionUser(member.id);
    const lateMemberAttempt = await toggleTaskCompletionAction(taskId, true);
    expect(lateMemberAttempt.ok).toBe(false);
    expect(lateMemberAttempt.error).toContain('quá hạn deadline');

    // Admin điều chỉnh trạng thái hoàn thành cho Member sau deadline -> được phép và ghi log
    db.setSessionUser(admin.id);
    const adminOverride = await toggleTaskCompletionAction(taskId, true, member.id);
    expect(adminOverride.ok).toBe(true);
    expect(adminOverride.data?.is_completed).toBe(true);
    expect(adminOverride.data?.completed_count).toBe(1);
  });

  it('Archive nhiệm vụ quá hạn 30 ngày giữ nguyên toàn bộ assignments, completion records và khôi phục được', async () => {
    const admin = db.seedUser({
      email: 'admin@proptit.vn',
      displayName: 'Admin',
      username: 'admin_arch',
      role: 'admin',
      status: 'active',
    });
    const member = db.seedUser({
      email: 'member@proptit.vn',
      displayName: 'Member',
      username: 'mem_arch',
      role: 'member',
      status: 'active',
    });

    db.setSessionUser(admin.id);
    const created = await upsertTaskAction({
      title: 'Nhiệm vụ cũ hơn 45 ngày',
      descriptionHtml: '<p>Lưu trữ</p>',
      deadlineDate: '2025-01-01',
      deadlineTime: '10:00',
      priority: 'low',
      status: 'published',
      isPinned: true,
      assignAll: false,
      selectedGroupIds: [],
      selectedUserIds: [member.id],
      links: [],
      attachments: [],
    });
    const taskId = created.data!.taskId;
    await toggleTaskCompletionAction(taskId, true, member.id);

    const bulkRes = await bulkArchiveOverdueTasksAction(30);
    expect(bulkRes.ok).toBe(true);
    expect(bulkRes.data?.count).toBe(1);

    const archivedTask = db.tasks.get(taskId)!;
    expect(archivedTask.is_archived).toBe(true);
    expect(archivedTask.status).toBe('archived');
    expect(archivedTask.completed_count).toBe(1);
    expect(db.taskAssignments.filter((a) => a.task_id === taskId)).toHaveLength(1);

    // Khôi phục lại nhiệm vụ
    const restoreRes = await archiveOrRestoreTaskAction(taskId, false);
    expect(restoreRes.ok).toBe(true);
    expect(db.tasks.get(taskId)?.is_archived).toBe(false);
    expect(db.tasks.get(taskId)?.status).toBe('published');
  });

  it('tính chính xác Completion Rate, On-time Completion Rate và xử lý an toàn mẫu số = 0 (SPEC mục 18)', () => {
    const now = new Date('2026-12-22T12:00:00Z');

    // Trường hợp chưa có nhiệm vụ nào (mẫu số = 0)
    const emptyMetrics = calculateAttendanceMetrics([], now);
    expect(emptyMetrics.completionRate).toBe(0);
    expect(emptyMetrics.onTimeCompletionRate).toBe(0);
    expect(emptyMetrics.overdueIncompleteCount).toBe(0);

    // Trường hợp hỗn hợp:
    // 1. Đã đến hạn & hoàn thành đúng hạn
    // 2. Đã đến hạn & hoàn thành trễ hạn (Admin override)
    // 3. Đã đến hạn & chưa hoàn thành (quá hạn)
    // 4. Chưa đến hạn & chưa hoàn thành (KHÔNG được tính là trễ hạn!)
    const metrics = calculateAttendanceMetrics(
      [
        {
          deadline: '2026-12-10T12:00:00Z',
          is_completed: true,
          completed_at: '2026-12-09T10:00:00Z',
        },
        {
          deadline: '2026-12-15T12:00:00Z',
          is_completed: true,
          completed_at: '2026-12-16T08:00:00Z',
        },
        {
          deadline: '2026-12-20T12:00:00Z',
          is_completed: false,
          completed_at: null,
        },
        {
          deadline: '2026-12-30T12:00:00Z',
          is_completed: false,
          completed_at: null,
        },
      ],
      now
    );

    expect(metrics.assignedCount).toBe(4);
    expect(metrics.completedCount).toBe(2);
    expect(metrics.completionRate).toBe(50); // 2 / 4 * 100
    expect(metrics.deadlineReachedCount).toBe(3); // 3 nhiệm vụ đã qua mốc deadline
    expect(metrics.completedOnTimeCount).toBe(1); // 1 nhiệm vụ hoàn thành trước deadline trong số 3 nhiệm vụ đã đến hạn
    expect(metrics.onTimeCompletionRate).toBe(33.3); // 1 / 3 * 100 làm tròn 1 chữ số thập phân
    expect(metrics.overdueIncompleteCount).toBe(1); // Nhiệm vụ ngày 30/12 chưa đến hạn nên KHÔNG tính quá hạn
  });
});
