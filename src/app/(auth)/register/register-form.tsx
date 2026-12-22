'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { registerSchema, type RegisterInput } from '@/validations/schemas';
import { registerAction } from '@/lib/actions/auth-actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function RegisterForm({
  canBootstrapAdmin,
  initialInviteCode,
}: {
  canBootstrapAdmin: boolean;
  initialInviteCode: string;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [emailSentMessage, setEmailSentMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: '',
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      mode: 'invite',
      inviteCode: initialInviteCode,
      bootstrapSecret: '',
    },
  });

  const mode = useWatch({ control, name: 'mode', defaultValue: 'invite' });
  const usernamePreview = useWatch({ control, name: 'username', defaultValue: '' });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    const res = await registerAction(values);
    if (!res.ok) {
      setServerError(res.error ?? 'Đăng ký không thành công.');
      return;
    }

    if (res.data?.requiresEmailConfirm) {
      setEmailSentMessage(
        res.message ??
          'Vui lòng kiểm tra email để xác nhận tài khoản trước khi đăng nhập.'
      );
      return;
    }

    toast.success(res.message ?? 'Đăng ký thành công!');
    router.push(res.data?.redirectTo ?? '/dashboard');
    router.refresh();
  };

  if (emailSentMessage) {
    return (
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <CardTitle>Kiểm tra hộp thư của bạn</CardTitle>
          <CardDescription>{emailSentMessage}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full">
            <Link href="/login">Quay lại trang Đăng nhập</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Đăng ký thành viên</CardTitle>
        <CardDescription>
          Hệ thống cộng đồng kín — sử dụng Mã mời hợp lệ từ Quản trị viên để tham gia.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {canBootstrapAdmin ? (
          <Tabs
            value={mode}
            onValueChange={(v) => {
              setValue('mode', v as 'invite' | 'bootstrap');
              setServerError(null);
            }}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="invite">Dùng Mã mời</TabsTrigger>
              <TabsTrigger value="bootstrap">Khởi tạo Admin đầu tiên</TabsTrigger>
            </TabsList>
          </Tabs>
        ) : null}

        <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          ) : null}

          {mode === 'invite' ? (
            <div className="space-y-1.5">
              <Label htmlFor="inviteCode">Mã mời (Invite Code)</Label>
              <Input
                id="inviteCode"
                placeholder="VD: PROPTIT2026"
                className="uppercase font-mono"
                {...register('inviteCode')}
              />
              {errors.inviteCode ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.inviteCode.message}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <Label htmlFor="bootstrapSecret" className="flex items-center gap-1.5 text-indigo-800 dark:text-indigo-200">
                <ShieldCheck className="h-4 w-4" />
                Khóa khởi tạo Admin (ADMIN_BOOTSTRAP_SECRET)
              </Label>
              <Input
                id="bootstrapSecret"
                type="password"
                placeholder="Nhập chuỗi ADMIN_BOOTSTRAP_SECRET trong .env"
                {...register('bootstrapSecret')}
              />
              <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
                Chỉ dùng một lần duy nhất khi hệ thống chưa có Admin nào.
              </p>
              {errors.inviteCode ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.inviteCode.message}
                </p>
              ) : null}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="displayName">Họ và tên hiển thị</Label>
            <Input
              id="displayName"
              placeholder="Nguyễn Minh Anh"
              {...register('displayName')}
            />
            {errors.displayName ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {errors.displayName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="username">Username</Label>
              <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                Tag cá nhân: @{usernamePreview ? usernamePreview.toLowerCase() : 'username'}
              </span>
            </div>
            <Input
              id="username"
              placeholder="minhanh"
              autoCapitalize="none"
              {...register('username')}
            />
            {errors.username ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {errors.username.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="minhanh@community.vn"
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="password">Mật khẩu</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder="Tối thiểu 8 ký tự"
                {...register('password')}
              />
              {errors.password ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Nhập lại mật khẩu</Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.confirmPassword.message}
                </p>
              ) : null}
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <UserPlus className="h-4 w-4" />
            {isSubmitting
              ? 'Đang tạo tài khoản...'
              : mode === 'bootstrap'
                ? 'Khởi tạo Admin đầu tiên'
                : 'Đăng ký tài khoản'}
          </Button>

          <p className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400">
            Đã có tài khoản?{' '}
            <Link
              href="/login"
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Đăng nhập ngay
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
