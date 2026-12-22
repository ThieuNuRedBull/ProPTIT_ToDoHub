'use server';

import { revalidatePath } from 'next/cache';
import { createClient, createServiceRoleClient } from '@/lib/supabase/server';
import { assertAdminActionAuth } from '@/lib/auth/guards';
import {
  dispatchWebPushNotifications,
  type PushTarget,
} from '@/lib/notifications/web-push-server';
import {
  groupFormSchema,
  inviteCodeFormSchema,
  usernameSchema,
  type GroupFormInput,
  type InviteCodeFormInput,
} from '@/validations/schemas';
import type { AccountStatus, UserRole } from '@/types/database';
import type { ActionResult } from './auth-actions';

export async function updateMemberStatusAction(
  memberId: string,
  newStatus: AccountStatus
): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const supabase = await createClient();

    const { error } = await supabase
      .from('profiles')
      .update({ account_status: newStatus })
      .eq('id', memberId);

    if (error) {
      if (error.message.includes('LAST_ADMIN_PROTECTED')) {
        return {
          ok: false,
          error: 'Không thể khóa hoặc vô hiệu hóa tài khoản Admin đang hoạt động cuối cùng!',
        };
      }
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: `member.status_${newStatus}`,
      entity_type: 'profile',
      entity_id: memberId,
      metadata: { new_status: newStatus },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/members');
    return {
      ok: true,
      message:
        newStatus === 'active'
          ? 'Đã duyệt / mở khóa tài khoản thành viên.'
          : newStatus === 'suspended'
            ? 'Đã khóa tài khoản thành viên.'
            : 'Đã chuyển trạng thái tài khoản sang chờ duyệt.',
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi thao tác.' };
  }
}

export async function updateMemberRoleAction(
  memberId: string,
  newRole: UserRole
): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const supabase = await createClient();

    const { error } = await supabase
      .from('profiles')
      .update({ role: newRole })
      .eq('id', memberId);

    if (error) {
      if (error.message.includes('LAST_ADMIN_PROTECTED')) {
        return {
          ok: false,
          error: 'Không thể hạ quyền tài khoản Admin đang hoạt động cuối cùng!',
        };
      }
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: 'member.change_role',
      entity_type: 'profile',
      entity_id: memberId,
      metadata: { new_role: newRole },
    });

    revalidatePath('/admin/members');
    return {
      ok: true,
      message: `Đã cập nhật vai trò thành ${newRole === 'admin' ? 'Quản trị viên (Admin)' : 'Thành viên (Member)'}.`,
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi đổi vai trò.' };
  }
}

export async function adminCreateMemberAction(input: {
  email: string;
  password: string;
  displayName: string;
  username: string;
  role: UserRole;
}): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const uCheck = usernameSchema.safeParse(input.username);
    if (!uCheck.success) {
      return { ok: false, error: uCheck.error.issues[0]?.message };
    }
    if (!input.email.includes('@') || input.password.length < 8) {
      return { ok: false, error: 'Email hợp lệ và mật khẩu tối thiểu 8 ký tự là bắt buộc.' };
    }

    const adminClient = createServiceRoleClient();
    if (!adminClient) {
      return {
        ok: false,
        error:
          'Chức năng tạo trực tiếp tài khoản yêu cầu cấu hình SUPABASE_SERVICE_ROLE_KEY. Bạn có thể tạo Mã mời tự động duyệt tại trang Mã mời.',
      };
    }

    const { data, error } = await adminClient.auth.admin.createUser({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      email_confirm: true,
      app_metadata: {
        created_by_admin: true,
        initial_role: input.role,
        initial_status: 'active',
      },
      user_metadata: {
        display_name: input.displayName.trim(),
        username: uCheck.data,
      },
    });

    if (error || !data.user) {
      return { ok: false, error: error?.message ?? 'Không thể tạo tài khoản.' };
    }

    const supabase = await createClient();
    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: 'admin.create_member',
      entity_type: 'profile',
      entity_id: data.user.id,
      metadata: { email: input.email, role: input.role },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/members');
    return {
      ok: true,
      message: `Đã tạo tài khoản @${uCheck.data} thành công.`,
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi tạo tài khoản.' };
  }
}

export async function upsertGroupAction(
  rawInput: GroupFormInput,
  groupId?: string
): Promise<ActionResult<{ groupId: string }>> {
  try {
    const ctx = await assertAdminActionAuth();
    const parsed = groupFormSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Thông tin nhóm không hợp lệ.' };
    }

    const supabase = await createClient();

    if (groupId) {
      const { error } = await supabase
        .from('groups')
        .update({
          name: parsed.data.name,
          group_tag: parsed.data.groupTag,
          description: parsed.data.description ?? null,
        })
        .eq('id', groupId);

      if (error) {
        if (error.code === '23505') {
          return { ok: false, error: `Group Tag ${parsed.data.groupTag} đã tồn tại.` };
        }
        return { ok: false, error: error.message };
      }

      await supabase.from('audit_logs').insert({
        actor_id: ctx.userId,
        action: 'group.update',
        entity_type: 'group',
        entity_id: groupId,
        metadata: { name: parsed.data.name, group_tag: parsed.data.groupTag },
      });

      revalidatePath('/admin/groups');
      revalidatePath('/admin/members');
      return { ok: true, message: 'Đã cập nhật thông tin nhóm.', data: { groupId } };
    }

    const { data, error } = await supabase
      .from('groups')
      .insert({
        name: parsed.data.name,
        group_tag: parsed.data.groupTag,
        description: parsed.data.description ?? null,
        created_by: ctx.userId,
      })
      .select('id')
      .single();

    if (error || !data) {
      if (error?.code === '23505') {
        return { ok: false, error: `Group Tag ${parsed.data.groupTag} đã tồn tại.` };
      }
      return { ok: false, error: error?.message ?? 'Không thể tạo nhóm.' };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: 'group.create',
      entity_type: 'group',
      entity_id: data.id,
      metadata: { name: parsed.data.name, group_tag: parsed.data.groupTag },
    });

    revalidatePath('/admin/groups');
    revalidatePath('/admin/members');
    return { ok: true, message: `Đã tạo nhóm ${parsed.data.name}.`, data: { groupId: data.id } };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi xử lý nhóm.' };
  }
}

export async function deleteGroupAction(groupId: string): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const supabase = await createClient();

    const { error } = await supabase.from('groups').delete().eq('id', groupId);
    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: 'group.delete',
      entity_type: 'group',
      entity_id: groupId,
      metadata: {},
    });

    revalidatePath('/admin/groups');
    revalidatePath('/admin/members');
    return { ok: true, message: 'Đã xóa nhóm.' };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi xóa nhóm.' };
  }
}

export async function addGroupMemberAction(
  groupId: string,
  userId: string
): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const supabase = await createClient();

    const { error } = await supabase.from('group_members').insert({
      group_id: groupId,
      user_id: userId,
      added_by: ctx.userId,
    });

    if (error) {
      if (error.code === '23505') {
        return { ok: false, error: 'Thành viên này đã thuộc nhóm.' };
      }
      return { ok: false, error: error.message };
    }

    revalidatePath('/admin/groups');
    revalidatePath('/admin/members');
    return { ok: true, message: 'Đã thêm thành viên vào nhóm.' };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi thêm vào nhóm.' };
  }
}

export async function removeGroupMemberAction(
  groupId: string,
  userId: string
): Promise<ActionResult> {
  try {
    await assertAdminActionAuth();
    const supabase = await createClient();

    const { error } = await supabase
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', userId);

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath('/admin/groups');
    revalidatePath('/admin/members');
    return { ok: true, message: 'Đã xóa thành viên khỏi nhóm.' };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi xóa khỏi nhóm.' };
  }
}

export async function createInviteCodeAction(
  rawInput: InviteCodeFormInput
): Promise<ActionResult<{ code: string }>> {
  try {
    const ctx = await assertAdminActionAuth();
    const parsed = inviteCodeFormSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Mã mời không hợp lệ.' };
    }

    const supabase = await createClient();
    const expiresAt = parsed.data.expiresInDays
      ? new Date(Date.now() + parsed.data.expiresInDays * 86_400_000).toISOString()
      : null;

    const { error } = await supabase.from('invite_codes').insert({
      code: parsed.data.code,
      description: parsed.data.description || null,
      max_uses: parsed.data.maxUses,
      expires_at: expiresAt,
      auto_approve: parsed.data.autoApprove,
      created_by: ctx.userId,
    });

    if (error) {
      if (error.code === '23505') {
        return { ok: false, error: `Mã mời "${parsed.data.code}" đã tồn tại.` };
      }
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: 'invite.create',
      entity_type: 'invite_code',
      entity_id: parsed.data.code,
      metadata: {
        max_uses: parsed.data.maxUses,
        expires_at: expiresAt,
        auto_approve: parsed.data.autoApprove,
      },
    });

    revalidatePath('/admin/invites');
    return {
      ok: true,
      message: `Đã tạo mã mời ${parsed.data.code}.`,
      data: { code: parsed.data.code },
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi tạo mã mời.' };
  }
}

export async function revokeInviteCodeAction(inviteId: string): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const supabase = await createClient();

    const { error } = await supabase
      .from('invite_codes')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', inviteId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: 'invite.revoke',
      entity_type: 'invite_code',
      entity_id: inviteId,
      metadata: {},
    });

    revalidatePath('/admin/invites');
    return { ok: true, message: 'Đã thu hồi mã mời.' };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi thu hồi mã mời.' };
  }
}

export async function updateSystemSettingsAction(input: {
  communityName: string;
  autoArchiveDays: number;
  maxAttachmentsPerTask: number;
}): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const name = input.communityName.trim();
    if (name.length < 2 || name.length > 100) {
      return { ok: false, error: 'Tên cộng đồng phải từ 2–100 ký tự.' };
    }
    const archiveDays = Math.min(365, Math.max(7, Math.round(input.autoArchiveDays)));
    const maxAttach = Math.min(10, Math.max(1, Math.round(input.maxAttachmentsPerTask)));

    const supabase = await createClient();

    const rows = [
      { key: 'community_name', value: name, updated_by: ctx.userId },
      { key: 'auto_archive_days', value: archiveDays, updated_by: ctx.userId },
      { key: 'max_attachments_per_task', value: maxAttach, updated_by: ctx.userId },
    ];

    const { error } = await supabase.from('system_settings').upsert(rows);
    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: 'settings.update',
      entity_type: 'system_settings',
      entity_id: 'global',
      metadata: { communityName: name, autoArchiveDays: archiveDays, maxAttachmentsPerTask: maxAttach },
    });

    revalidatePath('/', 'layout');
    revalidatePath('/admin/settings');
    return { ok: true, message: 'Đã lưu cài đặt hệ thống.' };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi lưu cài đặt.' };
  }
}

export async function adminRunDeadlineRemindersNowAction(): Promise<
  ActionResult<{ claimedCount: number; pushSent: number }>
> {
  try {
    await assertAdminActionAuth();
    const supabase = await createClient();

    const { data, error } = await supabase.rpc('claim_due_deadline_reminders');
    if (error) {
      return { ok: false, error: error.message };
    }

    const payload = (data as unknown as {
      claimed_count: number;
      items: {
        log_id: string;
        task_id: string;
        reminder_threshold: '24h' | '3h';
        task_title: string;
        subscriptions: PushTarget[];
      }[];
    }) ?? { claimed_count: 0, items: [] };

    let pushSent = 0;
    for (const item of payload.items) {
      if (!item.subscriptions || item.subscriptions.length === 0) {
        await supabase
          .from('notification_logs')
          .update({ status: 'skipped', sent_at: new Date().toISOString() })
          .eq('id', item.log_id);
        continue;
      }

      const summary = await dispatchWebPushNotifications(item.subscriptions, {
        title:
          item.reminder_threshold === '3h'
            ? 'Sắp hết hạn nhiệm vụ (< 3 giờ)'
            : 'Nhắc hạn nhiệm vụ (< 24 giờ)',
        body: `Nhiệm vụ "${item.task_title}" sắp đến hạn. Nhấn để hoàn thành.`,
        url: `/tasks/${item.task_id}`,
        tag: `deadline-${item.task_id}-${item.reminder_threshold}`,
      });

      pushSent += summary.sent;
      for (const expId of summary.expiredSubscriptionIds) {
        await supabase.rpc('deactivate_push_subscription', {
          p_subscription_id: expId,
        });
      }

      await supabase
        .from('notification_logs')
        .update({
          status: summary.sent > 0 ? 'sent' : 'skipped',
          sent_at: new Date().toISOString(),
        })
        .eq('id', item.log_id);
    }

    revalidatePath('/notifications');
    revalidatePath('/admin/settings');
    return {
      ok: true,
      message: `Đã quét nhắc hạn: phát hiện ${payload.claimed_count} lượt nhắc mới, gửi ${pushSent} Web Push.`,
      data: { claimedCount: payload.claimed_count, pushSent },
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi quét nhắc hạn.' };
  }
}
