import { requireAdminPageAuth } from '@/lib/auth/guards';
import { createClient } from '@/lib/supabase/server';
import { AdminSettingsClient } from './admin-settings-client';

export const metadata = {
  title: 'Cài đặt hệ thống',
};

export default async function AdminSettingsPage() {
  await requireAdminPageAuth();
  const supabase = await createClient();

  const [{ data: settingsRows }, { data: auditLogs }] = await Promise.all([
    supabase.from('system_settings').select('key, value'),
    supabase
      .from('audit_logs')
      .select('id, action, entity_type, entity_id, metadata, created_at')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const map = new Map((settingsRows ?? []).map((r) => [r.key, r.value]));
  const communityName =
    typeof map.get('community_name') === 'string'
      ? (map.get('community_name') as string)
      : 'Community Task Hub';
  const autoArchiveDays =
    typeof map.get('auto_archive_days') === 'number'
      ? (map.get('auto_archive_days') as number)
      : 30;
  const maxAttachments =
    typeof map.get('max_attachments_per_task') === 'number'
      ? (map.get('max_attachments_per_task') as number)
      : 6;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Cài đặt Hệ thống & Nhật ký kiểm toán
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Quản lý cấu hình chung của cộng đồng, tiến trình nhắc hạn deadline tự động và lịch sử Audit Logs.
        </p>
      </div>

      <AdminSettingsClient
        initialCommunityName={communityName}
        initialAutoArchiveDays={autoArchiveDays}
        initialMaxAttachments={maxAttachments}
        recentAuditLogs={auditLogs ?? []}
      />
    </div>
  );
}
