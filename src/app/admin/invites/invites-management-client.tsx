'use client';

import { useState, useTransition } from 'react';
import { Ban, Copy, Link2, Plus, RefreshCw, Ticket } from 'lucide-react';
import { toast } from 'sonner';
import {
  createInviteCodeAction,
  revokeInviteCodeAction,
} from '@/lib/actions/admin-actions';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/skeleton';
import { formatDateTimeVN } from '@/lib/utils/cn';
import type { InviteCode } from '@/types/database';

function generateRandomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'CTH-';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function InvitesManagementClient({ invites }: { invites: InviteCode[] }) {
  const [isPending, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<InviteCode | null>(null);

  const [code, setCode] = useState(() => generateRandomCode());
  const [description, setDescription] = useState('');
  const [maxUsesStr, setMaxUsesStr] = useState('25');
  const [expiresDaysStr, setExpiresDaysStr] = useState('14');
  const [autoApprove, setAutoApprove] = useState(false);

  const handleCreate = () => {
    const maxUses = maxUsesStr.trim() ? Number(maxUsesStr) : null;
    const expiresInDays = expiresDaysStr.trim() ? Number(expiresDaysStr) : null;

    startTransition(async () => {
      const res = await createInviteCodeAction({
        code,
        description,
        maxUses,
        expiresInDays,
        autoApprove,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setCreateOpen(false);
      setCode(generateRandomCode());
      setDescription('');
    });
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}!`);
    } catch {
      toast.error('Trình duyệt không cho phép sao chép tự động.');
    }
  };

  const [nowMs] = useState(() => Date.now());

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Tạo mã mời mới
        </Button>
      </div>

      {invites.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="Chưa có mã mời nào"
          description="Tạo mã mời để gửi cho các thành viên mới đăng ký vào cộng đồng."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Mã mời</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Lượt sử dụng</th>
                    <th className="px-4 py-3">Chế độ duyệt</th>
                    <th className="px-4 py-3">Hết hạn</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {invites.map((inv) => {
                    const isRevoked = Boolean(inv.revoked_at);
                    const isExpired =
                      Boolean(inv.expires_at) &&
                      new Date(inv.expires_at!).getTime() <= nowMs;
                    const isExhausted =
                      inv.max_uses !== null && inv.used_count >= inv.max_uses;
                    const isValid = !isRevoked && !isExpired && !isExhausted;

                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3.5">
                          <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {inv.code}
                          </p>
                          {inv.description ? (
                            <p className="text-xs text-slate-500">{inv.description}</p>
                          ) : null}
                        </td>

                        <td className="px-4 py-3.5">
                          {isRevoked ? (
                            <Badge variant="danger">Đã thu hồi</Badge>
                          ) : isExpired ? (
                            <Badge variant="warning">Hết hạn</Badge>
                          ) : isExhausted ? (
                            <Badge variant="secondary">Hết lượt</Badge>
                          ) : (
                            <Badge variant="success">Đang hiệu lực</Badge>
                          )}
                        </td>

                        <td className="px-4 py-3.5 font-medium">
                          {inv.used_count} / {inv.max_uses ?? '∞'}
                        </td>

                        <td className="px-4 py-3.5">
                          <Badge variant={inv.auto_approve ? 'default' : 'outline'}>
                            {inv.auto_approve ? 'Tự động kích hoạt' : 'Chờ Admin duyệt'}
                          </Badge>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                          {inv.expires_at
                            ? formatDateTimeVN(inv.expires_at)
                            : 'Không giới hạn'}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Sao chép mã mời"
                              onClick={() => copyText(inv.code, 'mã mời')}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>

                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Sao chép đường dẫn đăng ký"
                              onClick={() =>
                                copyText(
                                  `${window.location.origin}/register?code=${encodeURIComponent(inv.code)}`,
                                  'liên kết đăng ký'
                                )
                              }
                            >
                              <Link2 className="h-4 w-4 text-indigo-600" />
                            </Button>

                            {isValid ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Thu hồi mã mời"
                                disabled={isPending}
                                onClick={() => setRevokeTarget(inv)}
                              >
                                <Ban className="h-4 w-4 text-rose-500" />
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Invite Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tạo Mã mời mới</DialogTitle>
            <DialogDescription>
              Giới hạn số lượt đăng ký được kiểm soát nguyên tử (row-lock) tại PostgreSQL chống vượt lượt.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="inv-code">Mã mời *</Label>
              <div className="flex gap-2">
                <Input
                  id="inv-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="font-mono uppercase"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Sinh mã ngẫu nhiên"
                  onClick={() => setCode(generateRandomCode())}
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-desc">Ghi chú đợt tuyển</Label>
              <Input
                id="inv-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="VD: Tuyển thành viên Gen 14"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="inv-max">Giới hạn số lượt dùng</Label>
                <Input
                  id="inv-max"
                  type="number"
                  min={1}
                  max={1000}
                  value={maxUsesStr}
                  onChange={(e) => setMaxUsesStr(e.target.value)}
                  placeholder="Để trống = không giới hạn"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-exp">Thời hạn (số ngày)</Label>
                <Input
                  id="inv-exp"
                  type="number"
                  min={1}
                  max={365}
                  value={expiresDaysStr}
                  onChange={(e) => setExpiresDaysStr(e.target.value)}
                  placeholder="Để trống = vĩnh viễn"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={autoApprove}
                onChange={(e) => setAutoApprove(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>
                Tự động kích hoạt tài khoản (Active ngay không cần chờ Admin duyệt)
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Hủy
            </Button>
            <Button type="button" disabled={isPending} onClick={handleCreate}>
              {isPending ? 'Đang tạo...' : 'Tạo mã mời'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        title="Thu hồi mã mời này?"
        description={`Mã mời "${revokeTarget?.code ?? ''}" sẽ bị vô hiệu hóa ngay lập tức và không ai có thể dùng để đăng ký thêm.`}
        confirmLabel="Thu hồi ngay"
        variant="danger"
        loading={isPending}
        onConfirm={() => {
          if (!revokeTarget) return;
          startTransition(async () => {
            const res = await revokeInviteCodeAction(revokeTarget.id);
            if (res.ok) {
              toast.success(res.message);
              setRevokeTarget(null);
            } else toast.error(res.error);
          });
        }}
      />
    </div>
  );
}
