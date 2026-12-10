# 📚 Hệ thống Website Bán Sách Trực Tuyến — Bookstore

[![CI/CD - Bookstore Backend](https://github.com/DuyDev98/Bookstore-Jira/actions/workflows/ci.yml/badge.svg)](https://github.com/DuyDev98/Bookstore-Jira/actions/workflows/ci.yml)
![Docker](https://img.shields.io/badge/Docker-20--alpine%20%2B%20MySQL%208.0-2496ED?logo=docker&logoColor=white)
![GHCR](https://img.shields.io/badge/GHCR-ghcr.io%2Fduydev98%2Fbookstore--jira-181717?logo=github)
![Railway](https://img.shields.io/badge/Production-Railway%20Online-0B0D0E?logo=railway)

Hệ thống thương mại điện tử bán sách trực tuyến (Fullstack Node.js/Express + MySQL 8.0), áp dụng đầy đủ quy trình kỹ thuật phần mềm hiện đại: **Phân quyền RBAC**, **Unit Test & API Integration Test**, **Đóng gói Docker & Docker Compose**, và **Pipeline CI/CD tự động trên GitHub Actions**.

- 🌐 **Demo Production (Railway):** https://bookstore-jira-production.up.railway.app/
- 📦 **Docker Image Registry (GHCR):** `ghcr.io/duydev98/bookstore-jira:latest`

---

## 1. Cấu trúc thư mục chính

```text
Book-Store/
├── .github/workflows/
│   └── ci.yml                  # Pipeline CI/CD 3 giai đoạn (Test -> Docker/GHCR -> Railway CD)
├── Backend/
│   ├── database/               # Schema MySQL 8.0 & bộ dữ liệu thực tế 322 đầu sách
│   ├── postman/                # Bộ Postman Collection & 2 Environment (Local / Production)
│   ├── src/
│   │   ├── config/             # Kết nối MySQL Pool, tự động khởi tạo & seed dữ liệu
│   │   ├── controller/         # Xử lý nghiệp vụ Sách, Giỏ hàng, Đơn hàng, Đánh giá, Admin
│   │   ├── middleware/         # JWT Authentication & Phân quyền RBAC (authMiddleware.js)
│   │   ├── model/              # Tầng truy vấn CSDL & Transaction ACID (trừ/hoàn tồn kho)
│   │   ├── public/             # Giao diện Người dùng & Trang quản trị Admin
│   │   └── router/             # Định tuyến RESTful Web API
│   ├── tests/                  # Bộ Unit Test & MySQL API Integration Test tự động
│   ├── Dockerfile              # Multi-stage build (node:20-alpine) + HEALTHCHECK
│   ├── .dockerignore           # Tối ưu dung lượng image & bảo mật biến môi trường
│   └── docker-compose.yml      # Triển khai đồng thời App + MySQL 8.0 + Volume + Network
└── README.md
```

---

## 2. Hướng dẫn chạy nhanh bằng Docker Compose (Khuyên dùng)

Chỉ cần máy đã cài **Docker Desktop**, không cần cài thủ công Node.js hay MySQL:

```bash
cd Backend

# 1. Tạo file .env (nếu chạy trên máy mới chưa có .env)
# Có thể dùng cấu hình mặc định: DB_USER=root, DB_PASSWORD=, DB_NAME=bookstore_nodejs, JWT_SECRET=bookstore_secret

# 2. Build và khởi chạy toàn bộ hệ thống (Web/API + MySQL 8.0) ở chế độ nền
docker compose up -d --build

# 3. Kiểm tra trạng thái sức khỏe (healthy) của 2 container
docker compose ps
```

- **Trang chủ & Web API:** `http://localhost:5001`
- **Trang Quản trị Admin:** `http://localhost:5001/admin`
- **Cổng MySQL ánh xạ ra máy host:** `localhost:3307` (tránh xung đột với MySQL `3306` cài sẵn trên máy)
- **Dừng hệ thống:** `docker compose down` (thêm cờ `-v` nếu muốn xóa cả dữ liệu trong volume `db_data`).

> **Chạy nhanh từ Image đã đóng gói trên GitHub Container Registry:**
> ```bash
> docker pull ghcr.io/duydev98/bookstore-jira:latest
> ```

---

## 3. Cơ chế Phân quyền RBAC & Tài khoản kiểm thử

Hệ thống kiểm soát truy cập ở **phía Server** (`src/middleware/authMiddleware.js`) theo 3 lớp:

| Middleware | Phạm vi bảo vệ | Phản hồi khi vi phạm |
| :--- | :--- | :--- |
| `verifyToken` | Xác thực danh tính qua chữ ký số `JWT` (`Authorization: Bearer <token>`) | `401 Unauthorized` (thiếu token) / `403 Forbidden` (token sai/hết hạn) |
| `requireAdmin` | **Role-level RBAC:** Chỉ cho phép vai trò `Admin` thêm/sửa/xóa Sách, Danh mục, Tác giả, NXB, duyệt trạng thái Đơn hàng | `403 Forbidden` |
| `requireOwnerOrAdmin` | **Row-level Security:** Khách hàng chỉ được xem/sửa Giỏ hàng, Đơn hàng, Hồ sơ thuộc đúng `MaKH` của chính mình | `403 Forbidden` |

### Tài khoản mẫu (được khởi tạo sẵn)
| Vai trò | Tên đăng nhập (`Username`) | Mật khẩu (`PassWord`) | Quyền hạn |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `123456` | Toàn quyền quản trị hệ thống, kho sách, đơn hàng |
| **Khách hàng** | `khachhang1` | `123456` | Mua sắm, quản lý giỏ hàng, đặt/hủy đơn của chính mình |

---

## 4. Kiểm thử Phần mềm (Unit Test, Integration Test & Postman)

### 4.1. Chạy bộ Unit Test & API Integration Test tự động
Dự án sử dụng `node:test` theo cấu trúc **Arrange – Act – Assert (AAA)**, tự động khởi tạo Database kiểm thử độc lập (`bookstore_ci_test`) để không ảnh hưởng dữ liệu thật và tự dọn dẹp (`cleanup`) sau khi chạy xong:

```bash
cd Backend
npm test
```
Bộ 16 kịch bản kiểm thử bao phủ:
1. `01-codebase-integrity.test.js`: Kiểm tra cấu trúc module, router và tính toàn vẹn mã nguồn.
2. `02-auth-and-domain-unit.test.js`: Unit Test cô lập cho middleware `verifyToken`, `requireAdmin`, `requireOwnerOrAdmin` (dùng Mock Request/Response) và logic nghiệp vụ.
3. `03-database-and-api-integration.test.js`: Integration Test gọi HTTP thật kiểm chứng đăng ký/đăng nhập JWT, RBAC (`200/401/403`), Transaction đặt hàng chống âm kho (ACID Rollback), hủy đơn hoàn kho và đánh giá sản phẩm sau khi giao thành công.

### 4.2. Kiểm thử API với Postman Collection Runner
Trong thư mục `Backend/postman/` đã đóng gói sẵn:
- `Bookstore_API.postman_collection.json` (14 request chia theo 4 nhóm: *Auth & JWT*, *Public API*, *RBAC 401/403/200*, *E2E Order & Cleanup*).
- `Bookstore_Local_Docker.postman_environment.json` (`http://localhost:5001`)
- `Bookstore_Production_Railway.postman_environment.json` (`https://bookstore-jira-production.up.railway.app`)

**Cách chạy:**
- **Qua giao diện Postman:** Mở Postman $\rightarrow$ **Import** cả 3 file $\rightarrow$ Chọn Environment mong muốn ở góc phải trên $\rightarrow$ Bấm **Run Collection** để Postman tự động đăng nhập lấy JWT, gắn Bearer Token kiểm thử phân quyền và dọn dẹp đơn hàng thử nghiệm.
- **Qua dòng lệnh tự động (Newman CLI — tích hợp trong CI):**
  ```bash
  cd Backend
  npm run test:postman
  ```

---

## 5. Quy trình CI/CD tự động (GitHub Actions)

Mỗi khi có `push` hoặc `pull_request` vào nhánh `main`, workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) tự động thực thi tuần tự 3 giai đoạn:

1. **Stage 1 — `CI - Lint & Integration Tests`**: Kiểm tra cú pháp toàn bộ mã nguồn JS và chạy bộ Unit + MySQL 8.0 Integration Test.
2. **Stage 2 — `Docker - Build, Container Smoke Test & Push GHCR`** *(chỉ chạy khi Stage 1 PASS)*: Build image từ `Dockerfile`, khởi chạy container thật (`docker run`) kiểm tra kết nối MySQL & API `/api/sach`, sau đó gắn tag (`:latest`, `:main`, `:sha-...`) đẩy lên **GitHub Container Registry (`ghcr.io`)**.
3. **Stage 3 — `CD - Deploy to Railway & Production Smoke Test`** *(chỉ chạy trên nhánh `main` khi Stage 2 PASS)*: Tự động triển khai bản mới lên Railway Production và chạy Smoke Test xác nhận website thực tế phản hồi ổn định.
