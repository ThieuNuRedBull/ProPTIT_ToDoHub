'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { assertActiveActionAuth } from '@/lib/auth/guards';
import type { ActionResult } from './auth-actions';

export async function markNotificationReadAction(
  notificationId: string
): Promise<ActionResult> {
  try {
    const ctx = await assertActiveActionAuth();
    const supabase = await createClient();

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('user_id', ctx.userId);

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath('/', 'layout');
    revalidatePath('/notifications');
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi cập nhật thông báo.' };
  }
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  try {
    const ctx = await assertActiveActionAuth();
    const supabase = await createClient();

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('user_id', ctx.userId)
      .eq('is_read', false);

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath('/', 'layout');
    revalidatePath('/notifications');
    return { ok: true, message: 'Đã đánh dấu đọc tất cả thông báo.' };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi cập nhật thông báo.' };
  }
}
