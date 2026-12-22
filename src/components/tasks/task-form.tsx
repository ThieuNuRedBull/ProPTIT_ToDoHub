'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import {
  Eye,
  FileEdit,
  ImagePlus,
  Link2,
  Pin,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { upsertTaskAction } from '@/lib/actions/task-actions';
import { compressImageForUpload } from '@/lib/utils/image-compress';
import { isValidHttpsUrl, sanitizeRichTextHtml } from '@/lib/utils/sanitize';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Badge, PriorityBadge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SafeRichTextEditor } from './rich-text-editor';
import type {
  Group,
  Profile,
  TaskAttachmentWithUrl,
  TaskFeedItem,
  TaskPriority,
} from '@/types/database';

interface UploadedPreviewAttachment {
  storagePath: string;
  fileName: string;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  previewUrl: string;
}

export function TaskForm({
  mode,
  existingTask,
  activeMembers,
  groups,
  maxAttachments = 6,
}: {
  mode: 'create' | 'edit';
  existingTask?: TaskFeedItem;
  activeMembers: Pick<
    Profile,
    'id' | 'display_name' | 'username' | 'personal_tag' | 'avatar_url'
  >[];
  groups: Group[];
  maxAttachments?: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Pre-allocate task UUID on create so private Storage path `<taskId>/<file>` matches RLS folder rule
  const [allocatedTaskId] = useState<string>(
    () => existingTask?.id ?? crypto.randomUUID()
  );

  const [activeViewTab, setActiveViewTab] = useState<'edit' | 'preview'>('edit');
  const [title, setTitle] = useState(existingTask?.title ?? '');
  const [descriptionHtml, setDescriptionHtml] = useState(
    existingTask?.description_html ?? ''
  );
  const [deadlineDate, setDeadlineDate] = useState(() => {
    if (existingTask?.deadline) {
      return format(new Date(existingTask.deadline), 'yyyy-MM-dd');
    }
    return format(new Date(Date.now() + 2 * 86_400_000), 'yyyy-MM-dd');
  });
  const [deadlineTime, setDeadlineTime] = useState(() => {
    if (existingTask?.deadline) {
      return format(new Date(existingTask.deadline), 'HH:mm');
    }
    return '23:59';
  });
  const [priority, setPriority] = useState<TaskPriority>(
    existingTask?.priority ?? 'medium'
  );
  const [isPinned, setIsPinned] = useState(existingTask?.is_pinned ?? false);

  // Assignment tags state
  const [assignAll, setAssignAll] = useState(existingTask?.assign_all ?? false);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>(
    existingTask?.selected_group_ids ?? []
  );
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>(
    existingTask?.selected_user_ids ?? []
  );
  const [pruneUnselected, setPruneUnselected] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  // External HTTPS links state
  const [links, setLinks] = useState<{ title: string; url: string }[]>(
    existingTask?.links.map((l) => ({ title: l.title, url: l.url })) ?? []
  );
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('https://');

  // Images state
  const [attachments, setAttachments] = useState<UploadedPreviewAttachment[]>(
    () =>
      (existingTask?.attachments ?? []).map((a: TaskAttachmentWithUrl) => ({
        storagePath: a.storage_path,
        fileName: a.file_name,
        mimeType: a.mime_type as 'image/webp' | 'image/jpeg' | 'image/png',
        sizeBytes: a.size_bytes,
        width: a.width,
        height: a.height,
        previewUrl: a.signed_url ?? '',
      }))
  );
  const [uploadingImages, setUploadingImages] = useState(false);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return activeMembers.slice(0, 20);
    return activeMembers
      .filter(
        (m) =>
          m.display_name.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          (m.personal_tag ?? '').toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [activeMembers, memberSearch]);

  const previewTags = useMemo(() => {
    const tags: string[] = [];
    if (assignAll) tags.push('@all');
    for (const gid of selectedGroupIds) {
      const g = groups.find((x) => x.id === gid);
      if (g) tags.push(g.group_tag);
    }
    for (const uid of selectedUserIds) {
      const u = activeMembers.find((x) => x.id === uid);
      if (u) tags.push(u.personal_tag ?? `@${u.username}`);
    }
    return tags;
  }, [assignAll, selectedGroupIds, selectedUserIds, groups, activeMembers]);

  const handleAddLink = () => {
    const t = newLinkTitle.trim();
    const u = newLinkUrl.trim();
    if (!t) {
      toast.error('Vui lòng nhập tiêu đề liên kết (VD: Mở Google Form).');
      return;
    }
    if (!isValidHttpsUrl(u)) {
      toast.error('Liên kết đính kèm bắt buộc phải dùng giao thức an toàn https://');
      return;
    }
    if (links.length >= 10) {
      toast.error('Tối đa 10 liên kết cho mỗi nhiệm vụ.');
      return;
    }
    setLinks((prev) => [...prev, { title: t, url: u }]);
    setNewLinkTitle('');
    setNewLinkUrl('https://');
  };

  const handleImageFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = maxAttachments - attachments.length;
    if (remainingSlots <= 0) {
      toast.error(`Mỗi nhiệm vụ chỉ được đính kèm tối đa ${maxAttachments} ảnh.`);
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    setUploadingImages(true);

    try {
      for (const rawFile of files) {
        // 1. Nén ảnh phía client sang WebP <= 500KB
        const compressed = await compressImageForUpload(rawFile);

        // 2. Tải lên endpoint kiểm tra magic-bytes + kích thước phía server
        const fd = new FormData();
        fd.set('file', compressed.file);
        fd.set('taskId', allocatedTaskId);

        const res = await fetch('/api/upload/task-image', {
          method: 'POST',
          body: fd,
        });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          storagePath?: string;
          fileName?: string;
          mimeType?: 'image/webp' | 'image/jpeg' | 'image/png';
          sizeBytes?: number;
          signedUrl?: string | null;
        };

        if (!res.ok || !json.ok || !json.storagePath || !json.mimeType || !json.sizeBytes) {
          throw new Error(json.error ?? 'Tải ảnh thất bại.');
        }

        setAttachments((prev) => [
          ...prev,
          {
            storagePath: json.storagePath!,
            fileName: json.fileName ?? compressed.file.name,
            mimeType: json.mimeType!,
            sizeBytes: json.sizeBytes!,
            width: compressed.width,
            height: compressed.height,
            previewUrl: json.signedUrl || compressed.previewUrl,
          },
        ]);
      }
      toast.success('Đã nén ảnh (WebP ≤ 500KB) và tải lên an toàn!');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi tải ảnh đính kèm.');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleSave = (targetStatus: 'draft' | 'published') => {
    if (title.trim().length < 3) {
      toast.error('Tiêu đề nhiệm vụ phải từ 3 ký tự trở lên.');
      return;
    }
    if (
      targetStatus === 'published' &&
      !assignAll &&
      selectedGroupIds.length === 0 &&
      selectedUserIds.length === 0
    ) {
      toast.error('Vui lòng gắn tag @all, ít nhất 1 nhóm hoặc 1 thành viên khi đăng nhiệm vụ.');
      return;
    }

    startTransition(async () => {
      const res = await upsertTaskAction(
        {
          title: title.trim(),
          descriptionHtml,
          deadlineDate,
          deadlineTime,
          priority,
          status: targetStatus,
          isPinned,
          assignAll,
          selectedGroupIds,
          selectedUserIds,
          links,
          attachments: attachments.map((a) => ({
            storagePath: a.storagePath,
            fileName: a.fileName,
            mimeType: a.mimeType,
            sizeBytes: a.sizeBytes,
            width: a.width ?? null,
            height: a.height ?? null,
          })),
          pruneUnselected: mode === 'edit' ? pruneUnselected : false,
        },
        mode === 'edit' ? existingTask?.id : undefined,
        mode === 'create' ? allocatedTaskId : undefined
      );

      if (!res.ok || !res.data) {
        toast.error(res.error ?? 'Không thể lưu nhiệm vụ.');
        return;
      }

      toast.success(res.message ?? 'Đã lưu nhiệm vụ!');
      router.push(
        targetStatus === 'draft' ? '/admin/tasks' : `/tasks/${res.data.taskId}`
      );
      router.refresh();
    });
  };

  return (
    <Tabs
      value={activeViewTab}
      onValueChange={(v) => setActiveViewTab(v as 'edit' | 'preview')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <TabsList>
          <TabsTrigger value="edit">
            <FileEdit className="mr-1.5 h-4 w-4" />
            Soạn thảo
          </TabsTrigger>
          <TabsTrigger value="preview">
            <Eye className="mr-1.5 h-4 w-4" />
            Xem trước
          </TabsTrigger>
        </TabsList>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending || uploadingImages}
            onClick={() => handleSave('draft')}
          >
            <Save className="h-4 w-4" />
            Lưu nháp
          </Button>
          <Button
            type="button"
            disabled={isPending || uploadingImages}
            onClick={() => handleSave('published')}
          >
            <Send className="h-4 w-4" />
            {isPending
              ? 'Đang xử lý...'
              : mode === 'edit'
                ? 'Cập nhật & Xuất bản'
                : 'Đăng nhiệm vụ'}
          </Button>
        </div>
      </div>

      <TabsContent value="edit" className="space-y-6">
        {/* 1. Core Info */}
        <Card>
          <CardHeader>
            <CardTitle>Thông tin nhiệm vụ</CardTitle>
            <CardDescription>
              Nhập tiêu đề, mô tả Rich Text, mức độ ưu tiên và thời hạn hoàn thành.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Tiêu đề nhiệm vụ *</Label>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Hoàn thành biểu mẫu đăng ký thành viên kỳ mới"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Mô tả chi tiết (Rich Text an toàn)</Label>
              <SafeRichTextEditor
                value={descriptionHtml}
                onChange={setDescriptionHtml}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="deadline-date">Ngày deadline *</Label>
                <Input
                  id="deadline-date"
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="deadline-time">Giờ deadline (GMT+7) *</Label>
                <Input
                  id="deadline-time"
                  type="time"
                  value={deadlineTime}
                  onChange={(e) => setDeadlineTime(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="task-priority">Mức độ ưu tiên</Label>
                <select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <option value="low">Thấp (Low)</option>
                  <option value="medium">Trung bình (Medium)</option>
                  <option value="high">Cao (High)</option>
                  <option value="urgent">Khẩn cấp (Urgent)</option>
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 pt-1 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <Pin className="h-4 w-4 text-indigo-600" />
              Ghim nhiệm vụ lên đầu bảng tin (Pinned)
            </label>
          </CardContent>
        </Card>

        {/* 2. Tag & Distribution System */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-indigo-600" />
              Phân phối & Gắn Tag người thực hiện
            </CardTitle>
            <CardDescription>
              Danh sách thành viên active được lưu cố định (snapshot) tại thời điểm xuất bản để đảm bảo thống kê chính xác.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* @all toggle */}
            <label className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 cursor-pointer dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div>
                <p className="text-sm font-semibold text-indigo-950 dark:text-indigo-100">
                  Giao cho toàn bộ cộng đồng (@all)
                </p>
                <p className="text-xs text-indigo-700 dark:text-indigo-300">
                  Tự động chọn tất cả thành viên đang hoạt động ({activeMembers.length} người).
                </p>
              </div>
              <input
                type="checkbox"
                checked={assignAll}
                onChange={(e) => setAssignAll(e.target.checked)}
                className="h-5 w-5 rounded border-indigo-300 text-indigo-600"
              />
            </label>

            {/* Group Tags */}
            {groups.length > 0 ? (
              <div className="space-y-2">
                <Label>Chọn theo Nhóm (Group Tag)</Label>
                <div className="flex flex-wrap gap-2">
                  {groups.map((g) => {
                    const selected = selectedGroupIds.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          setSelectedGroupIds((prev) =>
                            selected
                              ? prev.filter((id) => id !== g.id)
                              : [...prev, g.id]
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span>{g.name}</span>
                        <span className="font-mono opacity-80">{g.group_tag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Personal Tags Search & Multi-select */}
            <div className="space-y-2">
              <Label htmlFor="member-search">
                Tìm kiếm & Gắn tag cá nhân (Tên, Username hoặc @tag)
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="member-search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Nhập tên, username hoặc @minhanh..."
                  className="pl-9"
                />
              </div>

              {selectedUserIds.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedUserIds.map((uid) => {
                    const u = activeMembers.find((m) => m.id === uid);
                    if (!u) return null;
                    return (
                      <Badge key={uid} variant="default" className="gap-1 py-1">
                        <span>{u.display_name}</span>
                        <span className="font-mono opacity-80">
                          {u.personal_tag ?? `@${u.username}`}
                        </span>
                        <button
                          type="button"
                          aria-label={`Bỏ chọn ${u.display_name}`}
                          onClick={() =>
                            setSelectedUserIds((prev) =>
                              prev.filter((id) => id !== uid)
                            )
                          }
                          className="ml-0.5 rounded-full hover:bg-indigo-200/50 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              ) : null}

              <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 dark:border-slate-800 dark:divide-slate-800">
                {filteredMembers.length === 0 ? (
                  <p className="p-3 text-center text-xs text-slate-500">
                    Không tìm thấy thành viên active phù hợp.
                  </p>
                ) : (
                  filteredMembers.map((m) => {
                    const checked = selectedUserIds.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-800/60"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {m.display_name}
                          </span>{' '}
                          <span className="font-mono text-indigo-600 dark:text-indigo-400">
                            {m.personal_tag ?? `@${m.username}`}
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedUserIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== m.id)
                                : [...prev, m.id]
                            )
                          }
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {mode === 'edit' ? (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={pruneUnselected}
                  onChange={(e) => setPruneUnselected(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                Gỡ phân công đối với những người chưa hoàn thành không còn nằm trong lựa chọn mới
              </label>
            ) : null}
          </CardContent>
        </Card>

        {/* 3. Links & Image Attachments */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* HTTPS Links */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="h-5 w-5 text-indigo-600" />
                Liên kết đính kèm (HTTPS)
              </CardTitle>
              <CardDescription>
                Thêm Google Form, Google Docs, Drive hoặc tài liệu tham khảo.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Input
                  value={newLinkTitle}
                  onChange={(e) => setNewLinkTitle(e.target.value)}
                  placeholder="Tiêu đề (VD: Mở Google Form đăng ký)"
                />
                <div className="flex gap-2">
                  <Input
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://forms.gle/..."
                  />
                  <Button type="button" variant="secondary" onClick={handleAddLink}>
                    <Plus className="h-4 w-4" />
                    Thêm
                  </Button>
                </div>
              </div>

              {links.length > 0 ? (
                <div className="space-y-2 pt-2">
                  {links.map((l, idx) => (
                    <div
                      key={`${l.url}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{l.title}</p>
                        <p className="truncate text-slate-500">{l.url}</p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Xóa liên kết"
                        onClick={() =>
                          setLinks((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Private Storage Compressed Images */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImagePlus className="h-5 w-5 text-indigo-600" />
                Hình ảnh đính kèm ({attachments.length}/{maxAttachments})
              </CardTitle>
              <CardDescription>
                Tự động nén sang WebP ≤ 500KB và lưu trữ trong Private Bucket bảo mật.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-6 text-center transition-colors hover:border-indigo-400 cursor-pointer dark:border-slate-700 dark:bg-slate-800/40">
                <ImagePlus className="mb-1.5 h-6 w-6 text-indigo-600" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {uploadingImages
                    ? 'Đang nén WebP & tải lên...'
                    : 'Nhấn để chọn một hoặc nhiều hình ảnh'}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500">
                  Hỗ trợ PNG, JPG, WebP (tối đa 500KB sau nén)
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  disabled={uploadingImages || attachments.length >= maxAttachments}
                  onChange={(e) => {
                    handleImageFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              {attachments.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {attachments.map((att, idx) => (
                    <div
                      key={att.storagePath}
                      className="group relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800"
                    >
                      {att.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={att.previewUrl}
                          alt={att.fileName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-400">
                          {att.fileName}
                        </div>
                      )}
                      <span className="absolute bottom-1 left-1 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] text-white">
                        {Math.round(att.sizeBytes / 1024)}KB
                      </span>
                      <button
                        type="button"
                        aria-label="Xóa ảnh đính kèm"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white shadow cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      {/* Live Preview Tab */}
      <TabsContent value="preview">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isPinned ? <Badge>Đã ghim</Badge> : null}
                <PriorityBadge priority={priority} />
              </div>
              <span className="text-xs text-slate-500">
                Deadline: {deadlineDate} lúc {deadlineTime}
              </span>
            </div>
            <CardTitle className="text-xl pt-2">
              {title.trim() || '(Chưa nhập tiêu đề nhiệm vụ)'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {previewTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {previewTags.map((t) => (
                  <span
                    key={t}
                    className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-indigo-700 dark:bg-slate-800 dark:text-indigo-300"
                  >
                    {t}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-amber-600">Chưa gắn tag người thực hiện.</p>
            )}

            <div
              className="rich-text-content rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/50"
              dangerouslySetInnerHTML={{
                __html:
                  sanitizeRichTextHtml(descriptionHtml) ||
                  '<p><em>Chưa có mô tả chi tiết.</em></p>',
              }}
            />

            {links.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {links.map((l, i) => (
                  <a
                    key={i}
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-indigo-600"
                  >
                    {l.title}
                  </a>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
