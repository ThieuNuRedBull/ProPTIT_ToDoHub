'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { resetPasswordSchema, type ResetPasswordInput } from '@/validations/schemas';
import { updatePasswordAction } from '@/lib/actions/auth-actions';
import { PushNotificationCard } from '@/components/notifications/push-notification-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export default function PersonalSettingsPage() {
  const { theme, setTheme } = useTheme();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onPasswordSubmit = async (values: ResetPasswordInput) => {
    const res = await updatePasswordAction(values);
    if (!res.ok) {
      toast.error(res.error ?? 'Không thể đổi mật khẩu.');
      return;
    }
    toast.success('Đã đổi mật khẩu thành công!');
    reset();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Cài đặt tài khoản & Thông báo
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Tùy chỉnh thông báo đẩy Web Push, giao diện Sáng / Tối và mật khẩu bảo mật.
        </p>
      </div>

      {/* 1. Web Push Subscriptions */}
      <PushNotificationCard />

      {/* 2. Theme Appearance */}
      <Card>
        <CardHeader>
          <CardTitle>Giao diện hiển thị</CardTitle>
          <CardDescription>
            Chọn chế độ Sáng, Tối hoặc đồng bộ tự động theo thiết bị của bạn.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5">
          <Button
            type="button"
            variant={theme === 'light' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('light')}
          >
            <Sun className="h-4 w-4" /> Sáng (Light)
          </Button>
          <Button
            type="button"
            variant={theme === 'dark' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('dark')}
          >
            <Moon className="h-4 w-4" /> Tối (Dark)
          </Button>
          <Button
            type="button"
            variant={theme === 'system' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('system')}
          >
            <Monitor className="h-4 w-4" /> Theo hệ thống
          </Button>
        </CardContent>
      </Card>

      {/* 3. Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            Đổi mật khẩu
          </CardTitle>
          <CardDescription>
            Cập nhật mật khẩu mới tối thiểu 8 ký tự để bảo vệ tài khoản.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form method="post" onSubmit={handleSubmit(onPasswordSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">Mật khẩu mới</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Tối thiểu 8 ký tự"
                  {...register('password')}
                />
                {errors.password ? (
                  <p className="text-xs text-rose-600">{errors.password.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">Nhập lại mật khẩu mới</Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  {...register('confirmPassword')}
                />
                {errors.confirmPassword ? (
                  <p className="text-xs text-rose-600">
                    {errors.confirmPassword.message}
                  </p>
                ) : null}
              </div>
            </div>

            <Button type="submit" disabled={isSubmitting}>
              <KeyRound className="h-4 w-4" />
              {isSubmitting ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
