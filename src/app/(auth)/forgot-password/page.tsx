'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@/validations/schemas';
import { forgotPasswordAction } from '@/lib/actions/auth-actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

export default function ForgotPasswordPage() {
  const [sentMsg, setSentMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    setErrMsg(null);
    const res = await forgotPasswordAction(values);
    if (!res.ok) {
      setErrMsg(res.error ?? 'Không thể gửi email lúc này.');
      return;
    }
    setSentMsg(res.message ?? 'Đã gửi liên kết đặt lại mật khẩu.');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Quên mật khẩu</CardTitle>
        <CardDescription>
          Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu mới.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sentMsg ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">{sentMsg}</p>
            <Button asChild variant="outline" className="w-full">
              <Link href="/login">
                <ArrowLeft className="h-4 w-4" />
                Quay lại Đăng nhập
              </Link>
            </Button>
          </div>
        ) : (
          <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {errMsg ? (
              <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {errMsg}
              </p>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email tài khoản</Label>
              <Input
                id="email"
                type="email"
                placeholder="ban@community.vn"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-xs text-rose-600">{errors.email.message}</p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              <Mail className="h-4 w-4" />
              {isSubmitting ? 'Đang gửi...' : 'Gửi liên kết đặt lại mật khẩu'}
            </Button>

            <div className="text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay lại trang Đăng nhập
              </Link>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
