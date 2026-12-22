import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/types/database';

export interface AuthContext {
  userId: string;
  email: string;
  profile: Profile;
}

/**
 * Deduplicate auth + profile fetch trong cùng một React Server render pass.
 */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile,
  };
});

export async function requireActivePageAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect('/login');
  }
  if (ctx.profile.account_status !== 'active') {
    redirect(`/account-status?state=${ctx.profile.account_status}`);
  }
  return ctx;
}

export async function requireAdminPageAuth(): Promise<AuthContext> {
  const ctx = await requireActivePageAuth();
  if (ctx.profile.role !== 'admin') {
    redirect('/dashboard?forbidden=1');
  }
  return ctx;
}

export async function assertActiveActionAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new Error('UNAUTHENTICATED: Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
  }
  if (ctx.profile.account_status === 'pending') {
    throw new Error('ACCOUNT_PENDING: Tài khoản của bạn đang chờ Admin phê duyệt.');
  }
  if (ctx.profile.account_status === 'suspended') {
    throw new Error('ACCOUNT_SUSPENDED: Tài khoản của bạn đã bị khóa.');
  }
  return ctx;
}

export async function assertAdminActionAuth(): Promise<AuthContext> {
  const ctx = await assertActiveActionAuth();
  if (ctx.profile.role !== 'admin') {
    throw new Error('FORBIDDEN: Bạn không có quyền Quản trị viên (Admin) cho thao tác này.');
  }
  return ctx;
}
