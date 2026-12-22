'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Bell, BellOff, Laptop, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDateTimeVN } from '@/lib/utils/cn';

interface SavedSubscription {
  id: string;
  endpoint: string;
  device_label: string | null;
  updated_at: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Thiết bị Web';
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone / iPad (iOS PWA)';
  if (/Android/i.test(ua)) return 'Điện thoại Android';
  if (/Edg\//i.test(ua)) return 'Máy tính (Microsoft Edge)';
  if (/Chrome\//i.test(ua)) return 'Máy tính (Google Chrome)';
  if (/Firefox\//i.test(ua)) return 'Máy tính (Firefox)';
  if (/Safari\//i.test(ua)) return 'Máy tính Mac (Safari)';
  return 'Trình duyệt Web';
}

const emptySubscribe = () => () => {};

function getPushSupportSnapshot(): boolean {
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function getIosNotStandaloneSnapshot(): boolean {
  const ua = window.navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return isIos && !standalone;
}

function getNotificationPermSnapshot(): NotificationPermission {
  return 'Notification' in window ? Notification.permission : 'default';
}

export function PushNotificationCard() {
  const supported = useSyncExternalStore<boolean | null>(
    emptySubscribe,
    getPushSupportSnapshot,
    () => null
  );
  const isIosNotStandalone = useSyncExternalStore(
    emptySubscribe,
    getIosNotStandaloneSnapshot,
    () => false
  );
  const browserPermission = useSyncExternalStore<NotificationPermission>(
    emptySubscribe,
    getNotificationPermSnapshot,
    () => 'default'
  );
  const [manualPermission, setPermission] =
    useState<NotificationPermission | null>(null);
  const permission = manualPermission ?? browserPermission;
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [subscriptions, setSubscriptions] = useState<SavedSubscription[]>([]);
  const [loading, setLoading] = useState(false);

  const loadServerSubscriptions = useCallback(async () => {
    try {
      const res = await fetch('/api/push/subscription');
      if (res.ok) {
        const json = (await res.json()) as { subscriptions?: SavedSubscription[] };
        setSubscriptions(json.subscriptions ?? []);
      }
    } catch {
      // Ignore network hiccup
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;

    if (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    ) {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => {
          if (active) setCurrentEndpoint(sub?.endpoint ?? null);
        })
        .catch(() => undefined);
    }

    fetch('/api/push/subscription')
      .then(async (res) => {
        if (!res.ok) return;
        const json = (await res.json()) as { subscriptions?: SavedSubscription[] };
        if (active) setSubscriptions(json.subscriptions ?? []);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const handleEnablePush = async () => {
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) {
      toast.error('Hệ thống chưa cấu hình NEXT_PUBLIC_VAPID_PUBLIC_KEY.');
      return;
    }

    setLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== 'granted') {
        toast.error(
          'Bạn đã từ chối quyền thông báo. Vui lòng cấp quyền trong cài đặt trình duyệt.'
        );
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
      });
      await navigator.serviceWorker.ready;

      let sub = await registration.pushManager.getSubscription();
      if (!sub) {
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const subJson = sub.toJSON();
      const res = await fetch('/api/push/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          keys: {
            p256dh: subJson.keys?.p256dh ?? '',
            auth: subJson.keys?.auth ?? '',
          },
          deviceLabel: detectDeviceLabel(),
        }),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? 'Không thể lưu đăng ký thông báo.');
      }

      setCurrentEndpoint(sub.endpoint);
      await loadServerSubscriptions();
      toast.success('Đã bật thông báo đẩy trên thiết bị này!');
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể kích hoạt Web Push trên trình duyệt này.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDisableCurrentDevice = async () => {
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/subscription', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setCurrentEndpoint(null);
      await loadServerSubscriptions();
      toast.success('Đã tắt thông báo đẩy trên thiết bị hiện tại.');
    } catch {
      toast.error('Không thể hủy đăng ký thông báo.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSavedSub = async (id: string, endpoint: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/push/subscription?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Lỗi xóa thiết bị.');
      if (endpoint === currentEndpoint) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        await sub?.unsubscribe();
        setCurrentEndpoint(null);
      }
      await loadServerSubscriptions();
      toast.success('Đã xóa thiết bị nhận thông báo.');
    } catch {
      toast.error('Không thể xóa subscription.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Thông báo đẩy (Web Push)
            </CardTitle>
            <CardDescription className="mt-1">
              Nhận thông báo tức thì khi được giao nhiệm vụ mới hoặc sắp tới mốc deadline 24h / 3h.
            </CardDescription>
          </div>
          {currentEndpoint ? (
            <Badge variant="success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Đang bật trên thiết bị này
            </Badge>
          ) : (
            <Badge variant="secondary">Chưa bật trên thiết bị này</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isIosNotStandalone ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-semibold">Hướng dẫn dành cho iPhone / iPad (iOS):</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs leading-relaxed">
              <li>Mở website bằng trình duyệt <strong>Safari</strong>.</li>
              <li>Chọn nút <strong>Share (Chia sẻ)</strong>.</li>
              <li>Chọn <strong>Add to Home Screen (Thêm vào Màn hình chính)</strong>.</li>
              <li>Mở ứng dụng từ màn hình chính.</li>
              <li>Quay lại đây và nhấn nút <strong>&quot;Bật thông báo&quot;</strong>.</li>
            </ol>
          </div>
        ) : null}

        {supported === false && !isIosNotStandalone ? (
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <p className="font-medium">Trình duyệt hiện tại không hỗ trợ Web Push API</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Bạn vẫn nhận được đầy đủ thông báo trong ứng dụng (biểu tượng chuông). Để nhận thông báo đẩy, vui lòng sử dụng Chrome, Edge, Firefox hoặc Safari (PWA trên iOS 16.4+).
              </p>
            </div>
          </div>
        ) : null}

        {supported ? (
          <div className="flex flex-wrap items-center gap-3">
            {!currentEndpoint ? (
              <Button
                type="button"
                onClick={handleEnablePush}
                disabled={loading}
              >
                <Bell className="h-4 w-4" />
                {loading ? 'Đang kích hoạt...' : 'Bật thông báo'}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={handleDisableCurrentDevice}
                disabled={loading}
              >
                <BellOff className="h-4 w-4" />
                {loading ? 'Đang xử lý...' : 'Tắt thông báo trên thiết bị này'}
              </Button>
            )}

            {permission === 'denied' ? (
              <span className="text-xs text-rose-600 dark:text-rose-400">
                Quyền thông báo đang bị chặn trong cài đặt trình duyệt.
              </span>
            ) : null}
          </div>
        ) : null}

        {subscriptions.length > 0 ? (
          <div className="pt-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Thiết bị đã đăng ký ({subscriptions.length})
            </p>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {subscriptions.map((sub) => {
                const isThisDevice = sub.endpoint === currentEndpoint;
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Laptop className="h-4 w-4 shrink-0 text-slate-400" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {sub.device_label || 'Thiết bị đã đăng ký'}
                          {isThisDevice ? (
                            <span className="ml-2 text-xs font-normal text-emerald-600 dark:text-emerald-400">
                              (Thiết bị này)
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-slate-400">
                          Cập nhật: {formatDateTimeVN(sub.updated_at)}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Xóa thiết bị nhận thông báo"
                      disabled={loading}
                      onClick={() => handleDeleteSavedSub(sub.id, sub.endpoint)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
