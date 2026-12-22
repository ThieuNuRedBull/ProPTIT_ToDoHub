import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { metric } from '@vercel/functions';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  dispatchWebPushNotifications,
  type PushTarget,
} from '@/lib/notifications/web-push-server';
import { checkRateLimit } from '@/lib/utils/rate-limit';

interface ClaimedReminderItem {
  log_id: string;
  user_id: string;
  task_id: string;
  reminder_threshold: '24h' | '3h';
  task_title: string;
  deadline: string;
  subscriptions: PushTarget[];
}

interface ClaimedRemindersPayload {
  claimed_count: number;
  items: ClaimedReminderItem[];
}

function verifyCronAuthorization(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 16 || !authHeader) {
    return false;
  }

  const expected = Buffer.from(`Bearer ${secret}`, 'utf8');
  const provided = Buffer.from(authHeader.trim(), 'utf8');
  if (expected.length !== provided.length) {
    return false;
  }

  return crypto.timingSafeEqual(expected, provided);
}

async function handleDeadlineReminderRun(request: NextRequest) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(`cron:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  if (!verifyCronAuthorization(request.headers.get('authorization'))) {
    return NextResponse.json(
      { error: 'Unauthorized: CRON_SECRET không hợp lệ hoặc bị thiếu.' },
      { status: 401 }
    );
  }

  const supabaseAdmin = createServiceRoleClient();
  if (!supabaseAdmin) {
    return NextResponse.json(
      {
        error:
          'Thiếu cấu hình SUPABASE_SERVICE_ROLE_KEY trên server để chạy tiến trình Cron nhắc hạn nền.',
      },
      { status: 503 }
    );
  }

  const { data, error } = await supabaseAdmin.rpc('claim_due_deadline_reminders');
  if (error) {
    return NextResponse.json(
      { error: `Lỗi truy vấn nhắc deadline: ${error.message}` },
      { status: 500 }
    );
  }

  const payload = (data as unknown as ClaimedRemindersPayload) ?? {
    claimed_count: 0,
    items: [],
  };

  let pushSentTotal = 0;
  let pushSkippedNoSub = 0;
  let expiredDeactivated = 0;

  for (const item of payload.items) {
    if (!item.subscriptions || item.subscriptions.length === 0) {
      pushSkippedNoSub += 1;
      await supabaseAdmin
        .from('notification_logs')
        .update({
          status: 'skipped',
          error_message: 'Đã tạo thông báo trong ứng dụng; người dùng chưa bật Web Push.',
          sent_at: new Date().toISOString(),
        })
        .eq('id', item.log_id);
      continue;
    }

    const title =
      item.reminder_threshold === '3h'
        ? 'Sắp hết hạn nhiệm vụ (< 3 giờ)'
        : 'Nhắc hạn nhiệm vụ (< 24 giờ)';

    const summary = await dispatchWebPushNotifications(item.subscriptions, {
      title,
      body: `Nhiệm vụ "${item.task_title}" sắp đến hạn. Nhấn để xem và hoàn thành.`,
      url: `/tasks/${item.task_id}`,
      tag: `deadline-${item.task_id}-${item.reminder_threshold}`,
    });

    pushSentTotal += summary.sent;

    if (summary.expiredSubscriptionIds.length > 0) {
      expiredDeactivated += summary.expiredSubscriptionIds.length;
      await supabaseAdmin
        .from('push_subscriptions')
        .update({ is_active: false })
        .in('id', summary.expiredSubscriptionIds);
    }

    await supabaseAdmin
      .from('notification_logs')
      .update({
        status: summary.sent > 0 ? 'sent' : summary.configured ? 'failed' : 'skipped',
        error_message: summary.configured
          ? null
          : 'Chưa cấu hình VAPID keys trên server.',
        sent_at: new Date().toISOString(),
      })
      .eq('id', item.log_id);
  }

  try {
    metric('cron.deadline_reminders.claimed', payload.claimed_count);
    metric('cron.deadline_reminders.push_sent', pushSentTotal);
  } catch {
    // No-op locally
  }

  return NextResponse.json({
    ok: true,
    claimedReminders: payload.claimed_count,
    pushSentTotal,
    pushSkippedNoSub,
    expiredDeactivated,
    executedAt: new Date().toISOString(),
  });
}

export async function GET(request: NextRequest) {
  return handleDeadlineReminderRun(request);
}

export async function POST(request: NextRequest) {
  return handleDeadlineReminderRun(request);
}
