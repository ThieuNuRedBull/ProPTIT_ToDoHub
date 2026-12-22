'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Camera, Save } from 'lucide-react';
import { toast } from 'sonner';
import { profileUpdateSchema, type ProfileUpdateInput } from '@/validations/schemas';
import { updateProfileAction } from '@/lib/actions/auth-actions';
import { compressImageForUpload } from '@/lib/utils/image-compress';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { formatDateVN } from '@/lib/utils/cn';
import type { Profile } from '@/types/database';

export function ProfileEditForm({
  profile,
  groups,
}: {
  profile: Profile;
  groups: { id: string; name: string; group_tag: string }[];
}) {
  const router = useRouter();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      displayName: profile.display_name,
      username: profile.username,
      avatarUrl: profile.avatar_url,
    },
  });

  const watchedUsername = useWatch({
    control,
    name: 'username',
    defaultValue: profile.username,
  });

  const handleAvatarFileChange = async (fileList: FileList | null) => {
    const raw = fileList?.[0];
    if (!raw) return;

    setUploadingAvatar(true);
    try {
      const compressed = await compressImageForUpload(raw);
      const fd = new FormData();
      fd.set('file', compressed.file);

      const res = await fetch('/api/upload/avatar', {
        method: 'POST',
        body: fd,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        avatarUrl?: string;
        error?: string;
      };

      if (!res.ok || !json.ok || !json.avatarUrl) {
        throw new Error(json.error ?? 'Tải ảnh đại diện thất bại.');
      }

      setAvatarUrl(json.avatarUrl);
      toast.success('Đã cập nhật ảnh đại diện!');
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi tải ảnh đại diện.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const onSubmit = async (values: ProfileUpdateInput) => {
    const res = await updateProfileAction({
      ...values,
      avatarUrl,
    });
    if (!res.ok) {
      toast.error(res.error ?? 'Không thể cập nhật hồ sơ.');
      return;
    }
    toast.success(res.message ?? 'Đã lưu thông tin hồ sơ!');
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-4">
          <div className="relative">
            <UserAvatar
              name={profile.display_name}
              avatarUrl={avatarUrl}
              size="lg"
            />
            <label
              aria-label="Đổi ảnh đại diện"
              className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-white shadow hover:bg-indigo-700 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingAvatar}
                onChange={(e) => {
                  handleAvatarFileChange(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>
          <div>
            <CardTitle>{profile.display_name}</CardTitle>
            <CardDescription className="mt-0.5">
              Tham gia ngày {formatDateVN(profile.created_at)} •{' '}
              {profile.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}
            </CardDescription>
            {groups.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {groups.map((g) => (
                  <Badge key={g.id} variant="secondary">
                    {g.name} ({g.group_tag})
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email-readonly">Email đăng nhập</Label>
            <Input id="email-readonly" value={profile.email} disabled />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="displayName">Tên hiển thị</Label>
            <Input id="displayName" {...register('displayName')} />
            {errors.displayName ? (
              <p className="text-xs text-rose-600">{errors.displayName.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="username">Username</Label>
              <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                Personal Tag: @{watchedUsername || profile.username}
              </span>
            </div>
            <Input id="username" {...register('username')} />
            {errors.username ? (
              <p className="text-xs text-rose-600">{errors.username.message}</p>
            ) : null}
          </div>

          <Button type="submit" disabled={isSubmitting || uploadingAvatar}>
            <Save className="h-4 w-4" />
            {isSubmitting ? 'Đang lưu...' : 'Lưu thay đổi'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
