# KẾ HOẠCH XÂY DỰNG TÍNH NĂNG VÀ KIỂM THỬ HỆ THỐNG BOOKSTORE

**Tên dự án:** Hệ thống Quản lý và Bán hàng Nhà Sách Trực Tuyến (Bookstore)  
**Kiến trúc & Công nghệ:** Node.js (Express 5), MySQL 8, HTML/CSS/JavaScript thuần, Cloudinary, Docker, GitHub Actions (CI/CD), Railway  
**Tài liệu liên quan:**
- [Bao_Cao_Khao_Sat_He_Thong.md](./Bao_Cao_Khao_Sat_He_Thong.md)
- [Bao_Cao_Thiet_Ke_He_Thong_Va_Dac_Ta_API.md](./Bao_Cao_Thiet_Ke_He_Thong_Va_Dac_Ta_API.md)
- [Huong_Dan_Test_API.md](./Huong_Dan_Test_API.md)
- [Ke_Hoach_Commit_Jira.md](./Ke_Hoach_Commit_Jira.md)

---

## MỤC LỤC

1. [Mục tiêu và Phạm vi Kế hoạch](#1-mục-tiêu-và-phạm-vi-kế-hoạch)
2. [Tổng quan Lộ trình Phát triển Tính năng](#2-tổng-quan-lộ-trình-phát-triển-tính-năng)
3. [Quy trình Chuẩn khi Xây dựng Mỗi Tính năng](#3-quy-trình-chuẩn-khi-xây-dựng-mỗi-tính-năng)
4. [Kế hoạch Chi tiết Phát triển Tính năng theo Các Bước](#4-kế-hoạch-chi-tiết-phát-triển-tính-năng-theo-các-bước)
   - [Giai đoạn 1: Khởi tạo Nền tảng Hệ thống & Cơ sở dữ liệu](#giai-đoạn-1-khởi-tạo-nền-tảng-hệ-thống--cơ-sở-dữ-liệu)
   - [Giai đoạn 2: Hệ thống Xác thực, Phân quyền & Hồ sơ Người dùng](#giai-đoạn-2-hệ-thống-xác-thực-phân-quyền--hồ-sơ-người-dùng)
   - [Giai đoạn 3: Quản lý Danh mục Phụ trợ, Kho sách & Tìm kiếm](#giai-đoạn-3-quản-lý-danh-mục-phụ-trợ-kho-sách--tìm-kiếm)
   - [Giai đoạn 4: Nghiệp vụ Bán hàng — Giỏ hàng, Đặt hàng & Quản lý Đơn hàng](#giai-đoạn-4-nghiệp-vụ-bán-hàng--giỏ-hàng-đặt-hàng--quản-lý-đơn-hàng)
   - [Giai đoạn 5: Tương tác Cộng đồng & Thống kê Quản trị](#giai-đoạn-5-tương-tác-cộng-đồng--thống-kê-quản-trị)
   - [Giai đoạn 6: Kiểm thử Tự động, Đóng gói Docker & Triển khai CI/CD](#giai-đoạn-6-kiểm-thử-tự-động-đóng-gói-docker--triển-khai-cicd)
5. [Phân công Nhiệm vụ & Lịch trình Thực hiện](#5-phân-công-nhiệm-vụ--lịch-trình-thực-hiện)
6. [Quản lý Rủi ro & Biện pháp Phòng ngừa](#6-quản-lý-rủi-ro--biện-pháp-phòng-ngừa)
7. [Tiêu chí Nghiệm thu Tổng thể Hệ thống](#7-tiêu-chí-nghiệm-thu-tổng-thể-hệ-thống)

---

## 1. Mục tiêu và Phạm vi Kế hoạch

### 1.1. Mục tiêu
Tài liệu này lập kế hoạch chi tiết quá trình xây dựng các tính năng của hệ thống **Bookstore** theo từng giai đoạn và từng bước cụ thể, nhằm:
- Chia nhỏ toàn bộ hệ thống thành các nhóm tính năng độc lập, có thứ tự phụ thuộc rõ ràng từ nền tảng đến nghiệp vụ lõi và triển khai.
- Chuẩn hóa quy trình phát triển cho từng tính năng: từ thiết kế dữ liệu, lập trình Backend API, xây dựng Frontend UI đến kiểm thử và nghiệm thu.
- Làm cơ sở theo dõi tiến độ thực hiện, phân công công việc giữa các thành viên và báo cáo kết quả dự án.

### 1.2. Đối tượng sử dụng (Tác nhân hệ thống)
| Tác nhân | Phạm vi tính năng chính |
|---|---|
| **Khách vãng lai (Guest)** | Xem trang chủ, duyệt sách theo danh mục, tìm kiếm/lọc sách, xem chi tiết sách và bình luận đã duyệt, đăng ký tài khoản. |
| **Khách hàng (User)** | Đăng nhập/đăng xuất, quản lý hồ sơ cá nhân, quản lý giỏ hàng, đặt hàng (COD), xem lịch sử đơn hàng, hủy đơn hàng, viết bình luận sách. |
| **Quản trị viên (Admin)** | Quản lý danh mục, loại sách, tác giả, nhà xuất bản, kho sách (upload ảnh, nhập kho), xử lý trạng thái đơn hàng, kiểm duyệt bình luận, xem Dashboard thống kê doanh thu và tồn kho. |

### 1.3. Kiến trúc phân lớp áp dụng
Mọi tính năng Backend đều tuân thủ kiến trúc phân lớp thống nhất:
`Router` → `Middleware (Auth / RBAC / Upload)` → `Controller` → `Service` → `Model` → `MySQL 8`

Chuẩn định dạng phản hồi API thống nhất: `{ "status": "OK" | "ERR", "message": "...", "data": ... }`.

---

## 2. Tổng quan Lộ trình Phát triển Tính năng

```mermaid
flowchart TD
    G1["Giai đoạn 1: Nền tảng hệ thống, CSDL & Layout chung"] --> G2["Giai đoạn 2: Xác thực, Phân quyền & Hồ sơ"]
    G2 --> G3["Giai đoạn 3: Danh mục, Kho sách & Tìm kiếm"]
    G3 --> G4["Giai đoạn 4: Giỏ hàng, Đặt hàng & Đơn hàng"]
    G4 --> G5["Giai đoạn 5: Bình luận & Thống kê Dashboard"]
    G5 --> G6["Giai đoạn 6: Kiểm thử tự động, Docker & CI/CD"]
```

| Giai đoạn | Trọng tâm tính năng | Đầu ra chính |
|---|---|---|
| **Giai đoạn 1** | Nền tảng Backend, CSDL MySQL, Layout chung | Server Express chạy ổn định, Schema 12 bảng + Seed data, khung UI Client & Admin |
| **Giai đoạn 2** | Xác thực, Phân quyền (RBAC) & Hồ sơ | API + UI Đăng ký/Đăng nhập (JWT), Middleware bảo vệ route, trang Hồ sơ cá nhân |
| **Giai đoạn 3** | Danh mục phụ trợ, Kho sách & Tìm kiếm | CRUD 4 danh mục phụ trợ, CRUD Sách + Cloudinary, Nhập kho, Tìm kiếm/Lọc/Phân trang |
| **Giai đoạn 4** | Luồng Mua hàng & Quản lý Đơn hàng | Giỏ hàng, Đặt hàng COD có SQL Transaction, Lịch sử đơn, Hủy đơn hoàn kho, Duyệt đơn |
| **Giai đoạn 5** | Tương tác & Báo cáo Thống kê | Bình luận kiểm duyệt (Pending/Approved), Dashboard doanh thu & cảnh báo tồn kho |
| **Giai đoạn 6** | Kiểm thử, Đóng gói & Triển khai | Bộ test tự động (Unit/Integration/Newman), Docker Compose, CI/CD GitHub Actions, Railway |

---

## 3. Quy trình Chuẩn khi Xây dựng Mỗi Tính năng

Mỗi tính năng trong kế hoạch được triển khai theo vòng lặp 6 bước khép kín để đảm bảo chất lượng mã nguồn và hạn chế lỗi hồi quy:

```mermaid
flowchart LR
    B1["1. Phân tích & Thiết kế API/DB"] --> B2["2. Lập trình Backend (Model-Service-Controller-Router)"]
    B2 --> B3["3. Xây dựng & Tích hợp Frontend UI"]
    B3 --> B4["4. Kiểm thử thủ công (Postman & Trình duyệt)"]
    B4 --> B5["5. Viết/Cập nhật Test tự động"]
    B5 --> B6["6. Commit theo Jira, Tạo PR & Merge sau khi CI xanh"]
```

**Nguyên tắc kiểm thử bắt buộc cho mỗi tính năng:**
1. **Trường hợp hợp lệ (Positive):** Dữ liệu đầu vào đúng, đúng quyền truy cập → trả kết quả chính xác.
2. **Trường hợp không hợp lệ (Negative):** Thiếu trường bắt buộc, sai kiểu dữ liệu, ID không tồn tại, vượt tồn kho → trả đúng mã lỗi (`400`/`404`) và thông báo rõ ràng.
3. **Trường hợp bảo mật (Security):** Thiếu token (`401`), token không hợp lệ (`403`), User gọi API Admin (`403`), truy cập dữ liệu người khác / IDOR (`403`).

---

## 4. Kế hoạch Chi tiết Phát triển Tính năng theo Các Bước

### Giai đoạn 1: Khởi tạo Nền tảng Hệ thống & Cơ sở dữ liệu

#### Bước 1.1: Thiết lập khung dự án Backend & Quy chuẩn mã nguồn
- **Mục tiêu:** Khởi tạo server Express 5 với cấu trúc thư mục phân lớp chuẩn, quản lý biến môi trường an toàn và thống nhất quy tắc làm việc nhóm (Git/Jira).
- **Phạm vi triển khai:** `Backend/package.json`, `Backend/src/index.js`, cấu trúc thư mục `config/`, `controller/`, `middleware/`, `modules/`, `router/`, `services/`, `public/`, `.env.example`, `.gitignore`.
- **Các bước thực hiện:**
  1. Khởi tạo project Node.js sử dụng ES Modules (`"type": "module"`), cài đặt các thư viện nền (`express`, `dotenv`, `cors`, `body-parser`, `mysql2`).
  2. Cấu hình `src/index.js`: parse JSON, bật CORS, phục vụ file tĩnh `public/`, tách logic `export default app` (không gọi `app.listen` khi `NODE_ENV=test` để phục vụ kiểm thử tự động).
  3. Thiết lập quy ước commit gắn mã Jira (`<type>: [BS-xx] <mô tả>`) và cấu hình bảo vệ nhánh `main`.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Server khởi động thành công tại cổng cấu hình (`PORT=5001`), truy cập `/` trả mã `200`.
  - File `.env` được loại trừ khỏi Git; kiểm tra cú pháp `node --check src/index.js` không có lỗi.

#### Bước 1.2: Thiết kế Cơ sở dữ liệu MySQL & Dữ liệu mẫu (Seed Data)
- **Mục tiêu:** Xây dựng lược đồ CSDL quan hệ chuẩn hóa hỗ trợ đầy đủ nghiệp vụ và có dữ liệu mẫu phục vụ phát triển, kiểm thử và demo.
- **Phạm vi triển khai:** `Backend/database/schema_clean.sql`, `Backend/database/full_seed_data.sql`, `Backend/src/config/db.js`, `Backend/src/config/ensureDb.js`.
- **Các bước thực hiện:**
  1. Xây dựng 12 bảng dữ liệu với tên bảng chữ thường (tương thích Linux/Docker), charset `utf8mb4` và đầy đủ khóa ngoại: `user`, `khachhang`, `tacgia`, `nhaxuatban`, `loaisach`, `danhmuc`, `sach`, `giohang`, `chitietgiohang`, `donhang`, `chitietdonhang`, `binhluan`.
  2. Cấu hình `mysql2/promise` connection pool trong `db.js` và cơ chế tự động khởi tạo schema khi chạy lần đầu (`ensureDb.js`).
  3. Soạn dữ liệu mẫu gồm danh mục cha/con, tác giả, NXB, tối thiểu 30 đầu sách, 3 tài khoản mẫu (`admin`, `khachhang1`, `khachhang2` với mật khẩu đã băm bằng `bcrypt`) và một số đơn hàng mẫu.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Import `schema_clean.sql` và `full_seed_data.sql` trên DB trống không phát sinh lỗi khóa ngoại, hiển thị tiếng Việt có dấu chính xác.
  - Toàn bộ mật khẩu trong bảng `user` đều ở dạng hash (`$2b$`/`$2y$`), không lưu văn bản thuần.

#### Bước 1.3: Xây dựng Khung giao diện chung (Client & Admin)
- **Mục tiêu:** Tạo bộ khung giao diện thống nhất, hỗ trợ hiển thị đa thiết bị (Mobile/Tablet/Desktop) cho cả người dùng và quản trị viên.
- **Phạm vi triển khai:** `public/components/` (`header.html`, `footer.html`, `banner.html`, `sidebar-*.html`), `public/index.html`, `public/style.css`, khung giao diện `public/admin/`.
- **Các bước thực hiện:**
  1. Thiết kế Header Client (Logo, thanh tìm kiếm, menu danh mục, icon giỏ hàng, khu vực tài khoản), Footer và Banner slider trang chủ.
  2. Thiết kế Sidebar và Header cho khu vực quản trị Admin.
  3. Hoàn thiện Responsive (menu hamburger cho màn hình nhỏ 375px, không tràn ngang ở 768px và 1366px).
  4. Dùng đường dẫn API tương đối `/api/...` để tương thích mọi môi trường (Local, Docker, Railway).
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Trang chủ và trang khung Admin hiển thị đầy đủ trên 3 kích thước màn hình, Console và tab Network không có lỗi `404`/`500`.

---

### Giai đoạn 2: Hệ thống Xác thực, Phân quyền & Hồ sơ Người dùng

#### Bước 2.1: Tính năng Đăng ký tài khoản
- **Mục tiêu:** Cho phép khách vãng lai tự tạo tài khoản và tự động khởi tạo hồ sơ khách hàng liên kết.
- **Phạm vi triển khai:** `POST /api/user/signup` (`UserRouter.js`, `UserController`, `UserService`), modal `public/components/register.html`.
- **Các bước thực hiện:**
  1. Kiểm tra dữ liệu đầu vào (`Username`, `PassWord`) và kiểm tra trùng tên đăng nhập.
  2. Băm mật khẩu bằng `bcrypt` (salt rounds = 10).
  3. Tạo bản ghi trong bảng `user` với vai trò mặc định cố định là `User` (bỏ qua mọi trường `VaiTro` gửi từ client để chống leo thang quyền) và tạo bản ghi tương ứng trong `khachhang`.
  4. Xây dựng form đăng ký phía Frontend có kiểm tra mật khẩu xác nhận.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Đăng ký thành công trả về `MaKH`, tự động có bản ghi tương ứng ở 2 bảng `user` và `khachhang`.
  - Trùng username hoặc thiếu dữ liệu trả lỗi rõ ràng; gửi kèm `"VaiTro": "Admin"` vẫn chỉ tạo tài khoản quyền `User`.

#### Bước 2.2: Tính năng Đăng nhập, Cấp phát JWT & Đổi mật khẩu
- **Mục tiêu:** Xác thực người dùng an toàn và duy trì phiên làm việc không trạng thái (Stateless) bằng JSON Web Token.
- **Phạm vi triển khai:** `POST /api/user/login`, `logout`, `change-password`, `google-login`, modal `public/components/login.html`.
- **Các bước thực hiện:**
  1. Đối chiếu mật khẩu người dùng nhập với chuỗi hash trong DB qua `bcrypt.compare`.
  2. Ký JWT bằng `ACCESS_TOKEN_SECRET`, payload chứa `MaKH`, `isAdmin` và thời hạn `exp` (tuyệt đối không đưa mật khẩu vào payload/response).
  3. Phía Frontend: lưu `access_token` và thông tin user vào `localStorage`, tự động đính kèm header `Authorization: Bearer <token>` cho các request bảo vệ, cập nhật trạng thái Header sau khi đăng nhập/đăng xuất.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Đăng nhập đúng tài khoản mẫu (`admin`, `khachhang1`) nhận được `access_token` hợp lệ; sai mật khẩu/tài khoản trả `ERR` và không cấp token.
  - F5 trình duyệt vẫn giữ trạng thái đăng nhập; bấm Đăng xuất xóa sạch token khỏi `localStorage`.

#### Bước 2.3: Phân quyền (RBAC) & Chống truy cập trái phép (IDOR)
- **Mục tiêu:** Bảo vệ toàn bộ các API nhạy cảm ở tầng Middleware trước khi request đi vào xử lý nghiệp vụ.
- **Phạm vi triển khai:** `Backend/src/middleware/authMiddleware.js`, `public/js/admin-guard.js`.
- **Các bước thực hiện:**
  1. Xây dựng `verifyToken`: xác thực chữ ký JWT (hỗ trợ cả dạng `Bearer <token>` và `<token>`), thiếu token trả `401`, sai/hết hạn trả `403`, hợp lệ gắn `req.user`.
  2. Xây dựng `requireAdmin`: chỉ cho phép `req.user.isAdmin === true`, ngược lại trả `403`.
  3. Xây dựng `requireOwnerOrAdmin`: đối chiếu `req.user.MaKH` với `MaKH` trên params/body/query để ngăn người dùng xem hoặc sửa dữ liệu của người khác.
  4. Áp dụng `admin-guard.js` ở Frontend để chặn truy cập trực tiếp vào các trang `/admin/*` khi không phải Admin.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Mọi API yêu cầu đăng nhập đều trả `401` khi thiếu token và `403` khi token giả.
  - Mọi API quản trị trả `403` với tài khoản User; User gọi API đơn hàng/hồ sơ của `MaKH` khác bị chặn `403`.

#### Bước 2.4: Quản lý Hồ sơ Khách hàng (Profile)
- **Mục tiêu:** Cho phép khách hàng xem và cập nhật thông tin cá nhân; Admin quản lý danh sách khách hàng.
- **Phạm vi triển khai:** `/api/khachhang` (`GET /:id`, `PUT /:id` dùng `requireOwnerOrAdmin`; `GET /`, `POST /`, `DELETE /:id` dùng `requireAdmin`), trang `public/pages/profile.html`.
- **Các bước thực hiện:**
  1. Xây dựng API đọc/cập nhật họ tên, số điện thoại, địa chỉ giao hàng mặc định.
  2. Xây dựng trang Profile hiển thị thông tin cá nhân, form chỉnh sửa có kiểm tra định dạng SĐT (đủ 10 chữ số) và khu vực xem lịch sử đơn hàng.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Khách hàng cập nhật thông tin của chính mình thành công và giữ nguyên sau khi tải lại trang; không thể sửa hồ sơ khách hàng khác.

---

### Giai đoạn 3: Quản lý Danh mục Phụ trợ, Kho sách & Tìm kiếm

#### Bước 3.1: Quản lý Danh mục, Loại sách, Tác giả & Nhà xuất bản
- **Mục tiêu:** Cung cấp đầy đủ thao tác CRUD cho dữ liệu nền tảng dùng để phân loại sách.
- **Phạm vi triển khai:** 4 module API `/api/danhmuc` (hỗ trợ đa cấp `ParentID`), `/api/loaisach`, `/api/tacgia`, `/api/nxb`; các trang Admin `quan_li_danh_muc.html`, `quan_li_loai_sach.html`, `quan_li_tac_gia.html`, `quan_li_nxb.html`.
- **Các bước thực hiện:**
  1. Triển khai các endpoint đọc công khai (`GET /`, `GET /:id`) và các endpoint ghi có bảo vệ `requireAdmin` (`POST`, `PUT /:id`, `DELETE /:id`).
  2. Xử lý ràng buộc khóa ngoại khi xóa bản ghi đang được tham chiếu bởi sách hoặc danh mục con.
  3. Xây dựng giao diện bảng quản lý + form thêm/sửa/xóa trên trang Admin.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Admin thêm, sửa, xóa được cả 4 nhóm dữ liệu; User bị từ chối `403`; xóa mục đang có sách trả thông báo lỗi rõ ràng, không làm hỏng dữ liệu.

#### Bước 3.2: Hiển thị Danh sách Sách, Chi tiết Sách & Tính giá Khuyến mãi
- **Mục tiêu:** Giúp khách hàng duyệt sách, xem thông tin đầy đủ (tác giả, NXB, mô tả, giá sau giảm) và các sách liên quan.
- **Phạm vi triển khai:** `GET /api/sach`, `GET /api/sach/:id`, `GET /api/sach/related/:id`; các trang danh mục `public/pages/<nhom>/*` và `detail-book.html`.
- **Các bước thực hiện:**
  1. Viết truy vấn JOIN thông tin sách với tác giả, NXB, loại sách và danh mục; sắp xếp các route tĩnh (`/related/:id`, `/thong-ke/...`) trước route động `/:id`.
  2. Chuẩn hóa công thức tính giá sau giảm: `GiaSale = GiaBan * (1 - PhanTramGiamGia / 100)`.
  3. Xây dựng giao diện lưới sản phẩm, trang chi tiết hiển thị giá gốc gạch ngang, giá khuyến mãi, trạng thái tồn kho và danh sách sách cùng danh mục.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - API trả đúng cấu trúc, xử lý tốt giá trị biên giảm giá (`0%`, `20%`, `100%`).
  - Sách hết hàng (`SoLuongTon = 0`) tự động vô hiệu hóa nút "Thêm vào giỏ"; truy cập ID không tồn tại hiển thị thông báo thay vì lỗi trắng trang.

#### Bước 3.3: Quản lý Kho sách (CRUD Sách, Upload ảnh Cloudinary & Nhập kho)
- **Mục tiêu:** Cho phép Admin thêm/sửa/xóa đầu sách, lưu ảnh bìa lên dịch vụ đám mây Cloudinary và cập nhật số lượng nhập kho.
- **Phạm vi triển khai:** `POST /api/sach`, `PUT /api/sach/:id`, `DELETE /api/sach/:id`, `PUT /api/sach/:id/nhap-hang`; `src/config/cloudinary.js`; `public/admin/quan_li_sach.html`.
- **Các bước thực hiện:**
  1. Cấu hình `multer` + `multer-storage-cloudinary`, chỉ chấp nhận định dạng ảnh hợp lệ (`.jpg`, `.png`, `.webp`) và giới hạn dung lượng.
  2. Validate dữ liệu nghiệp vụ: `GiaBan > 0`, `SoLuongTon >= 0`, `PhanTramGiamGia` từ `0` đến `100`.
  3. Triển khai API nhập kho cộng dồn tồn kho (`SoLuongTon = SoLuongTon + soLuong`) với kiểm tra `soLuong` là số nguyên dương.
  4. Xây dựng giao diện Admin quản lý sách có xem trước ảnh (preview) trước khi tải lên và nút nhập kho nhanh.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Ảnh tải lên trả về URL Cloudinary hiển thị được; sửa sách không đổi ảnh vẫn giữ ảnh cũ; file sai định dạng (`.exe`, `.pdf`) bị từ chối.
  - Nhập kho tăng đúng số lượng tồn; giá trị âm hoặc chuỗi ký tự bị từ chối với mã `400`.

#### Bước 3.4: Tính năng Tìm kiếm & Bộ lọc Sách
- **Mục tiêu:** Giúp khách hàng nhanh chóng tìm thấy đầu sách mong muốn theo từ khóa, danh mục, khoảng giá và sắp xếp.
- **Phạm vi triển khai:** API tìm kiếm/lọc sách; thanh tìm kiếm gợi ý trực tiếp (live suggestion) trên Header; trang `public/search.html`.
- **Các bước thực hiện:**
  1. Hỗ trợ tìm kiếm theo tên sách, tên tác giả (tương thích tiếng Việt có dấu) và lọc theo danh mục, giá, phân trang.
  2. Kết nối thanh tìm kiếm Header với gợi ý thả xuống (dropdown) và tự động đóng khi click ra ngoài.
  3. Hiển thị trạng thái rỗng (Empty State) thân thiện khi không tìm thấy kết quả phù hợp.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Tìm kiếm từ khóa có dấu và không dấu trả kết quả chính xác; từ khóa không khớp hiển thị Empty State rõ ràng.

---

### Giai đoạn 4: Nghiệp vụ Bán hàng — Giỏ hàng, Đặt hàng & Quản lý Đơn hàng

#### Bước 4.1: Tính năng Giỏ hàng
- **Mục tiêu:** Cho phép khách hàng thêm sách, điều chỉnh số lượng, xóa sản phẩm và xem tổng tiền tạm tính chính xác theo giá khuyến mãi.
- **Phạm vi triển khai:** `GET /api/cart/:MaKH`, `POST /api/cart/add`, `POST /api/cart/update`, `POST /api/cart/remove`; trang `public/pages/cart.html` và `cart-logic.js`.
- **Các bước thực hiện:**
  1. Bảo vệ toàn bộ route bằng `verifyToken` và **luôn lấy `MaKH` từ token (`req.user.MaKH`)** để tránh truy cập chéo giỏ hàng.
  2. Xử lý logic cộng dồn số lượng khi thêm trùng mã sách; cập nhật số lượng về `0` sẽ tự động xóa dòng khỏi giỏ.
  3. Tính `ThanhTien` và `tongTien` dưới dạng kiểu số (`Number`), tránh lỗi nối chuỗi hoặc sai số định dạng tiền tệ.
  4. Đồng bộ số lượng hiển thị trên icon giỏ hàng tại Header và thông báo Toast khi khách chưa đăng nhập.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Thêm cùng 1 sách 2 lần được cộng dồn vào 1 dòng; tổng tiền tính đúng theo giá sau giảm (ví dụ: giá `200.000đ`, giảm `20%`, SL `3` → `480.000đ`).
  - Token `MaKH 1` gọi `GET /api/cart/2` chỉ nhận được giỏ hàng của chính `MaKH 1`.

#### Bước 4.2: Tính năng Đặt hàng (COD) với SQL Transaction
- **Mục tiêu:** Đảm bảo giao dịch đặt hàng tuân thủ tính nguyên tử (ACID) — tránh bán vượt tồn kho và tránh sai lệch giá từ phía client.
- **Phạm vi triển khai:** `POST /api/orders/create` (`OrderService.createClientOrder`), trang `public/pages/checkout.html` và `checkout-logic.js`.
- **Các bước thực hiện:**
  1. Validate đầy đủ thông tin người nhận (`TenNguoiNhan`, `SDT`, `DiaChiGiaoHang`) và áp dụng `verifyToken + requireOwnerOrAdmin`.
  2. Mở SQL Transaction (`beginTransaction`): đọc giỏ hàng, khóa dòng kiểm tra tồn kho (`SELECT ... FOR UPDATE`). Nếu bất kỳ sách nào thiếu kho → dừng và `rollback`.
  3. **Tính lại toàn bộ thành tiền và tổng tiền trực tiếp từ giá trong CSDL** (không tin dữ liệu giá client gửi lên).
  4. Tạo bản ghi `donhang` (trạng thái `Chờ xác nhận`), thêm `chitietdonhang`, trừ `SoLuongTon` tương ứng và làm rỗng giỏ hàng → `commit`. Luôn `release` connection trong khối `finally`.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Đặt hàng hợp lệ: tạo đơn mới, tồn kho giảm đúng số lượng, giỏ hàng trống.
  - Đặt vượt tồn kho (kể cả đơn nhiều sách trong đó chỉ 1 sách thiếu): giao dịch `rollback` hoàn toàn, tồn kho các sách còn lại không bị trừ, giỏ hàng vẫn giữ nguyên.
  - Giả mạo tổng tiền ở request body vẫn bị server bỏ qua và tính đúng theo DB.

#### Bước 4.3: Quản lý Trạng thái Đơn hàng, Lịch sử mua & Hủy đơn Hoàn kho
- **Mục tiêu:** Quản lý trọn vòng đời đơn hàng từ lúc đặt đến khi giao thành công hoặc hủy bỏ có hoàn kho chính xác.
- **Phạm vi triển khai:** `GET /api/orders/customer/:MaKH`, `GET /api/orders/:id`, `PUT /api/orders/:id/cancel`, `PUT /api/orders/:id/status`, `GET /api/orders`, `GET /api/orders/best-sellers`; trang `public/admin/quan_li_don_hang.html`.
- **Các bước thực hiện:**
  1. Cho phép chủ đơn hàng hoặc Admin hủy đơn khi đang ở trạng thái `Chờ xác nhận` hoặc `Đang xử lý`; thực hiện hoàn lại `SoLuongTon` trong Transaction.
  2. Ngăn chặn hủy lặp 2 lần (tránh cộng dồn tồn kho sai) và không cho hủy đơn đã giao.
  3. Cho phép Admin cập nhật trạng thái hợp lệ (`Chờ xác nhận` → `Đang xử lý` → `Đang giao` → `Đã giao` / `Đã hủy`); nếu chuyển sang `Đã hủy` sẽ kích hoạt luồng hoàn kho; không cho đổi trạng thái đơn đã hủy.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Hủy đơn hợp lệ hoàn đúng số lượng về kho; gọi hủy lần 2 trả `400` và không cộng kho thêm.
  - Người dùng khác hủy hoặc xem chi tiết đơn bị chặn `403`; Admin gửi trạng thái không hợp lệ trả `400`.

---

### Giai đoạn 5: Tương tác Cộng đồng & Thống kê Quản trị

#### Bước 5.1: Tính năng Bình luận Sách có Kiểm duyệt
- **Mục tiêu:** Cho phép khách hàng đánh giá/bình luận sách, nhưng nội dung phải qua bước kiểm duyệt của Admin trước khi hiển thị công khai.
- **Phạm vi triển khai:** `POST /api/binhluan/add`, `GET /api/binhluan/:MaSach`, `GET /api/binhluan/admin/all`, `PUT /api/binhluan/admin/status/:id`, `DELETE /api/binhluan/admin/delete/:id`; `public/comment.js` và `public/admin/quan_li_binh_luan.html`.
- **Các bước thực hiện:**
  1. Khách đăng nhập gửi bình luận → lưu với trạng thái mặc định `pending`.
  2. API công khai chỉ truy vấn các bình luận có trạng thái `approved`.
  3. Trang quản trị cho phép Admin xem tất cả bình luận, duyệt hiển thị hoặc xóa bình luận vi phạm.
  4. Xử lý thoát ký tự HTML (escape) khi hiển thị nội dung bình luận trên giao diện để phòng chống XSS.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Bình luận mới chưa xuất hiện ở trang chi tiết sách cho tới khi Admin duyệt.
  - Chuỗi chứa thẻ `<script>` chỉ hiển thị dạng văn bản thuần, không thực thi mã độc.

#### Bước 5.2: Dashboard Thống kê Quản trị
- **Mục tiêu:** Cung cấp góc nhìn tổng quan giúp Admin theo dõi tình hình kinh doanh và kịp thời nhập hàng.
- **Phạm vi triển khai:** `GET /api/sach/thong-ke/sap-het-hang`, `GET /api/sach/thong-ke/bieu-do` (`requireAdmin`); trang `public/admin/dashboard.html`.
- **Các bước thực hiện:**
  1. Thống kê doanh thu theo thời gian với quy tắc **chỉ tính các đơn hàng ở trạng thái `Đã giao`** (loại trừ đơn chờ xử lý và đơn đã hủy).
  2. Thống kê danh sách sách sắp hết hàng theo ngưỡng tồn kho.
  3. Hiển thị trực quan bằng biểu đồ trên trang Dashboard, xử lý trường hợp chưa có dữ liệu không gây lỗi giao diện.
- **Kiểm thử & Tiêu chí nghiệm thu:**
  - Số liệu doanh thu và số lượng sách sắp hết hàng khớp 100% khi đối chiếu bằng truy vấn SQL trực tiếp.
  - Tài khoản User gọi API thống kê bị chặn với mã `403`.

---

### Giai đoạn 6: Kiểm thử Tự động, Đóng gói Docker & Triển khai CI/CD

#### Bước 6.1: Xây dựng Bộ Kiểm thử Tự động (Automated Testing)
- **Mục tiêu:** Đảm bảo chất lượng mã nguồn, tính đúng đắn nghiệp vụ và khả năng phát hiện lỗi hồi quy tự động.
- **Phạm vi triển khai:**
  - `tests/01-codebase-integrity.test.js`: kiểm tra import đúng hoa/thường (tương thích Linux), tên bảng SQL chữ thường, không hardcode `localhost:5001`, đủ bảng cốt lõi.
  - `tests/02-auth-and-domain-unit.test.js`: Unit test middleware phân quyền, tính giá sale, băm bcrypt, validate controller (chạy độc lập không cần DB).
  - `tests/03-database-and-api-integration.test.js`: Integration test chạy 8 kịch bản E2E trên DB tạm `bookstore_ci_test` và tự dọn dẹp sau khi chạy.
  - `postman/Bookstore_API.postman_collection.json`: 14 request / 21 assertion chạy tự động qua Newman (kèm tự hủy đơn dọn dữ liệu).
- **Tiêu chí nghiệm thu:** `npm test` đạt `fail 0, skipped 0`; `npm run test:postman` đạt `0 failed` khi chạy liên tiếp nhiều lần.

#### Bước 6.2: Đóng gói Ứng dụng với Docker & Docker Compose
- **Mục tiêu:** Đồng nhất môi trường chạy giữa máy lập trình viên, CI và Production bằng một lệnh duy nhất.
- **Phạm vi triển khai:** `Backend/Dockerfile`, `.dockerignore`, `docker-compose.yml`.
- **Các bước thực hiện:**
  1. Viết `Dockerfile` gọn nhẹ dùng `npm ci --omit=dev`, loại trừ file rác/nhạy cảm qua `.dockerignore`.
  2. Cấu hình `docker-compose.yml` gồm 2 service: `db` (MySQL 8, ánh xạ cổng `3307:3306`, volume `db_data`, tự nạp schema + seed, healthcheck) và `app` (cổng `5001`, khởi chạy sau khi `db` đạt `service_healthy`).
- **Tiêu chí nghiệm thu:** `docker compose up -d --build` khởi động thành công cả 2 container, giữ được dữ liệu sau khi restart và chạy Newman pass vào container.

#### Bước 6.3: Thiết lập Pipeline CI/CD (GitHub Actions) & Triển khai Railway
- **Mục tiêu:** Tự động hóa kiểm thử, build Docker image và triển khai lên môi trường Production mỗi khi cập nhật nhánh `main`.
- **Phạm vi triển khai:** `.github/workflows/ci.yml` với 3 stage nối tiếp:
  1. **Stage 1 (`build-and-test`):** Khởi tạo service MySQL 8 → cài đặt dependencies → kiểm tra cú pháp toàn bộ file JS (`node --check`) → chạy `npm test` với `CI=true`.
  2. **Stage 2 (`docker-build-and-push`):** Build Docker image có layer cache → chạy container thử nghiệm nối MySQL → kiểm tra healthcheck cổng `5001` → chạy bộ test Newman → dọn container → đẩy image lên GitHub Container Registry (`ghcr.io`) khi merge vào `main`.
  3. **Stage 3 (`deploy-production`):** Triển khai bản mới nhất lên Railway và kiểm tra trạng thái sống (smoke test) sau triển khai.
- **Tiêu chí nghiệm thu:** Cả 3 job trên GitHub Actions đạt trạng thái xanh trên commit mới nhất của `main`; đường dẫn Production truy cập ổn định.

#### Bước 6.4: Kiểm thử Chấp nhận (UAT), Bảo mật Tổng hợp & Bàn giao
- **Mục tiêu:** Xác nhận toàn bộ hệ thống sẵn sàng cho buổi báo cáo, demo và bàn giao.
- **Các bước thực hiện:**
  1. Thực hiện kiểm thử UAT toàn luồng (Khách đặt hàng → Admin duyệt đơn/nhập kho/duyệt bình luận → Xem thống kê) hoàn toàn qua giao diện web.
  2. Rà soát bảo mật tổng hợp: hash mật khẩu, chống SQL Injection (parameterized query `?`), chống XSS, chống IDOR, kiểm tra không lộ secret trong lịch sử Git.
  3. Hoàn thiện `README.md`, xuất báo cáo Newman HTML và chuẩn bị kịch bản demo dự phòng bằng Local Docker.
- **Tiêu chí nghiệm thu:** Hoàn thành 100% checklist nghiệm thu ở Mục 7.

---

## 5. Phân công Nhiệm vụ & Lịch trình Thực hiện

### 5.1. Phân công theo vai trò thành viên
| Thành viên | Vai trò chính | Phụ trách tính năng | Tỉ trọng dự kiến |
|---|---|---|---|
| **DuyDev98** | Lead / Backend & Database | Thiết lập Express, Schema MySQL, JWT & Middleware phân quyền, API Catalog/Sách/Giỏ hàng/Đơn hàng (Transaction), Docker & CI/CD | ~50% |
| **duy0609** | Frontend / UI-UX | Khung Layout Client & Admin, Responsive, Giao diện Danh mục/Sách/Tìm kiếm/Giỏ hàng/Checkout, Trang Quản trị & Dashboard | ~30% |
| **phamhoang0811** | QA & Fullstack Support | Quy chuẩn code, Seed data, Validation form, Empty state/Toast, Kiểm thử Postman/Newman, Kiểm thử tích hợp & Fix bug UI/Logic | ~20% |

### 5.2. Lịch trình thực hiện theo giai đoạn (7 tuần)
| Tuần | Giai đoạn | Tính năng trọng tâm | Cổng kiểm soát (Quality Gate) |
|---|---|---|---|
| **Tuần 1** | Giai đoạn 1 | Khởi tạo Express, Schema 12 bảng + Seed data, Layout chung Client/Admin | Import DB sạch, server chạy ổn định, test 01 pass |
| **Tuần 2** | Giai đoạn 2 | Đăng ký/Đăng nhập JWT, Middleware RBAC/IDOR, Form Auth & Profile | Test 02 pass, kiểm tra bảng phân quyền 401/403 đạt 100% |
| **Tuần 3** | Giai đoạn 3 | CRUD 4 danh mục phụ trợ, CRUD Sách + Cloudinary, Nhập kho, Tìm kiếm/Lọc | Integration test danh mục & nhập kho pass, ảnh hiển thị ổn |
| **Tuần 4** | Giai đoạn 4 | Giỏ hàng, Đặt hàng COD (Transaction), Lịch sử đơn, Hủy đơn hoàn kho | Integration test giỏ hàng, rollback vượt kho & hoàn kho pass |
| **Tuần 5** | Giai đoạn 5 | Bình luận kiểm duyệt, Dashboard thống kê doanh thu & sách sắp hết hàng | Số liệu Dashboard khớp SQL, E2E giao diện Client + Admin chạy thông suốt |
| **Tuần 6** | Giai đoạn 6 (6.1–6.3) | Hoàn thiện bộ test tự động, Docker Compose, Pipeline CI/CD & Deploy Railway | `npm test` + Newman xanh, 3 job GitHub Actions xanh |
| **Tuần 7** | Giai đoạn 6 (6.4) | Kiểm thử UAT, rà soát bảo mật, hoàn thiện tài liệu & chuẩn bị Demo | Đạt 100% tiêu chí nghiệm thu tổng thể |

---

## 6. Quản lý Rủi ro & Biện pháp Phòng ngừa

| STT | Rủi ro tiềm ẩn | Tác động | Biện pháp phòng ngừa & Xử lý |
|---|---|---|---|
| 1 | Nhiều khách cùng đặt 1 đầu sách dẫn đến tồn kho âm | Sai lệch kho, lỗi nghiệp vụ nghiêm trọng | Sử dụng SQL Transaction kết hợp `SELECT ... FOR UPDATE`, rollback toàn bộ khi thiếu kho. |
| 2 | Chạy tốt trên Windows nhưng lỗi trên Linux (Docker/CI) do phân biệt hoa/thường | Sập ứng dụng khi build Docker hoặc deploy | Chuẩn hóa tên bảng SQL chữ thường, kiểm tra đường dẫn import tự động bằng `01-codebase-integrity.test.js`. |
| 3 | Lỗ hổng bảo mật: leo thang quyền, IDOR, sửa giá phía client | Lộ dữ liệu hoặc thất thoát doanh thu | Bắt buộc kiểm tra quyền tại Middleware (`verifyToken`, `requireAdmin`, `requireOwnerOrAdmin`); luôn tính tiền từ giá DB. |
| 4 | Quên giải phóng kết nối DB khi Transaction gặp lỗi | Rò rỉ connection, treo server | Luôn gọi `connection.rollback()` trong `catch` và `connection.release()` trong `finally`. |
| 5 | Sự cố mạng hoặc dịch vụ Cloud gián đoạn khi thuyết trình Demo | Gián đoạn buổi báo cáo | Chuẩn bị sẵn môi trường dự phòng bằng `docker compose up` chạy cục bộ với đầy đủ dữ liệu mẫu. |

---

## 7. Tiêu chí Nghiệm thu Tổng thể Hệ thống

Hệ thống được xác nhận hoàn thành và đủ điều kiện báo cáo/bàn giao khi thỏa mãn đầy đủ các tiêu chí sau:

| STT | Hạng mục nghiệm thu | Trạng thái |
|---|---|---|
| 1 | Tài liệu khảo sát, thiết kế CSDL (ERD 12 bảng), đặc tả API và kế hoạch triển khai đầy đủ, thống nhất với mã nguồn. | ☐ |
| 2 | Khởi tạo mới `schema_clean.sql` và `full_seed_data.sql` không lỗi; đăng nhập được 3 tài khoản mẫu. | ☐ |
| 3 | Cơ chế phân quyền hoạt động chính xác: chặn thiếu/sai token (`401`/`403`), chặn User gọi API Admin (`403`), chặn IDOR (`403`). | ☐ |
| 4 | Luồng mua hàng khép kín hoạt động chính xác: giỏ hàng cộng dồn, đặt hàng trừ kho, vượt kho rollback, hủy đơn hoàn kho. | ☐ |
| 5 | Tính năng quản trị đầy đủ: quản lý danh mục/sách (upload ảnh Cloudinary), nhập kho, duyệt đơn, duyệt bình luận, Dashboard thống kê đúng đơn `Đã giao`. | ☐ |
| 6 | Giao diện Client và Admin hiển thị ổn định trên Desktop/Tablet/Mobile, không có lỗi Console. | ☐ |
| 7 | Bộ kiểm thử tự động `npm test` (Unit + Integration) đạt `fail 0, skipped 0` và Newman đạt `0 failed`. | ☐ |
| 8 | Đóng gói Docker chạy được từ mã nguồn sạch bằng 1 lệnh `docker compose up -d --build`. | ☐ |
| 9 | Pipeline GitHub Actions (3 stage) đạt trạng thái xanh trên nhánh `main` và môi trường Production hoạt động ổn định. | ☐ |
| 10 | Không rò rỉ khóa bí mật (`.env`, `SECRET`) trong mã nguồn hoặc lịch sử Git; `README.md` hướng dẫn cài đặt đầy đủ. | ☐ |
