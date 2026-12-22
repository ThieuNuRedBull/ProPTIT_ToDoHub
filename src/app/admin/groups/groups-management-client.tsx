'use client';

import { useState, useTransition } from 'react';
import { Edit3, Layers, Plus, Trash2, UserPlus, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  addGroupMemberAction,
  deleteGroupAction,
  removeGroupMemberAction,
  upsertGroupAction,
} from '@/lib/actions/admin-actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { UserAvatar } from '@/components/ui/avatar';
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
import type { Group } from '@/types/database';

interface ActiveMemberLite {
  id: string;
  display_name: string;
  username: string;
  personal_tag: string | null;
  avatar_url: string | null;
}

interface EnrichedGroup extends Group {
  members: ActiveMemberLite[];
  assigned: number;
  completed: number;
  progressRate: number;
}

export function GroupsManagementClient({
  groups,
  activeProfiles,
}: {
  groups: EnrichedGroup[];
  activeProfiles: ActiveMemberLite[];
}) {
  const [isPending, startTransition] = useTransition();

  // Create / Edit Group dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<EnrichedGroup | null>(null);
  const [name, setName] = useState('');
  const [groupTag, setGroupTag] = useState('@');
  const [description, setDescription] = useState('');

  // Manage Members dialog
  const [managingGroup, setManagingGroup] = useState<EnrichedGroup | null>(null);
  const [selectedAddUserId, setSelectedAddUserId] = useState('');

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<EnrichedGroup | null>(null);

  const openCreateDialog = () => {
    setEditingGroup(null);
    setName('');
    setGroupTag('@');
    setDescription('');
    setFormOpen(true);
  };

  const openEditDialog = (g: EnrichedGroup) => {
    setEditingGroup(g);
    setName(g.name);
    setGroupTag(g.group_tag);
    setDescription(g.description ?? '');
    setFormOpen(true);
  };

  const handleSaveGroup = () => {
    startTransition(async () => {
      const res = await upsertGroupAction(
        {
          name,
          groupTag,
          description,
        },
        editingGroup?.id
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setFormOpen(false);
    });
  };

  const handleDeleteGroup = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteGroupAction(deleteTarget.id);
      if (res.ok) {
        toast.success(res.message);
        setDeleteTarget(null);
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" onClick={openCreateDialog}>
          <Plus className="h-4 w-4" />
          Tạo nhóm mới
        </Button>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Chưa có nhóm nào trong cộng đồng"
          description="Ví dụ: Ban Truyền Thông (@ban_truyen_thong), Ban Kỹ Thuật (@ban_ky_thuat), Ban Nội Dung (@ban_noi_dung)."
          action={
            <Button type="button" size="sm" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" /> Tạo nhóm đầu tiên
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {groups.map((g) => (
            <Card key={g.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">{g.name}</CardTitle>
                    <Badge variant="default" className="mt-1 font-mono">
                      {g.group_tag}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Sửa nhóm"
                      onClick={() => openEditDialog(g)}
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Xóa nhóm"
                      onClick={() => setDeleteTarget(g)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </div>
                {g.description ? (
                  <CardDescription className="pt-1">{g.description}</CardDescription>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">
                      Tiến độ nhóm ({g.completed}/{g.assigned} lượt giao)
                    </span>
                    <span className="font-semibold">{g.progressRate}%</span>
                  </div>
                  <Progress value={g.progressRate} className="h-2" />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <Users className="h-4 w-4 text-indigo-600" />
                    {g.members.length} thành viên active
                  </span>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setManagingGroup(g);
                      setSelectedAddUserId('');
                    }}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Quản lý thành viên
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Group Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingGroup ? 'Đổi tên & Cập nhật nhóm' : 'Tạo nhóm mới'}
            </DialogTitle>
            <DialogDescription>
              Group Tag phải duy nhất, viết thường không dấu (VD: @ban_truyen_thong).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="grp-name">Tên nhóm *</Label>
              <Input
                id="grp-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ban Truyền Thông"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="grp-tag">Group Tag *</Label>
              <Input
                id="grp-tag"
                value={groupTag}
                onChange={(e) => setGroupTag(e.target.value)}
                placeholder="@ban_truyen_thong"
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="grp-desc">Mô tả ngắn</Label>
              <Input
                id="grp-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Phụ trách nội dung & truyền thông sự kiện"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Hủy
            </Button>
            <Button type="button" disabled={isPending} onClick={handleSaveGroup}>
              {isPending ? 'Đang lưu...' : 'Lưu nhóm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Group Members Dialog */}
      <Dialog
        open={Boolean(managingGroup)}
        onOpenChange={(open) => {
          if (!open) setManagingGroup(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Thành viên — {managingGroup?.name} ({managingGroup?.group_tag})
            </DialogTitle>
            <DialogDescription>
              Thêm hoặc xóa thành viên đang hoạt động trong nhóm này.
            </DialogDescription>
          </DialogHeader>

          {managingGroup ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                <select
                  aria-label="Chọn thành viên để thêm vào nhóm"
                  value={selectedAddUserId}
                  onChange={(e) => setSelectedAddUserId(e.target.value)}
                  className="flex h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <option value="">-- Chọn thành viên để thêm --</option>
                  {activeProfiles
                    .filter((p) => !managingGroup.members.some((m) => m.id === p.id))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.display_name} ({p.personal_tag ?? `@${p.username}`})
                      </option>
                    ))}
                </select>
                <Button
                  type="button"
                  disabled={!selectedAddUserId || isPending}
                  onClick={() => {
                    const target = activeProfiles.find((p) => p.id === selectedAddUserId);
                    if (!target) return;
                    startTransition(async () => {
                      const res = await addGroupMemberAction(
                        managingGroup.id,
                        target.id
                      );
                      if (res.ok) {
                        toast.success(res.message);
                        setManagingGroup((prev) =>
                          prev
                            ? { ...prev, members: [...prev.members, target] }
                            : null
                        );
                        setSelectedAddUserId('');
                      } else toast.error(res.error);
                    });
                  }}
                >
                  Thêm
                </Button>
              </div>

              {managingGroup.members.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Nhóm này chưa có thành viên nào.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {managingGroup.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar name={m.display_name} avatarUrl={m.avatar_url} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{m.display_name}</p>
                          <p className="truncate font-mono text-xs text-slate-500">
                            {m.personal_tag ?? `@${m.username}`}
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => {
                          startTransition(async () => {
                            const res = await removeGroupMemberAction(
                              managingGroup.id,
                              m.id
                            );
                            if (res.ok) {
                              toast.success(res.message);
                              setManagingGroup((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      members: prev.members.filter(
                                        (x) => x.id !== m.id
                                      ),
                                    }
                                  : null
                              );
                            } else toast.error(res.error);
                          });
                        }}
                      >
                        <X className="h-3.5 w-3.5 text-rose-500" /> Xóa
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Xóa nhóm này?"
        description={`Nhóm "${deleteTarget?.name ?? ''}" sẽ bị xóa. Các nhiệm vụ đã giao cho thành viên trước đó vẫn được giữ nguyên.`}
        confirmLabel="Xóa nhóm"
        variant="danger"
        loading={isPending}
        onConfirm={handleDeleteGroup}
      />
    </div>
  );
}
