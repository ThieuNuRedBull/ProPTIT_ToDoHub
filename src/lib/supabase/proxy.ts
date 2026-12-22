import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';
import { getSupabasePublicEnv } from './env';

const PUBLIC_AUTH_PATHS = ['/login', '/register', '/forgot-password'];
const ALWAYS_PUBLIC_PREFIXES = ['/auth/', '/api/cron/', '/reset-password', '/account-status'];
const SENSITIVE_QUERY_KEYS = [
  'password',
  'confirmPassword',
  'bootstrapSecret',
  'currentPassword',
  'newPassword',
];

export async function updateSession(request: NextRequest) {
  // Bảo vệ tức thì: Nếu URL vô tình chứa tham số mật khẩu/khóa bí mật (do form GET khi chưa hydrate JS),
  // lập tức lọc sạch khỏi URL và chuyển hướng 303 để không lưu lại trên thanh địa chỉ.
  const hasSensitiveParam = SENSITIVE_QUERY_KEYS.some((key) =>
    request.nextUrl.searchParams.has(key)
  );
  if (hasSensitiveParam) {
    const cleanUrl = request.nextUrl.clone();
    for (const key of [
      ...SENSITIVE_QUERY_KEYS,
      'email',
      'username',
      'displayName',
    ]) {
      cleanUrl.searchParams.delete(key);
    }
    return NextResponse.redirect(cleanUrl, {
      status: 303,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const { url, publishableKey } = getSupabasePublicEnv();

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        if (headers) {
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        }
      },
    },
  });

  // QUAN TRỌNG: Không chạy code xen giữa createServerClient và getClaims()
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const pathname = request.nextUrl.pathname;

  if (ALWAYS_PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return supabaseResponse;
  }

  const isAuthPage = PUBLIC_AUTH_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  // Nếu form HTML POST thô được gửi trước khi React kịp hydrate (không có header next-action),
  // chuyển hướng 303 sạch về lại trang thay vì báo lỗi 405 hoặc lộ tham số trên URL.
  if (
    request.method === 'POST' &&
    !request.headers.has('next-action') &&
    (isAuthPage || pathname === '/reset-password')
  ) {
    return NextResponse.redirect(request.nextUrl.clone(), {
      status: 303,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  // API routes tự kiểm tra 401/403 JSON để không redirect HTML vào fetch()
  if (pathname.startsWith('/api/')) {
    return supabaseResponse;
  }

  if (!claims?.sub && !isAuthPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    if (pathname !== '/') {
      loginUrl.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (claims?.sub && (isAuthPage || pathname === '/')) {
    const dashUrl = request.nextUrl.clone();
    dashUrl.pathname = '/dashboard';
    dashUrl.search = '';
    return NextResponse.redirect(dashUrl);
  }

  return supabaseResponse;
}
