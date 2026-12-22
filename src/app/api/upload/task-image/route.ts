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

  const rl = checkRateLimit(`upload-task:${user.id}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Tải tệp quá nhanh, vui lòng đợi ít phút.' },
      { status: 429 }
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, account_status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.account_status !== 'active' || profile.role !== 'admin') {
    return NextResponse.json(
      { error: 'Chỉ Admin đang hoạt động mới có quyền tải ảnh nhiệm vụ.' },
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
  const taskIdRaw = String(formData.get('taskId') ?? '').trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Không tìm thấy tệp ảnh tải lên.' }, { status: 400 });
  }

  const uuidRegex =
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  if (!uuidRegex.test(taskIdRaw)) {
    return NextResponse.json({ error: 'Task ID không hợp lệ.' }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = verifySafeImageBuffer(bytes, file.type || undefined);
  if (!check.valid || !check.detectedMime) {
    return NextResponse.json(
      { error: check.error ?? 'Tệp ảnh không hợp lệ.' },
      { status: 400 }
    );
  }

  const ext =
    check.detectedMime === 'image/webp'
      ? 'webp'
      : check.detectedMime === 'image/png'
        ? 'png'
        : 'jpg';

  const storagePath = `${taskIdRaw}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('task-attachments')
    .upload(storagePath, bytes, {
      contentType: check.detectedMime,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: `Không thể lưu ảnh: ${uploadError.message}` },
      { status: 500 }
    );
  }

  const { data: signedData } = await supabase.storage
    .from('task-attachments')
    .createSignedUrl(storagePath, 3600);

  return NextResponse.json({
    ok: true,
    storagePath,
    fileName: file.name.slice(0, 180),
    mimeType: check.detectedMime,
    sizeBytes: bytes.byteLength,
    signedUrl: signedData?.signedUrl ?? null,
  });
}
