'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { assertActiveActionAuth } from '@/lib/auth/guards';
import { checkRateLimit } from '@/lib/utils/rate-limit';
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  profileUpdateSchema,
  type LoginInput,
  type RegisterInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type ProfileUpdateInput,
} from '@/validations/schemas';

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  message?: string;
  data?: T;
}

async function getClientIp(): Promise<string> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

export async function loginAction(
  rawInput: LoginInput
): Promise<ActionResult<{ redirectTo: string }>> {
  const ip = await getClientIp();
  const rl = checkRateLimit(`login:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Quá nhiều lần thử đăng nhập. Vui lòng đợi ${rl.retryAfterSeconds} giây.`,
    };
  }

  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Thông tin không hợp lệ.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      error: 'Email hoặc mật khẩu không chính xác.',
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_status, role')
    .eq('id', data.user.id)
    .single();

  if (!profile) {
    await supabase.auth.signOut();
    return {
      ok: false,
      error: 'Không tìm thấy hồ sơ tài khoản trong hệ thống.',
    };
  }

  if (profile.account_status === 'pending') {
    revalidatePath('/', 'layout');
    return {
      ok: true,
      message: 'Tài khoản đang chờ Admin phê duyệt.',
      data: { redirectTo: '/account-status?state=pending' },
    };
  }

  if (profile.account_status === 'suspended') {
    await supabase.auth.signOut();
    return {
      ok: false,
      error: 'Tài khoản của bạn đã bị tạm khóa (Suspended). Vui lòng liên hệ Quản trị viên.',
    };
  }

  revalidatePath('/', 'layout');
  return {
    ok: true,
    data: { redirectTo: '/dashboard' },
  };
}

export async function registerAction(
  rawInput: RegisterInput
): Promise<ActionResult<{ redirectTo: string; requiresEmailConfirm: boolean }>> {
  const ip = await getClientIp();
  const rl = checkRateLimit(`register:${ip}`, 6, 60_000);
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Thao tác quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSeconds} giây.`,
    };
  }

  const parsed = registerSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Dữ liệu đăng ký không hợp lệ.' };
  }

  const supabase = await createClient();

  // Kiểm tra nhanh username trước khi tạo auth user
  const { data: isAvailable } = await supabase.rpc('check_username_available', {
    p_username: parsed.data.username,
  });
  if (!isAvailable) {
    return {
      ok: false,
      error: `Username @${parsed.data.username} đã được sử dụng. Vui lòng chọn username khác.`,
    };
  }

  if (parsed.data.mode === 'invite') {
    const { data: preview } = await supabase.rpc('preview_invite_code', {
      p_code: parsed.data.inviteCode ?? '',
    });
    const previewObj = preview as { valid?: boolean; reason?: string } | null;
    if (!previewObj?.valid) {
      return {
        ok: false,
        error: previewObj?.reason ?? 'Mã mời không hợp lệ.',
      };
    }
  } else {
    const expectedEnvSecret = process.env.ADMIN_BOOTSTRAP_SECRET?.trim();
    if (expectedEnvSecret && parsed.data.bootstrapSecret !== expectedEnvSecret) {
      return {
        ok: false,
        error: 'Khóa khởi tạo Admin đầu tiên (ADMIN_BOOTSTRAP_SECRET) không chính xác.',
      };
    }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appUrl}/auth/confirm`,
      data: {
        display_name: parsed.data.displayName,
        username: parsed.data.username,
        ...(parsed.data.mode === 'invite'
          ? { invite_code: parsed.data.inviteCode?.toUpperCase() }
          : { bootstrap_secret: parsed.data.bootstrapSecret }),
      },
    },
  });

  if (error) {
    const msg = error.message || '';
    if (msg.includes('INVITE_EXHAUSTED')) {
      return { ok: false, error: 'Mã mời này vừa hết số lượt sử dụng.' };
    }
    if (msg.includes('INVITE_EXPIRED')) {
      return { ok: false, error: 'Mã mời đã hết thời hạn sử dụng.' };
    }
    if (msg.includes('INVITE_REVOKED')) {
      return { ok: false, error: 'Mã mời đã bị thu hồi.' };
    }
    if (msg.includes('BOOTSTRAP_ALREADY_COMPLETED')) {
      return { ok: false, error: 'Hệ thống đã có Admin đầu tiên.' };
    }
    if (msg.includes('INVALID_BOOTSTRAP_SECRET')) {
      return { ok: false, error: 'Khóa khởi tạo Admin đầu tiên không chính xác.' };
    }
    if (msg.toLowerCase().includes('already registered')) {
      return { ok: false, error: 'Email này đã được đăng ký trong hệ thống.' };
    }
    return { ok: false, error: `Đăng ký không thành công: ${msg}` };
  }

  const requiresEmailConfirm = Boolean(data.user && !data.session);
  revalidatePath('/', 'layout');

  if (requiresEmailConfirm) {
    return {
      ok: true,
      message:
        'Đăng ký thành công! Vui lòng kiểm tra hộp thư email để xác nhận tài khoản trước khi đăng nhập.',
      data: {
        redirectTo: '/login',
        requiresEmailConfirm: true,
      },
    };
  }

  return {
    ok: true,
    message:
      parsed.data.mode === 'bootstrap'
        ? 'Khởi tạo tài khoản Admin đầu tiên thành công!'
        : 'Đăng ký thành công!',
    data: {
      redirectTo: '/dashboard',
      requiresEmailConfirm: false,
    },
  };
}

export async function forgotPasswordAction(
  rawInput: ForgotPasswordInput
): Promise<ActionResult> {
  const ip = await getClientIp();
  const rl = checkRateLimit(`forgot:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return {
      ok: false,
      error: `Vui lòng đợi ${rl.retryAfterSeconds} giây trước khi gửi lại yêu cầu.`,
    };
  }

  const parsed = forgotPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Email không hợp lệ.' };
  }

  const supabase = await createClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl}/auth/confirm?next=/reset-password`,
  });

  if (error) {
    return { ok: false, error: 'Không thể gửi email đặt lại mật khẩu lúc này.' };
  }

  return {
    ok: true,
    message:
      'Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi vào hộp thư của bạn.',
  };
}

export async function updatePasswordAction(
  rawInput: ResetPasswordInput
): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Mật khẩu không hợp lệ.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: 'Phiên xác thực không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu đặt lại mật khẩu mới.',
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { ok: false, error: `Không thể cập nhật mật khẩu: ${error.message}` };
  }

  revalidatePath('/profile');
  revalidatePath('/settings');
  return {
    ok: true,
    message: 'Cập nhật mật khẩu mới thành công.',
  };
}

export async function updateProfileAction(
  rawInput: ProfileUpdateInput
): Promise<ActionResult> {
  try {
    const ctx = await assertActiveActionAuth();
    const parsed = profileUpdateSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Thông tin không hợp lệ.' };
    }

    const supabase = await createClient();

    if (parsed.data.username !== ctx.profile.username) {
      const { data: available } = await supabase.rpc('check_username_available', {
        p_username: parsed.data.username,
      });
      if (!available) {
        return {
          ok: false,
          error: `Username @${parsed.data.username} đã tồn tại, vui lòng chọn tên khác.`,
        };
      }
    }

    const updatePayload: {
      display_name: string;
      username: string;
      avatar_url?: string | null;
    } = {
      display_name: parsed.data.displayName,
      username: parsed.data.username,
    };

    if (parsed.data.avatarUrl !== undefined) {
      updatePayload.avatar_url = parsed.data.avatarUrl;
    }

    const { error } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', ctx.userId);

    if (error) {
      return { ok: false, error: `Cập nhật hồ sơ thất bại: ${error.message}` };
    }

    revalidatePath('/', 'layout');
    revalidatePath('/profile');
    return {
      ok: true,
      message: 'Đã lưu thông tin hồ sơ cá nhân.',
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Lỗi xác thực.',
    };
  }
}

export async function signOutAction(): Promise<ActionResult> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  return { ok: true };
}
