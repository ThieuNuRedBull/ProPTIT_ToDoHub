import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { verifySafeImageBuffer } from '@/lib/utils/sanitize';
import { checkRateLimit } from '@/lib/utils/rate-limit';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
  }

  const rl = checkRateLimit(`upload-avatar:${user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Tải ảnh đại diện quá nhanh, vui lòng thử lại sau.' },
      { status: 429 }
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.account_status !== 'active') {
    return NextResponse.json(
      { error: 'Chỉ tài khoản đang hoạt động mới được đổi ảnh đại diện.' },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'FormData không hợp lệ.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Không tìm thấy tệp ảnh.' }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = verifySafeImageBuffer(bytes, file.type || undefined);
  if (!check.valid || !check.detectedMime) {
    return NextResponse.json(
      { error: check.error ?? 'Ảnh đại diện không hợp lệ.' },
      { status: 400 }
    );
  }

  const ext =
    check.detectedMime === 'image/webp'
      ? 'webp'
      : check.detectedMime === 'image/png'
        ? 'png'
        : 'jpg';

  const storagePath = `${user.id}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(storagePath, bytes, {
      contentType: check.detectedMime,
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: `Lỗi tải ảnh đại diện: ${uploadError.message}` },
      { status: 500 }
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from('avatars').getPublicUrl(storagePath);

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', user.id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, avatarUrl: publicUrl });
}
