Bạn là một Senior Full-Stack Developer, Software Architect,
UI/UX Designer và DevOps Engineer có nhiều kinh nghiệm.

NHIỆM VỤ:
Hãy xây dựng một ứng dụng web quản lý nhiệm vụ cộng đồng
hoàn chỉnh, có thể triển khai thực tế cho khoảng 100 thành viên.

Tên dự án: Community Task Hub

Đây KHÔNG PHẢI là website demo.

Tôi muốn một sản phẩm full-stack thực sự hoạt động,
có database, authentication, authorization, API,
hệ thống thông báo, dashboard và giao diện hoàn chỉnh.

Hãy chủ động thiết kế kiến trúc, viết code, tạo database,
xây dựng giao diện và kiểm thử.

Không được chỉ tạo giao diện giả lập.
Không sử dụng dữ liệu mock trong các chức năng chính
khi đã kết nối database.

==================================================
1. TECH STACK
==================================================

Sử dụng công nghệ sau:

Frontend:
- Next.js với App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide Icons
- React Hook Form
- Zod
- TanStack Query

Backend:
- Next.js Server Actions hoặc Route Handlers
- Supabase PostgreSQL
- Supabase Authentication
- Supabase Storage
- Supabase Row Level Security (RLS)

Notifications:
- Web Push API
- Service Worker
- VAPID
- web-push

PWA:
- Web App Manifest
- Service Worker
- Installable Progressive Web App

Deployment:
- Vercel
- Supabase

Ưu tiên các thư viện miễn phí, ổn định,
được duy trì tốt và tương thích với nhau.

Không sử dụng dịch vụ bắt buộc trả phí.

Thiết kế kiến trúc đủ nhẹ để phục vụ khoảng
100 thành viên với mức sử dụng tài nguyên thấp.

==================================================
2. UI/UX DESIGN
==================================================

Thiết kế website theo phong cách:

Modern SaaS Dashboard
Minimalist
Clean
Professional
Friendly
Mobile-first

Tham khảo phong cách giao diện của:
- Linear
- Notion
- Vercel Dashboard
- Todoist

Không sao chép trực tiếp giao diện của các sản phẩm trên.

Màu sắc:
- Primary: Indigo / Blue
- Background: Slate / White
- Success: Emerald
- Warning: Amber
- Danger: Rose

Yêu cầu:

1. Giao diện hoàn toàn bằng tiếng Việt.
2. Responsive trên điện thoại, tablet và desktop.
3. Có Light Mode và Dark Mode.
4. Sidebar điều hướng trên desktop.
5. Bottom Navigation hoặc Drawer trên mobile.
6. Skeleton Loading.
7. Toast Notifications.
8. Empty States đẹp.
9. Dialog xác nhận hành động quan trọng.
10. Animation nhẹ nhàng.
11. Hỗ trợ Accessibility.
12. Không để giao diện bị tràn màn hình.

Sử dụng:
- Cards
- Badges
- Tabs
- Dropdowns
- Dialogs
- Progress Bars
- Avatars
- Tooltips
- Calendar
- Data Tables

Ưu tiên trải nghiệm sử dụng nhanh, đơn giản,
đặc biệt trên điện thoại.

==================================================
3. USER ROLES
==================================================

Hệ thống có hai vai trò chính:

ADMIN
MEMBER

ADMIN có quyền:
- Quản lý toàn bộ thành viên.
- Duyệt tài khoản mới.
- Khóa hoặc vô hiệu hóa tài khoản.
- Tạo mã mời.
- Tạo nhiệm vụ.
- Chỉnh sửa nhiệm vụ.
- Xóa nhiệm vụ.
- Ghim nhiệm vụ.
- Lưu trữ nhiệm vụ.
- Gắn tag cá nhân.
- Gắn tag nhóm.
- Gắn tag toàn bộ cộng đồng.
- Xem tiến độ của mọi nhiệm vụ.
- Xem danh sách người đã hoàn thành.
- Xem danh sách người chưa hoàn thành.
- Quản lý nhóm.
- Xem thống kê chuyên cần.
- Quản lý cài đặt hệ thống.

MEMBER có quyền:
- Đăng nhập.
- Xem nhiệm vụ được giao.
- Xem thông tin nhiệm vụ.
- Xem hình ảnh và liên kết đính kèm.
- Đánh dấu hoàn thành.
- Hủy đánh dấu hoàn thành khi được phép.
- Xem lịch deadline cá nhân.
- Nhận thông báo.
- Cập nhật hồ sơ.
- Đổi mật khẩu.

QUAN TRỌNG:

Không chỉ ẩn chức năng trên frontend.

Phải thực thi phân quyền tại:
- Database RLS
- Server Actions
- API Routes
- Storage policies

Member không được truy cập nhiệm vụ
không được giao, kể cả khi biết URL hoặc ID.

==================================================
4. AUTHENTICATION
==================================================

Sử dụng Supabase Auth.

Chức năng:

- Đăng nhập bằng email và mật khẩu.
- Đăng xuất.
- Quên mật khẩu.
- Đặt lại mật khẩu.
- Đổi mật khẩu.
- Quản lý phiên đăng nhập.
- Cập nhật hồ sơ.

Hệ thống là cộng đồng kín.

Có hai hình thức tham gia:

A. Admin tạo tài khoản hoặc gửi lời mời.

B. Người dùng đăng ký bằng Invite Code.

Invite Code:
- Có thời hạn sử dụng.
- Có giới hạn số lần sử dụng.
- Có thể bị thu hồi.
- Được kiểm tra phía server.
- Việc sử dụng mã phải được xử lý an toàn,
  tránh vượt giới hạn khi nhiều người đăng ký cùng lúc.

Tài khoản mới có trạng thái:

pending
active
suspended

Chỉ tài khoản active mới được truy cập
dữ liệu nội bộ.

Mỗi thành viên có:

- ID
- Email
- Display Name
- Avatar
- Username
- Personal Tag
- Role
- Account Status
- Created At

Ví dụ:

Tên: Nguyễn Minh Anh
Username: minhanh
Tag: @minhanh

Personal Tag phải duy nhất.

Không cho phép người dùng tự thay đổi role
hoặc tự kích hoạt tài khoản.

Tạo quy trình bootstrap admin đầu tiên an toàn,
không hardcode tài khoản admin hoặc mật khẩu
trong source code.

==================================================
5. MAIN DASHBOARD
==================================================

Sau khi đăng nhập, người dùng được chuyển
đến Dashboard.

Giao diện gồm:

SIDEBAR:

- Tổng quan
- Nhiệm vụ của tôi
- Sắp hết hạn
- Đã hoàn thành
- Lịch công việc
- Thông báo
- Hồ sơ cá nhân

Nếu là Admin, hiển thị thêm:

- Quản lý nhiệm vụ
- Quản lý thành viên
- Quản lý nhóm
- Thống kê
- Mã mời
- Cài đặt

DASHBOARD MEMBER:

Hiển thị các thẻ thống kê:

1. Tổng nhiệm vụ được giao.
2. Nhiệm vụ chưa hoàn thành.
3. Nhiệm vụ sắp hết hạn.
4. Nhiệm vụ đã hoàn thành.

Bên dưới là Task Feed.

Có các tab:

- Tất cả
- Cần làm
- Sắp hết hạn
- Đã hoàn thành
- Quá hạn

Mặc định ưu tiên nhiệm vụ:
1. Được ghim.
2. Sắp đến deadline.
3. Mới được đăng.

Có ô tìm kiếm và bộ lọc.

Bộ lọc:
- Trạng thái.
- Deadline.
- Nhóm.
- Thời gian tạo.

==================================================
6. TASK MANAGEMENT
==================================================

Admin có thể tạo bài đăng nhiệm vụ.

Thông tin nhiệm vụ:

- ID
- Title
- Description
- Created By
- Created At
- Updated At
- Deadline
- Priority
- Status
- Pinned
- Archived
- Assigned Members
- Assigned Groups
- Attachments
- Links

PRIORITY:

low
medium
high
urgent

TASK STATUS:

draft
published
archived

FORM TẠO NHIỆM VỤ:

1. Tiêu đề nhiệm vụ.
2. Mô tả chi tiết.
3. Trình soạn thảo Rich Text.
4. Chọn ngày deadline.
5. Chọn giờ deadline.
6. Chọn mức độ ưu tiên.
7. Chọn người thực hiện.
8. Chọn nhóm thực hiện.
9. Chọn @all.
10. Thêm liên kết.
11. Tải ảnh.
12. Xem trước.
13. Lưu nháp.
14. Đăng nhiệm vụ.

Rich Text hỗ trợ:

- Bold
- Italic
- Bullet List
- Numbered List
- Hyperlink

Sử dụng trình soạn thảo an toàn,
ngăn chặn XSS khi lưu và hiển thị nội dung.

==================================================
7. TAG SYSTEM
==================================================

Hệ thống hỗ trợ:

PERSONAL TAG
GROUP TAG
ALL TAG

Ví dụ:

@minhanh
@hoangnam
@ban_truyen_thong
@team_ky_thuat
@all

Khi Admin tạo nhiệm vụ:

Có thể tìm kiếm thành viên bằng:
- Tên.
- Username.
- Tag.

Cho phép chọn nhiều thành viên.

Có thể chọn một hoặc nhiều nhóm.

Có thể chọn @all.

QUY TẮC PHÂN PHỐI:

Khi nhiệm vụ được đăng,
hệ thống xác định danh sách thành viên
được giao nhiệm vụ.

Nếu chọn nhóm:
Lấy toàn bộ thành viên đang active của nhóm.

Nếu chọn @all:
Lấy toàn bộ thành viên active.

Nếu một người thuộc nhiều nhóm:
Không tạo nhiệm vụ trùng lặp.

Lưu danh sách người được giao
vào bảng task_assignments.

QUAN TRỌNG:

Danh sách người được giao phải được
lưu cố định tại thời điểm xuất bản.

Nếu thành viên gia nhập nhóm sau này,
không tự động được giao nhiệm vụ cũ.

Nếu cần cập nhật người được giao,
Admin phải thực hiện thao tác cập nhật rõ ràng.

Điều này giúp thống kê tiến độ chính xác.

==================================================
8. TASK FEED
==================================================

Mỗi nhiệm vụ hiển thị dưới dạng Card.

Card gồm:

- Avatar người đăng.
- Tên người đăng.
- Thời gian đăng.
- Priority Badge.
- Tiêu đề.
- Mô tả ngắn.
- Danh sách tag.
- Deadline.
- Countdown.
- Hình ảnh.
- Link đính kèm.
- Thanh tiến độ.
- Nút hoàn thành.

Ví dụ:

------------------------------------

[Avatar] Admin
2 giờ trước

[ƯU TIÊN CAO]

Hoàn thành biểu mẫu đăng ký

Vui lòng điền thông tin vào biểu mẫu
trước thời hạn quy định.

Tags:
@ban_truyen_thong @minhanh

Deadline:
25/12/2026 - 23:59

Còn 2 ngày 5 giờ

Tiến độ:
42/60 người hoàn thành

[Progress Bar 70%]

[ Mở Google Form ]

[ Đánh dấu hoàn thành ]

------------------------------------

Khi nhấp vào Card:
Mở trang chi tiết nhiệm vụ.

URL:

/tasks/[id]

==================================================
9. COMPLETION SYSTEM
==================================================

Mỗi thành viên được giao nhiệm vụ
có một trạng thái hoàn thành riêng.

Database lưu:

task_id
user_id
completed_at
is_completed

Khi người dùng bấm:

"Đánh dấu hoàn thành"

Hệ thống:
1. Kiểm tra quyền.
2. Kiểm tra người dùng được giao nhiệm vụ.
3. Kiểm tra trạng thái nhiệm vụ.
4. Cập nhật database.
5. Cập nhật giao diện.
6. Cập nhật tiến độ.

Nếu đã hoàn thành:
Hiển thị nút:

"Đã hoàn thành ✓"

Cho phép hủy hoàn thành trước deadline.

Sau deadline:
Không cho Member thay đổi trạng thái.

Admin có thể điều chỉnh trạng thái
khi cần thiết.

Mọi thay đổi quan trọng phải được ghi log.

PROGRESS:

completed_count / assigned_count

Ví dụ:

42 / 60 = 70%

Hiển thị:
- Progress Bar.
- Số người hoàn thành.
- Tổng số người được giao.
- Tỷ lệ phần trăm.

ADMIN:

Khi nhấp vào tiến độ:
Mở Dialog gồm hai tab:

Đã hoàn thành
Chưa hoàn thành

Hiển thị:
- Avatar.
- Tên.
- Username.
- Thời gian hoàn thành.
- Trạng thái đúng hạn / trễ hạn.

Chỉ Admin được xem danh sách chi tiết
theo mặc định.

==================================================
10. LINKS AND IMAGE ATTACHMENTS
==================================================

LINKS:

Admin có thể thêm nhiều link.

Mỗi link có:
- Title
- URL

Ví dụ:

Google Form
Google Docs
Google Drive
Tài liệu tham khảo

Hiển thị dưới dạng Link Card hoặc Button.

Mở link ở tab mới với:
rel="noopener noreferrer"

Kiểm tra URL và chỉ cho phép giao thức an toàn
như HTTPS.

IMAGES:

Sử dụng Supabase Storage.

Yêu cầu:

- Upload nhiều ảnh.
- Preview trước upload.
- Nén ảnh phía client.
- Chuyển sang WebP nếu phù hợp.
- Giới hạn tối đa 500KB mỗi ảnh sau nén.
- Kiểm tra MIME type và kích thước phía server.
- Không cho phép tải lên file nguy hiểm.
- Có giới hạn số ảnh mỗi nhiệm vụ.
- Có Lightbox.
- Lazy Loading.

Không để bucket chứa ảnh nhiệm vụ ở chế độ
public nếu nội dung chỉ dành cho thành viên
được giao.

Sử dụng private bucket và signed URL
có thời hạn hoặc cơ chế truy cập tương đương.

==================================================
11. WEB PUSH NOTIFICATIONS
==================================================

Xây dựng hệ thống Web Push thực sự hoạt động.

Sử dụng:
- Service Worker.
- Push API.
- Notifications API.
- VAPID.
- web-push.

Có nút:

"Bật thông báo"

Chỉ yêu cầu quyền thông báo khi người dùng
chủ động nhấn nút.

Lưu Push Subscription vào database.

Một người dùng có thể có nhiều thiết bị.

Mỗi subscription phải gắn với user_id.

Cho phép:
- Bật thông báo.
- Tắt thông báo.
- Quản lý subscription.
- Xóa subscription không hợp lệ.

KHI CÓ NHIỆM VỤ MỚI:

Chỉ gửi thông báo tới thành viên
được giao nhiệm vụ.

Ví dụ:

Tiêu đề:
Nhiệm vụ mới được giao

Nội dung:
Bạn được giao nhiệm vụ:
"Hoàn thành biểu mẫu đăng ký"

Khi nhấp thông báo:
Mở trực tiếp /tasks/[id]

Không gửi thông báo tới người
không được giao nhiệm vụ.

==================================================
12. AUTOMATIC DEADLINE REMINDERS
==================================================

Tạo hệ thống nhắc deadline tự động.

Mốc nhắc mặc định:

24 giờ trước deadline.
3 giờ trước deadline.

Chỉ gửi cho người:
- Được giao nhiệm vụ.
- Chưa hoàn thành.
- Tài khoản active.
- Có Push Subscription hợp lệ.

Không gửi cho người đã hoàn thành.

Tạo bảng notification_logs.

Mỗi notification có:
- ID
- User ID
- Task ID
- Type
- Reminder Threshold
- Status
- Created At
- Sent At

Không gửi trùng thông báo
cho cùng một người tại cùng một mốc nhắc.

Sử dụng cơ chế idempotency ở database.

Tạo endpoint chạy Cron Job.

Ví dụ:

/api/cron/deadline-reminders

Endpoint phải được bảo vệ bằng CRON_SECRET.

Không được cho phép người ngoài gọi
endpoint để kích hoạt gửi thông báo.

QUAN TRỌNG:

Không giả định hosting miễn phí
hỗ trợ Cron chạy liên tục hoặc mỗi phút.

Hãy thiết kế scheduler phù hợp với
giới hạn thực tế của nền tảng triển khai.

Nếu Cron miễn phí chỉ hỗ trợ tần suất thấp,
hãy xây dựng cơ chế xử lý theo cửa sổ thời gian
và giải thích giới hạn độ chính xác của nhắc hạn.

Không sử dụng setInterval trong frontend
để thay thế Cron Job.

==================================================
13. IN-APP NOTIFICATIONS
==================================================

Ngoài Web Push,
tạo hệ thống thông báo trong website.

Có biểu tượng chuông trên Header.

Hiển thị:
- Số thông báo chưa đọc.
- Danh sách thông báo.
- Thời gian nhận.
- Trạng thái đã đọc.

Loại thông báo:

task_assigned
deadline_reminder
task_updated
task_cancelled

Chức năng:
- Đánh dấu đã đọc.
- Đánh dấu tất cả đã đọc.
- Mở nhiệm vụ liên quan.

Thông báo phải được lưu vào database.

Web Push là kênh gửi bổ sung,
không phải nguồn dữ liệu duy nhất.

==================================================
14. CALENDAR VIEW
==================================================

Tạo trang:

/calendar

Hiển thị deadline của các nhiệm vụ
được giao cho người dùng.

Có chế độ:
- Month View.
- Week View.

Mỗi nhiệm vụ hiển thị màu theo trạng thái.

Chưa hoàn thành:
Blue

Sắp hết hạn:
Amber

Quá hạn:
Red

Đã hoàn thành:
Green

Nhấp vào nhiệm vụ trong lịch:
Mở chi tiết nhiệm vụ.

==================================================
15. ADMIN DASHBOARD
==================================================

Tạo trang:

/admin

Hiển thị:

1. Tổng số thành viên.
2. Thành viên đang hoạt động.
3. Tổng số nhiệm vụ.
4. Nhiệm vụ chưa hoàn thành.
5. Nhiệm vụ quá hạn.
6. Tỷ lệ hoàn thành toàn cộng đồng.

Có biểu đồ:

- Tỷ lệ hoàn thành theo tháng.
- Số nhiệm vụ theo trạng thái.
- Tiến độ từng nhóm.
- Top thành viên hoàn thành đúng hạn.

Sử dụng Recharts.

Không hiển thị dữ liệu giả khi database
không có dữ liệu.

==================================================
16. MEMBER MANAGEMENT
==================================================

Trang:

/admin/members

Hiển thị bảng thành viên.

Các cột:

- Avatar.
- Họ tên.
- Username.
- Email.
- Role.
- Status.
- Group.
- Join Date.
- Completion Rate.

Chức năng:

- Tìm kiếm.
- Lọc.
- Phân trang.
- Duyệt thành viên.
- Khóa tài khoản.
- Mở khóa.
- Thêm vào nhóm.
- Xóa khỏi nhóm.
- Xem lịch sử nhiệm vụ.

Không cho phép Admin vô tình
xóa hoặc vô hiệu hóa tài khoản admin cuối cùng.

==================================================
17. GROUP MANAGEMENT
==================================================

Trang:

/admin/groups

Admin có thể:

- Tạo nhóm.
- Đổi tên nhóm.
- Đặt Group Tag.
- Thêm thành viên.
- Xóa thành viên khỏi nhóm.
- Xem danh sách thành viên.
- Xem tiến độ nhóm.

Ví dụ:

Ban Truyền Thông
@ban_truyen_thong

Ban Kỹ Thuật
@ban_ky_thuat

Ban Nội Dung
@ban_noi_dung

Group Tag phải duy nhất.

==================================================
18. ATTENDANCE STATISTICS
==================================================

Tạo trang:

/admin/statistics

Thống kê chuyên cần theo tháng.

Với mỗi thành viên:

- Tổng nhiệm vụ được giao.
- Số nhiệm vụ hoàn thành.
- Số nhiệm vụ hoàn thành đúng hạn.
- Số nhiệm vụ quá hạn chưa hoàn thành.
- Completion Rate.
- On-time Completion Rate.

Công thức:

Completion Rate =
Completed Tasks / Assigned Tasks * 100

On-time Completion Rate =
Tasks Completed Before Deadline /
Assigned Tasks With Deadline Reached * 100

Phải định nghĩa rõ mẫu số và xử lý
trường hợp mẫu số bằng 0.

Không tính nhiệm vụ chưa đến hạn
là nhiệm vụ trễ hạn.

Cho phép:
- Lọc theo tháng.
- Lọc theo nhóm.
- Tìm thành viên.
- Xuất CSV.

==================================================
19. PIN AND ARCHIVE
==================================================

Admin có thể ghim nhiệm vụ.

Nhiệm vụ được ghim hiển thị
ưu tiên trên Feed.

Tạo cơ chế Archive.

Mặc định:
Nhiệm vụ quá hạn 30 ngày
có thể được chuyển sang Archive.

Không xóa dữ liệu hoàn thành.

Archive không làm mất:
- Assignments.
- Completion Records.
- Statistics.
- Notification Logs.

Admin có thể khôi phục nhiệm vụ.

==================================================
20. PWA
==================================================

Website phải có khả năng cài đặt
như ứng dụng trên điện thoại.

Tạo:

manifest.webmanifest
Service Worker
App Icons
Install Prompt

Hỗ trợ:
- Android Chrome.
- Desktop Chrome.
- Microsoft Edge.
- iOS Safari trong phạm vi hỗ trợ.

Hiển thị hướng dẫn riêng cho iPhone:

1. Mở website bằng Safari.
2. Chọn Share.
3. Chọn Add to Home Screen.
4. Mở ứng dụng từ màn hình chính.
5. Bật thông báo trong ứng dụng.

Không tuyên bố mọi trình duyệt
đều hỗ trợ Web Push giống nhau.

Nếu thiết bị không hỗ trợ Push API:
Hiển thị thông báo hướng dẫn phù hợp.

==================================================
21. DATABASE DESIGN
==================================================

Thiết kế PostgreSQL schema tối ưu.

Các bảng tối thiểu:

profiles
invite_codes
groups
group_members
tasks
task_assignments
task_links
task_attachments
push_subscriptions
notifications
notification_logs
audit_logs

Có thể bổ sung bảng nếu cần.

Yêu cầu:

- UUID Primary Keys.
- Foreign Keys.
- Unique Constraints.
- Check Constraints.
- Indexes.
- Timestamps.
- Cascade Rules hợp lý.
- Database migrations.

Đặc biệt:

task_assignments phải có unique constraint:

(task_id, user_id)

Để tránh trùng người được giao.

Thiết kế RLS policies đầy đủ.

Member chỉ được SELECT nhiệm vụ
nếu có assignment hợp lệ.

Admin được quản lý toàn bộ nhiệm vụ.

Các bảng nhạy cảm không được
truy cập trực tiếp trái phép.

Không dựa vào role do client gửi lên.

Không sử dụng service_role key
trong frontend.

==================================================
22. SECURITY
==================================================

Bắt buộc:

- Authentication.
- Authorization.
- Row Level Security.
- Server-side Validation.
- Input Sanitization.
- XSS Protection.
- CSRF Protection phù hợp với kiến trúc.
- Secure Cookies.
- Rate Limiting cho endpoint nhạy cảm.
- Safe File Upload.
- Environment Variables.
- Secret Management.
- Audit Logging.

Không hardcode:
- Supabase Service Role Key.
- VAPID Private Key.
- CRON_SECRET.
- Password.

Không đưa secret vào client bundle.

Không để lộ dữ liệu cá nhân của thành viên
qua API hoặc truy vấn không được cấp quyền.

==================================================
23. PERFORMANCE
==================================================

Tối ưu cho khoảng 100 thành viên.

Yêu cầu:

- Server-side Pagination.
- Database Indexes.
- Efficient Queries.
- Lazy Loading.
- Image Compression.
- Caching hợp lý.
- Tránh N+1 Queries.
- Không fetch toàn bộ dữ liệu không cần thiết.
- Không tạo polling liên tục gây tốn quota.

Sử dụng Supabase Realtime chỉ ở nơi thực sự cần.

Ưu tiên giải pháp tiết kiệm tài nguyên.

==================================================
24. PROJECT STRUCTURE
==================================================

Tổ chức source code rõ ràng.

Ví dụ:

src/
  app/
    (auth)/
    (dashboard)/
    admin/
    api/

  components/
    ui/
    layout/
    tasks/
    members/
    notifications/
    calendar/

  lib/
    supabase/
    auth/
    permissions/
    notifications/
    utils/

  hooks/
  types/
  validations/

supabase/
  migrations/

public/
  icons/
  sw.js
  manifest.webmanifest

Có thể điều chỉnh cấu trúc
nếu có phương án tốt hơn.

==================================================
25. REQUIRED PAGES
==================================================

Xây dựng đầy đủ:

/login
/register
/forgot-password
/reset-password

/dashboard
/tasks
/tasks/[id]
/calendar
/notifications
/profile
/settings

/admin
/admin/tasks
/admin/tasks/new
/admin/tasks/[id]/edit
/admin/members
/admin/groups
/admin/invites
/admin/statistics
/admin/settings

Tất cả các trang phải có:
- Loading State.
- Error State.
- Empty State.
- Responsive Layout.

==================================================
26. TESTING
==================================================

Tạo các bài kiểm thử quan trọng.

Authentication:
- Đăng nhập thành công.
- Đăng nhập thất bại.
- Tài khoản pending bị chặn.
- Tài khoản suspended bị chặn.

Authorization:
- Member không truy cập Admin.
- Member không xem nhiệm vụ không được giao.
- Member không sửa nhiệm vụ.
- Member không xem danh sách tiến độ chi tiết.

Tasks:
- Admin tạo nhiệm vụ.
- Tag nhiều thành viên.
- Tag nhóm.
- Tag @all.
- Không trùng assignment.

Completion:
- Tick hoàn thành.
- Hủy tick.
- Không được tick sau deadline.
- Tiến độ cập nhật chính xác.

Notifications:
- Gửi thông báo nhiệm vụ mới.
- Chỉ gửi đúng người được giao.
- Không gửi reminder cho người đã hoàn thành.
- Không gửi reminder trùng.

Security:
- Kiểm tra RLS.
- Kiểm tra truy cập trực tiếp API.
- Kiểm tra upload file không hợp lệ.

Ưu tiên Vitest và Playwright.

==================================================
27. DEPLOYMENT
==================================================

Chuẩn bị triển khai:

Frontend:
Vercel

Backend/Database:
Supabase

Tạo:

.env.example
README.md
DEPLOYMENT.md

Hướng dẫn cấu hình:

NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
NEXT_PUBLIC_VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY
VAPID_SUBJECT
CRON_SECRET

Nếu phiên bản SDK sử dụng tên biến
khác thì điều chỉnh cho đúng.

Hướng dẫn:
1. Tạo Supabase Project.
2. Chạy SQL Migrations.
3. Cấu hình Authentication.
4. Cấu hình Storage.
5. Cấu hình RLS.
6. Tạo VAPID Keys.
7. Thiết lập Cron.
8. Deploy Vercel.
9. Cấu hình Environment Variables.
10. Kiểm tra Web Push.

Không tự nhận rằng hệ thống đã được
deploy thành công nếu chưa thực sự deploy.

==================================================
28. DEVELOPMENT WORKFLOW
==================================================

Hãy triển khai theo thứ tự:

PHASE 1:
- Khởi tạo Next.js project.
- Cài dependencies.
- Thiết lập Tailwind và shadcn/ui.
- Xây dựng design system.
- Tạo layout responsive.

PHASE 2:
- Thiết kế database.
- Tạo migrations.
- Thiết lập Supabase.
- Thiết lập RLS.
- Xây dựng Authentication.

PHASE 3:
- Xây dựng Dashboard.
- Xây dựng Task CRUD.
- Xây dựng Tag System.
- Xây dựng Assignment System.

PHASE 4:
- Xây dựng Completion System.
- Xây dựng Progress Tracking.
- Xây dựng Admin Management.

PHASE 5:
- Xây dựng Web Push.
- Xây dựng In-app Notifications.
- Xây dựng Deadline Reminders.

PHASE 6:
- Xây dựng Calendar.
- Xây dựng Statistics.
- Xây dựng PWA.
- Xây dựng Archive.

PHASE 7:
- Kiểm thử.
- Sửa lỗi.
- Tối ưu hiệu năng.
- Chuẩn bị triển khai.

Sau mỗi phase:
- Kiểm tra TypeScript.
- Kiểm tra build.
- Kiểm tra lỗi.
- Sửa lỗi trước khi chuyển phase tiếp theo.

==================================================
29. IMPORTANT DEVELOPMENT RULES
==================================================

1. Không chỉ viết kế hoạch rồi dừng lại.

2. Phải thực sự tạo source code.

3. Không tạo các button không có chức năng.

4. Không tạo API giả.

5. Không sử dụng mock data cho nghiệp vụ chính
   sau khi database đã kết nối.

6. Không bỏ qua database migrations.

7. Không bỏ qua RLS.

8. Không bỏ qua validation.

9. Không hardcode credentials.

10. Không bỏ qua error handling.

11. Không tự ý thay đổi yêu cầu nghiệp vụ quan trọng.

12. Nếu thiếu credentials hoặc tài nguyên bên ngoài,
    hãy hoàn thiện phần code có thể thực hiện,
    tạo .env.example và hướng dẫn cấu hình.

13. Nếu một tính năng không thể hoạt động
    trên free tier, hãy nêu rõ giới hạn
    và đề xuất phương án thay thế thực tế.

14. Không báo tính năng hoàn thành
    nếu chưa được triển khai và kiểm thử.

15. Ưu tiên code sạch, dễ bảo trì,
    có thể mở rộng trong tương lai.

==================================================
30. FINAL DELIVERABLES
==================================================

Tôi cần nhận được:

1. Source code hoàn chỉnh.
2. Giao diện đẹp, responsive.
3. Database schema.
4. SQL migrations.
5. RLS policies.
6. Authentication hoạt động.
7. Task Management hoạt động.
8. Tag System hoạt động.
9. Completion System hoạt động.
10. Admin Dashboard.
11. Web Push Notification.
12. Deadline Reminder System.
13. Calendar View.
14. Statistics Dashboard.
15. PWA.
16. README.
17. Deployment Guide.
18. Environment Variables Example.
19. Automated Tests.

==================================================
31. START NOW
==================================================

Bắt đầu bằng cách:

1. Kiểm tra môi trường làm việc hiện tại.
2. Xác định phiên bản thư viện tương thích.
3. Thiết kế kiến trúc tổng thể.
4. Thiết kế database schema.
5. Tạo cấu trúc dự án.
6. Bắt đầu viết code ngay.

Hãy làm việc như một kỹ sư phần mềm
đang xây dựng sản phẩm để đưa vào sử dụng thật.

Không dừng lại ở bản prototype.

Không chỉ giải thích cách làm.

Hãy trực tiếp xây dựng ứng dụng.

Nếu gặp lỗi:
- Phân tích nguyên nhân.
- Sửa lỗi.
- Chạy lại kiểm thử.

Tiếp tục cho đến khi hoàn thiện
toàn bộ phần có thể thực hiện
trong môi trường hiện tại.

Giao tiếp và báo cáo tiến độ bằng tiếng Việt.