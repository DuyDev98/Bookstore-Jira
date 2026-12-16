# HƯỚNG DẪN KIỂM THỬ CHI TIẾT TỪNG BƯỚC — BOOKSTORE WEB API

> Tài liệu này mô tả **toàn bộ tiến trình kiểm thử** hệ thống Bookstore (Node.js + Express + MySQL), sắp xếp theo đúng thứ tự thực hiện/thuyết trình demo. Mỗi bước đều ghi rõ: **Mục đích → Tiền điều kiện → Request (Method, URL, Header, Body) → Thao tác thực hiện → Kết quả kỳ vọng → Giải thích (code xử lý) → Lỗi thường gặp**.
>
> Dùng được với **Postman**, **Thunder Client** (VS Code) hoặc **curl**.

---

## MỤC LỤC

- [Phần 0: Chuẩn bị môi trường kiểm thử](#phần-0-chuẩn-bị-môi-trường-kiểm-thử)
- [Phần 1: API Public (không cần đăng nhập)](#phần-1-api-public-không-cần-đăng-nhập)
- [Phần 2: Đăng ký & Đăng nhập (Authentication)](#phần-2-đăng-ký--đăng-nhập-authentication)
- [Phần 3: Bảo mật — Chặn request thiếu/sai Token (401 / 403)](#phần-3-bảo-mật--chặn-request-thiếusai-token-401--403)
- [Phần 4: Phân quyền RBAC — User thường bị chặn API Admin (403)](#phần-4-phân-quyền-rbac--user-thường-bị-chặn-api-admin-403)
- [Phần 5: Chống IDOR — Không được xem/sửa dữ liệu người khác (403)](#phần-5-chống-idor--không-được-xemsửa-dữ-liệu-người-khác-403)
- [Phần 6: Luồng nghiệp vụ mua hàng của User (E2E)](#phần-6-luồng-nghiệp-vụ-mua-hàng-của-user-e2e)
- [Phần 7: Hủy đơn & Hoàn kho tự động](#phần-7-hủy-đơn--hoàn-kho-tự-động)
- [Phần 8: Quyền Admin hợp lệ (200 OK)](#phần-8-quyền-admin-hợp-lệ-200-ok)
- [Phần 9: Bình luận — Kiểm duyệt trước khi hiển thị](#phần-9-bình-luận--kiểm-duyệt-trước-khi-hiển-thị)
- [Phần 10: Kiểm thử tự động bằng Newman (Postman CLI)](#phần-10-kiểm-thử-tự-động-bằng-newman-postman-cli)
- [Phần 11: Kiểm thử tự động bằng `npm test` (Unit + Integration)](#phần-11-kiểm-thử-tự-động-bằng-npm-test-unit--integration)
- [Phần 12: Kiểm thử trên CI/CD (GitHub Actions)](#phần-12-kiểm-thử-trên-cicd-github-actions)
- [Phụ lục A: Bảng tổng hợp phân quyền RBAC](#phụ-lục-a-bảng-tổng-hợp-phân-quyền-rbac)
- [Phụ lục B: Bảng tổng hợp mã lỗi & thông báo](#phụ-lục-b-bảng-tổng-hợp-mã-lỗi--thông-báo)
- [Phụ lục C: Checklist kiểm thử (đánh dấu khi demo)](#phụ-lục-c-checklist-kiểm-thử-đánh-dấu-khi-demo)

---

## Phần 0: Chuẩn bị môi trường kiểm thử

### Bước 0.1 — Xác định môi trường test

| Môi trường | Base URL | Khi nào dùng |
|---|---|---|
| **Production (Railway)** | `https://bookstore-jira-production.up.railway.app` | Demo trực tiếp với giảng viên, không cần cài gì |
| **Local (Docker)** | `http://localhost:5001` | Test trên máy cá nhân, có thể reset dữ liệu thoải mái |

> [!WARNING]
> Trên **Production**, các bước *nhập kho*, *đặt hàng*, *duyệt bình luận* sẽ **thay đổi dữ liệu thật**. Luôn thực hiện bước **Hủy đơn (Phần 7)** sau khi đặt hàng để hoàn lại tồn kho.

### Bước 0.2 — (Chỉ Local) Khởi động hệ thống bằng Docker

1. Mở terminal tại thư mục `Book-Store/Backend`.
2. Tạo file cấu hình môi trường (nếu chưa có):
   ```powershell
   Copy-Item .env.example .env
   ```
3. Mở `.env` và điền tối thiểu các biến:
   ```env
   DB_USER=root
   DB_PASSWORD=123456          # mật khẩu MySQL trong container (tự đặt)
   DB_NAME=bookstore_db
   PORT=5001
   JWT_SECRET=bookstore_secret_key
   ACCESS_TOKEN_SECRET=bookstore_secret_key
   ```
4. Build và chạy 2 container (`bookstore_db` – MySQL 8.0, `bookstore_app` – Node.js):
   ```powershell
   docker compose up -d --build
   ```
5. Kiểm tra trạng thái:
   ```powershell
   docker compose ps
   ```
   - **Kỳ vọng:** `bookstore_db` ở trạng thái `healthy`, `bookstore_app` ở trạng thái `running`.
6. Xem log ứng dụng để chắc chắn server đã chạy:
   ```powershell
   docker compose logs -f app
   ```
   - **Kỳ vọng:** thấy dòng `Server running at http://localhost:5001`.
7. Mở trình duyệt vào `http://localhost:5001` → trang chủ Bookstore hiển thị là thành công.

> [!NOTE]
> Khi container MySQL khởi tạo **lần đầu**, Docker tự động import 2 file:
> - `database/schema_clean.sql` → tạo bảng
> - `database/full_seed_data.sql` → dữ liệu mẫu (sách, tài khoản, khách hàng...)
>
> Muốn **reset sạch dữ liệu** về ban đầu: `docker compose down -v` rồi `docker compose up -d --build`.
>
> MySQL trong Docker được map ra cổng **3307** của máy (tránh trùng MySQL cài sẵn ở 3306).

### Bước 0.3 — Tài khoản mẫu có sẵn (từ `full_seed_data.sql`)

| Vai trò | Username | Password | MaKH | Dùng để |
|---|---|---|---|---|
| **Admin** | `admin` | `123456` | — | Test quyền quản trị |
| **User** | `khachhang1` | `123456` | `1` | Tài khoản khách hàng chính |
| **User** | `khachhang2` | `123456` | `2` | Tài khoản "người khác" để test chống IDOR |

### Bước 0.4 — Chuẩn bị công cụ (Postman / Thunder Client)

1. **Import Collection & Environment** (khuyến nghị):
   - Postman → `Import` → chọn 3 file trong `Backend/postman/`:
     - `Bookstore_API.postman_collection.json`
     - `Bookstore_Local_Docker.postman_environment.json`
     - `Bookstore_Production_Railway.postman_environment.json`
   - Góc trên bên phải chọn Environment tương ứng (Local hoặc Production).
2. **Hoặc tạo biến thủ công** trong Environment:

| Biến | Giá trị ban đầu | Ý nghĩa |
|---|---|---|
| `baseUrl` | `https://bookstore-jira-production.up.railway.app` hoặc `http://localhost:5001` | Địa chỉ server |
| `customerToken` | *(để trống — sẽ lấy ở Bước 2.4)* | JWT của `khachhang1` |
| `otherToken` | *(để trống — sẽ lấy ở Bước 2.5)* | JWT của `khachhang2` |
| `adminToken` | *(để trống — sẽ lấy ở Bước 2.6)* | JWT của `admin` |
| `maKH` | `1` | Mã khách hàng của `khachhang1` |
| `sampleBookId` | `1` | Mã sách dùng để test |
| `lastOrderId` | *(để trống — sẽ lấy ở Bước 6.4)* | Mã đơn vừa đặt |

3. **Cách gắn Token** cho một request:
   - Tab **Authorization** → Type: **Bearer Token** → Token: `{{customerToken}}`
   - Hoặc tab **Headers** → thêm `Authorization: Bearer {{customerToken}}`

> [!TIP]
> Middleware `verifyToken` chấp nhận **cả 2 dạng**: `Bearer <token>` và `<token>` (không có chữ Bearer).

4. Với request có Body: tab **Body** → chọn **raw** → kiểu **JSON**.

---

## Phần 1: API Public (không cần đăng nhập)

**Mục đích:** Chứng minh khách vãng lai có thể xem sản phẩm bình thường mà **không cần token**.

### Bước 1.1 — Xem danh sách sách
| Mục | Nội dung |
|---|---|
| **Method & URL** | `GET {{baseUrl}}/api/sach` |
| **Auth** | Không cần |
| **Body** | Không có |

**Thao tác:** Tạo request mới → chọn `GET` → dán URL → **Send**.

**Kết quả kỳ vọng:** `200 OK`
```json
{
  "data": [
    {
      "MaSach": 1,
      "TenSach": "...",
      "GiaBan": 120000,
      "SoLuongTon": 50,
      "PhanTramGiamGia": 10,
      "...": "..."
    }
  ]
}
```
**Cần kiểm tra:**
- [ ] Status = `200`
- [ ] `data` là mảng, không rỗng
- [ ] Mỗi phần tử có `MaSach`, `TenSach`, `GiaBan`
- [ ] Ghi lại 1 `MaSach` có `SoLuongTon >= 2` → gán vào biến `sampleBookId`

**Code xử lý:** `SachRouter.js` → `router.get("/", sachController.getAll)` (không có middleware bảo vệ).

### Bước 1.2 — Xem chi tiết 1 cuốn sách
| Mục | Nội dung |
|---|---|
| **Method & URL** | `GET {{baseUrl}}/api/sach/{{sampleBookId}}` |
| **Auth** | Không cần |

**Kết quả kỳ vọng:** `200 OK` — trả về object sách có `MaSach` đúng bằng `sampleBookId`.

**Test âm (negative):** gọi `GET {{baseUrl}}/api/sach/999999` → **`404 Not Found`**
```json
{ "message": "Không tìm thấy sách" }
```

### Bước 1.3 — Xem sách liên quan
- **Method & URL:** `GET {{baseUrl}}/api/sach/related/{{sampleBookId}}`
- **Kết quả kỳ vọng:** `200 OK` — mảng các sách cùng danh mục/thể loại.

### Bước 1.4 — Xem danh mục, loại sách, tác giả, NXB
Lần lượt gọi (đều **không cần token**):

| Request | Kỳ vọng |
|---|---|
| `GET {{baseUrl}}/api/danhmuc` | `200 OK`, `status: "OK"`, `data` là mảng danh mục |
| `GET {{baseUrl}}/api/loaisach` | `200 OK` |
| `GET {{baseUrl}}/api/tacgia` | `200 OK` |
| `GET {{baseUrl}}/api/nxb` | `200 OK` |

### Bước 1.5 — Xem sách bán chạy & bình luận công khai
| Request | Kỳ vọng |
|---|---|
| `GET {{baseUrl}}/api/orders/best-sellers` | `200 OK` — danh sách sách bán chạy cho trang chủ |
| `GET {{baseUrl}}/api/binhluan/{{sampleBookId}}` | `200 OK` — **chỉ** các bình luận đã được Admin duyệt |

---

## Phần 2: Đăng ký & Đăng nhập (Authentication)

**Mục đích:** Kiểm tra luồng tạo tài khoản, chặn trùng lặp, chặn sai mật khẩu và cấp JWT.

> [!IMPORTANT]
> API đăng ký/đăng nhập **luôn trả HTTP `200`**, kết quả thành công hay thất bại nằm ở trường **`status`** trong body (`"OK"` hoặc `"ERR"`). Khi kiểm tra phải đọc body, không chỉ nhìn status code.

### Bước 2.1 — Đăng ký tài khoản User mới
| Mục | Nội dung |
|---|---|
| **Method & URL** | `POST {{baseUrl}}/api/user/signup` |
| **Auth** | Không cần |
| **Body (JSON)** | xem dưới |

```json
{
  "Username": "demo_user01",
  "PassWord": "Password123!"
}
```
> Mỗi lần demo nên đổi Username (vd: `demo_user02`, `demo_user03`...) để không bị trùng.

**Kết quả kỳ vọng:** `200 OK`
```json
{
  "status": "OK",
  "message": "Tạo tài khoản thành công",
  "data": { "Username": "demo_user01", "VaiTro": "User", "MaKH": 7 }
}
```
**Cần kiểm tra:**
- [ ] `status = "OK"`
- [ ] `data.VaiTro = "User"` → hệ thống **tự gán vai trò User**, không cho người dùng tự nâng lên Admin
- [ ] `data.MaKH > 0` → hệ thống **tự tạo bản ghi khách hàng** tương ứng
- [ ] Mật khẩu được **băm bằng bcrypt** trước khi lưu DB (kiểm tra bảng `user` sẽ thấy chuỗi `$2b$...`)

**Thử nâng quyền (bảo mật):** gửi thêm `"VaiTro": "Admin"` trong body → tài khoản tạo ra vẫn là `User` (controller chỉ đọc `Username`, `PassWord`).

### Bước 2.2 — Đăng ký trùng Username (negative)
- Gửi lại **đúng body** ở Bước 2.1.
- **Kết quả kỳ vọng:** `200 OK` nhưng:
  ```json
  { "status": "ERR", "message": "Tài khoản đã tồn tại" }
  ```

### Bước 2.3 — Đăng ký thiếu thông tin (negative)
- Body: `{ "Username": "abc" }` (thiếu `PassWord`)
- **Kết quả kỳ vọng:** `{ "status": "ERR", "message": "Nhập đầy đủ thông tin" }`

### Bước 2.4 — Đăng nhập tài khoản User (`khachhang1`) → lấy `customerToken`
| Mục | Nội dung |
|---|---|
| **Method & URL** | `POST {{baseUrl}}/api/user/login` |
| **Body (JSON)** | `{ "Username": "khachhang1", "PassWord": "123456" }` |

**Kết quả kỳ vọng:** `200 OK`
```json
{
  "status": "OK",
  "message": "Đăng nhập thành công",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9....",
  "data": { "Username": "khachhang1", "VaiTro": "User", "MaKH": 1 }
}
```
**Thao tác sau khi nhận kết quả:**
1. Copy giá trị **`access_token`** → dán vào biến `customerToken`.
2. Copy `data.MaKH` → dán vào biến `maKH` (thường là `1`).

> [!TIP]
> Trong Postman có thể tự động lưu bằng tab **Tests** (Scripts → Post-response):
> ```javascript
> const json = pm.response.json();
> pm.environment.set("customerToken", json.access_token);
> pm.environment.set("maKH", String(json.data.MaKH));
> ```

**Kiểm tra nội dung JWT (tùy chọn):** dán token vào https://jwt.io → phần payload chứa `MaKH`, `isAdmin: false`, thời hạn `exp`.

### Bước 2.5 — Đăng nhập `khachhang2` → lấy `otherToken`
- Body: `{ "Username": "khachhang2", "PassWord": "123456" }`
- Lưu `access_token` vào biến **`otherToken`** (dùng ở Phần 5 để giả làm "người khác").

### Bước 2.6 — Đăng nhập Admin → lấy `adminToken`
- Body: `{ "Username": "admin", "PassWord": "123456" }`
- **Kết quả kỳ vọng:** `200 OK`, `data.VaiTro = "Admin"`.
- Lưu `access_token` vào biến **`adminToken`**.

### Bước 2.7 — Đăng nhập sai mật khẩu (negative)
- Body: `{ "Username": "khachhang1", "PassWord": "SaiMatKhau999" }`
- **Kết quả kỳ vọng:**
  ```json
  { "status": "ERR", "message": "Mật khẩu không chính xác" }
  ```
- [ ] Body **không** có trường `access_token`.

### Bước 2.8 — Đăng nhập tài khoản không tồn tại (negative)
- Body: `{ "Username": "khong_ton_tai_xyz", "PassWord": "123456" }`
- **Kết quả kỳ vọng:** `{ "status": "ERR", "message": "Tài khoản không tồn tại" }`

---

## Phần 3: Bảo mật — Chặn request thiếu/sai Token (401 / 403)

**Mục đích:** Chứng minh hệ thống chặn hoàn toàn request chưa đăng nhập hoặc dùng token giả.

**Middleware chịu trách nhiệm:** `verifyToken` trong `Backend/src/middleware/authMiddleware.js`.

### Bước 3.1 — Gọi API bảo mật khi KHÔNG có Token → `401`
| Mục | Nội dung |
|---|---|
| **Method & URL** | `POST {{baseUrl}}/api/cart/add` |
| **Auth / Headers** | **Để trống** — tab Authorization chọn *No Auth* |
| **Body** | `{ "MaSach": 1, "SoLuong": 1 }` |

**Kết quả kỳ vọng:** **`401 Unauthorized`**
```json
{ "status": "ERR", "message": "Bạn chưa đăng nhập (Thiếu Token)" }
```
**Lặp lại với các API khác** (đều phải ra `401`):
- [ ] `GET {{baseUrl}}/api/orders`
- [ ] `POST {{baseUrl}}/api/sach`
- [ ] `GET {{baseUrl}}/api/cart/1`
- [ ] `GET {{baseUrl}}/api/khachhang`

### Bước 3.2 — Gọi API với Token giả/sai chữ ký → `403`
| Mục | Nội dung |
|---|---|
| **Method & URL** | `GET {{baseUrl}}/api/cart/1` |
| **Header** | `Authorization: Bearer abc.def.ghi` |

**Kết quả kỳ vọng:** **`403 Forbidden`**
```json
{ "status": "ERR", "message": "Token hết hạn hoặc không hợp lệ" }
```
**Giải thích:** `jwt.verify()` kiểm tra chữ ký bằng `ACCESS_TOKEN_SECRET`. Token bị sửa 1 ký tự hoặc tự tạo đều bị từ chối.

**Biến thể nên thử:**
- [ ] Sửa 1 ký tự cuối của `customerToken` thật → vẫn `403`.
- [ ] Gửi token **không có chữ `Bearer`** (chỉ chuỗi token hợp lệ) → **được chấp nhận** (`200`), chứng minh middleware hỗ trợ cả 2 định dạng.

---

## Phần 4: Phân quyền RBAC — User thường bị chặn API Admin (403)

**Mục đích:** Chứng minh tài khoản `User` dù **đã đăng nhập hợp lệ** vẫn **không thể** gọi API dành cho `Admin`.

**Chuỗi middleware:** `verifyToken` (qua) → **`requireAdmin`** (chặn vì `isAdmin = false`).

**Áp dụng cho tất cả bước trong phần này:** Header `Authorization: Bearer {{customerToken}}`.

**Kết quả kỳ vọng chung:** **`403 Forbidden`**
```json
{ "status": "ERR", "message": "Không có quyền Admin" }
```

### Bước 4.1 — User thêm sách mới
- `POST {{baseUrl}}/api/sach` — Body: `{ "TenSach": "Sach hack", "GiaBan": 1000 }`
- [ ] Kỳ vọng: `403` — sách **không** được tạo.

### Bước 4.2 — User nhập thêm hàng vào kho
- `PUT {{baseUrl}}/api/sach/{{sampleBookId}}/nhap-hang` — Body: `{ "soLuong": 2 }`
- [ ] Kỳ vọng: `403` — tồn kho **không đổi** (gọi lại Bước 1.2 để đối chiếu `SoLuongTon`).

### Bước 4.3 — User sửa / xóa sách
- `PUT {{baseUrl}}/api/sach/{{sampleBookId}}` — Body: `{ "GiaBan": 1 }` → [ ] `403`
- `DELETE {{baseUrl}}/api/sach/{{sampleBookId}}` → [ ] `403`

### Bước 4.4 — User xem toàn bộ đơn hàng hệ thống
- `GET {{baseUrl}}/api/orders` → [ ] `403`

### Bước 4.5 — User tự đổi trạng thái đơn hàng
- `PUT {{baseUrl}}/api/orders/1/status` — Body: `{ "status": "Đã giao" }` → [ ] `403`

### Bước 4.6 — User xem thống kê quản trị
- `GET {{baseUrl}}/api/sach/thong-ke/sap-het-hang` → [ ] `403`
- `GET {{baseUrl}}/api/sach/thong-ke/bieu-do` → [ ] `403`

### Bước 4.7 — User thao tác danh mục / tác giả / NXB / loại sách
- `POST {{baseUrl}}/api/danhmuc` — Body: `{ "TenDanhMuc": "Hack", "ParentID": null }` → [ ] `403`
- Tương tự `POST /api/tacgia`, `POST /api/nxb`, `POST /api/loaisach` → [ ] đều `403`

### Bước 4.8 — User xem danh sách khách hàng / tạo tài khoản Admin
- `GET {{baseUrl}}/api/khachhang` → [ ] `403`
- `POST {{baseUrl}}/api/user/admin/signup` — Body: `{ "Username": "fake_admin", "PassWord": "123" }` → [ ] `403`

### Bước 4.9 — User duyệt / xóa bình luận
- `GET {{baseUrl}}/api/binhluan/admin/all` → [ ] `403`
- `PUT {{baseUrl}}/api/binhluan/admin/status/1` — Body: `{ "status": "approved" }` → [ ] `403`

---

## Phần 5: Chống IDOR — Không được xem/sửa dữ liệu người khác (403)

**Mục đích:** Chứng minh **Row-Level Security**: User A (`khachhang1`, MaKH = 1) không thể truy cập dữ liệu của User B (`khachhang2`, MaKH = 2) bằng cách đổi ID trên URL/body.

**Middleware:** `verifyToken` → **`requireOwnerOrAdmin`** (so sánh `req.user.MaKH` trong token với `MaKH` trên URL/body/query).

**Kết quả kỳ vọng chung:** **`403 Forbidden`**
```json
{ "status": "ERR", "message": "Bạn không có quyền truy cập dữ liệu của người dùng khác" }
```

### Bước 5.1 — Xem lịch sử đơn hàng của khách khác
- `GET {{baseUrl}}/api/orders/customer/2` — Header: `Bearer {{customerToken}}` (token của MaKH 1)
- [ ] Kỳ vọng: `403`
- **Đối chứng:** `GET {{baseUrl}}/api/orders/customer/1` với cùng token → [ ] `200 OK` (xem được đơn của chính mình).

### Bước 5.2 — Xem / sửa hồ sơ khách hàng khác
- `GET {{baseUrl}}/api/khachhang/2` — Header: `Bearer {{customerToken}}` → [ ] `403`
- `PUT {{baseUrl}}/api/khachhang/2` — Body: `{ "HoTen": "Bi sua trai phep" }` → [ ] `403`
- **Đối chứng:** `GET {{baseUrl}}/api/khachhang/1` → [ ] `200`

### Bước 5.3 — Đặt hàng giả danh người khác
- `POST {{baseUrl}}/api/orders/create` — Header: `Bearer {{customerToken}}`
- Body có `"MaKH": 2` (khác MaKH trong token):
  ```json
  {
    "MaKH": 2,
    "TenNguoiNhan": "Gia danh",
    "SDT": "0900000000",
    "DiaChiGiaoHang": "Ha Noi"
  }
  ```
- [ ] Kỳ vọng: `403` — không tạo đơn.

### Bước 5.4 — Giỏ hàng luôn lấy theo Token (không theo URL)
- `GET {{baseUrl}}/api/cart/2` — Header: `Bearer {{customerToken}}`
- **Kết quả:** `200 OK` nhưng dữ liệu trả về là **giỏ của MaKH = 1** (chủ token), **không phải** giỏ của MaKH 2.
- **Giải thích:** `CartController.get` dùng `req.user.MaKH` lấy từ token, bỏ qua tham số `:MaKH` trên URL → không thể xem trộm giỏ người khác.

### Bước 5.5 — Xem chi tiết / hủy đơn của người khác
*(Thực hiện sau khi có `lastOrderId` ở Bước 6.4)*
- `GET {{baseUrl}}/api/orders/{{lastOrderId}}` — Header: `Bearer {{otherToken}}` → [ ] `403`
  ```json
  { "status": "ERR", "message": "Bạn không có quyền xem đơn hàng của người khác" }
  ```
- `PUT {{baseUrl}}/api/orders/{{lastOrderId}}/cancel` — Header: `Bearer {{otherToken}}` → [ ] `403`
  ```json
  { "status": "ERR", "message": "Bạn không có quyền hủy đơn hàng của người khác" }
  ```

---

## Phần 6: Luồng nghiệp vụ mua hàng của User (E2E)

**Mục đích:** Chứng minh User đăng nhập hợp lệ vẫn thao tác **đầy đủ** chức năng mua hàng: thêm giỏ → xem giỏ → đặt hàng → trừ kho → dọn giỏ.

**Header chung:** `Authorization: Bearer {{customerToken}}`

### Bước 6.1 — Ghi nhận tồn kho ban đầu
- `GET {{baseUrl}}/api/sach/{{sampleBookId}}`
- Ghi lại: `SoLuongTon = ______` (gọi là **S0**), `GiaBan = ______`, `PhanTramGiamGia = ______`.

### Bước 6.2 — Thêm sách vào giỏ hàng
| Mục | Nội dung |
|---|---|
| **Method & URL** | `POST {{baseUrl}}/api/cart/add` |
| **Body (JSON)** | `{ "MaSach": {{sampleBookId}}, "SoLuong": 1 }` |

**Kết quả kỳ vọng:** `200 OK`
```json
{ "status": "OK", "message": "Đã thêm vào giỏ hàng!" }
```
**Test âm:** Body thiếu `MaSach` → `400` `{ "message": "Thiếu mã sách" }`.

### Bước 6.3 — Xem giỏ hàng của chính mình
- `GET {{baseUrl}}/api/cart/{{maKH}}`
- **Kết quả kỳ vọng:** `200 OK`
  ```json
  {
    "status": "OK",
    "info": { "MaGioHang": 1, "MaKH": 1 },
    "data": [ { "MaSach": 1, "SoLuong": 1, "ThanhTien": 108000, "...": "..." } ],
    "tongTien": 108000
  }
  ```
- **Cần kiểm tra:**
  - [ ] Sách vừa thêm có trong `data`
  - [ ] `tongTien > 0` và là **số** (không bị lỗi `NaN` hay nối chuỗi)
  - [ ] `ThanhTien` = `GiaBan × (1 − PhanTramGiamGia/100) × SoLuong` (đã áp dụng giảm giá)

**(Tùy chọn) Cập nhật / xóa trong giỏ:**
- `POST {{baseUrl}}/api/cart/update` — Body: `{ "MaSach": {{sampleBookId}}, "SoLuong": 2 }` → `200`, `"Đã cập nhật"`
- `POST {{baseUrl}}/api/cart/update` với `SoLuong: 0` → sản phẩm bị xóa khỏi giỏ
- `POST {{baseUrl}}/api/cart/remove` — Body: `{ "MaSach": {{sampleBookId}} }` → `200`, `"Đã xóa"`

> Nếu đã xóa, hãy thêm lại bằng Bước 6.2 trước khi đặt hàng.

### Bước 6.4 — Đặt hàng (COD)
| Mục | Nội dung |
|---|---|
| **Method & URL** | `POST {{baseUrl}}/api/orders/create` |
| **Body (JSON)** | xem dưới |

```json
{
  "MaKH": {{maKH}},
  "TenNguoiNhan": "Nguyễn Văn An",
  "SDT": "0912345678",
  "DiaChiGiaoHang": "123 Cầu Giấy, Hà Nội",
  "GhiChu": "Giao giờ hành chính",
  "PhuongThucThanhToan": "COD"
}
```
> `MaKH` **phải trùng** với `data.MaKH` của tài khoản đang đăng nhập (nếu khác → `403`, xem Bước 5.3).

**Kết quả kỳ vọng:** `200 OK`
```json
{
  "status": "OK",
  "message": "Đặt hàng thành công!",
  "data": { "success": true, "orderId": 25, "total": 108000 }
}
```
**Thao tác:** Lưu `data.orderId` vào biến **`lastOrderId`**.

**Cần kiểm tra:**
- [ ] `data.total` bằng `tongTien` ở Bước 6.3 (server **tự tính lại giá từ DB**, không tin giá client gửi lên)
- [ ] Đơn được tạo với trạng thái `Chờ xác nhận`

**Giải thích:** `OrderService.createClientOrder` chạy trong **Transaction** (`beginTransaction` → `commit` / `rollback`): kiểm tra giỏ → kiểm tra tồn kho → tính tiền → tạo đơn → tạo chi tiết đơn → trừ kho → xóa giỏ.

### Bước 6.5 — Xác nhận tồn kho đã bị trừ
- `GET {{baseUrl}}/api/sach/{{sampleBookId}}`
- [ ] Kỳ vọng: `SoLuongTon = S0 − 1`

### Bước 6.6 — Xác nhận giỏ hàng đã được dọn
- `GET {{baseUrl}}/api/cart/{{maKH}}`
- [ ] Kỳ vọng: `data` là mảng rỗng `[]`.

### Bước 6.7 — Xem lịch sử & chi tiết đơn của chính mình
- `GET {{baseUrl}}/api/orders/customer/{{maKH}}` → [ ] `200`, có đơn `lastOrderId`
- `GET {{baseUrl}}/api/orders/{{lastOrderId}}` → [ ] `200`, có thông tin đơn và danh sách sách

### Bước 6.8 — Các trường hợp đặt hàng lỗi (negative)

| # | Kịch bản | Cách tạo | Kỳ vọng |
|---|---|---|---|
| a | **Giỏ hàng trống** | Đặt hàng ngay sau Bước 6.6 | `400` — `"Giỏ hàng trống, không thể thanh toán!"` |
| b | **Thiếu thông tin giao hàng** | Bỏ trường `SDT` hoặc `DiaChiGiaoHang` | `400` — `"Vui lòng nhập đầy đủ thông tin giao hàng!"` |
| c | **Vượt tồn kho** | `cart/update` với `SoLuong` lớn hơn `SoLuongTon` rồi đặt hàng | Không phải `200` — `Sách "..." trong kho không đủ (còn X cuốn, bạn đặt Y cuốn)!` |

**Với kịch bản (c), kiểm tra thêm:**
- [ ] Gọi lại `GET /api/sach/{{sampleBookId}}` → `SoLuongTon` **giữ nguyên** (Transaction đã **rollback**, không trừ kho một phần).
- [ ] Sau đó `cart/remove` hoặc `cart/update` về số lượng hợp lệ để dọn giỏ.

---

## Phần 7: Hủy đơn & Hoàn kho tự động

**Mục đích:** Chứng minh khi hủy đơn, sách được **hoàn trả về kho**, và không cho hủy đơn đã giao.

### Bước 7.1 — Chủ đơn hủy đơn vừa đặt
| Mục | Nội dung |
|---|---|
| **Method & URL** | `PUT {{baseUrl}}/api/orders/{{lastOrderId}}/cancel` |
| **Header** | `Authorization: Bearer {{customerToken}}` |

**Kết quả kỳ vọng:** `200 OK`
```json
{ "message": "Đã hủy đơn hàng thành công!" }
```

### Bước 7.2 — Xác nhận tồn kho đã được hoàn
- `GET {{baseUrl}}/api/sach/{{sampleBookId}}`
- [ ] Kỳ vọng: `SoLuongTon = S0` (trở lại như ban đầu ở Bước 6.1).

### Bước 7.3 — Hủy lại đơn đã hủy (negative)
- Gửi lại request Bước 7.1.
- [ ] Kỳ vọng: `400` — `{ "message": "Đơn hàng này đã được hủy trước đó" }` → kho **không** bị cộng 2 lần.

### Bước 7.4 — Admin đổi trạng thái đơn đã hủy (negative)
- `PUT {{baseUrl}}/api/orders/{{lastOrderId}}/status` — Header: `Bearer {{adminToken}}` — Body: `{ "status": "Đã giao" }`
- [ ] Kỳ vọng: `400` — `"Không thể cập nhật trạng thái của đơn hàng đã hủy"`

### Bước 7.5 — Không cho hủy đơn đã giao / đang giao (negative)
1. Đặt một đơn mới (lặp lại Bước 6.2 → 6.4), lưu `lastOrderId` mới.
2. Admin chuyển đơn sang `Đã giao`:
   - `PUT {{baseUrl}}/api/orders/{{lastOrderId}}/status` — Header: `Bearer {{adminToken}}`
   - Body: `{ "status": "Đã giao" }` → [ ] `200` — `"Cập nhật trạng thái thành công!"`
3. User thử hủy:
   - `PUT {{baseUrl}}/api/orders/{{lastOrderId}}/cancel` — Header: `Bearer {{customerToken}}`
   - [ ] Kỳ vọng: `400` — `"Không thể hủy đơn hàng đang ở trạng thái 'Đã giao'"`
4. [ ] Tồn kho **không** được hoàn (vì hàng đã giao).

> [!CAUTION]
> Trên **Production**, bước 7.5 tạo ra một đơn "Đã giao" thật và trừ kho vĩnh viễn. Chỉ nên làm trên **Local**.

---

## Phần 8: Quyền Admin hợp lệ (200 OK)

**Mục đích:** Chứng minh các API bị chặn `403` ở Phần 4 sẽ **thực thi thành công** khi dùng tài khoản Admin.

**Header chung:** `Authorization: Bearer {{adminToken}}`

### Bước 8.1 — Admin xem toàn bộ đơn hàng
- `GET {{baseUrl}}/api/orders`
- [ ] Kỳ vọng: `200 OK` — mảng toàn bộ đơn của **mọi** khách hàng.

### Bước 8.2 — Admin xem lịch sử đơn của bất kỳ khách nào
- `GET {{baseUrl}}/api/orders/customer/2` → [ ] `200` (Admin vượt qua `requireOwnerOrAdmin`).

### Bước 8.3 — Admin nhập thêm hàng vào kho
- `PUT {{baseUrl}}/api/sach/{{sampleBookId}}/nhap-hang` — Body: `{ "soLuong": 2 }`
- [ ] Kỳ vọng: `200` — `{ "message": "Nhập hàng thành công" }`
- [ ] Gọi `GET /api/sach/{{sampleBookId}}` → `SoLuongTon` tăng thêm 2.
- **Test âm:** Body `{ "soLuong": "abc" }` → `400` — `"Dữ liệu không hợp lệ! Vui lòng kiểm tra lại số lượng."`

### Bước 8.4 — Admin cập nhật trạng thái đơn
- `PUT {{baseUrl}}/api/orders/{{lastOrderId}}/status` — Body: `{ "status": "Đang xử lý" }` → [ ] `200`
- **Trạng thái hợp lệ:** `Chờ xác nhận`, `Đang xử lý`, `Đang giao`, `Đã giao`, `Đã hủy`
- **Test âm:** Body `{ "status": "Bay ve troi" }` → [ ] `400` — `"Trạng thái không hợp lệ"`
- **Lưu ý:** Gửi `"Đã hủy"` sẽ tự động gọi luồng hủy đơn **có hoàn kho**.

### Bước 8.5 — Admin xem thống kê
- `GET {{baseUrl}}/api/sach/thong-ke/sap-het-hang` → [ ] `200` — có trường `count` (số sách tồn kho thấp) và danh sách sách.
- `GET {{baseUrl}}/api/sach/thong-ke/bieu-do` → [ ] `200` — `{ "revenue": [...], "topSelling": [...] }`
  - [ ] Doanh thu **chỉ tính** đơn ở trạng thái `Đã giao`.

### Bước 8.6 — Admin quản lý danh mục (CRUD)
1. **Thêm:** `POST {{baseUrl}}/api/danhmuc` — Body: `{ "TenDanhMuc": "Kỹ Năng Sống", "ParentID": null }` → [ ] `201 Created`
2. **Kiểm tra:** `GET {{baseUrl}}/api/danhmuc` → [ ] danh mục mới xuất hiện, ghi lại `MaDanhMuc`.
3. **Sửa:** `PUT {{baseUrl}}/api/danhmuc/<MaDanhMuc>` — Body: `{ "TenDanhMuc": "Kỹ Năng Sống 2", "ParentID": null }` → [ ] `200`
4. **Xóa:** `DELETE {{baseUrl}}/api/danhmuc/<MaDanhMuc>` → [ ] `200`

### Bước 8.7 — Admin quản lý khách hàng & tạo Admin mới
- `GET {{baseUrl}}/api/khachhang` → [ ] `200` — danh sách toàn bộ khách hàng.
- `POST {{baseUrl}}/api/user/admin/signup` — Body: `{ "Username": "admin_demo01", "PassWord": "Admin@123" }` → [ ] `200`, `status: "OK"`, `data.VaiTro = "Admin"`.

### Bước 8.8 — (Tùy chọn) Admin thêm sách mới có ảnh bìa
- `POST {{baseUrl}}/api/sach` — Body dạng **form-data** (không phải JSON):

| Key | Type | Value ví dụ |
|---|---|---|
| `TenSach` | Text | `Clean Code` |
| `GiaBan` | Text | `200000` |
| `SoLuongTon` | Text | `10` |
| `MaTG` / `MaNXB` / `MaLoaiSach` / `MaDanhMuc` | Text | `1` |
| `AnhBia` | **File** | chọn ảnh `.jpg/.png/.webp` |

- [ ] Kỳ vọng: `201` — `{ "message": "Thêm thành công sách mới" }` (ảnh được upload lên Cloudinary).
- Yêu cầu: biến `CLOUDINARY_*` trong `.env` phải đúng.

---

## Phần 9: Bình luận — Kiểm duyệt trước khi hiển thị

**Mục đích:** Chứng minh bình luận mới ở trạng thái **chờ duyệt (`pending`)**, chỉ hiển thị công khai sau khi Admin duyệt.

### Bước 9.1 — User gửi bình luận
- `POST {{baseUrl}}/api/binhluan/add` — Header: `Bearer {{customerToken}}`
  ```json
  {
    "MaKH": {{maKH}},
    "MaSach": {{sampleBookId}},
    "NoiDung": "Sách in rất đẹp, đóng gói chắc chắn!"
  }
  ```
- [ ] Kỳ vọng: `200 OK`.
- **Test âm:** không có token → `401`; `MaKH` khác chủ token → `403`.

### Bước 9.2 — Bình luận chưa hiển thị công khai
- `GET {{baseUrl}}/api/binhluan/{{sampleBookId}}` (không cần token)
- [ ] Kỳ vọng: bình luận vừa gửi **chưa** có trong danh sách.

### Bước 9.3 — Admin tìm bình luận chờ duyệt
- `GET {{baseUrl}}/api/binhluan/admin/all` — Header: `Bearer {{adminToken}}`
- [ ] Tìm bình luận vừa gửi, trạng thái `pending`, ghi lại `MaBL`.

### Bước 9.4 — User thử tự duyệt (negative)
- `PUT {{baseUrl}}/api/binhluan/admin/status/<MaBL>` — Header: `Bearer {{customerToken}}` — Body: `{ "status": "approved" }`
- [ ] Kỳ vọng: `403` — `"Không có quyền Admin"`.

### Bước 9.5 — Admin duyệt bình luận
- Cùng request trên nhưng Header: `Bearer {{adminToken}}` → [ ] `200`.

### Bước 9.6 — Bình luận đã hiển thị công khai
- `GET {{baseUrl}}/api/binhluan/{{sampleBookId}}`
- [ ] Kỳ vọng: có bình luận với `NoiDung` = `"Sách in rất đẹp, đóng gói chắc chắn!"`.

### Bước 9.7 — (Tùy chọn) Admin xóa bình luận
- `DELETE {{baseUrl}}/api/binhluan/admin/delete/<MaBL>` — Header: `Bearer {{adminToken}}` → [ ] `200`.

---

## Phần 10: Kiểm thử tự động bằng Newman (Postman CLI)

**Mục đích:** Chạy tự động **14 request / 21 assertion** (đăng nhập, public API, 401/403/200, IDOR, mua hàng, hủy đơn hoàn kho) chỉ bằng 1 lệnh.

### Bước 10.1 — Cài đặt
- Cần Node.js ≥ 18. Newman tự tải qua `npx`, không cần cài trước.

### Bước 10.2 — Chạy trên Local Docker
```powershell
cd Backend
npm run test:postman
```
*(tương đương `npx --yes newman@6.2.1 run postman/Bookstore_API.postman_collection.json -e postman/Bookstore_Local_Docker.postman_environment.json`)*

### Bước 10.3 — Chạy trên Production
```powershell
cd Backend
npx --yes newman@6.2.1 run postman/Bookstore_API.postman_collection.json -e postman/Bookstore_Production_Railway.postman_environment.json
```

### Bước 10.4 — Đọc kết quả
Thứ tự request trong collection:

| # | Request | Kỳ vọng |
|---|---|---|
| 1.1 | Đăng nhập Khách hàng → lưu `customerToken`, `maKH` | `200`, `VaiTro = User`, < 1500ms |
| 1.2 | Đăng nhập Admin → lưu `adminToken` | `200`, `VaiTro = Admin` |
| 1.3 | Đăng nhập sai mật khẩu | `status = ERR`, không có token |
| 2.1 | Danh sách sách → lưu `sampleBookId` (sách có tồn ≥ 2) | `200`, có `MaSach/TenSach/GiaBan` |
| 2.2 | Chi tiết sách theo `sampleBookId` | `200`, đúng ID |
| 2.3 | Danh sách danh mục | `200` |
| 3.1 | Thêm giỏ **không token** | `401` |
| 3.2 | User gọi API nhập kho | `403` |
| 3.3 | Admin gọi API nhập kho | `200` |
| 3.4 | User xem đơn của MaKH 99999 | `403` |
| 4.1 | Thêm sách vào giỏ | `200` |
| 4.2 | Xem giỏ hàng | `200`, `tongTien > 0` |
| 4.3 | Đặt hàng COD → lưu `lastOrderId` | `200`, `orderId > 0` |
| 4.4 | Hủy đơn vừa đặt (cleanup, hoàn kho) | `200` |

**Kết quả đạt:** bảng tổng kết cuối có cột `failed = 0` ở cả dòng `requests` và `assertions`.

> [!TIP]
> Xuất báo cáo HTML để nộp: thêm `-r cli,htmlextra --reporter-htmlextra-export report.html` (cần `npm i -g newman-reporter-htmlextra`).

---

## Phần 11: Kiểm thử tự động bằng `npm test` (Unit + Integration)

### Bước 11.1 — Các bộ test hiện có (`Backend/tests/`)

| File | Loại | Nội dung chính |
|---|---|---|
| `01-codebase-integrity.test.js` | Kiểm tra mã nguồn | Import đúng hoa/thường (chạy được trên Linux), SQL dùng tên bảng chữ thường, frontend không hardcode `localhost:5001`, schema đủ bảng cốt lõi |
| `02-auth-and-domain-unit.test.js` | Unit test | `verifyToken`, `requireAdmin`, `requireOwnerOrAdmin`; tính giá sale (kể cả biên 100%, chuỗi số, undefined); bcrypt `$2b$`/`$2y$`; validate `CartController`, `OrderController` |
| `03-database-and-api-integration.test.js` | Integration test (MySQL thật) | 8 kịch bản E2E qua HTTP thật (xem Bước 11.4) |

### Bước 11.2 — Chuẩn bị MySQL cho Integration test
Bộ test 03 tự tạo database riêng **`bookstore_ci_test`**, import `schema_clean.sql`, tạo tài khoản `ci_admin`, chạy test, rồi **tự xóa** database khi xong → **không ảnh hưởng dữ liệu thật**.

- **Dùng MySQL trong Docker** (cổng 3307):
  ```powershell
  cd Backend
  $env:DB_HOST="127.0.0.1"; $env:DB_PORT="3307"; $env:DB_USER="root"; $env:DB_PASSWORD="<DB_PASSWORD trong .env>"
  npm test
  ```
- **Dùng MySQL cài sẵn trên máy** (cổng 3306):
  ```powershell
  $env:DB_PORT="3306"; $env:DB_PASSWORD="<mật khẩu root>"
  npm test
  ```

> [!NOTE]
> Nếu không kết nối được MySQL, các test Integration sẽ được **bỏ qua (skip)** kèm cảnh báo `[Integration Test] Bỏ qua do MySQL local chưa bật`. Riêng trên CI (`CI=true`) thì sẽ **báo lỗi** thay vì bỏ qua.

### Bước 11.3 — Chạy riêng từng file (khi cần debug)
```powershell
node --test tests/01-codebase-integrity.test.js
node --test tests/02-auth-and-domain-unit.test.js
node --test tests/03-database-and-api-integration.test.js
```

### Bước 11.4 — Diễn giải 8 kịch bản Integration (file 03)

| # | Kịch bản | Điểm kiểm tra chính |
|---|---|---|
| 1 | Đăng ký, chặn trùng, đăng nhập | Signup trả `MaKH > 0`; trùng → `ERR`; sai mật khẩu → `ERR`; đúng → có `access_token`; Admin có `VaiTro = Admin` |
| 2 | Thêm sách & nhập kho | User nhập kho → `403`; Admin nhập +5 → tồn từ 10 lên **15** |
| 3 | Giỏ hàng có bảo mật | Không token → `401`; thêm 3 cuốn giá 200.000đ giảm 20% → `tongTien = 480.000` |
| 4 | Đặt hàng & Rollback ACID | Đặt 50 cuốn (vượt kho 15) → thất bại, kho **giữ nguyên 15**; đặt 3 cuốn → `total = 480.000`, kho còn **12**, giỏ trống |
| 5 | Hủy đơn & hoàn kho | Người khác hủy → `403`; chủ hủy → kho về **15**; User đổi trạng thái → `403`; Admin đổi đơn đã hủy → lỗi; đơn mới 2 cuốn "Đã giao" → không hủy được, kho **13**; doanh thu = **320.000** (chỉ đơn đã giao) |
| 6 | Bình luận chờ duyệt | Mới gửi → `pending`, chưa hiển thị; User tự duyệt → `403`; Admin duyệt → hiển thị |
| 7 | CRUD danh mục & chi tiết sách | User thêm danh mục → `403`; Admin thêm → `201`, xuất hiện trong danh sách |
| 8 | Lịch sử & chi tiết đơn (Ownership) | Người khác xem lịch sử/chi tiết → `403`; chủ xem → `200`, có ≥ 2 đơn |

### Bước 11.5 — Đọc kết quả
Cuối output có dạng:
```
# tests  NN
# pass   NN
# fail   0
# skipped 0
```
- **Đạt:** `fail = 0` và `skipped = 0` (nếu `skipped > 0` nghĩa là MySQL chưa kết nối được → kiểm tra lại Bước 11.2).

---

## Phần 12: Kiểm thử trên CI/CD (GitHub Actions)

File cấu hình: `.github/workflows/ci.yml` — tự chạy khi **push** hoặc tạo **Pull Request** vào nhánh `main`.

### Bước 12.1 — Stage 1: Lint & Test
1. Khởi động service **MySQL 8.0** (chờ healthcheck `mysqladmin ping`).
2. Cài Node.js 20 → `npm ci`.
3. Kiểm tra cú pháp toàn bộ file JS: `node --check`.
4. Chạy `npm test` với `CI=true` (Integration test **bắt buộc** chạy, không được skip).

### Bước 12.2 — Stage 2: Docker
1. Build Docker image (có cache layer).
2. Chạy thử container thật kết nối MySQL (smoke test).
3. Push image lên **GHCR** (GitHub Container Registry).

### Bước 12.3 — Kiểm tra kết quả
1. Vào repo GitHub → tab **Actions**.
2. Chọn lần chạy mới nhất → tất cả job có dấu ✅ xanh là đạt.
3. Nếu ❌ đỏ → bấm vào job → xem log bước bị lỗi.

---

## Phụ lục A: Bảng tổng hợp phân quyền RBAC

| Nhóm API | Public (không cần Token) | User (`verifyToken` / `requireOwnerOrAdmin`) | Chỉ Admin (`requireAdmin`) |
|---|---|---|---|
| **User** (`/api/user`) | `POST /signup`, `POST /login`, `POST /logout`, `POST /change-password`, `POST /google-login`, `GET /firebase-config` | — | `POST /admin/signup` |
| **Sách** (`/api/sach`) | `GET /`, `GET /:id`, `GET /related/:id` | — | `POST /`, `PUT /:id`, `DELETE /:id`, `PUT /:id/nhap-hang`, `GET /thong-ke/sap-het-hang`, `GET /thong-ke/bieu-do` |
| **Danh mục / Loại / Tác giả / NXB** | `GET /`, `GET /:id` | — | `POST /`, `PUT /:id`, `DELETE /:id` |
| **Giỏ hàng** (`/api/cart`) | — | `GET /:MaKH`, `POST /add`, `POST /update`, `POST /remove` *(luôn theo MaKH trong token)* | — |
| **Đơn hàng** (`/api/orders`) | `GET /best-sellers` | `GET /customer/:maKH`, `POST /create`, `GET /:id`, `PUT /:id/cancel` | `GET /`, `PUT /:id/status`, `DELETE /:id/items/:bookId` |
| **Khách hàng** (`/api/khachhang`) | — | `GET /:id`, `PUT /:id` | `GET /`, `POST /`, `DELETE /:id` |
| **Bình luận** (`/api/binhluan`) | `GET /:MaSach` | `POST /add` | `GET /admin/all`, `PUT /admin/status/:id`, `DELETE /admin/delete/:id` |

---

## Phụ lục B: Bảng tổng hợp mã lỗi & thông báo

| HTTP | Nguồn | Thông báo | Khi nào xảy ra |
|---|---|---|---|
| `401` | `verifyToken` | `Bạn chưa đăng nhập (Thiếu Token)` | Không gửi header `Authorization` |
| `403` | `verifyToken` | `Token hết hạn hoặc không hợp lệ` | Token sai chữ ký / hết hạn / bị sửa |
| `403` | `requireAdmin` | `Không có quyền Admin` | User thường gọi API Admin |
| `403` | `requireOwnerOrAdmin` | `Bạn không có quyền truy cập dữ liệu của người dùng khác` | MaKH trên URL/body khác MaKH trong token |
| `403` | `OrderController` | `Bạn không có quyền xem / hủy đơn hàng của người khác` | Xem/hủy đơn không thuộc về mình |
| `400` | `OrderController` | `Vui lòng nhập đầy đủ thông tin giao hàng!` | Thiếu `MaKH`/`TenNguoiNhan`/`SDT`/`DiaChiGiaoHang` |
| `400` | `OrderService` | `Giỏ hàng trống, không thể thanh toán!` | Đặt hàng khi giỏ rỗng |
| `500` | `OrderService` | `Sách "..." trong kho không đủ (...)` | Đặt vượt tồn kho (đã rollback) |
| `400` | `OrderService` | `Đơn hàng này đã được hủy trước đó` | Hủy đơn 2 lần |
| `400` | `OrderService` | `Không thể hủy đơn hàng đang ở trạng thái '...'` | Hủy đơn `Đang giao` / `Đã giao` |
| `400` | `OrderService` | `Trạng thái không hợp lệ` | Admin gửi trạng thái ngoài danh sách |
| `400` | `CartController` | `Thiếu mã sách` | `cart/add` thiếu `MaSach` |
| `400` | `SachController` | `Dữ liệu không hợp lệ! Vui lòng kiểm tra lại số lượng.` | Nhập kho với `soLuong` không phải số |
| `404` | `SachController` | `Không tìm thấy sách` | ID sách không tồn tại |
| `200` + `ERR` | `UserService` | `Tài khoản đã tồn tại` / `Mật khẩu không chính xác` / `Tài khoản không tồn tại` / `Nhập đầy đủ thông tin` | Lỗi nghiệp vụ đăng ký/đăng nhập |

---

## Phụ lục C: Checklist kiểm thử (đánh dấu khi demo)

| # | Hạng mục | Kỳ vọng | Kết quả |
|---|---|---|---|
| 1 | Xem danh sách / chi tiết sách không token | `200` | ☐ |
| 2 | Đăng ký User mới, vai trò mặc định `User` | `OK` | ☐ |
| 3 | Đăng ký trùng | `ERR` | ☐ |
| 4 | Đăng nhập User / Admin, nhận `access_token` | `200` | ☐ |
| 5 | Đăng nhập sai mật khẩu | `ERR`, không có token | ☐ |
| 6 | Gọi API bảo mật không token | `401` | ☐ |
| 7 | Gọi API với token giả | `403` | ☐ |
| 8 | User gọi API Admin (sách, đơn, thống kê, danh mục...) | `403` | ☐ |
| 9 | User xem đơn / hồ sơ của người khác (IDOR) | `403` | ☐ |
| 10 | User đặt hàng giả danh MaKH khác | `403` | ☐ |
| 11 | Thêm giỏ → xem giỏ → `tongTien` đúng giá sale | `200` | ☐ |
| 12 | Đặt hàng → kho giảm, giỏ trống | `200` | ☐ |
| 13 | Đặt vượt kho → kho giữ nguyên (rollback) | Lỗi | ☐ |
| 14 | Hủy đơn → kho hoàn lại | `200` | ☐ |
| 15 | Hủy đơn 2 lần / hủy đơn đã giao | `400` | ☐ |
| 16 | Admin xem toàn bộ đơn, cập nhật trạng thái | `200` | ☐ |
| 17 | Admin nhập kho, xem thống kê | `200` | ☐ |
| 18 | Admin CRUD danh mục | `201`/`200` | ☐ |
| 19 | Bình luận chờ duyệt → Admin duyệt → hiển thị | `200` | ☐ |
| 20 | Newman: 14 request, 0 failed | Pass | ☐ |
| 21 | `npm test`: fail = 0, skipped = 0 | Pass | ☐ |
| 22 | GitHub Actions: tất cả job ✅ | Pass | ☐ |
