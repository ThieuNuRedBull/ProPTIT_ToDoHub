'use client';

import { useState, useTransition } from 'react';
import { BellRing, Clock, Save, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import {
  adminRunDeadlineRemindersNowAction,
  updateSystemSettingsAction,
} from '@/lib/actions/admin-actions';
import { bulkArchiveOverdueTasksAction } from '@/lib/actions/task-actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatDateTimeVN } from '@/lib/utils/cn';
import type { Json } from '@/types/database';

export function AdminSettingsClient({
  initialCommunityName,
  initialAutoArchiveDays,
  initialMaxAttachments,
  recentAuditLogs,
}: {
  initialCommunityName: string;
  initialAutoArchiveDays: number;
  initialMaxAttachments: number;
  recentAuditLogs: {
    id: string;
    action: string;
    entity_type: string;
    entity_id: string | null;
    metadata: NonNullable<Json>;
    created_at: string;
  }[];
}) {
  const [isPending, startTransition] = useTransition();
  const [communityName, setCommunityName] = useState(initialCommunityName);
  const [autoArchiveDays, setAutoArchiveDays] = useState(String(initialAutoArchiveDays));
  const [maxAttachments, setMaxAttachments] = useState(String(initialMaxAttachments));

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateSystemSettingsAction({
        communityName,
        autoArchiveDays: Number(autoArchiveDays) || 30,
        maxAttachmentsPerTask: Number(maxAttachments) || 6,
      });
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };

  const handleManualReminderRun = () => {
    startTransition(async () => {
      const res = await adminRunDeadlineRemindersNowAction();
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };

  const handleArchiveNow = () => {
    const days = Number(autoArchiveDays) || 30;
    startTransition(async () => {
      const res = await bulkArchiveOverdueTasksAction(days);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. General Community Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Tham số hệ thống</CardTitle>
          <CardDescription>
            Thay đổi tên hiển thị cộng đồng, giới hạn ảnh đính kèm và chu kỳ lưu trữ.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sys-name">Tên cộng đồng</Label>
              <Input
                id="sys-name"
                value={communityName}
                onChange={(e) => setCommunityName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sys-archive">Ngưỡng lưu trữ nhiệm vụ quá hạn (ngày)</Label>
                <Input
                  id="sys-archive"
                  type="number"
                  min={7}
                  max={365}
                  value={autoArchiveDays}
                  onChange={(e) => setAutoArchiveDays(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sys-attach">Số ảnh đính kèm tối đa / nhiệm vụ</Label>
                <Input
                  id="sys-attach"
                  type="number"
                  min={1}
                  max={10}
                  value={maxAttachments}
                  onChange={(e) => setMaxAttachments(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" disabled={isPending}>
                <Save className="h-4 w-4" />
                Lưu cài đặt
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={handleArchiveNow}
              >
                Chạy lưu trữ nhiệm vụ quá hạn ngay
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 2. Deadline Reminder Scheduler Status & Manual Trigger */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            Hệ thống nhắc hạn Deadline tự động (24h & 3h)
          </CardTitle>
          <CardDescription>
            Endpoint: <code className="font-mono">/api/cron/deadline-reminders</code> (Bảo vệ bằng <code className="font-mono">CRON_SECRET</code>)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
          <p className="leading-relaxed">
            Bộ lập lịch hoạt động theo cơ chế <strong>cửa sổ thời gian (Time-Window + Idempotency Unique Constraint trên bảng notification_logs)</strong>:
            mốc <strong>24h</strong> quét các nhiệm vụ còn hạn trong khoảng <code>(3.5h, 24.5h]</code> và mốc <strong>3h</strong> quét trong khoảng <code>(0h, 3.5h]</code>.
            Trên Vercel Hobby (miễn phí), Vercel Schedules chạy mỗi giờ với biên độ jitter tối đa 15 phút; cơ chế cửa sổ đảm bảo không bỏ sót và không bao giờ gửi trùng thông báo cho cùng một thành viên ở cùng một mốc nhắc.
          </p>
          <div>
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={handleManualReminderRun}
            >
              <Clock className="h-4 w-4" />
              {isPending ? 'Đang quét...' : 'Quét & Gửi nhắc hạn ngay bây giờ'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 3. Recent Audit Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Nhật ký kiểm toán (Audit Logs gần nhất)
          </CardTitle>
          <CardDescription>
            Mọi thay đổi quan trọng về tài khoản, nhiệm vụ và hoàn thành đều được ghi nhận.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentAuditLogs.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">
              Chưa có bản ghi Audit Log nào.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono">
                      {log.action}
                    </Badge>
                    <span className="text-slate-600 dark:text-slate-300">
                      {log.entity_type}
                      {log.entity_id ? ` (${log.entity_id.slice(0, 8)}...)` : ''}
                    </span>
                  </div>
                  <span className="text-slate-400">
                    {formatDateTimeVN(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
