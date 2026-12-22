# Community Task Hub

Hệ thống quản lý nhiệm vụ, phân công theo thẻ (`@tag`), thông báo đẩy (Web Push + In-App) và thống kê chuyên cần dành cho cộng đồng kín quy mô khoảng **100 thành viên**.

Ứng dụng được thiết kế theo kiến trúc Full-Stack thực tế với **Next.js App Router**, **Supabase PostgreSQL + Auth + Storage + Row Level Security (RLS)** và hỗ trợ cài đặt dưới dạng **Progressive Web App (PWA)** trên cả điện thoại lẫn máy tính.

---

## 1. Công nghệ sử dụng (Tech Stack)

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Radix UI / `shadcn/ui`, Lucide Icons, `next-themes` (Light / Dark Mode).
- **Quản lý biểu mẫu & Dữ liệu:** React Hook Form, Zod v4, TanStack Query v5, Recharts v3, `date-fns` (ngôn ngữ Tiếng Việt).
- **Backend & Cơ sở dữ liệu:** Next.js Server Actions & Route Handlers, Supabase PostgreSQL, Supabase Authentication (`@supabase/ssr`), Supabase Storage, PostgreSQL Row Level Security (RLS) & Security Triggers.
- **Thông báo & PWA:** Web Push API, Service Worker (`public/sw.js`), VAPID (`web-push`), Web App Manifest (`/manifest.webmanifest`), Dynamic App Icons (`/api/pwa-icon`).
- **Kiểm thử & Chất lượng mã nguồn:** Vitest, Playwright E2E, ESLint 9, TypeScript Strict Mode.

---

## 2. Tính năng nổi bật

### Phân quyền & Cộng đồng kín (`ADMIN` & `MEMBER`)
- **Hai hình thức gia nhập cộng đồng kín:**
  1. Quản trị viên tạo trực tiếp tài khoản thành viên tại `/admin/members` hoặc tạo liên kết mời.
  2. Thành viên tự đăng ký bằng **Mã mời (Invite Code)** có kiểm tra hạn sử dụng, giới hạn số lượt dùng (khóa dòng `FOR UPDATE` chống vượt giới hạn khi đăng ký đồng thời), chế độ tự động duyệt hoặc chờ duyệt, và thu hồi tức thì.
- **Quy trình Bootstrap Admin đầu tiên an toàn:** Không hardcode tài khoản hay mật khẩu Admin trong mã nguồn. Khi hệ thống chưa có Admin nào, người triển khai sử dụng khóa bí mật một lần (`ADMIN_BOOTSTRAP_SECRET` đối chiếu băm SHA-256 trong bảng ẩn `app_private.bootstrap_config`) tại `/register`, khóa tự động bị hủy ngay sau lần khởi tạo đầu tiên.
- **Trạng thái tài khoản:** `pending` (chờ duyệt), `active` (đang hoạt động), `suspended` (tạm khóa). Chỉ tài khoản `active` mới truy cập được dữ liệu nội bộ.
- **Bảo vệ Admin cuối cùng:** Trigger PostgreSQL (`app_private.guard_profile_changes`) ngăn chặn khóa, xóa hoặc hạ quyền tài khoản Admin đang hoạt động cuối cùng.

### Quản lý Nhiệm vụ, Hệ thống Tag & Snapshot Phân phối
- **Trình soạn thảo Rich Text an toàn:** Hỗ trợ **Bold**, **Italic**, **Bullet List**, **Numbered List**, **Hyperlink** (`https://`), làm sạch HTML hai chiều bằng `sanitize-html` chống XSS 100%.
- **Hệ thống Tag 3 cấp độ:**
  - Tag cá nhân: `@minhanh`, `@hoangnam` (tự động sinh duy nhất từ `username`).
  - Tag nhóm: `@ban_truyen_thong`, `@ban_ky_thuat`, `@ban_noi_dung`.
  - Tag toàn cộng đồng: `@all`.
- **Snapshot cố định tại thời điểm xuất bản:** Khi nhiệm vụ chuyển sang `published`, hàm RPC `sync_task_assignments` tổng hợp toàn bộ thành viên `active` thuộc đối tượng được chọn, **khử trùng lặp tuyệt đối** theo ràng buộc `UNIQUE (task_id, user_id)` và lưu cố định vào `task_assignments`. Thành viên gia nhập nhóm sau thời điểm xuất bản không bị tự động gán nhiệm vụ cũ (trừ khi Admin chủ động bấm đồng bộ bổ sung).
- **Liên kết & Hình ảnh đính kèm bảo mật:**
  - Liên kết bắt buộc giao thức `https://` và mở với `rel="noopener noreferrer"`.
  - Ảnh nhiệm vụ được nén phía client sang **WebP** (`<= 500KB`), kiểm tra chữ ký Magic Bytes thực tế phía server (chặn file giả mạo MIME / SVG / EXE), lưu trong **Private Storage Bucket (`task-attachments`)** và cấp quyền xem qua **Signed URL có thời hạn** kèm Lightbox phóng to.

### Hệ thống Hoàn thành, Lưu trữ & Thống kê Chuyên cần
- **Hoàn thành nhiệm vụ:** Thành viên đánh dấu hoàn thành hoặc hủy hoàn thành trước thời hạn deadline. Sau deadline, PostgreSQL Trigger & RPC khóa thao tác từ phía Member (Admin vẫn có quyền điều chỉnh ngoại lệ kèm ghi `audit_logs`).
- **Theo dõi tiến độ:** Thanh tiến độ `completed_count / assigned_count` và phần trăm cập nhật tức thì. Admin nhấp vào tiến độ để mở hộp thoại xem chi tiết 2 tab **Đã hoàn thành** (kèm nhãn Đúng hạn / Trễ hạn) và **Chưa hoàn thành**.
- **Ghim & Lưu trữ (Pin & Archive):** Nhiệm vụ được ghim hiển thị đầu bảng tin. Cơ chế lưu trữ (thủ công hoặc tự động cho nhiệm vụ quá hạn > 30 ngày) bảo toàn nguyên vẹn lịch sử phân công, bản ghi hoàn thành, thống kê và nhật ký thông báo; hỗ trợ khôi phục bất kỳ lúc nào.
- **Công thức Thống kê chuyên cần (`/admin/statistics`) & Xuất CSV:**
  - `Completion Rate = (Completed Tasks / Assigned Tasks) * 100` (bằng `0%` nếu `Assigned Tasks = 0`).
  - `On-time Completion Rate = (Tasks Completed On Or Before Deadline / Assigned Tasks With Deadline Reached) * 100` (bằng `0%` nếu chưa có nhiệm vụ nào đến hạn; **không** tính nhiệm vụ chưa đến hạn là nhiệm vụ trễ hạn).
  - Hỗ trợ lọc theo tháng, lọc theo nhóm, tìm kiếm thành viên và xuất tệp CSV chuẩn UTF-8 BOM (mở tiếng Việt không lỗi font trên Excel).

### Thông báo Đẩy (Web Push), Thông báo In-App, Nhắc hạn & Lịch
- **In-App Notifications:** Chuông thông báo trên Header hiển thị số chưa đọc và trang `/notifications` lưu bền vững trong bảng `notifications` (`task_assigned`, `deadline_reminder`, `task_updated`, `task_cancelled`).
- **Web Push Notifications:** Chỉ xin quyền khi người dùng chủ động nhấn nút **"Bật thông báo"**. Hỗ trợ nhiều thiết bị trên mỗi tài khoản, tự động vô hiệu hóa subscription hết hạn (`404`/`410`), nhấn thông báo mở trực tiếp `/tasks/[id]`.
- **Nhắc hạn tự động (`/api/cron/deadline-reminders`):** Nhắc ở mốc **24 giờ** và **3 giờ** trước deadline cho thành viên `active` chưa hoàn thành, chống gửi trùng ở cấp cơ sở dữ liệu bằng `UNIQUE (user_id, task_id, type, reminder_threshold)` trên `notification_logs`, bảo vệ bằng `CRON_SECRET`.
- **Lịch công việc (`/calendar`):** Chế độ xem **Tháng (Month View)** và **Tuần (Week View)** phân màu trực quan: Xanh dương (Chưa hoàn thành), Vàng hổ phách (Sắp hết hạn), Đỏ (Quá hạn), Xanh lá (Đã hoàn thành).
- **PWA:** Hỗ trợ cài đặt trên Android Chrome, Desktop Chrome/Edge và hướng dẫn 5 bước trực quan dành riêng cho người dùng iPhone (iOS Safari).

---

## 3. Cấu trúc thư mục

```text
ProPTIT_ToDoHub/
├── e2e/                                # Kiểm thử trình duyệt End-to-End (Playwright)
├── public/
│   ├── icons/icon.svg                  # Biểu tượng vector gốc của ứng dụng
│   └── sw.js                           # Service Worker xử lý PWA & Web Push
├── scripts/
│   ├── generate-vapid.mjs              # Tiện ích sinh cặp khóa VAPID hợp lệ
│   ├── run-vitest.mjs                  # Trình khởi chạy Vitest chuẩn hóa đường dẫn đa nền tảng
│   └── setup-local-env.mjs             # Tiện ích khởi tạo mẫu .env.local an toàn
├── src/
│   ├── app/
│   │   ├── (auth)/                     # /login, /register, /forgot-password, /reset-password
│   │   ├── (dashboard)/                # /dashboard, /tasks, /tasks/[id], /calendar, /notifications, /profile, /settings
│   │   ├── account-status/             # Màn hình thông báo tài khoản pending / suspended
│   │   ├── admin/                      # /admin, /admin/tasks, /admin/members, /admin/groups, /admin/invites, /admin/statistics, /admin/settings
│   │   ├── api/                        # Cron nhắc hạn, Push Subscription, Upload ảnh an toàn, PWA Icon
│   │   ├── auth/                       # Xác nhận token email (/auth/confirm) & Đăng xuất (/auth/signout)
│   │   └── manifest.ts                 # Sinh động /manifest.webmanifest chuẩn PWA
│   ├── components/
│   │   ├── calendar/                   # Lịch Month View & Week View
│   │   ├── layout/                     # AppShell (Sidebar Desktop + Bottom Nav/Drawer Mobile), ThemeToggle, PWA Prompt
│   │   ├── notifications/              # Chuông thông báo & Quản lý thiết bị Web Push
│   │   ├── tasks/                      # TaskCard, TaskForm, SafeRichTextEditor, CompletionButton, Lightbox, AdminProgressDialog
│   │   └── ui/                         # Hệ thống UI components (Card, Badge, Dialog, Tabs, Progress, Skeleton, Tooltip...)
│   ├── lib/
│   │   ├── actions/                    # Server Actions có kiểm tra quyền & Zod validation
│   │   ├── auth/guards.ts              # Bộ chặn xác thực & phân quyền phía Server
│   │   ├── notifications/              # Điều phối gửi Web Push VAPID phía Server
│   │   ├── queries/                    # Truy vấn phân trang phía Server tối ưu (tránh N+1)
│   │   ├── supabase/                   # Supabase SSR Server/Browser/Proxy clients
│   │   └── utils/                      # Xử lý ngày giờ, công thức chuyên cần, nén ảnh WebP, chống XSS, Rate Limit
│   ├── types/database.ts               # Định nghĩa kiểu dữ liệu TypeScript cho toàn bộ Schema & RPC
│   ├── validations/schemas.ts          # Schema kiểm tra dữ liệu Zod dùng chung
│   └── proxy.ts                        # Next.js 16 Proxy làm mới phiên Supabase & bảo vệ đường dẫn
├── supabase/
│   └── migrations/                     # SQL Migration khởi tạo Schema, Indexes, Triggers, RPCs, RLS & Storage
├── tests/                              # Kiểm thử tự động Vitest (Auth, Phân quyền, Tasks, Completion, Push/Cron, Security & Live RLS)
├── .env.example                        # Mẫu cấu hình biến môi trường (không chứa khóa bí mật)
├── DEPLOYMENT.md                       # Hướng dẫn triển khai thực tế lên Supabase & Vercel từ A–Z
└── vercel.json                         # Cấu hình Vercel Schedules cho tiến trình nhắc hạn
```

---

## 4. Hướng dẫn chạy tại máy Local

### Bước 1: Cài đặt thư viện
```bash
npm install
```

### Bước 2: Cấu hình biến môi trường
Sao chép tệp `.env.example` thành `.env.local` và điền các giá trị cấu hình dự án Supabase của bạn:

```bash
cp .env.example .env.local
```

Sinh cặp khóa VAPID cho Web Push Notification:
```bash
npm run vapid:generate
```
Sao chép `NEXT_PUBLIC_VAPID_PUBLIC_KEY` và `VAPID_PRIVATE_KEY` vừa sinh vào `.env.local`.

### Bước 3: Khởi tạo cơ sở dữ liệu & Khóa Bootstrap Admin đầu tiên
1. Thực thi tệp `supabase/migrations/20261221180000_initial_schema.sql` trên Supabase SQL Editor (hoặc qua `npx supabase db push`).
2. Để đăng ký tài khoản **Admin đầu tiên** một cách an toàn, chọn một chuỗi bí mật bất kỳ (tối thiểu 16 ký tự, đặt vào `ADMIN_BOOTSTRAP_SECRET` trong `.env.local`), sau đó chạy lệnh SQL sau một lần duy nhất trong Supabase SQL Editor:
   ```sql
   INSERT INTO app_private.bootstrap_config (key, secret_sha256)
   VALUES (
     'admin_bootstrap_secret',
     encode(extensions.digest('CHUOI_BI_MAT_BOOTSTRAP_CUA_BAN'::bytea, 'sha256'), 'hex')
   )
   ON CONFLICT (key) DO UPDATE SET secret_sha256 = EXCLUDED.secret_sha256;
   ```
3. Mở trang `/register`, chuyển sang tab **"Khởi tạo Admin đầu tiên"**, nhập chuỗi bí mật trên để tạo tài khoản Admin gốc. Ngay sau khi tạo xong, bản ghi trong `app_private.bootstrap_config` tự động bị xóa vĩnh viễn.

### Bước 4: Khởi động máy chủ phát triển
```bash
npm run dev
```
Truy cập ứng dụng tại http://localhost:3000.

---

## 5. Kiểm thử & Kiểm tra chất lượng

```bash
# Kiểm tra kiểu dữ liệu TypeScript toàn dự án
npm run typecheck

# Kiểm tra quy chuẩn mã nguồn ESLint 9
npm run lint

# Chạy bộ kiểm thử tự động Vitest (Auth, RLS, Tasks, Tags, Completion, Cron, Security)
npm test

# Build bản Production tối ưu
npm run build

# Chạy kiểm thử trình duyệt End-to-End (Desktop & Mobile) bằng Playwright
npm run test:e2e
```

Xem chi tiết quy trình triển khai Production trên Supabase và Vercel tại [DEPLOYMENT.md](./DEPLOYMENT.md).
