'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { loginSchema, type LoginInput } from '@/validations/schemas';
import { loginAction } from '@/lib/actions/auth-actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');
  const nextUrl = searchParams.get('next');
  const [serverError, setServerError] = useState<string | null>(urlError);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    const res = await loginAction(values);
    if (!res.ok) {
      setServerError(res.error ?? 'Đăng nhập thất bại.');
      return;
    }

    if (res.message) {
      toast.info(res.message);
    } else {
      toast.success('Đăng nhập thành công!');
    }

    const safeTarget =
      nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') && res.data?.redirectTo === '/dashboard'
        ? nextUrl
        : (res.data?.redirectTo ?? '/dashboard');

    router.push(safeTarget);
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Đăng nhập</CardTitle>
        <CardDescription>
          Nhập email và mật khẩu để truy cập bảng nhiệm vụ của bạn.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="ban@community.vn"
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Mật khẩu</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              {...register('password')}
            />
            {errors.password ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <LogIn className="h-4 w-4" />
            {isSubmitting ? 'Đang xác thực...' : 'Đăng nhập'}
          </Button>

          <p className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400">
            Có mã mời tham gia cộng đồng?{' '}
            <Link
              href="/register"
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Đăng ký bằng Mã mời
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />}>
      <LoginFormInner />
    </Suspense>
  );
}
