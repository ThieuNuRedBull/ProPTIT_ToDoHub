'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { resetPasswordSchema, type ResetPasswordInput } from '@/validations/schemas';
import { updatePasswordAction } from '@/lib/actions/auth-actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordInput) => {
    setServerError(null);
    const res = await updatePasswordAction(values);
    if (!res.ok) {
      setServerError(res.error ?? 'Không thể đặt lại mật khẩu.');
      return;
    }
    toast.success('Đặt lại mật khẩu thành công!');
    router.push('/dashboard');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Đặt lại mật khẩu mới</CardTitle>
        <CardDescription>
          Nhập mật khẩu mới an toàn cho tài khoản của bạn.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError ? (
            <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {serverError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="password">Mật khẩu mới</Label>
            <Input
              id="password"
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
            <Label htmlFor="confirmPassword">Xác nhận mật khẩu mới</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              {...register('confirmPassword')}
            />
            {errors.confirmPassword ? (
              <p className="text-xs text-rose-600">{errors.confirmPassword.message}</p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <KeyRound className="h-4 w-4" />
            {isSubmitting ? 'Đang cập nhật...' : 'Lưu mật khẩu mới'}
          </Button>

          <p className="text-center text-xs text-slate-500">
            <Link href="/login" className="text-indigo-600 hover:underline dark:text-indigo-400">
              Quay lại Đăng nhập
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
