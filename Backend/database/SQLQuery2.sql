-- ====================================================================
-- HỆ THỐNG QUẢN LÝ VÀ BÁN SÁCH TRỰC TUYẾN (BOOKSTORE E-COMMERCE)
-- DATABASE DDL SCHEMA (PHIÊN BẢN CHUẨN HOÁ TỐI ƯU TOÀN DIỆN)
-- Đảm bảo tương thích 100% với Node.js Backend & dbdiagram.io
--
-- ĐỢT SỬA NÀY (so với bản trước):
--   1. Xoá bảng hoadon/chitiethoadon — không có code nào trong Backend/src
--      dùng được chúng (payment.controller.js, hoadon.controller.js đều
--      import sai tên file, chưa từng chạy; comment cũ của chính file này
--      cũng ghi "bảng tương thích tránh lỗi TRUNCATE" — tức là rác).
--      Đơn hàng thật của hệ thống dùng donhang/chitietdonhang.
--   2. donhang.TrangThai đổi sang ENUM đúng 5 giá trị mà
--      Backend/src/public/categories/admin/dashboard.html thực sự nhận
--      diện (switch-case getStatusBadge + so sánh "đã giao"/"đã hủy").
--      Giá trị DEFAULT cũ 'ChoDuyet' không khớp với case nào ở dashboard
--      (dashboard không có "ChoDuyet"/"Chờ duyệt", chỉ có "Chờ xác nhận")
--      nên đơn mới tạo luôn hiển thị badge xám mặc định sai trạng thái.
--      Đã đổi DEFAULT thành 'Chờ xác nhận' và sửa kèm 1 dòng trong
--      Backend/src/services/orderService.js (TrangThai: "ChoDuyet" ->
--      "Chờ xác nhận") để khớp với ENUM mới — nếu không sửa dòng đó,
--      mọi đơn hàng mới sẽ bị MySQL từ chối insert (strict mode).
--   3. binhluan.TrangThai đổi sang ENUM('pending','approved') — đúng
--      2 giá trị duy nhất mà binhluan.model.js dùng, không đổi hành vi.
--   4. Ghi chú rõ chủ đích của khachhang.Username NULLable + ON DELETE
--      SET NULL (giữ lịch sử mua hàng khi tài khoản đăng nhập bị xoá).
--   5. sach.GiaSale / sach.IsSale chuyển thành GENERATED ALWAYS AS
--      (STORED), tính thẳng từ GiaBan + PhanTramGiamGia — không còn là
--      cột tự do có thể lệch dữ liệu. Đã sửa đồng bộ 2 file:
--        - Backend/src/modules/sach.model.js: SQL_CREATE/SQL_UPDATE bỏ
--          GiaSale khỏi danh sách cột INSERT/UPDATE (generated column
--          không cho ghi tay — MySQL sẽ lỗi nếu còn truyền giá trị).
--        - Backend/src/services/sach.services.js: bỏ hàm
--          calculateSalePrice() và tham số giaSale khi gọi create()/
--          update() — không cần tính tay nữa, DB tự tính.
--      Đã xác minh an toàn: frontend admin (quan_li_sach.html) chỉ ĐỌC
--      GiaSale để hiển thị và tự suy ra isSale = PhanTramGiamGia > 0 ở
--      phía client — chưa từng gửi GiaSale/IsSale lên server, nên không
--      có chỗ nào khác cần sửa thêm.
-- ====================================================================

DROP DATABASE IF EXISTS bookstore;
CREATE DATABASE bookstore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bookstore;

-- Tắt kiểm tra khóa ngoại tạm thời để khởi tạo schema
SET FOREIGN_KEY_CHECKS = 0;

-- ====================================================================
-- 1. BẢNG TÀI KHOẢN (user)
-- ====================================================================
DROP TABLE IF EXISTS user;
CREATE TABLE user (
  Username VARCHAR(50) PRIMARY KEY,
  PassWord VARCHAR(100) NOT NULL,
  VaiTro VARCHAR(20) NOT NULL DEFAULT 'customer'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 2. BẢNG KHÁCH HÀNG (khachhang)
-- Username cố ý cho phép NULL + ON DELETE SET NULL: khi tài khoản đăng
-- nhập (user) bị xoá, khách hàng vẫn giữ nguyên trong bảng này để không
-- mất lịch sử đơn hàng/bình luận đã gắn với MaKH — đây là chủ đích,
-- không phải thiếu sót.
-- ====================================================================
DROP TABLE IF EXISTS khachhang;
CREATE TABLE khachhang (
  MaKH INT AUTO_INCREMENT PRIMARY KEY,
  Username VARCHAR(50) UNIQUE,
  HoTen VARCHAR(100) NOT NULL,
  DiaChi VARCHAR(255) DEFAULT NULL,
  SDienThoai VARCHAR(15) DEFAULT NULL,
  Email VARCHAR(100) DEFAULT NULL,
  CONSTRAINT fk_khachhang_user FOREIGN KEY (Username) REFERENCES user(Username)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 3. BẢNG TÁC GIẢ (tacgia)
-- ====================================================================
DROP TABLE IF EXISTS tacgia;
CREATE TABLE tacgia (
  MaTG INT AUTO_INCREMENT PRIMARY KEY,
  TenTG VARCHAR(100) NOT NULL,
  NamSinh INT DEFAULT NULL,
  QueQuan VARCHAR(100) DEFAULT NULL,
  NamMat INT DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 4. BẢNG NHÀ XUẤT BẢN (nhaxuatban)
-- ====================================================================
DROP TABLE IF EXISTS nhaxuatban;
CREATE TABLE nhaxuatban (
  MaNXB INT AUTO_INCREMENT PRIMARY KEY,
  TenNXB VARCHAR(100) NOT NULL,
  NamThanhLap INT DEFAULT NULL,
  DiaChi VARCHAR(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 5. BẢNG LOẠI SÁCH (loaisach)
-- ====================================================================
DROP TABLE IF EXISTS loaisach;
CREATE TABLE loaisach (
  MaLoaiSach INT AUTO_INCREMENT PRIMARY KEY,
  TenLoaiSach VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 6. BẢNG DANH MỤC (danhmuc - Hỗ trợ cây đa cấp cha-con)
-- ====================================================================
DROP TABLE IF EXISTS danhmuc;
CREATE TABLE danhmuc (
  MaDanhMuc INT AUTO_INCREMENT PRIMARY KEY,
  TenDanhMuc VARCHAR(100) NOT NULL,
  ParentID INT DEFAULT NULL,
  CONSTRAINT fk_danhmuc_parent FOREIGN KEY (ParentID) REFERENCES danhmuc(MaDanhMuc)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 7. BẢNG SÁCH (sach - Đầy đủ các cột nghiệp vụ, tồn kho, sale)
-- GiaSale/IsSale là generated column (STORED) tính từ GiaBan +
-- PhanTramGiamGia — một nguồn sự thật duy nhất, không thể lệch dữ liệu
-- như trước (không insert/update tay được, MySQL tự tính lại mỗi khi
-- GiaBan hoặc PhanTramGiamGia đổi).
-- ====================================================================
DROP TABLE IF EXISTS sach;
CREATE TABLE sach (
  MaSach INT AUTO_INCREMENT PRIMARY KEY,
  TenSach VARCHAR(200) NOT NULL,
  AnhBia VARCHAR(255) DEFAULT NULL,
  LanTaiBan INT DEFAULT 1,
  GiaBan DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  SoLuongTon INT NOT NULL DEFAULT 0,
  PhanTramGiamGia INT DEFAULT 0,
  GiaSale DECIMAL(10,2) GENERATED ALWAYS AS (
    CASE WHEN PhanTramGiamGia > 0
      THEN ROUND(GiaBan * (1 - PhanTramGiamGia / 100), 2)
      ELSE NULL END
  ) STORED,
  IsSale BOOLEAN GENERATED ALWAYS AS (PhanTramGiamGia > 0) STORED,
  NamXuatBan INT DEFAULT NULL,
  MoTa TEXT DEFAULT NULL,
  MaTG INT NOT NULL,
  MaNXB INT NOT NULL,
  MaLoaiSach INT DEFAULT NULL,
  MaDanhMuc INT DEFAULT NULL,
  CONSTRAINT fk_sach_tacgia FOREIGN KEY (MaTG) REFERENCES tacgia(MaTG)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_sach_nxb FOREIGN KEY (MaNXB) REFERENCES nhaxuatban(MaNXB)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_sach_loaisach FOREIGN KEY (MaLoaiSach) REFERENCES loaisach(MaLoaiSach)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT fk_sach_danhmuc FOREIGN KEY (MaDanhMuc) REFERENCES danhmuc(MaDanhMuc)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  INDEX idx_sach_danhmuc (MaDanhMuc),
  INDEX idx_sach_tacgia (MaTG),
  INDEX idx_sach_nxb (MaNXB)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 8. BẢNG GIỎ HÀNG (giohang)
-- ====================================================================
DROP TABLE IF EXISTS giohang;
CREATE TABLE giohang (
  MaGioHang INT AUTO_INCREMENT PRIMARY KEY,
  MaKH INT NOT NULL,
  NgayTao DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_giohang_khachhang FOREIGN KEY (MaKH) REFERENCES khachhang(MaKH)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 9. BẢNG CHI TIẾT GIỎ HÀNG (chitietgiohang)
-- ====================================================================
DROP TABLE IF EXISTS chitietgiohang;
CREATE TABLE chitietgiohang (
  MaGioHang INT NOT NULL,
  MaSach INT NOT NULL,
  SoLuong INT NOT NULL DEFAULT 1,
  PRIMARY KEY (MaGioHang, MaSach),
  CONSTRAINT fk_ctgh_giohang FOREIGN KEY (MaGioHang) REFERENCES giohang(MaGioHang)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_ctgh_sach FOREIGN KEY (MaSach) REFERENCES sach(MaSach)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 10. BẢNG ĐƠN HÀNG (donhang)
-- ĐÃ SỬA: TrangThai chuyển sang ENUM đúng 5 giá trị mà
-- admin/dashboard.html thực sự nhận diện (getStatusBadge switch-case).
-- DEFAULT đổi từ 'ChoDuyet' (không khớp case nào, hiện badge xám sai)
-- thành 'Chờ xác nhận'. Đã đồng bộ sửa 1 dòng trong
-- Backend/src/services/orderService.js (createClientOrder) theo ENUM này.
-- ====================================================================
DROP TABLE IF EXISTS donhang;
CREATE TABLE donhang (
  MaDH INT AUTO_INCREMENT PRIMARY KEY,
  MaKH INT NOT NULL,
  NgayDat DATETIME DEFAULT CURRENT_TIMESTAMP,
  TongTien DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  PhiVanChuyen DECIMAL(10,2) DEFAULT 0.00,
  DiaChiGiaoHang VARCHAR(255) NOT NULL,
  GhiChuGiaoHang TEXT DEFAULT NULL,
  TrangThai ENUM('Chờ xác nhận','Đang xử lý','Đang giao','Đã giao','Đã hủy')
    NOT NULL DEFAULT 'Chờ xác nhận',
  CONSTRAINT fk_donhang_khachhang FOREIGN KEY (MaKH) REFERENCES khachhang(MaKH)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_donhang_khachhang (MaKH),
  INDEX idx_donhang_ngaydat (NgayDat),
  INDEX idx_donhang_trangthai (TrangThai)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 11. BẢNG CHI TIẾT ĐƠN HÀNG (chitietdonhang)
-- ON DELETE RESTRICT trên MaSach để bảo vệ lịch sử đơn hàng
-- ====================================================================
DROP TABLE IF EXISTS chitietdonhang;
CREATE TABLE chitietdonhang (
  MaDH INT NOT NULL,
  MaSach INT NOT NULL,
  SoLuong INT NOT NULL DEFAULT 1,
  DonGia DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (MaDH, MaSach),
  CONSTRAINT fk_ctdh_donhang FOREIGN KEY (MaDH) REFERENCES donhang(MaDH)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_ctdh_sach FOREIGN KEY (MaSach) REFERENCES sach(MaSach)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 12. BẢNG BÌNH LUẬN (binhluan)
-- ĐÃ SỬA: TrangThai chuyển sang ENUM('pending','approved') — đúng 2
-- giá trị duy nhất mà binhluan.model.js dùng (SQL_ADD_COMMENT mặc định
-- 'pending', SQL_GET_COMMENTS_BY_BOOK lọc 'approved'), không đổi hành vi.
-- ====================================================================
DROP TABLE IF EXISTS binhluan;
CREATE TABLE binhluan (
  MaBL INT AUTO_INCREMENT PRIMARY KEY,
  MaKH INT NOT NULL,
  MaSach INT NOT NULL,
  NoiDung TEXT NOT NULL,
  NgayBinhLuan DATETIME DEFAULT CURRENT_TIMESTAMP,
  TrangThai ENUM('pending','approved') NOT NULL DEFAULT 'pending',
  CONSTRAINT fk_binhluan_khachhang FOREIGN KEY (MaKH) REFERENCES khachhang(MaKH)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_binhluan_sach FOREIGN KEY (MaSach) REFERENCES sach(MaSach)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  INDEX idx_binhluan_sach (MaSach),
  INDEX idx_binhluan_trangthai (TrangThai)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- ĐÃ XOÁ: bảng hoadon / chitiethoadon / chitiethoadon
-- Lý do: không có đường code nào trong Backend/src chạy được tới các
-- bảng này — payment.controller.js import "../services/paymentService.js"
-- (file thật là payment.services.js), payment.services.js import
-- "../modules/payment.module.js" (file thật là payment.model.js),
-- hoadon.controller.js import "../services/khachhang.service.js" (sai
-- tên, thiếu chữ "s", và nội dung bên trong là CRUD khách hàng chứ
-- không phải hoá đơn) — cả 3 import đều lỗi "module not found" nếu
-- route payment từng được mount (mà index.js cũng không mount nó).
-- hoadon.model.js còn viết bằng cú pháp T-SQL (@MaKH, GETDATE(),
-- SCOPE_IDENTITY()) trong khi app chỉ có pool kết nối MySQL — không
-- thể chạy được dù sửa hết import. Đơn hàng thật của hệ thống dùng
-- donhang/chitietdonhang (bảng #10, #11) với Order.model.js /
-- orderService.js / orderController.js — đang chạy bình thường.
-- Nếu sau này muốn có "hoá đơn kế toán" tách khỏi "đơn hàng vận
-- chuyển" thì nên viết lại toàn bộ 3 tầng model/service/controller cho
-- đúng MySQL, không phục hồi code cũ.
-- ====================================================================

-- Bật lại kiểm tra khóa ngoại sau khi khởi tạo xong schema
SET FOREIGN_KEY_CHECKS = 1;
