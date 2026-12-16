# KẾ HOẠCH XÂY DỰNG & KIỂM THỬ BOOKSTORE — CHI TIẾT THEO TỪNG BƯỚC

> Kế hoạch được tổ chức **theo bước (không theo thời gian)**. Mỗi bước gồm: mục tiêu → ngôn ngữ/công cụ → việc cần làm → **kiểm tra gì khi làm xong** → cổng qua bước (điều kiện được phép sang bước kế tiếp).
> Quy tắc: **chưa qua cổng của bước N thì không bắt đầu bước N+1.**

---

## PHẦN 0. TỔNG QUAN

### 0.1. Ngôn ngữ, framework & công cụ sử dụng

| Lớp | Ngôn ngữ / Công nghệ | Công cụ / Thư viện | Dùng để |
| :--- | :--- | :--- | :--- |
| Backend | **JavaScript (ES Modules, Node.js 20)** | `express@5`, `cors`, `body-parser`, `dotenv`, `nodemon` | Dựng REST API, nạp biến môi trường, hot-reload khi dev |
| Cơ sở dữ liệu | **SQL (MySQL 8, `utf8mb4`)** | `mysql2/promise` (connection pool), MySQL Workbench / DBeaver | Lưu dữ liệu, SQL Transaction, truy vấn tham số hóa `?` |
| Bảo mật | JavaScript | `bcrypt` (băm mật khẩu), `jsonwebtoken` (JWT), middleware tự viết | Xác thực, phân quyền RBAC, chống IDOR |
| Upload ảnh | JavaScript | `multer`, `multer-storage-cloudinary`, `cloudinary` | Lưu ảnh bìa sách lên Cloudinary |
| Đăng nhập Google | JavaScript (client) | Firebase Auth (`public/firebase-auth.js`) | Đăng nhập bằng Google |
| Frontend | **HTML5, CSS3, JavaScript thuần (Vanilla JS)** | `fetch` API, `localStorage`, Chrome DevTools | Giao diện Client & Admin, gọi API |
| Kiểm thử tự động | JavaScript | `node:test` + `node:assert/strict` (chạy bằng `node --test`), `fetch` gốc của Node | Static check, Unit test, Integration test |
| Kiểm thử API | JSON/JavaScript | **Postman** (thủ công), **Newman 6.2.1** (CLI tự động) | Chạy collection và assertion |
| Đóng gói | Dockerfile, YAML | **Docker**, **Docker Compose** | Chạy đồng nhất mọi máy |
| CI/CD | YAML | **GitHub Actions**, GHCR (`ghcr.io`), **Railway CLI** | Test tự động, build image, deploy |
| Quản lý mã nguồn | — | **Git**, GitHub (PR), **Jira** (mã `BS-xx`) | Commit `type: [BS-xx] mô tả`, review |
| Review / lint | — | `node --check`, CodeRabbit (tuỳ chọn) | Kiểm tra cú pháp, review mã |

### 0.2. Kiến trúc phân lớp (mọi tính năng Backend đều theo)
`Router` → `Middleware (verifyToken / requireAdmin / requireOwnerOrAdmin / multer)` → `Controller` → `Service` → `Model` → `MySQL`

### 0.3. Ba loại kiểm tra bắt buộc cho MỌI tính năng
| Loại | Nội dung | Mã lỗi điển hình |
| :--- | :--- | :--- |
| **Positive** | Dữ liệu đúng, đúng quyền → kết quả đúng | `200` / `201` |
| **Negative** | Thiếu trường, sai kiểu, ID không tồn tại, vượt tồn kho, giá trị biên | `400` / `404` |
| **Security** | Thiếu token, token giả/hết hạn, User gọi API Admin, truy cập dữ liệu người khác (IDOR) | `401` / `403` |

### 0.4. Lệnh kiểm tra chuẩn (dùng ở nhiều bước)

| Mục đích | Lệnh (chạy trong `Backend/`) |
| :--- | :--- |
| Kiểm tra cú pháp toàn bộ `src` | `Get-ChildItem src -Recurse -Filter *.js \| Where-Object { $_.FullName -notmatch 'public' } \| ForEach-Object { node --check $_.FullName }` (CI Linux: `find src -name "*.js" -not -path "*/public/*" -exec node --check {} +`) |
| Chạy toàn bộ test tự động | `npm test` (= `node --test tests/*.test.js`) |
| Chạy 1 file test | `node --test tests/02-auth-and-domain-unit.test.js` |
| Chạy Postman bằng CLI | `npm run test:postman` |
| Khởi động DB + App bằng Docker | `docker compose up -d --build` |
| Xem log container | `docker compose logs -f app` |

### 0.5. Ma trận phân quyền API (căn cứ kiểm tra bảo mật ở mọi bước)

| Nhóm API | Guest | User (chủ sở hữu) | User (người khác) | Admin |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/sach`, `/api/sach/:id`, `/related/:id`, `GET /api/danhmuc`, `/api/tacgia`, `/api/nxb`, `/api/loaisach`, `GET /api/binhluan/:MaSach`, `GET /api/orders/best-sellers` | ✅ 200 | ✅ | ✅ | ✅ |
| `POST/PUT/DELETE` danh mục, tác giả, NXB, loại sách, sách; `PUT /api/sach/:id/nhap-hang`; `/api/sach/thong-ke/*`; `GET /api/orders`; `PUT /api/orders/:id/status`; `/api/binhluan/admin/*` | ❌ 401 | ❌ 403 | ❌ 403 | ✅ |
| `/api/cart/*` | ❌ 401 | ✅ (MaKH lấy từ token) | — | ✅ |
| `POST /api/orders/create`, `GET /api/orders/customer/:maKH` | ❌ 401 | ✅ | ❌ 403 | ✅ |
| `GET /api/orders/:id`, `PUT /api/orders/:id/cancel` | ❌ 401 | ✅ | ❌ 403 | ✅ |
| `POST /api/binhluan/add` | ❌ 401 | ✅ | — | ✅ |

---

## PHẦN 1. NỀN TẢNG HỆ THỐNG

### BƯỚC 1 — Khởi tạo dự án Backend & quy chuẩn làm việc
- **Mục tiêu:** Có server Express 5 chạy được, cấu trúc thư mục phân lớp rõ ràng, quy ước Git/Jira thống nhất.
- **Ngôn ngữ / Công cụ:** JavaScript ESM, Node.js 20, npm, Git, Jira.
- **Việc cần làm:**
  1. `npm init`, đặt `"type": "module"`, cài `express`, `cors`, `body-parser`, `dotenv`, `mysql2`; dev: `nodemon`.
  2. Tạo cấu trúc: `src/config`, `controller`, `middleware`, `modules`, `router`, `services`, `public`, `tests`, `database`, `postman`.
  3. Viết `src/index.js`: `express.json()`, `express.urlencoded`, `cors()`, `express.static("public")`, route `/`; **`export default app`** và **không gọi `app.listen` khi `NODE_ENV=test`**.
  4. Tạo `.env.example` (PORT, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, ACCESS_TOKEN_SECRET, JWT_SECRET, CLOUDINARY_*), `.gitignore` (loại `.env`, `node_modules`).
  5. Thống nhất commit: `<type>: [BS-xx] mô tả` (type: feat/fix/test/docs/chore/refactor/style).
- **Kiểm tra khi xong:**

| # | Kiểm tra | Cách làm | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 1.1 | Server khởi động | `npm run dev` rồi mở `http://localhost:5001/` | HTTP `200`, hiện trang chủ |
| 1.2 | Cú pháp | `node --check src/index.js` | Không lỗi |
| 1.3 | Không lộ bí mật | `git status` / `git check-ignore .env` | `.env` bị ignore |
| 1.4 | Import app khi test | `NODE_ENV=test node -e "import('./src/index.js')"` | Không mở cổng, process thoát bình thường |
- **Cổng qua bước:** 1.1–1.4 đạt.

### BƯỚC 2 — Thiết kế CSDL MySQL & dữ liệu mẫu
- **Mục tiêu:** Lược đồ 12 bảng chuẩn hóa chạy được trên Windows lẫn Linux/Docker.
- **Ngôn ngữ / Công cụ:** SQL (MySQL 8), MySQL Workbench/DBeaver, `database/erd.png`.
- **Việc cần làm:**
  1. `schema_clean.sql` — 12 bảng, **tên bảng chữ thường**, `utf8mb4_unicode_ci`: `user`, `khachhang`, `tacgia`, `nhaxuatban`, `loaisach`, `danhmuc` (có `ParentID` tự tham chiếu), `sach` (`GiaBan`, `SoLuongTon`, `PhanTramGiamGia`, `GiaSale`, `IsSale`, `IsActive`), `giohang`, `chitietgiohang`, `donhang`, `chitietdonhang`, `binhluan` (`TrangThai` mặc định `pending`).
  2. Khóa ngoại + `ON DELETE` hợp lý; `UNIQUE` cho `Username`.
  3. `full_seed_data.sql` — danh mục cha/con, tác giả, NXB, ≥ 30 sách, tài khoản mẫu `admin`, `khachhang1`, `khachhang2` (mật khẩu **đã băm bcrypt**), vài đơn hàng mẫu.
- **Kiểm tra khi xong:**

| # | Kiểm tra | Cách làm | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 2.1 | Import schema trên DB trống | `mysql -u root < database/schema_clean.sql` | Không lỗi khóa ngoại |
| 2.2 | Import seed | `mysql -u root bookstore < database/full_seed_data.sql` | Không lỗi, tiếng Việt có dấu hiển thị đúng |
| 2.3 | Đủ 12 bảng | `SHOW TABLES;` | Đủ 12 bảng, toàn chữ thường |
| 2.4 | Mật khẩu là hash | `SELECT Username, PassWord FROM user;` | Mọi `PassWord` bắt đầu `$2b$`/`$2y$` |
| 2.5 | Test tĩnh | `node --test tests/01-codebase-integrity.test.js` | Pass test 2 (SQL chữ thường) và 4 (đủ bảng cốt lõi) |
- **Cổng qua bước:** 2.1–2.5 đạt.

### BƯỚC 3 — Kết nối DB, tự khởi tạo schema & chuẩn response API
- **Ngôn ngữ / Công cụ:** JavaScript, `mysql2/promise`.
- **Việc cần làm:**
  1. `config/db.js`: `getPool()` (connection pool) và `closePool()` (dùng cho test).
  2. `config/ensureDb.js`: kiểm tra/khởi động MySQL, tạo DB + nạp schema nếu chưa có; **bỏ qua khi `NODE_ENV=test`**.
  3. Chuẩn response: `{ status: "OK" | "ERR", message, data }`; middleware bắt lỗi tập trung, không trả stack trace ra client.
- **Kiểm tra khi xong:**

| # | Kiểm tra | Cách làm | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 3.1 | Kết nối pool | Gọi `GET /api/sach` | `200`, có dữ liệu |
| 3.2 | DB lỗi | Sai `DB_PASSWORD` rồi gọi API | Trả lỗi `500` dạng JSON gọn, không lộ thông tin nhạy cảm |
| 3.3 | Không rò kết nối | Gọi API 100 lần liên tiếp (vòng lặp PowerShell) | Server không treo, không lỗi `Too many connections` |
- **Cổng qua bước:** 3.1–3.3 đạt.

### BƯỚC 4 — Khung giao diện chung (Client & Admin)
- **Ngôn ngữ / Công cụ:** HTML5, CSS3 (Flexbox/Grid, media query), JavaScript thuần, Chrome DevTools (Device Toolbar).
- **Việc cần làm:**
  1. Component dùng chung: `components/header.html`, `footer.html`, `banner.html`, `sidebar*.html`; nạp bằng `fetch` + chèn DOM.
  2. Header: logo, ô tìm kiếm, menu danh mục, icon giỏ hàng, khu vực tài khoản. Trang chủ `index.html`, `style.css`.
  3. Khung Admin: `categories/admin/dashboard.html` + sidebar/header admin.
  4. Responsive: hamburger menu ≤ 480px; không tràn ngang ở 375/768/1366px.
  5. **Chỉ dùng đường dẫn API tương đối** `/api/...` (cấm `localhost:5001`).
- **Kiểm tra khi xong:**

| # | Kiểm tra | Cách làm | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 4.1 | Hiển thị 3 kích thước | DevTools: 375 / 768 / 1366 px | Không vỡ layout, không cuộn ngang |
| 4.2 | Console/Network | DevTools → Console, Network | Không lỗi đỏ, không `404/500` |
| 4.3 | Không hardcode host | `node --test tests/01-codebase-integrity.test.js` | Test 3 pass |
| 4.4 | Import đúng hoa/thường | cùng file test | Test 1 pass |
- **Cổng qua bước:** 4.1–4.4 đạt.

---

## PHẦN 2. XÁC THỰC & PHÂN QUYỀN

### BƯỚC 5 — Đăng ký tài khoản
- **Endpoint:** `POST /api/user/signup` · UI: `components/register.html`
- **Ngôn ngữ / Công cụ:** JavaScript, `bcrypt` (10 salt rounds), Postman.
- **Việc cần làm:**
  1. Validate `Username`, `PassWord` (bắt buộc, độ dài tối thiểu); kiểm tra trùng `Username`.
  2. Băm mật khẩu bằng `bcrypt.hash`.
  3. Insert `user` với **`VaiTro` cố định `User`** (bỏ qua giá trị client gửi) và tạo bản ghi `khachhang` tương ứng (trong cùng transaction).
  4. Form đăng ký Frontend: kiểm tra mật khẩu xác nhận, hiển thị lỗi từ server.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 5.1 | Positive | Đăng ký `demo_user01` | `200`, `status: "OK"`, có bản ghi ở `user` **và** `khachhang` |
| 5.2 | Negative | Đăng ký trùng `Username` | Từ chối, không tạo bản ghi thứ 2 |
| 5.3 | Negative | Thiếu `Username` hoặc `PassWord` | Từ chối, thông báo rõ |
| 5.4 | Security | Gửi kèm `"VaiTro": "Admin"` | Tài khoản vẫn là `User` |
| 5.5 | Security | `SELECT PassWord FROM user` | Là hash bcrypt, không phải văn bản thuần |
| 5.6 | UI | Nhập xác nhận mật khẩu không khớp | Hiện thông báo lỗi, không gọi API |
| 5.7 | Tự động | `npm test` — Integration 1 | Pass |
- **Cổng qua bước:** 5.1–5.7 đạt.

### BƯỚC 6 — Đăng nhập, cấp JWT, đăng xuất, đổi mật khẩu, đăng nhập Google
- **Endpoint:** `POST /api/user/login`, `logout`, `change-password`, `google-login` · UI: `components/login.html`, `firebase-auth.js`
- **Ngôn ngữ / Công cụ:** JavaScript, `bcrypt.compare`, `jsonwebtoken`, `localStorage`, Firebase Auth.
- **Việc cần làm:**
  1. So khớp mật khẩu; **chuẩn hóa hash `$2y$` → `$2a$`** trước `compare` (tương thích hash từ PHP/seed).
  2. Ký JWT bằng `ACCESS_TOKEN_SECRET` với payload `{ id, isAdmin, MaKH }` và `expiresIn`; **không** đưa mật khẩu vào payload/response.
  3. Frontend: lưu `access_token` + thông tin user vào `localStorage`, tự đính kèm `Authorization: Bearer <token>`, cập nhật Header sau đăng nhập/đăng xuất.
  4. Đổi mật khẩu: yêu cầu mật khẩu cũ đúng, băm mật khẩu mới.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 6.1 | Positive | Đăng nhập `admin` / `khachhang1` | `200`, có `access_token`; giải mã JWT thấy đúng `isAdmin`, `MaKH` |
| 6.2 | Negative | Sai mật khẩu / sai tài khoản | `status: "ERR"`, **không** cấp token |
| 6.3 | Security | Response chứa `PassWord`? | Không |
| 6.4 | Compat | Hash `$2b$` và `$2y$` | Cả hai đều đăng nhập được (Unit test `Bcrypt Compatibility`) |
| 6.5 | UI | F5 sau đăng nhập | Vẫn giữ trạng thái đăng nhập |
| 6.6 | UI | Bấm Đăng xuất | `localStorage` sạch token, Header về trạng thái khách |
| 6.7 | Negative | Đổi mật khẩu với mật khẩu cũ sai | Từ chối |
| 6.8 | Tự động | `node --test tests/02-auth-and-domain-unit.test.js` + Integration 1 | Pass |
- **Cổng qua bước:** 6.1–6.8 đạt.

### BƯỚC 7 — Middleware phân quyền (RBAC) & chống IDOR
- **File:** `src/middleware/authMiddleware.js`, `public/js/admin-guard.js`
- **Ngôn ngữ / Công cụ:** JavaScript, `jsonwebtoken`, `node:test` (dùng mock `req/res`).
- **Việc cần làm:**
  1. `verifyToken`: hỗ trợ `Bearer <token>` và `<token>`; thiếu → `401`; sai/hết hạn → `403`; hợp lệ → gắn `req.user`, `req.userRole`.
  2. `requireAdmin`: chỉ `req.user.isAdmin === true`, ngược lại `403`.
  3. `requireOwnerOrAdmin`: thiếu `req.user` → `401`; Admin qua; so khớp `MaKH` từ `params.maKH`, `params.id`, `body.MaKH`, `query.maKH`, `query.MaKH`; khác chủ hoặc thiếu mục tiêu → `403`.
  4. `admin-guard.js`: chặn mở `/admin/*` nếu không phải Admin.
  5. Gắn middleware vào **tất cả** route theo ma trận ở mục 0.5.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 7.1 | Security | Không có `Authorization` | `401` + `Bạn chưa đăng nhập (Thiếu Token)` |
| 7.2 | Security | Token giả / hết hạn (`expiresIn: -10`) | `403` + `Token hết hạn hoặc không hợp lệ` |
| 7.3 | Positive | Token không có tiền tố `Bearer ` | Vẫn xác thực thành công |
| 7.4 | Security | User gọi `POST /api/sach` | `403` + `Không có quyền Admin` |
| 7.5 | Security | User gọi `GET /api/orders` | `403` |
| 7.6 | Security | User A gọi `GET /api/orders/customer/{MaKH của B}` | `403` (IDOR) |
| 7.7 | Positive | Admin gọi mọi API quản trị | Qua |
| 7.8 | UI | User mở thẳng `/admin/dashboard.html` | Bị chuyển hướng/chặn |
| 7.9 | Tự động | `requireOwnerOrAdmin` đủ 5 nguồn `MaKH` + 401 + 403 + Admin | Unit test pass |
- **Cổng qua bước:** 7.1–7.9 đạt; rà lại **từng route** theo bảng 0.5, không còn route nhạy cảm nào thiếu middleware.

### BƯỚC 8 — Hồ sơ khách hàng (Profile)
- **Endpoint:** `/api/khachhang` (`GET /:id`, `PUT /:id` → `requireOwnerOrAdmin`; `GET /`, `POST /`, `DELETE /:id` → `requireAdmin`) · UI: `pages/profile.html`
- **Ngôn ngữ / Công cụ:** JavaScript, Postman, Chrome DevTools.
- **Việc cần làm:** API đọc/cập nhật họ tên, SĐT, địa chỉ; trang Profile hiển thị thông tin, form sửa (validate SĐT đủ 10 chữ số), khu vực lịch sử đơn hàng.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 8.1 | Positive | User sửa hồ sơ của chính mình, F5 | Dữ liệu giữ nguyên |
| 8.2 | Security | User sửa hồ sơ `MaKH` khác | `403` |
| 8.3 | Negative | SĐT 9 chữ số hoặc có chữ cái | Form chặn, hiện lỗi |
| 8.4 | Security | User gọi `GET /api/khachhang` (danh sách) | `403` |
- **Cổng qua bước:** 8.1–8.4 đạt.

---

## PHẦN 3. DANH MỤC, KHO SÁCH & TÌM KIẾM

### BƯỚC 9 — CRUD Danh mục, Loại sách, Tác giả, Nhà xuất bản
- **Endpoint:** `/api/danhmuc` (đa cấp `ParentID`), `/api/loaisach`, `/api/tacgia`, `/api/nxb` · UI Admin: `quan_li_danh_muc.html`, `quan_li_loai_sach.html`, `quan_li_tac_gia.html`, `quan_li_nxb.html`
- **Ngôn ngữ / Công cụ:** JavaScript, SQL, Postman, Chrome DevTools.
- **Việc cần làm:**
  1. `GET` công khai; `POST/PUT/DELETE` gắn `verifyToken + requireAdmin`.
  2. Validate: `TenDanhMuc` bắt buộc (`400` nếu thiếu); `POST` thành công trả `201`.
  3. Xử lý ràng buộc khóa ngoại khi xóa mục đang được sách/danh mục con tham chiếu → thông báo lỗi rõ ràng.
  4. Giao diện bảng + form thêm/sửa/xóa, xác nhận trước khi xóa.
- **Kiểm tra khi xong (lặp cho cả 4 nhóm):**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 9.1 | Positive | Admin thêm → `GET` danh sách | `201`; bản ghi mới xuất hiện |
| 9.2 | Positive | Admin sửa, xóa mục không được tham chiếu | `200`, DB cập nhật đúng |
| 9.3 | Negative | `POST` thiếu tên | `400` + `Vui lòng nhập tên danh mục` |
| 9.4 | Negative | `GET /:id` không tồn tại | `404` |
| 9.5 | Negative | Xóa mục đang có sách/danh mục con | Lỗi rõ ràng, dữ liệu **không** hỏng |
| 9.6 | Security | Guest `POST` | `401` |
| 9.7 | Security | User `POST/PUT/DELETE` | `403` |
| 9.8 | Tự động | Integration 7 | Pass |
- **Cổng qua bước:** 9.1–9.8 đạt cho cả 4 nhóm.

### BƯỚC 10 — Hiển thị sách, chi tiết sách & tính giá khuyến mãi
- **Endpoint:** `GET /api/sach`, `GET /api/sach/:id`, `GET /api/sach/related/:id` · UI: `pages/*/*.html`, `detail-book.html`
- **Ngôn ngữ / Công cụ:** JavaScript, SQL (LEFT JOIN `tacgia`, `nhaxuatban`, `loaisach`, `danhmuc`), Postman.
- **Việc cần làm:**
  1. Truy vấn JOIN trả thêm `TenTG`, `TenNXB`, `TenLoaiSach`, `TenDanhMuc`.
  2. **Đặt route tĩnh (`/related/:id`, `/thong-ke/*`) trước `/:id`** để không bị nuốt route.
  3. Công thức: `GiaSale = GiaBan × (1 − PhanTramGiamGia/100)` (hàm `Sach.tinhGiaSale`; chấp nhận giá trị dạng chuỗi số; `null` → `0`).
  4. UI lưới sản phẩm; trang chi tiết: giá gốc gạch ngang, giá sale, tồn kho, sách liên quan; hết hàng → vô hiệu hóa nút "Thêm vào giỏ".
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 10.1 | Positive | `GET /api/sach` không token | `200`, có `TenSach`, `TenTG`, `TenNXB` |
| 10.2 | Unit | `tinhGiaSale`: `0%`, `15%`, `25%`, `100%`, chuỗi `"200000"/"10"`, `null`, `{}` | `100000`, `170000`, `90000`, `0`, `180000`, `0`, `0` |
| 10.3 | Negative | `GET /api/sach/999999` | `404`/thông báo thân thiện, UI không trắng trang |
| 10.4 | UI | Sách `SoLuongTon = 0` | Nút "Thêm vào giỏ" bị khóa |
| 10.5 | Route | `GET /api/sach/related/1` | Trả danh sách (không bị coi là `:id`) |
| 10.6 | Tự động | `node --test tests/02-auth-and-domain-unit.test.js` | Pass |
- **Cổng qua bước:** 10.1–10.6 đạt.

### BƯỚC 11 — Quản lý kho sách (CRUD, upload Cloudinary, nhập kho)
- **Endpoint:** `POST /api/sach`, `PUT /api/sach/:id`, `DELETE /api/sach/:id`, `PUT /api/sach/:id/nhap-hang` · UI: `quan_li_sach.html`
- **Ngôn ngữ / Công cụ:** JavaScript, `multer`, `multer-storage-cloudinary`, Cloudinary, Postman (form-data).
- **Việc cần làm:**
  1. `CloudinaryStorage` (folder `bookstore_anh_bia`, định dạng `jpg/png/jpeg/webp`), giới hạn dung lượng.
  2. Validate nghiệp vụ: `GiaBan > 0`, `SoLuongTon ≥ 0`, `0 ≤ PhanTramGiamGia ≤ 100`.
  3. Xóa mềm (`IsActive = 0`), fallback xóa cứng nếu cột không tồn tại.
  4. Nhập kho: `SoLuongTon = SoLuongTon + soLuong`, `soLuong` phải là số nguyên dương.
  5. UI Admin: bảng + tìm kiếm, form thêm/sửa, **preview ảnh trước khi upload**, nút nhập kho nhanh.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 11.1 | Positive | Admin thêm sách (giá 200000, giảm 20%, tồn 10) | `200/201`, `GiaSale = 160000` |
| 11.2 | Positive | Upload ảnh `.jpg/.png/.webp` | `AnhBia` là URL Cloudinary mở được |
| 11.3 | Positive | Sửa sách không chọn ảnh mới | Giữ nguyên ảnh cũ |
| 11.4 | Negative | Upload `.exe` / `.pdf` | Bị từ chối |
| 11.5 | Negative | `GiaBan = -1`, `PhanTramGiamGia = 120` | `400` |
| 11.6 | Positive | Nhập kho +5 (10 → 15) | `SoLuongTon = 15` |
| 11.7 | Negative | Nhập kho `-3` hoặc `"abc"` | `400`, tồn kho không đổi |
| 11.8 | Security | User/Guest gọi các API này | `403` / `401` |
| 11.9 | Tự động | Integration 2 | Pass |
- **Cổng qua bước:** 11.1–11.9 đạt.

### BƯỚC 12 — Tìm kiếm & bộ lọc sách
- **Endpoint/UI:** tìm theo tên sách/tác giả, lọc danh mục + khoảng giá + sắp xếp + phân trang · gợi ý trực tiếp ở Header · `pages/search.html`
- **Ngôn ngữ / Công cụ:** JavaScript, SQL (`LIKE ?` tham số hóa, collation `utf8mb4_unicode_ci`), Postman.
- **Việc cần làm:** API tìm kiếm/lọc/phân trang; dropdown gợi ý (debounce ~300ms, đóng khi click ra ngoài); Empty State khi không có kết quả.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 12.1 | Positive | Từ khóa có dấu (`"Lập trình"`) | Có kết quả đúng |
| 12.2 | Positive | Từ khóa không dấu / sai hoa-thường | Kết quả tương ứng |
| 12.3 | Negative | Từ khóa không khớp | Hiện Empty State |
| 12.4 | Security | Từ khóa `' OR 1=1 --` | Không lỗi SQL, không trả toàn bộ dữ liệu (đã dùng `?`) |
| 12.5 | Positive | Lọc giá + danh mục + phân trang | Số lượng/tổng trang đúng |
| 12.6 | UI | Click ra ngoài dropdown gợi ý | Tự đóng |
- **Cổng qua bước:** 12.1–12.6 đạt.

---

## PHẦN 4. NGHIỆP VỤ BÁN HÀNG

### BƯỚC 13 — Giỏ hàng
- **Endpoint:** `GET /api/cart/:MaKH`, `POST /api/cart/add`, `/update`, `/remove` · UI: `pages/cart.html`, `cart-logic.js`
- **Ngôn ngữ / Công cụ:** JavaScript, SQL, Postman, DevTools.
- **Việc cần làm:**
  1. Mọi route dùng `verifyToken`; **luôn lấy `MaKH` từ `req.user.MaKH`**, bỏ qua `:MaKH` trên URL.
  2. Thêm trùng sách → cộng dồn; `SoLuong ≤ 0` ở `update` → xóa dòng.
  3. `ThanhTien`, `tongTien` ép `Number`, tính theo `GiaSale`.
  4. Cập nhật số lượng trên icon giỏ ở Header; chưa đăng nhập → Toast yêu cầu đăng nhập.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 13.1 | Positive | Thêm cùng 1 sách 2 lần | 1 dòng, số lượng cộng dồn |
| 13.2 | Positive | Giá 200.000đ, giảm 20%, SL 3 | `tongTien = 480000` (kiểu số, không phải chuỗi/`NaN`) |
| 13.3 | Positive | `update` về `0` | Dòng bị xóa |
| 13.4 | Negative | `add` thiếu `MaSach` | `400` |
| 13.5 | Security | Thiếu token | `401` |
| 13.6 | Security | Token `MaKH=1` gọi `GET /api/cart/2` | Chỉ nhận giỏ của `MaKH=1` |
| 13.7 | UI | Chưa đăng nhập bấm "Thêm vào giỏ" | Toast yêu cầu đăng nhập, không lỗi Console |
| 13.8 | Tự động | Unit `addToCart` (401/400) + Integration 3 | Pass |
- **Cổng qua bước:** 13.1–13.8 đạt.

### BƯỚC 14 — Đặt hàng (COD) bằng SQL Transaction
- **Endpoint:** `POST /api/orders/create` · UI: `pages/checkout.html`, `checkout-logic.js`
- **Ngôn ngữ / Công cụ:** JavaScript, SQL (`BEGIN/COMMIT/ROLLBACK`, `SELECT … FOR UPDATE`), `mysql2` connection, Postman.
- **Việc cần làm:**
  1. `verifyToken + requireOwnerOrAdmin`; validate `MaKH`, `TenNguoiNhan`, `SDT`, `DiaChiGiaoHang` (thiếu → `400`).
  2. `beginTransaction` → đọc giỏ (giỏ trống → `400` `Giỏ hàng trống, không thể thanh toán!`) → khóa dòng sách, kiểm tra tồn kho; thiếu → `rollback`.
  3. **Tính tiền từ giá trong DB**, bỏ qua giá/tổng tiền client gửi.
  4. Tạo `donhang` (`Chờ xác nhận`), `chitietdonhang`, trừ `SoLuongTon`, xóa giỏ → `commit`; `catch` → `rollback`; `finally` → `release()`.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 14.1 | Positive | Đặt 3 cuốn (tồn 15, giá sale 160000) | `200`, `total = 480000`, tồn còn `12`, giỏ trống |
| 14.2 | Negative | Đặt 20 cuốn khi tồn 15 | Lỗi; tồn vẫn `15`; **không** có đơn mới |
| 14.3 | Negative | Đơn 2 sách, 1 sách thiếu kho | Rollback toàn bộ: sách còn lại **không** bị trừ, giỏ giữ nguyên |
| 14.4 | Negative | Thiếu `SDT` / `DiaChiGiaoHang` | `400` `status: "ERROR"` |
| 14.5 | Negative | Giỏ trống | `400` |
| 14.6 | Security | Body gửi `total: 1` giả mạo | Server bỏ qua, tính theo DB |
| 14.7 | Security | User A tạo đơn với `MaKH` của B | `403` |
| 14.8 | Tải | 2 request đặt cùng lúc cuốn cuối cùng | Chỉ 1 thành công, tồn không âm |
| 14.9 | Tự động | Unit `createOrder` (400) + Integration 4 | Pass |
- **Cổng qua bước:** 14.1–14.9 đạt.

### BƯỚC 15 — Quản lý đơn hàng: lịch sử, trạng thái, hủy đơn hoàn kho
- **Endpoint:** `GET /api/orders/customer/:maKH`, `GET /api/orders/:id`, `PUT /api/orders/:id/cancel`, `PUT /api/orders/:id/status`, `GET /api/orders`, `GET /api/orders/best-sellers`, `DELETE /api/orders/:id/items/:bookId` · UI: `quan_li_don_hang.html`, lịch sử đơn ở `profile.html`
- **Ngôn ngữ / Công cụ:** JavaScript, SQL Transaction, Postman.
- **Việc cần làm:**
  1. Hủy đơn: chủ đơn hoặc Admin; chỉ khi `Chờ xác nhận`/`Đang xử lý`; hoàn `SoLuongTon` trong transaction; chặn hủy lần 2 và chặn hủy đơn `Đã giao`.
  2. Đổi trạng thái (Admin): `Chờ xác nhận → Đang xử lý → Đang giao → Đã giao / Đã hủy`; đơn `Đã hủy` không đổi được; `Đã hủy` kích hoạt hoàn kho.
  3. Kiểm tra quyền sở hữu ở `getOrderDetails` và `cancelOrder` (so `order.info.MaKH` với `req.user.MaKH`).
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 15.1 | Positive | Chủ đơn hủy đơn 3 cuốn (kho 12) | `200`, kho `15` |
| 15.2 | Negative | Hủy lần 2 | `400`, kho **không** cộng thêm |
| 15.3 | Negative | Hủy đơn `Đã giao` | Từ chối, kho giữ nguyên |
| 15.4 | Negative | Admin đổi trạng thái đơn đã hủy / trạng thái lạ | `400` |
| 15.5 | Security | User B hủy đơn của A | `403` |
| 15.6 | Security | User B xem chi tiết đơn/lịch sử của A | `403` |
| 15.7 | Security | User tự đổi trạng thái đơn | `403` |
| 15.8 | Positive | Chủ đơn xem lịch sử + chi tiết | `200`, đúng số đơn |
| 15.9 | Tự động | Integration 5 + 8 | Pass |
- **Cổng qua bước:** 15.1–15.9 đạt.

---

## PHẦN 5. TƯƠNG TÁC & THỐNG KÊ

### BƯỚC 16 — Bình luận có kiểm duyệt
- **Endpoint:** `POST /api/binhluan/add`, `GET /api/binhluan/:MaSach`, `GET /api/binhluan/admin/all`, `PUT /api/binhluan/admin/status/:id`, `DELETE /api/binhluan/admin/delete/:id` · UI: `comment.js`, `quan_li_binh_luan.html`
- **Ngôn ngữ / Công cụ:** JavaScript, SQL, Postman, DevTools.
- **Việc cần làm:** bình luận mới mặc định `pending`; API công khai chỉ trả `approved`; Admin duyệt/xóa; **escape HTML** khi render để chống XSS.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 16.1 | Positive | User gửi bình luận | `200`, DB `TrangThai = 'pending'` |
| 16.2 | Positive | Trước khi duyệt gọi API công khai | Chưa thấy bình luận |
| 16.3 | Security | User tự duyệt | `403` |
| 16.4 | Positive | Admin duyệt `approved` → gọi lại API công khai | Hiện đúng nội dung |
| 16.5 | Security | Gửi nội dung `<script>alert(1)</script>` | Hiển thị dạng chữ, **không** chạy script |
| 16.6 | Security | Guest gửi bình luận | `401` |
| 16.7 | Tự động | Integration 6 | Pass |
- **Cổng qua bước:** 16.1–16.7 đạt.

### BƯỚC 17 — Dashboard thống kê quản trị
- **Endpoint:** `GET /api/sach/thong-ke/sap-het-hang`, `GET /api/sach/thong-ke/bieu-do` (`requireAdmin`) · UI: `dashboard.html`
- **Ngôn ngữ / Công cụ:** JavaScript, SQL (`SUM`, `GROUP BY`), biểu đồ trên Frontend (thư viện chart hoặc canvas), MySQL client để đối chiếu.
- **Việc cần làm:** doanh thu **chỉ tính đơn `Đã giao`**; danh sách sách tồn `< 10`; xử lý chưa có dữ liệu không lỗi UI.
- **Kiểm tra khi xong:**

| # | Loại | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 17.1 | Positive | So API với `SELECT SUM(...) FROM donhang WHERE TrangThai='Đã giao'` | Khớp 100% |
| 17.2 | Negative | Đơn `Chờ xác nhận` / `Đã hủy` | Không cộng vào doanh thu |
| 17.3 | Positive | Sách tồn `< 10` | Có trong danh sách sắp hết hàng |
| 17.4 | Security | User gọi API thống kê | `403` |
| 17.5 | UI | DB chưa có đơn nào | Dashboard hiển thị trống, không lỗi Console |
| 17.6 | Tự động | Integration 5 (doanh thu = 320000) | Pass |
- **Cổng qua bước:** 17.1–17.6 đạt.

---

## PHẦN 6. KIỂM THỬ TỰ ĐỘNG, ĐÓNG GÓI & TRIỂN KHAI

### BƯỚC 18 — Hoàn thiện bộ kiểm thử tự động
- **Ngôn ngữ / Công cụ:** JavaScript, `node:test`, `node:assert/strict`, `mysql2`, Postman, Newman.
- **Cấu phần:**

| File | Loại | Nội dung |
| :--- | :--- | :--- |
| `tests/01-codebase-integrity.test.js` | Static | Import đúng hoa/thường, SQL tên bảng chữ thường, không hardcode `localhost:5001`, schema đủ bảng |
| `tests/02-auth-and-domain-unit.test.js` | Unit (không cần DB) | `verifyToken`, `requireAdmin`, `requireOwnerOrAdmin`, `tinhGiaSale`, bcrypt `$2b$/$2y$`, validate `CartController`/`OrderController` |
| `tests/03-database-and-api-integration.test.js` | Integration (MySQL thật, DB tạm `bookstore_ci_test`) | 8 kịch bản E2E: Auth, Sách/nhập kho, Giỏ hàng, Đặt hàng rollback, Hủy đơn/hoàn kho/thống kê, Bình luận, Danh mục RBAC, Lịch sử đơn |
| `postman/Bookstore_API.postman_collection.json` | API (Newman) | Request + assertion, tự hủy đơn để chạy lặp được |

- **Kiểm tra khi xong:**

| # | Ca kiểm tra | Cách làm | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 18.1 | Static + Unit | `npm test` khi **chưa** bật MySQL | `fail 0` (integration sẽ `skipped`) |
| 18.2 | Đầy đủ | Bật MySQL (`CI=true` để không cho skip) → `npm test` | `fail 0`, **`skipped 0`** |
| 18.3 | Newman | `npm run test:postman` | `0 failed` |
| 18.4 | Chạy lặp | Chạy Newman 3 lần liên tiếp | Cả 3 lần `0 failed` |
| 18.5 | Dọn dẹp | Sau test kiểm tra `SHOW DATABASES` | Không còn `bookstore_ci_test` |
- **Cổng qua bước:** 18.1–18.5 đạt.

### BƯỚC 19 — Đóng gói Docker & Docker Compose
- **Ngôn ngữ / Công cụ:** Dockerfile, YAML, Docker Desktop, `docker compose`.
- **Việc cần làm:** `Dockerfile` (Node 20 alpine/slim, `npm ci --omit=dev`), `.dockerignore` (loại `node_modules`, `.env`, `tests`), `docker-compose.yml` với `db` (MySQL 8, `3307:3306`, volume `db_data`, nạp schema + seed, healthcheck) và `app` (`5001`, `depends_on: service_healthy`).
- **Kiểm tra khi xong:**

| # | Ca kiểm tra | Cách làm | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| 19.1 | Build & chạy từ mã sạch | `docker compose up -d --build` | 2 container `healthy/running` |
| 19.2 | Truy cập | `http://localhost:5001/` và `/api/sach` | `200`, có dữ liệu seed |
| 19.3 | Bền dữ liệu | `docker compose restart` | Dữ liệu còn nguyên |
| 19.4 | API trên container | `npm run test:postman` | `0 failed` |
| 19.5 | Không đóng gói bí mật | `docker run --rm <image> ls -a /app` | Không có `.env` |
- **Cổng qua bước:** 19.1–19.5 đạt.

### BƯỚC 20 — Pipeline CI/CD (GitHub Actions) & Deploy Railway
- **File:** `.github/workflows/ci.yml` · **Ngôn ngữ / Công cụ:** YAML, GitHub Actions, GHCR, Railway CLI.
- **Ba stage nối tiếp:**

| Stage | Job | Nội dung | Kiểm tra |
| :--- | :--- | :--- | :--- |
| 1 | `build-and-test` | Service MySQL 8 → `npm ci` → `node --check` mọi file JS → `npm test` với `CI=true` | Không file lỗi cú pháp; test `fail 0, skipped 0` |
| 2 | `docker-build-and-push` | Build image (cache `gha`) → chạy container → healthcheck `:5001` → Newman → dọn container → push `ghcr.io` (chỉ khi không phải PR) | Newman `0 failed`; image xuất hiện trên GHCR |
| 3 | `deploy-production` | Chỉ khi `push` vào `main`: `railway up` → smoke test | `/` trả `200`; `/api/sach` chứa `"TenSach"` |

- **Kiểm tra khi xong:**

| # | Ca kiểm tra | Kỳ vọng |
| :--- | :--- | :--- |
| 20.1 | Mở PR vào `main` | Chạy Stage 1–2, **không** push image, **không** deploy |
| 20.2 | Cố ý làm hỏng 1 test | Stage 1 đỏ, Stage 2–3 không chạy |
| 20.3 | Merge vào `main` | Cả 3 stage xanh |
| 20.4 | Secrets | `RAILWAY_TOKEN` nằm trong GitHub Secrets, không lộ trong log/mã |
| 20.5 | Production | Mở Base URL Railway, thực hiện luồng demo ở `Huong_Dan_Test_API.md` |
- **Cổng qua bước:** 20.1–20.5 đạt.

### BƯỚC 21 — Kiểm thử chấp nhận (UAT), rà soát bảo mật & bàn giao
- **Công cụ:** Trình duyệt (Chrome DevTools), Postman, Newman HTML report, `git log -p -S`.
- **Kịch bản UAT toàn luồng (chỉ thao tác qua giao diện):**
  1. Guest xem trang chủ → duyệt danh mục → tìm kiếm → xem chi tiết sách.
  2. Đăng ký → đăng nhập → thêm giỏ → đặt hàng COD → xem lịch sử.
  3. Hủy đơn → kiểm tra kho hoàn lại.
  4. Admin đăng nhập → thêm sách + upload ảnh → nhập kho → chuyển đơn `Đã giao` → duyệt bình luận → xem Dashboard.
- **Rà soát bảo mật tổng hợp:**

| # | Hạng mục | Cách kiểm tra |
| :--- | :--- | :--- |
| S1 | Mật khẩu băm | `SELECT PassWord FROM user` toàn hash |
| S2 | SQL Injection | `grep` không có nối chuỗi vào SQL; thử payload `' OR 1=1 --` ở tìm kiếm/login |
| S3 | XSS | Nhập `<script>` ở bình luận, tên người nhận, hồ sơ |
| S4 | IDOR | Thử đổi `MaKH`/`id` ở mọi API trong bảng 0.5 |
| S5 | Leo thang quyền | Đăng ký kèm `VaiTro: Admin` |
| S6 | Lộ bí mật | `git log -p -S "ACCESS_TOKEN_SECRET"`; kiểm tra không commit `.env`, key Cloudinary |
| S7 | Upload | Thử file sai định dạng / quá lớn |
- **Tài liệu bàn giao:** `README.md` (cài đặt, chạy Docker, chạy test), báo cáo Newman HTML (`newman run ... -r htmlextra` hoặc `-r cli,json`), kịch bản demo dự phòng bằng `docker compose up`.

---

## PHẦN 7. TIÊU CHÍ NGHIỆM THU TỔNG THỂ

| # | Hạng mục | Bước liên quan | Đạt |
| :--- | :--- | :--- | :--- |
| 1 | Import `schema_clean.sql` + `full_seed_data.sql` không lỗi; đăng nhập được 3 tài khoản mẫu | 2, 6 | ☐ |
| 2 | Phân quyền đúng: `401` thiếu token, `403` token sai / User gọi API Admin / IDOR | 7 | ☐ |
| 3 | Luồng mua hàng: giỏ cộng dồn, đặt hàng trừ kho, vượt kho rollback, hủy hoàn kho | 13–15 | ☐ |
| 4 | Quản trị: CRUD danh mục & sách (Cloudinary), nhập kho, duyệt đơn, duyệt bình luận | 9, 11, 15, 16 | ☐ |
| 5 | Dashboard khớp SQL; chỉ tính đơn `Đã giao` | 17 | ☐ |
| 6 | Giao diện ổn định Desktop/Tablet/Mobile, Console không lỗi | 4 và các bước UI | ☐ |
| 7 | `npm test` đạt `fail 0, skipped 0`; Newman `0 failed` | 18 | ☐ |
| 8 | `docker compose up -d --build` chạy được từ mã sạch | 19 | ☐ |
| 9 | GitHub Actions 3 stage xanh trên `main`; Production ổn định | 20 | ☐ |
| 10 | Không rò rỉ khóa bí mật; `README.md` đầy đủ | 21 | ☐ |

---

## PHỤ LỤC — Rủi ro & cách phòng tránh theo bước

| Rủi ro | Bước | Phòng tránh |
| :--- | :--- | :--- |
| Tồn kho âm khi đặt cùng lúc | 14 | Transaction + `SELECT … FOR UPDATE`, test 14.8 |
| Chạy được trên Windows, lỗi trên Linux/Docker (hoa/thường) | 2, 4, 19 | Tên bảng chữ thường, `01-codebase-integrity.test.js` |
| Leo thang quyền / IDOR / sửa giá phía client | 5, 7, 14 | Middleware RBAC, `MaKH` từ token, tính tiền từ DB |
| Rò rỉ connection khi lỗi giữa transaction | 14, 15 | `rollback` ở `catch`, `release()` ở `finally` |
| Hủy đơn 2 lần làm cộng kho sai | 15 | Kiểm tra trạng thái trước khi hoàn kho, test 15.2 |
| Mạng/Cloud gián đoạn khi demo | 21 | Phương án dự phòng `docker compose up` cục bộ |
