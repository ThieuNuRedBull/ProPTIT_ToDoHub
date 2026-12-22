import { redirect } from 'next/navigation';
import { Clock, ShieldAlert, LogOut } from 'lucide-react';
import { getAuthContext } from '@/lib/auth/guards';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default async function AccountStatusPage() {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (ctx.profile.account_status === 'active') {
    redirect('/dashboard');
  }

  const isPending = ctx.profile.account_status === 'pending';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            {isPending ? <Clock className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6 text-rose-600" />}
          </div>
          <CardTitle className="text-xl">
            {isPending
              ? 'Tài khoản đang chờ phê duyệt'
              : 'Tài khoản đã bị tạm khóa'}
          </CardTitle>
          <CardDescription className="mt-1">
            Xin chào <strong>{ctx.profile.display_name}</strong> ({ctx.profile.personal_tag})
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <div className="flex justify-center">
            <Badge variant={isPending ? 'warning' : 'danger'}>
              {isPending ? 'Trạng thái: Chờ duyệt (Pending)' : 'Trạng thái: Đã khóa (Suspended)'}
            </Badge>
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {isPending
              ? 'Community Task Hub là không gian cộng đồng kín. Quản trị viên sẽ kiểm tra và kích hoạt tài khoản của bạn trong thời gian sớm nhất.'
              : 'Tài khoản của bạn hiện không thể truy cập dữ liệu nội bộ. Vui lòng liên hệ Quản trị viên cộng đồng để được hỗ trợ.'}
          </p>
          <form action="/auth/signout" method="post" className="pt-2">
            <Button type="submit" variant="outline" className="w-full">
              <LogOut className="h-4 w-4" />
              Đăng xuất khỏi tài khoản
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
