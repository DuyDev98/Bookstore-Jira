# Kịch Bản Thuyết Trình & Test API — Bookstore (Kèm Demo Bảo Mật RBAC)

Tài liệu được sắp xếp **theo đúng trình tự thuyết trình demo trực tiếp** (dùng được cho **Thunder Client**, **Postman**, hoặc **curl**).

- **Base URL Production (Railway):** `https://bookstore-jira-production.up.railway.app`
- **Base URL Local (Docker):** `http://localhost:5001`

> **Tài khoản mẫu mặc định (tạo sẵn khi khởi tạo DB):**
> - **Admin:** `Username`: `admin` | `PassWord`: `123456`
> - **User (Khách hàng):** `Username`: `khachhang1` | `PassWord`: `123456`

---

## Phần 1: API Public (Không cần đăng nhập)

**Mục đích :** Chứng minh khách vãng lai có thể xem sản phẩm bình thường mà không cần token.

### Bước 1.1 — Xem danh sách sách
- **Method & URL:** `GET https://bookstore-jira-production.up.railway.app/api/sach`
- **Auth:** Không cần
- **Kết quả kỳ vọng:** `200 OK` — trả về danh sách sách.

### Bước 1.2 — Đăng ký tài khoản User mới (hoặc dùng `khachhang1`)
- **Method & URL:** `POST https://bookstore-jira-production.up.railway.app/api/user/signup`
- **Body (JSON):**
  ```json
  {
    "Username": "demo_user01",
    "PassWord": "Password123!"
  }
  ```
- **Kết quả kỳ vọng:** `200 OK` (`status: "OK"`). Hệ thống mặc định gán vai trò `User`, không cho tự nâng lên `Admin`.

---

## Phần 2: Demo Bảo Mật Authentication (`401 Unauthorized`)

**Mục đích thuyết trình:** Chứng minh hệ thống chặn hoàn toàn các request chưa đăng nhập (thiếu JWT Token).

### Bước 2.1 — Gọi API bảo mật khi KHÔNG có Token
- **Method & URL:** `POST https://bookstore-jira-production.up.railway.app/api/sach` *(hoặc `GET /api/orders`)*
- **Auth / Headers:** Để trống (không gửi `Authorization`)
- **Middleware chặn:** `verifyToken` trong `Backend/src/middleware/authMiddleware.js`
- **Kết quả kỳ vọng:** **`401 Unauthorized`**
  ```json
  {
    "status": "ERR",
    "message": "Bạn chưa đăng nhập (Thiếu Token)"
  }
  ```

---

## Phần 3: Bảo Mật RBAC — User Thường Bị Chặn `403 Forbidden`

**Mục đích ** Chứng minh **Phân quyền theo vai trò (RBAC)** hoạt động đúng: tài khoản `User` dù đã đăng nhập hợp lệ vẫn **không thể** gọi API của `Admin` hoặc xem/sửa dữ liệu của `User` khác.

### Bước 3.1 — Đăng nhập bằng tài khoản User thường
- **Method & URL:** `POST https://bookstore-jira-production.up.railway.app/api/user/login`
- **Body (JSON):**
  ```json
  {
    "Username": "khachhang1",
    "PassWord": "123456"
  }
  ```
- **Kết quả kỳ vọng:** `200 OK` — copy giá trị `token` và `data.MaKH` (lưu làm `USER_TOKEN`).

### Bước 3.2 — [RBAC] User thường gọi API quản trị Sách → Chặn `403`
- **Method & URL:** `POST https://bookstore-jira-production.up.railway.app/api/sach`
- **Auth:** `Bearer <USER_TOKEN>`
- **Middleware chặn:** `verifyToken` → **`requireAdmin`**
- **Kết quả kỳ vọng:** **`403 Forbidden`**
  ```json
  {
    "status": "ERR",
    "message": "Không có quyền Admin"
  }
  ```

### Bước 3.3 — [RBAC] User thường gọi API xem toàn bộ Đơn hàng → Chặn `403`
- **Method & URL:** `GET https://bookstore-jira-production.up.railway.app/api/orders`
- **Auth:** `Bearer <USER_TOKEN>`
- **Middleware chặn:** `verifyToken` → **`requireAdmin`**
- **Kết quả kỳ vọng:** **`403 Forbidden`** (`Không có quyền Admin`)

### Bước 3.4 — [RBAC - Chống IDOR] User thường xem dữ liệu của khách hàng khác → Chặn `403`
- **Method & URL:** `GET https://bookstore-jira-production.up.railway.app/api/orders/customer/999` *(thay `999` bằng `MaKH` khác với `MaKH` của `khachhang1`)*
- **Auth:** `Bearer <USER_TOKEN>`
- **Middleware chặn:** `verifyToken` → **`requireOwnerOrAdmin`**
- **Kết quả kỳ vọng:** **`403 Forbidden`** (không cho phép xem đơn hàng của người khác).

---

## Phần 4: Luồng Nghiệp Vụ Hợp Lệ Của User

**Mục đích thuyết trình:** Chứng minh User vẫn thao tác đầy đủ các chức năng mua hàng của mình khi có token hợp lệ.

### Bước 4.1 — Thêm sách vào giỏ hàng
- **Method & URL:** `POST https://bookstore-jira-production.up.railway.app/api/cart/add`
- **Auth:** `Bearer <USER_TOKEN>`
- **Body (JSON):**
  ```json
  {
    "MaSach": 1,
    "SoLuong": 1
  }
  ```
- **Kết quả kỳ vọng:** `200 OK` (`status: "OK"`).

### Bước 4.2 — Xem giỏ hàng của chính mình
- **Method & URL:** `GET https://bookstore-jira-production.up.railway.app/api/cart/<MA_KH>`
- **Auth:** `Bearer <USER_TOKEN>`
- **Kết quả kỳ vọng:** `200 OK` — hiển thị sản phẩm vừa thêm.

### Bước 4.3 — Đặt hàng (`POST /api/orders/create`)
- **Method & URL:** `POST https://bookstore-jira-production.up.railway.app/api/orders/create`
- **Auth:** `Bearer <USER_TOKEN>`
- **Body (JSON):**
  ```json
  {
    "MaKH": 1,
    "TenNguoiNhan": "Nguyen Van An",
    "SDT": "0912345678",
    "DiaChiGiaoHang": "123 Cau Giay, Ha Noi",
    "GhiChu": "Giao gio hanh chinh",
    "PhuongThucThanhToan": "COD"
  }
  ```
  *(Thay `MaKH` bằng đúng `data.MaKH` của tài khoản đang đăng nhập.)*
- **Kết quả kỳ vọng:** `200 OK` / `201 Created` — tạo đơn hàng và trừ tồn kho.

---

## Phần 5: Demo Quyền Admin Hợp Lệ (`200 OK`)

**Mục đích thuyết trình:** Chứng minh khi đăng nhập bằng tài khoản `Admin`, các API bị chặn `403` ở Phần 3 sẽ thực thi thành công.

### Bước 5.1 — Đăng nhập tài khoản Admin
- **Method & URL:** `POST https://bookstore-jira-production.up.railway.app/api/user/login`
- **Body (JSON):**
  ```json
  {
    "Username": "admin",
    "PassWord": "123456"
  }
  ```
- **Kết quả kỳ vọng:** `200 OK`, `data.VaiTro === "Admin"`. Copy `token` làm `ADMIN_TOKEN`.

### Bước 5.2 — [RBAC] Admin xem toàn bộ Đơn hàng → Thành công `200`
- **Method & URL:** `GET https://bookstore-jira-production.up.railway.app/api/orders`
- **Auth:** `Bearer <ADMIN_TOKEN>`
- **Kết quả kỳ vọng:** `200 OK` — trả về danh sách toàn bộ đơn hàng trong hệ thống.

### Bước 5.3 — [RBAC] Admin xem thống kê sách sắp hết hàng → Thành công `200`
- **Method & URL:** `GET https://bookstore-jira-production.up.railway.app/api/sach/thong-ke/sap-het-hang`
- **Auth:** `Bearer <ADMIN_TOKEN>`
- **Kết quả kỳ vọng:** `200 OK` — trả về danh sách sách tồn kho thấp.

---

## Phần 6: Chạy Tự Động Toàn Bộ Kịch Bản RBAC & E2E Bằng 1 Lệnh (Newman)

Nếu muốn show cho giảng viên thấy bộ test chạy tự động 14 request (bao gồm kiểm tra `401`, `403`, và luồng mua hàng) trên Production:

```bash
cd Backend
npx --yes newman@6.2.1 run postman/Bookstore_API.postman_collection.json -e postman/Bookstore_Production_Railway.postman_environment.json
```

---

## Phụ lục: Bảng Tổng Hợp Phân Quyền RBAC Theo Nhóm API

| Nhóm API | Public (Không cần Token) | User (`verifyToken` / `requireOwnerOrAdmin`) | Chỉ Admin (`requireAdmin`) |
|---|---|---|---|
| **User** (`/api/user`) | `POST /signup`, `POST /login`, `POST /google-login` | — | `POST /admin/signup` |
| **Sách** (`/api/sach`) | `GET /`, `GET /:id`, `GET /related/:id` | — | `POST /`, `PUT /:id`, `DELETE /:id`, `PUT /:id/nhap-hang`, `GET /thong-ke/*` |
| **Danh mục / Loại / Tác giả / NXB** | `GET /`, `GET /:id` | — | `POST /`, `PUT /:id`, `DELETE /:id` |
| **Giỏ hàng** (`/api/cart`) | — | `GET /:MaKH`, `POST /add`, `POST /update`, `POST /remove` | — |
| **Đơn hàng** (`/api/orders`) | `GET /best-sellers` | `GET /customer/:maKH`, `POST /create`, `GET /:id`, `PUT /:id/cancel` | `GET /`, `PUT /:id/status`, `DELETE /:id/items/:bookId` |
| **Khách hàng** (`/api/khachhang`) | — | `GET /:id`, `PUT /:id` | `GET /`, `POST /`, `DELETE /:id` |
| **Bình luận** (`/api/binhluan`) | `GET /:MaSach` | `POST /add` | `GET /admin/all`, `PUT /admin/status/:id`, `DELETE /admin/delete/:id` |
