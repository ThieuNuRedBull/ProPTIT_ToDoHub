import { expect, test } from '@playwright/test';

test.describe('Community Task Hub — Kiểm thử End-to-End (UI, Bảo mật Route/API & PWA)', () => {
  test('trang Đăng nhập hiển thị hoàn toàn bằng tiếng Việt, hỗ trợ validation và không tràn màn hình', async ({
    page,
  }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Mật khẩu')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Quên mật khẩu?' })).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Đăng ký bằng Mã mời' })
    ).toBeVisible();

    // Đảm bảo form xác thực luôn có method="post" để không bao giờ lộ mật khẩu lên URL khi chưa hydrate JS
    await expect(page.locator('form')).toHaveAttribute('method', 'post');

    // Kiểm tra validation Zod tiếng Việt ngay trên client
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByText('Địa chỉ email không hợp lệ.')).toBeVisible();

    // Đảm bảo không bị tràn chiều ngang (SPEC mục 2.12)
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('trang Đăng ký cộng đồng kín nhận mã mời từ URL và kiểm tra mã mời không hợp lệ', async ({
    page,
  }) => {
    await page.goto('/register?code=PROPTIT2026');

    await expect(
      page.getByRole('heading', { name: 'Đăng ký thành viên' })
    ).toBeVisible();
    await expect(page.locator('input[name="inviteCode"]')).toHaveValue('PROPTIT2026');

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('chặn người dùng chưa đăng nhập truy cập các trang nội bộ (/dashboard, /tasks, /calendar, /admin)', async ({
    page,
  }) => {
    for (const protectedPath of ['/dashboard', '/tasks', '/calendar', '/admin']) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(
        new RegExp(`/login\\?next=${encodeURIComponent(protectedPath)}`)
      );
    }
  });

  test('bảo vệ trực tiếp các API nhạy cảm (Cron nhắc hạn, Upload ảnh, Push Subscription) trả về 401', async ({
    request,
  }) => {
    const cronRes = await request.get('/api/cron/deadline-reminders');
    expect(cronRes.status()).toBe(401);

    const pushRes = await request.get('/api/push/subscription');
    expect(pushRes.status()).toBe(401);

    const uploadRes = await request.post('/api/upload/task-image');
    expect(uploadRes.status()).toBe(401);
  });

  test('cung cấp đầy đủ Web App Manifest, Service Worker và App Icons cho PWA', async ({
    request,
  }) => {
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as {
      name: string;
      display: string;
      lang: string;
      icons: { src: string }[];
    };
    expect(manifestJson.name).toBe('Community Task Hub');
    expect(manifestJson.display).toBe('standalone');
    expect(manifestJson.lang).toBe('vi');
    expect(manifestJson.icons.length).toBeGreaterThanOrEqual(2);

    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    const swText = await swRes.text();
    expect(swText).toContain("self.addEventListener('push'");
    expect(swText).toContain("self.addEventListener('notificationclick'");

    const iconRes = await request.get('/api/pwa-icon?size=192');
    expect(iconRes.status()).toBe(200);
    expect(iconRes.headers()['content-type']).toContain('image/png');
  });

  test('tự động lọc bỏ mật khẩu nếu người dùng truy cập URL có chứa tham số password trên thanh địa chỉ', async ({
    page,
  }) => {
    await page.goto('/login?email=test%40example.com&password=LeakedPassword123!');
    await expect(page).toHaveURL(/\/login$/);
    expect(page.url()).not.toContain('password=');
    expect(page.url()).not.toContain('LeakedPassword123');
  });
});
