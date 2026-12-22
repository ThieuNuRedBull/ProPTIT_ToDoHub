'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { assertActiveActionAuth, assertAdminActionAuth } from '@/lib/auth/guards';
import { sanitizeRichTextHtml, stripHtmlToPlainText } from '@/lib/utils/sanitize';
import { dispatchWebPushNotifications } from '@/lib/notifications/web-push-server';
import { taskFormSchema, type TaskFormInput } from '@/validations/schemas';
import type { ActionResult } from './auth-actions';

function buildDeadlineIso(dateStr: string, timeStr: string): string {
  // Mặc định hiểu giờ người dùng nhập theo múi giờ Việt Nam (UTC+07:00)
  const localIso = `${dateStr}T${timeStr}:00+07:00`;
  const parsed = new Date(localIso);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Thời gian deadline không hợp lệ.');
  }
  return parsed.toISOString();
}

export async function upsertTaskAction(
  rawInput: TaskFormInput,
  existingTaskId?: string,
  preallocatedTaskId?: string
): Promise<ActionResult<{ taskId: string; assignedCount: number; pushSent: number }>> {
  try {
    const ctx = await assertAdminActionAuth();
    const parsed = taskFormSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? 'Dữ liệu nhiệm vụ không hợp lệ.',
      };
    }

    const data = parsed.data;
    const cleanHtml = sanitizeRichTextHtml(data.descriptionHtml);
    const plainText = stripHtmlToPlainText(cleanHtml);
    const deadlineIso = buildDeadlineIso(data.deadlineDate, data.deadlineTime);

    const supabase = await createClient();
    let taskId = existingTaskId;
    const isEditing = Boolean(existingTaskId);

    if (isEditing && taskId) {
      const { error: updateErr } = await supabase
        .from('tasks')
        .update({
          title: data.title,
          description_html: cleanHtml,
          description_text: plainText,
          deadline: deadlineIso,
          priority: data.priority,
          status: data.status,
          is_archived: false,
          archived_at: null,
          is_pinned: data.isPinned,
          assign_all: data.assignAll,
          selected_group_ids: data.selectedGroupIds,
          selected_user_ids: data.selectedUserIds,
        })
        .eq('id', taskId);

      if (updateErr) {
        return { ok: false, error: `Không thể cập nhật nhiệm vụ: ${updateErr.message}` };
      }
    } else {
      const { data: inserted, error: insertErr } = await supabase
        .from('tasks')
        .insert({
          ...(preallocatedTaskId ? { id: preallocatedTaskId } : {}),
          title: data.title,
          description_html: cleanHtml,
          description_text: plainText,
          created_by: ctx.userId,
          author_name: ctx.profile.display_name,
          author_avatar_url: ctx.profile.avatar_url,
          deadline: deadlineIso,
          priority: data.priority,
          status: data.status,
          is_pinned: data.isPinned,
          assign_all: data.assignAll,
          selected_group_ids: data.selectedGroupIds,
          selected_user_ids: data.selectedUserIds,
        })
        .select('id')
        .single();

      if (insertErr || !inserted) {
        return {
          ok: false,
          error: `Không thể tạo nhiệm vụ: ${insertErr?.message ?? 'Lỗi không xác định'}`,
        };
      }
      taskId = inserted.id;
    }

    // Đồng bộ Links (xóa cũ -> thêm mới theo thứ tự)
    await supabase.from('task_links').delete().eq('task_id', taskId);
    if (data.links.length > 0) {
      const { error: linksErr } = await supabase.from('task_links').insert(
        data.links.map((link, idx) => ({
          task_id: taskId!,
          title: link.title,
          url: link.url,
          sort_order: idx,
        }))
      );
      if (linksErr) {
        return { ok: false, error: `Lỗi lưu liên kết đính kèm: ${linksErr.message}` };
      }
    }

    // Đồng bộ Attachments metadata
    await supabase.from('task_attachments').delete().eq('task_id', taskId);
    if (data.attachments.length > 0) {
      const { error: attachErr } = await supabase.from('task_attachments').insert(
        data.attachments.map((att) => ({
          task_id: taskId!,
          storage_path: att.storagePath,
          file_name: att.fileName,
          mime_type: att.mimeType,
          size_bytes: att.sizeBytes,
          width: att.width ?? null,
          height: att.height ?? null,
          uploaded_by: ctx.userId,
        }))
      );
      if (attachErr) {
        return { ok: false, error: `Lỗi lưu ảnh đính kèm: ${attachErr.message}` };
      }
    }

    // Snapshot người được giao & phát thông báo in-app
    const { data: syncRes, error: syncErr } = await supabase.rpc('sync_task_assignments', {
      p_task_id: taskId!,
      p_prune_unselected: Boolean(data.pruneUnselected),
      p_notify_type: isEditing ? 'task_updated' : 'task_assigned',
    });

    if (syncErr) {
      return { ok: false, error: `Lỗi phân phối người thực hiện: ${syncErr.message}` };
    }

    const syncPayload = (syncRes as {
      newly_assigned_user_ids?: string[];
      total_assigned?: number;
    }) ?? { newly_assigned_user_ids: [], total_assigned: 0 };

    // Gửi Web Push chỉ tới những thành viên mới được giao nhiệm vụ
    let pushSent = 0;
    const newlyAssigned = syncPayload.newly_assigned_user_ids ?? [];
    if (data.status === 'published' && newlyAssigned.length > 0) {
      const { data: pushSubs } = await supabase.rpc('get_push_targets_for_users', {
        p_user_ids: newlyAssigned,
      });

      if (pushSubs && pushSubs.length > 0) {
        const pushSummary = await dispatchWebPushNotifications(pushSubs, {
          title: 'Nhiệm vụ mới được giao',
          body: `Bạn được giao nhiệm vụ: "${data.title}"`,
          url: `/tasks/${taskId}`,
          tag: `task-assigned-${taskId}`,
        });
        pushSent = pushSummary.sent;

        for (const expiredId of pushSummary.expiredSubscriptionIds) {
          await supabase.rpc('deactivate_push_subscription', {
            p_subscription_id: expiredId,
          });
        }
      }
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: isEditing ? 'task.update' : 'task.create',
      entity_type: 'task',
      entity_id: taskId!,
      metadata: {
        title: data.title,
        status: data.status,
        priority: data.priority,
        assigned_count: syncPayload.total_assigned ?? 0,
      },
    });

    revalidatePath('/dashboard');
    revalidatePath('/tasks');
    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/calendar');
    revalidatePath('/admin');
    revalidatePath('/admin/tasks');

    return {
      ok: true,
      message:
        data.status === 'draft'
          ? 'Đã lưu bản nháp nhiệm vụ.'
          : isEditing
            ? 'Đã cập nhật nhiệm vụ thành công.'
            : 'Đã đăng nhiệm vụ và gửi thông báo tới thành viên được giao!',
      data: {
        taskId: taskId!,
        assignedCount: syncPayload.total_assigned ?? 0,
        pushSent,
      },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Lỗi xử lý nhiệm vụ.',
    };
  }
}

export async function toggleTaskCompletionAction(
  taskId: string,
  isCompleted: boolean,
  targetUserId?: string
): Promise<
  ActionResult<{
    is_completed: boolean;
    completed_at: string | null;
    completed_count: number;
    assigned_count: number;
  }>
> {
  try {
    await assertActiveActionAuth();
    const supabase = await createClient();

    const { data, error } = await supabase.rpc('toggle_task_completion', {
      p_task_id: taskId,
      p_is_completed: isCompleted,
      ...(targetUserId ? { p_target_user_id: targetUserId } : {}),
    });

    if (error) {
      if (error.message.includes('DEADLINE_PASSED')) {
        return {
          ok: false,
          error: 'Đã quá hạn deadline — thành viên không thể thay đổi trạng thái hoàn thành.',
        };
      }
      if (error.message.includes('NOT_ASSIGNED')) {
        return { ok: false, error: 'Bạn không nằm trong danh sách thực hiện nhiệm vụ này.' };
      }
      return { ok: false, error: error.message };
    }

    revalidatePath('/dashboard');
    revalidatePath('/tasks');
    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/calendar');
    revalidatePath('/admin');
    revalidatePath('/admin/tasks');
    revalidatePath('/admin/statistics');

    return {
      ok: true,
      message: isCompleted
        ? 'Đã đánh dấu hoàn thành nhiệm vụ!'
        : 'Đã hủy đánh dấu hoàn thành.',
      data: data as {
        is_completed: boolean;
        completed_at: string | null;
        completed_count: number;
        assigned_count: number;
      },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không thể cập nhật tiến độ.',
    };
  }
}

export async function togglePinTaskAction(
  taskId: string,
  isPinned: boolean
): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const supabase = await createClient();

    const { error } = await supabase
      .from('tasks')
      .update({ is_pinned: isPinned })
      .eq('id', taskId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: isPinned ? 'task.pin' : 'task.unpin',
      entity_type: 'task',
      entity_id: taskId,
      metadata: {},
    });

    revalidatePath('/dashboard');
    revalidatePath('/tasks');
    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/admin/tasks');

    return {
      ok: true,
      message: isPinned ? 'Đã ghim nhiệm vụ lên đầu bảng tin.' : 'Đã bỏ ghim nhiệm vụ.',
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi thao tác.' };
  }
}

export async function archiveOrRestoreTaskAction(
  taskId: string,
  archive: boolean
): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const supabase = await createClient();

    const { error } = await supabase
      .from('tasks')
      .update({
        status: archive ? 'archived' : 'published',
        is_archived: archive,
        archived_at: archive ? new Date().toISOString() : null,
        ...(archive ? { is_pinned: false } : {}),
      })
      .eq('id', taskId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: archive ? 'task.archive' : 'task.restore',
      entity_type: 'task',
      entity_id: taskId,
      metadata: {},
    });

    revalidatePath('/dashboard');
    revalidatePath('/tasks');
    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/admin');
    revalidatePath('/admin/tasks');

    return {
      ok: true,
      message: archive
        ? 'Đã chuyển nhiệm vụ vào kho lưu trữ (dữ liệu hoàn thành & thống kê được giữ nguyên).'
        : 'Đã khôi phục nhiệm vụ từ kho lưu trữ.',
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi lưu trữ.' };
  }
}

export async function bulkArchiveOverdueTasksAction(
  daysThreshold: number = 30
): Promise<ActionResult<{ count: number }>> {
  try {
    await assertAdminActionAuth();
    const supabase = await createClient();

    const { data, error } = await supabase.rpc('archive_overdue_tasks', {
      p_days: daysThreshold,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    const count = Number(data ?? 0);
    revalidatePath('/dashboard');
    revalidatePath('/tasks');
    revalidatePath('/admin');
    revalidatePath('/admin/tasks');

    return {
      ok: true,
      message:
        count > 0
          ? `Đã lưu trữ tự động ${count} nhiệm vụ quá hạn trên ${daysThreshold} ngày.`
          : `Không có nhiệm vụ nào quá hạn trên ${daysThreshold} ngày cần lưu trữ.`,
      data: { count },
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi lưu trữ hàng loạt.' };
  }
}

export async function syncTaskAssignmentsExplicitAction(
  taskId: string
): Promise<ActionResult<{ newlyAssigned: number; totalAssigned: number }>> {
  try {
    await assertAdminActionAuth();
    const supabase = await createClient();

    const { data: task } = await supabase
      .from('tasks')
      .select('title, status')
      .eq('id', taskId)
      .single();

    if (!task) {
      return { ok: false, error: 'Không tìm thấy nhiệm vụ.' };
    }

    const { data: syncRes, error } = await supabase.rpc('sync_task_assignments', {
      p_task_id: taskId,
      p_prune_unselected: false,
      p_notify_type: 'task_assigned',
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    const payload = (syncRes as {
      newly_assigned_user_ids?: string[];
      total_assigned?: number;
    }) ?? { newly_assigned_user_ids: [], total_assigned: 0 };

    const newlyIds = payload.newly_assigned_user_ids ?? [];
    if (task.status === 'published' && newlyIds.length > 0) {
      const { data: subs } = await supabase.rpc('get_push_targets_for_users', {
        p_user_ids: newlyIds,
      });
      if (subs && subs.length > 0) {
        const pushSummary = await dispatchWebPushNotifications(subs, {
          title: 'Nhiệm vụ mới được giao',
          body: `Bạn được giao nhiệm vụ: "${task.title}"`,
          url: `/tasks/${taskId}`,
          tag: `task-assigned-${taskId}`,
        });
        for (const expiredId of pushSummary.expiredSubscriptionIds) {
          await supabase.rpc('deactivate_push_subscription', {
            p_subscription_id: expiredId,
          });
        }
      }
    }

    revalidatePath(`/tasks/${taskId}`);
    revalidatePath('/admin/tasks');

    return {
      ok: true,
      message:
        newlyIds.length > 0
          ? `Đã bổ sung ${newlyIds.length} thành viên mới vào nhiệm vụ.`
          : 'Danh sách người thực hiện đã đồng bộ đầy đủ, không có thành viên mới phát sinh.',
      data: {
        newlyAssigned: newlyIds.length,
        totalAssigned: payload.total_assigned ?? 0,
      },
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi cập nhật danh sách.' };
  }
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  try {
    const ctx = await assertAdminActionAuth();
    const supabase = await createClient();

    const { data: existing } = await supabase
      .from('tasks')
      .select('title')
      .eq('id', taskId)
      .single();

    // Thông báo hủy nhiệm vụ tới các thành viên đã được giao trước khi xóa
    const { data: assignedRows } = await supabase
      .from('task_assignments')
      .select('user_id')
      .eq('task_id', taskId)
      .eq('is_active', true);

    if (existing && assignedRows && assignedRows.length > 0) {
      await supabase.from('notifications').insert(
        assignedRows.map((row) => ({
          user_id: row.user_id,
          task_id: null,
          type: 'task_cancelled' as const,
          title: 'Nhiệm vụ đã bị hủy',
          body: `Nhiệm vụ "${existing.title}" đã được Quản trị viên thu hồi/xóa.`,
        }))
      );
    }

    const { error } = await supabase.from('tasks').delete().eq('id', taskId);
    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase.from('audit_logs').insert({
      actor_id: ctx.userId,
      action: 'task.delete',
      entity_type: 'task',
      entity_id: taskId,
      metadata: { title: existing?.title ?? '' },
    });

    revalidatePath('/dashboard');
    revalidatePath('/tasks');
    revalidatePath('/calendar');
    revalidatePath('/admin');
    revalidatePath('/admin/tasks');

    return { ok: true, message: 'Đã xóa nhiệm vụ.' };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi xóa nhiệm vụ.' };
  }
}

export interface ProgressMemberRow {
  userId: string;
  displayName: string;
  username: string;
  personalTag: string;
  avatarUrl: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  isOnTime: boolean | null;
}

export async function getTaskProgressDetailsAction(
  taskId: string
): Promise<ActionResult<{ deadline: string; members: ProgressMemberRow[] }>> {
  try {
    await assertAdminActionAuth();
    const supabase = await createClient();

    const [{ data: task, error: taskErr }, { data: rows, error: assignErr }] =
      await Promise.all([
        supabase.from('tasks').select('id, deadline').eq('id', taskId).single(),
        supabase
          .from('task_assignments')
          .select(
            'user_id, is_completed, completed_at, profiles!task_assignments_user_id_fkey(display_name, username, personal_tag, avatar_url)'
          )
          .eq('task_id', taskId)
          .eq('is_active', true)
          .order('completed_at', { ascending: false, nullsFirst: false }),
      ]);

    if (taskErr || !task) {
      return { ok: false, error: 'Không tìm thấy nhiệm vụ.' };
    }
    if (assignErr) {
      return { ok: false, error: assignErr.message };
    }

    const deadlineMs = new Date(task.deadline).getTime();

    const members: ProgressMemberRow[] = (rows ?? []).map((row) => {
      const p = row.profiles as unknown as {
        display_name: string;
        username: string;
        personal_tag: string | null;
        avatar_url: string | null;
      } | null;

      let isOnTime: boolean | null = null;
      if (row.is_completed && row.completed_at) {
        isOnTime = new Date(row.completed_at).getTime() <= deadlineMs;
      }

      return {
        userId: row.user_id,
        displayName: p?.display_name ?? 'Thành viên',
        username: p?.username ?? 'member',
        personalTag: p?.personal_tag ?? `@${p?.username ?? 'member'}`,
        avatarUrl: p?.avatar_url ?? null,
        isCompleted: row.is_completed,
        completedAt: row.completed_at,
        isOnTime,
      };
    });

    return {
      ok: true,
      data: {
        deadline: task.deadline,
        members,
      },
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Bạn không có quyền xem chi tiết tiến độ.',
    };
  }
}
