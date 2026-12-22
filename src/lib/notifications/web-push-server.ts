import * as webpush from 'web-push';
import { metric } from '@vercel/functions';

export interface PushTarget {
  id: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export interface PushDispatchSummary {
  configured: boolean;
  attempted: number;
  sent: number;
  failed: number;
  expiredSubscriptionIds: string[];
}

function configureVapid(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@community-task-hub.app';

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function dispatchWebPushNotifications(
  targets: PushTarget[],
  payload: PushNotificationPayload
): Promise<PushDispatchSummary> {
  if (targets.length === 0) {
    return {
      configured: Boolean(
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
      ),
      attempted: 0,
      sent: 0,
      failed: 0,
      expiredSubscriptionIds: [],
    };
  }

  const configured = configureVapid();
  if (!configured) {
    return {
      configured: false,
      attempted: targets.length,
      sent: 0,
      failed: 0,
      expiredSubscriptionIds: [],
    };
  }

  const serializedPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url,
    tag: payload.tag ?? 'cth-notification',
    icon: '/api/pwa-icon?size=192',
    badge: '/api/pwa-icon?size=192',
    timestamp: Date.now(),
  });

  let sent = 0;
  let failed = 0;
  const expiredSubscriptionIds: string[] = [];

  await Promise.all(
    targets.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth_key,
            },
          },
          serializedPayload,
          { TTL: 60 * 60 * 12 }
        );
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredSubscriptionIds.push(sub.id);
        }
      }
    })
  );

  try {
    metric('web_push.sent', sent, { outcome: 'success' });
    if (failed > 0) {
      metric('web_push.failed', failed, { outcome: 'error' });
    }
  } catch {
    // No-op outside Vercel Observability
  }

  return {
    configured: true,
    attempted: targets.length,
    sent,
    failed,
    expiredSubscriptionIds,
  };
}
