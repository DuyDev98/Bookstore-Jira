-- ====================================================================
-- HỆ THỐNG QUẢN LÝ VÀ BÁN SÁCH TRỰC TUYẾN (BOOKSTORE E-COMMERCE)
-- DATABASE DDL SCHEMA (PHIÊN BẢN CHUẨN HOÁ TỐI ƯU TOÀN DIỆN)
-- Đảm bảo tương thích 100% với Node.js Backend & Dữ liệu test.sql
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
  GiaSale DECIMAL(10,2) DEFAULT NULL,
  IsSale BOOLEAN DEFAULT FALSE,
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
  TrangThai VARCHAR(50) NOT NULL DEFAULT 'ChoDuyet',
  CONSTRAINT fk_donhang_khachhang FOREIGN KEY (MaKH) REFERENCES khachhang(MaKH) 
    ON DELETE RESTRICT 
    ON UPDATE CASCADE,
  INDEX idx_donhang_khachhang (MaKH),
  INDEX idx_donhang_ngaydat (NgayDat),
  INDEX idx_donhang_trangthai (TrangThai)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================================================
-- 11. BẢNG CHI TIẾT ĐƠN HÀNG (chitietdonhang)
-- ĐÃ SỬA LỖI: ON DELETE RESTRICT trên MaSach để bảo vệ lịch sử đơn hàng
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
-- ĐÃ SỬA LỖI: Khởi tạo đầy đủ cột TrangThai, không cần ALTER chắp vá
-- ====================================================================
DROP TABLE IF EXISTS binhluan;
CREATE TABLE binhluan (
  MaBL INT AUTO_INCREMENT PRIMARY KEY,
  MaKH INT NOT NULL,
  MaSach INT NOT NULL,
  NoiDung TEXT NOT NULL,
  NgayBinhLuan DATETIME DEFAULT CURRENT_TIMESTAMP,
  TrangThai VARCHAR(20) NOT NULL DEFAULT 'pending',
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
-- 13. BẢNG TƯƠNG THÍCH (Tránh lỗi TRUNCATE khi chạy test.sql)
-- ====================================================================
CREATE TABLE IF NOT EXISTS hoadon (
  MaHoaDon INT AUTO_INCREMENT PRIMARY KEY,
  MaKH INT NOT NULL,
  NgayLap DATETIME DEFAULT CURRENT_TIMESTAMP,
  TongTien DECIMAL(12,2) DEFAULT 0.00,
  TrangThai VARCHAR(50) DEFAULT 'ChuaThanhToan',
  FOREIGN KEY (MaKH) REFERENCES khachhang(MaKH) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chitiethoadon (
  MaHoaDon INT NOT NULL,
  MaSach INT NOT NULL,
  SoLuong INT DEFAULT 1,
  DonGia DECIMAL(10,2) DEFAULT 0.00,
  PRIMARY KEY (MaHoaDon, MaSach),
  FOREIGN KEY (MaHoaDon) REFERENCES hoadon(MaHoaDon) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (MaSach) REFERENCES sach(MaSach) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bật lại kiểm tra khóa ngoại sau khi khởi tạo xong schema
SET FOREIGN_KEY_CHECKS = 1;
