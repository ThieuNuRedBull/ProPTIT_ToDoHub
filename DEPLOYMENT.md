# Hướng dẫn Triển khai Thực tế (Deployment Guide) — Community Task Hub

Tài liệu này hướng dẫn từng bước triển khai **Community Task Hub** lên môi trường Production sử dụng **Supabase** (PostgreSQL, Auth, Storage, RLS) và **Vercel** (Next.js App Router, Vercel Schedules).

> **Lưu ý minh bạch trạng thái triển khai:**
> - Cơ sở dữ liệu Supabase (`owzmhzlmubrlvzpdkttt`) **đã được áp dụng đầy đủ Schema, Indexes, Security Triggers, RPC Functions, Storage Buckets (`task-attachments`, `avatars`) và RLS Policies**.
> - Mã nguồn ứng dụng đã vượt qua toàn bộ kiểm tra `typecheck`, `lint`, `vitest`, `playwright` và `next build` (30 routes).
> - Để vận hành Production đầy đủ trên Vercel (bao gồm Cron nhắc hạn nền và Admin tạo trực tiếp tài khoản), người quản trị cần tự điền các biến bí mật phía server (`SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`) trên bảng điều khiển Vercel theo đúng hướng dẫn dưới đây.

---

## Danh sách Biến môi trường cần cấu hình

| Tên biến | Phạm vi | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | Public | Có | URL chính thức của website (ví dụ: `https://taskhub.ten-mien.vn`). Dùng để tạo liên kết xác thực email và thông báo. |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Có | URL dự án Supabase (`https://owzmhzlmubrlvzpdkttt.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Có | Supabase Publishable Key (`sb_publishable_...`) hoặc Legacy Anon Key. An toàn trên trình duyệt nhờ RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Secret** | Có (cho Cron & tạo user trực tiếp) | Supabase Secret / Service Role Key. **Tuyệt đối không** gắn tiền tố `NEXT_PUBLIC_` và không đưa vào mã client. Lấy tại: https://supabase.com/dashboard/project/owzmhzlmubrlvzpdkttt/settings/api-keys |
| `ADMIN_BOOTSTRAP_SECRET` | **Server Secret** | Tùy chọn (lần đầu) | Chuỗi bí mật `>= 16` ký tự dùng một lần duy nhất để đăng ký tài khoản Admin đầu tiên tại `/register`. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public | Có (cho Web Push) | Khóa công khai VAPID dùng cho `pushManager.subscribe()` trên trình duyệt. |
| `VAPID_PRIVATE_KEY` | **Server Secret** | Có (cho Web Push) | Khóa bí mật VAPID dùng để ký gói tin Web Push phía server. |
| `VAPID_SUBJECT` | Server | Có (cho Web Push) | Địa chỉ liên hệ chuẩn VAPID (ví dụ: `mailto:admin@ten-mien.vn`). |
| `CRON_SECRET` | **Server Secret** | Có | Chuỗi ngẫu nhiên tối thiểu `16` ký tự dùng để xác thực header `Authorization: Bearer <CRON_SECRET>` tại `/api/cron/deadline-reminders`. |

---

## Quy trình 10 Bước Triển khai Chuẩn

### Bước 1: Tạo hoặc kết nối Supabase Project
1. Đăng nhập vào https://supabase.com/dashboard.
2. Chọn dự án của bạn (hoặc tạo dự án mới ở khu vực gần người dùng Việt Nam như Singapore `ap-southeast-1` / EU).
3. Ghi lại `Project URL` và `Publishable Key` (hoặc `anon` key) trong mục **Project Settings -> API Keys**.

### Bước 2: Chạy SQL Migrations & Cấu hình Bootstrap Admin đầu tiên
Nếu triển khai trên một dự án Supabase mới, áp dụng tệp `supabase/migrations/20261221180000_initial_schema.sql` theo một trong hai cách:
- **Cách A (Supabase CLI):**
  ```bash
  npx supabase login
  npx supabase link --project-ref <PROJECT_REF>
  npx supabase db push --remote
  ```
- **Cách B (SQL Editor trên Dashboard):** Mở **SQL Editor**, dán toàn bộ nội dung tệp `supabase/migrations/20261221180000_initial_schema.sql` và nhấn **Run**.

Sau khi tạo bảng xong, nạp mã băm SHA-256 của `ADMIN_BOOTSTRAP_SECRET` để kích hoạt Admin đầu tiên:
```sql
INSERT INTO app_private.bootstrap_config (key, secret_sha256)
VALUES (
  'admin_bootstrap_secret',
  encode(extensions.digest('THAY_BANG_ADMIN_BOOTSTRAP_SECRET_CUA_BAN'::bytea, 'sha256'), 'hex')
)
ON CONFLICT (key) DO UPDATE SET secret_sha256 = EXCLUDED.secret_sha256;
```
> Sau khi Admin đầu tiên đăng ký thành công tại `/register` (tab **Khởi tạo Admin đầu tiên**), trigger `app_private.handle_new_auth_user` sẽ tự động xóa khóa này khỏi `app_private.bootstrap_config` và gỡ khỏi metadata để ngăn tái sử dụng.

### Bước 3: Cấu hình Supabase Authentication
Tại **Supabase Dashboard -> Authentication -> URL Configuration**:
1. Đặt **Site URL** thành địa chỉ Production trên Vercel (ví dụ: `https://proptit-todohub.vercel.app`).
2. Trong **Redirect URLs**, thêm:
   - `https://proptit-todohub.vercel.app/auth/confirm`
   - `https://proptit-todohub.vercel.app/reset-password`
   - `http://localhost:3000/auth/confirm` (phục vụ phát triển local)
3. Tại **Authentication -> Providers -> Email**: Bật Email provider. Nếu cộng đồng muốn đăng ký bằng Mã mời vào thẳng màn hình chờ Admin duyệt không cần xác nhận hộp thư, có thể tắt *Confirm email*; nếu bật *Confirm email*, đảm bảo mẫu email xác nhận trỏ về `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.

### Bước 4: Cấu hình Supabase Storage
Migration SQL đã tự động khởi tạo 2 bucket với giới hạn phần cứng `512,000 bytes` (`500KB`) và chỉ cho phép `image/webp`, `image/jpeg`, `image/png`:
1. **`task-attachments` (`public = false` — Private Bucket):**
   - Chỉ Admin đang hoạt động mới có quyền tải ảnh lên (`/api/upload/task-image` kiểm tra thêm chữ ký Magic Bytes).
   - Thành viên **chỉ xem được ảnh của nhiệm vụ mà mình được giao** thông qua Storage RLS (`app_private.is_assigned_to_task`) và Signed URL có thời hạn 1 giờ.
2. **`avatars` (`public = true` — Ảnh đại diện):**
   - Chỉ chủ sở hữu tài khoản đang `active` mới được tải lên thư mục `<user_id>/*`.

Kiểm tra lại trong **Supabase Dashboard -> Storage** để xác nhận 2 bucket `task-attachments` (Private) và `avatars` (Public) đã hiển thị.

### Bước 5: Kiểm tra Row Level Security (RLS)
Toàn bộ **13 bảng** trong schema `public` đều đã bật RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) và thu hồi toàn bộ quyền truy cập trực tiếp từ vai trò `anon` (`REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon`).
Bạn có thể kiểm tra tại **Supabase Dashboard -> Advisors -> Security Advisor** để xác nhận không có bảng nào bị lộ công khai.

### Bước 6: Tạo cặp khóa VAPID cho Web Push
Chạy lệnh sau tại thư mục dự án trên máy tính của bạn:
```bash
npm run vapid:generate
```
Lệnh sẽ in ra `NEXT_PUBLIC_VAPID_PUBLIC_KEY` và `VAPID_PRIVATE_KEY` định dạng Base64URL chuẩn RFC 8292. Lưu lại hai giá trị này để cấu hình lên Vercel ở Bước 9.

### Bước 7: Thiết lập Cron / Scheduler Nhắc Deadline & Lưu ý Giới hạn Gói Miễn phí (Free Tier)
Tệp `vercel.json` đã cấu hình sẵn **Vercel Schedules** gọi tới `/api/cron/deadline-reminders`:
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "schedules": {
    "deadline-reminders": {
      "schedule": "0 * * * *",
      "path": "/api/cron/deadline-reminders",
      "requestMethod": "GET"
    }
  }
}
```

#### Giải thích thực tế về giới hạn tần suất & độ chính xác trên Free Tier:
1. **Trên Vercel Hobby (Miễn phí):**
   - **Vercel Schedules** hỗ trợ lịch chạy tối đa mỗi 15 phút nhưng **luôn áp dụng cửa sổ trễ ngẫu nhiên (jitter) 15 phút** trên gói Hobby để phân tải hạ tầng. (Nếu sử dụng hệ thống *Legacy Cron Jobs* cũ với khóa `"crons"`, gói Hobby chỉ cho phép chạy tối đa 1 lần/ngày).
   - Vì vậy, ứng dụng **không** giả định Cron chạy chính xác từng phút và tuyệt đối **không** dùng `setInterval` trên trình duyệt.
2. **Cơ chế Cửa sổ Thời gian Idempotent (Time-Window + Database Idempotency):**
   - Hàm PostgreSQL `public.claim_due_deadline_reminders()` quét theo cửa sổ mở rộng (`(0, 3 giờ 30 phút]` cho mốc nhắc `3h`, và `(3 giờ 30 phút, 24 giờ 30 phút]` cho mốc nhắc `24h`).
   - Kết hợp ràng buộc `UNIQUE (user_id, task_id, type, reminder_threshold)` cùng mệnh đề `INSERT ... ON CONFLICT DO NOTHING` trên bảng `notification_logs`, mỗi thành viên chưa hoàn thành sẽ nhận **đúng 1 lần nhắc** cho mỗi mốc `24h` và `3h`, kể cả khi tiến trình quét bị trễ do jitter hay được kích hoạt lặp lại nhiều lần.
3. **Phương án thay thế miễn phí nếu muốn độ chính xác đến từng 5–10 phút:**
   - Do endpoint `/api/cron/deadline-reminders` hỗ trợ chuẩn HTTP `GET`/`POST` được bảo vệ bằng khóa `Authorization: Bearer <CRON_SECRET>` (đối chiếu bằng `crypto.timingSafeEqual`), bạn có thể dùng **Supabase `pg_cron` + `pg_net`**, **GitHub Actions Scheduled Workflow**, hoặc dịch vụ miễn phí như **cron-job.org** gọi định kỳ mỗi 10–15 phút kèm header:
     ```text
     Authorization: Bearer <CRON_SECRET>
     ```

### Bước 8: Triển khai ứng dụng lên Vercel
- **Cách A (Qua GitHub — Khuyên dùng):**
  1. Đẩy mã nguồn lên GitHub repository riêng tư (đảm bảo `.gitignore` đã loại trừ `.env.local`).
  2. Truy cập https://vercel.com/new, chọn repository của bạn (Framework Preset: **Next.js**).
- **Cách B (Qua Vercel CLI):**
  ```bash
  vercel link
  vercel deploy --prod
  ```

### Bước 9: Cấu hình Environment Variables trên Vercel
Tại **Vercel Dashboard -> Project -> Settings -> Environment Variables**, thêm đầy đủ 9 biến ở bảng đầu tài liệu cho môi trường **Production** (và **Preview** nếu cần), sau đó bấm **Redeploy** để các biến `NEXT_PUBLIC_*` được đóng gói vào bản build.

> Kiểm tra bảo mật: Đảm bảo `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET` và `ADMIN_BOOTSTRAP_SECRET` **không** có tiền tố `NEXT_PUBLIC_`.

### Bước 10: Kiểm tra Web Push & Cài đặt PWA thực tế
1. Mở địa chỉ HTTPS chính thức của ứng dụng trên Vercel, đăng ký tài khoản Admin đầu tiên tại `/register` và đăng nhập.
2. Vào trang **Cài đặt (`/settings`)** -> mục **Thông báo đẩy trên thiết bị này** -> nhấn nút **"Bật thông báo"** và chấp nhận quyền từ trình duyệt.
3. Tạo một nhiệm vụ thử nghiệm tại `/admin/tasks/new`, gắn tag `@all` hoặc `@username` của bạn và nhấn **Đăng nhiệm vụ** -> thông báo Web Push sẽ xuất hiện trên màn hình thiết bị và khi nhấp vào sẽ điều hướng thẳng đến `/tasks/[id]`.
4. Kiểm tra thủ công endpoint nhắc hạn bằng `curl`:
   ```bash
   curl -i -H "Authorization: Bearer <CRON_SECRET>" https://<TEN_MIEN_VERCEL>/api/cron/deadline-reminders
   ```
   Kết quả trả về HTTP `200 OK` kèm JSON `{"ok":true,"claimedReminders":...}`.
5. **Lưu ý đặc biệt cho người dùng iPhone / iPad (iOS Safari):**
   - Apple chỉ cho phép Web Push hoạt động trên iOS/iPadOS **16.4 trở lên** sau khi người dùng đã thêm trang web ra Màn hình chính:
     1. Mở website bằng trình duyệt **Safari**.
     2. Nhấn nút **Chia sẻ (Share)**.
     3. Chọn **Thêm vào MH chính (Add to Home Screen)**.
     4. Mở ứng dụng **Task Hub** từ biểu tượng trên màn hình chính.
     5. Vào mục **Cài đặt** trong ứng dụng và nhấn **"Bật thông báo"**.
   - Nếu thiết bị/trình duyệt không hỗ trợ Push API (hoặc đang mở trong tab Safari thông thường trên iPhone), giao diện ứng dụng sẽ tự động nhận diện và hiển thị hộp hướng dẫn từng bước thay vì báo lỗi.
