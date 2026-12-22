import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { pushSubscriptionInputSchema } from '@/validations/schemas';
import { checkRateLimit } from '@/lib/utils/rate-limit';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.account_status !== 'active') {
    return NextResponse.json({ error: 'Tài khoản chưa kích hoạt.' }, { status: 403 });
  }

  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, device_label, is_active, created_at, updated_at')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .order('updated_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ subscriptions: data ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
  }

  const rl = checkRateLimit(`push-sub:${user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Thao tác quá nhanh, vui lòng thử lại sau.' },
      { status: 429 }
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.account_status !== 'active') {
    return NextResponse.json({ error: 'Tài khoản chưa kích hoạt.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Dữ liệu JSON không hợp lệ.' }, { status: 400 });
  }

  const parsed = pushSubscriptionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Subscription không hợp lệ.' },
      { status: 400 }
    );
  }

  const userAgent = request.headers.get('user-agent')?.slice(0, 250) ?? null;

  const { data, error } = await supabase
    .from('push_subscriptions')
    .upsert(
      {
        user_id: user.id,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.keys.p256dh,
        auth_key: parsed.data.keys.auth,
        user_agent: userAgent,
        device_label: parsed.data.deviceLabel ?? 'Trình duyệt hiện tại',
        is_active: true,
      },
      { onConflict: 'user_id,endpoint' }
    )
    .select('id, endpoint, device_label, updated_at')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, subscription: data });
}

export async function DELETE(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
  }

  let body: { endpoint?: string; id?: string } = {};
  try {
    body = (await request.json()) as { endpoint?: string; id?: string };
  } catch {
    // Allow query param fallback
  }

  const id = body.id ?? request.nextUrl.searchParams.get('id');
  const endpoint = body.endpoint;

  if (!id && !endpoint) {
    return NextResponse.json(
      { error: 'Cần cung cấp id hoặc endpoint của subscription cần xóa.' },
      { status: 400 }
    );
  }

  let query = supabase.from('push_subscriptions').delete().eq('user_id', user.id);
  if (id) {
    query = query.eq('id', id);
  } else if (endpoint) {
    query = query.eq('endpoint', endpoint);
  }

  const { error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
