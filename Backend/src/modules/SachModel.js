// File: src/models/sach.model.js
const TABLE_NAME = 'sach';

// 1. Lấy tất cả sách (s.* tự động lấy thêm PhanTramGiamGia và GiaSale)
export const SQL_GET_ALL = `
  SELECT s.*, 
         tg.TenTG, 
         nxb.TenNXB, 
         ls.TenLoaiSach, 
         dm.TenDanhMuc 
  FROM ${TABLE_NAME} s
  LEFT JOIN tacgia tg ON s.MaTG = tg.MaTG
  LEFT JOIN nhaxuatban nxb ON s.MaNXB = nxb.MaNXB  
  LEFT JOIN loaisach ls ON s.MaLoaiSach = ls.MaLoaiSach
  LEFT JOIN danhmuc dm ON s.MaDanhMuc = dm.MaDanhMuc
`;

// 2. Lấy chi tiết 1 sách
export const SQL_GET_BY_ID = `
  SELECT s.*, 
         tg.TenTG, 
         nxb.TenNXB, 
         ls.TenLoaiSach, 
         dm.TenDanhMuc 
  FROM ${TABLE_NAME} s
  LEFT JOIN tacgia tg ON s.MaTG = tg.MaTG
  LEFT JOIN nhaxuatban nxb ON s.MaNXB = nxb.MaNXB  
  LEFT JOIN loaisach ls ON s.MaLoaiSach = ls.MaLoaiSach
  LEFT JOIN danhmuc dm ON s.MaDanhMuc = dm.MaDanhMuc
  WHERE s.MaSach = ?
`;

// 3. Thêm sách mới (Tổng 12 tham số — GiaSale/IsSale do DB tự tính, không insert tay)
export const SQL_CREATE = `
  INSERT INTO ${TABLE_NAME}
  (TenSach, AnhBia, GiaBan, SoLuongTon, NamXuatBan, LanTaiBan, MoTa, MaTG, MaNXB, MaLoaiSach, MaDanhMuc, PhanTramGiamGia)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

// 4. Cập nhật sách (Tổng 13 tham số tính cả ID — GiaSale/IsSale do DB tự tính, không update tay)
export const SQL_UPDATE = `
  UPDATE ${TABLE_NAME}
  SET TenSach=?, AnhBia=?, GiaBan=?, SoLuongTon=?, NamXuatBan=?, LanTaiBan=?, MoTa=?, MaTG=?, MaNXB=?, MaLoaiSach=?, MaDanhMuc=?, PhanTramGiamGia=?
  WHERE MaSach = ?
`;

export const SQL_DELETE = `DELETE FROM ${TABLE_NAME} WHERE MaSach = ?`;

export const SQL_COUNT_LOW_STOCK = `
  SELECT COUNT(*) AS SoLuong 
  FROM ${TABLE_NAME} 
  WHERE SoLuongTon < 10
`;

export const SQL_GET_LOW_STOCK_ITEMS = `
  SELECT * FROM ${TABLE_NAME} 
  WHERE SoLuongTon < 10 
  ORDER BY SoLuongTon ASC
`;

export const SQL_IMPORT_STOCK = `
  UPDATE ${TABLE_NAME} 
  SET SoLuongTon = IFNULL(SoLuongTon, 0) + ? 
  WHERE MaSach = ?
`;

export const SQL_STATS_REVENUE_7DAYS = `
    SELECT 
        DATE_FORMAT(NgayDat, '%d/%m') as Ngay, 
        SUM(TongTien) as DoanhThu
    FROM donhang
    WHERE NgayDat >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) 
    AND TrangThai = 'Đã giao'
    GROUP BY DATE_FORMAT(NgayDat, '%d/%m')
    ORDER BY MIN(NgayDat) ASC
`;

export const SQL_STATS_TOP_SELLING = `
    SELECT s.TenSach, SUM(ct.SoLuong) as TongSoLuong
    FROM chitietdonhang ct
    JOIN sach s ON ct.MaSach = s.MaSach
    JOIN donhang dh ON ct.MaDH = dh.MaDH
    WHERE dh.TrangThai = 'Đã giao'
    GROUP BY s.TenSach
    ORDER BY TongSoLuong DESC
    LIMIT 5
`;

import { getPool } from "../config/db.js";

// --- Entity Sach theo đúng chuẩn Sequence Diagram (UC01, UC02, UC03, UC16-19, UC24, UC25) ---
export const Sach = {
  async find(filter) {
    const pool = await getPool();
    const [rows] = await pool.query(SQL_GET_ALL);
    return rows;
  },
  async findByKeyword(keyword) {
    const pool = await getPool();
    const query = `${SQL_GET_ALL} WHERE s.TenSach LIKE ?`;
    const [rows] = await pool.query(query, [`%${keyword}%`]);
    return rows;
  },
  async findById(id) {
    const pool = await getPool();
    const [rows] = await pool.query(SQL_GET_BY_ID, [id]);
    return rows[0] || null;
  },
  tinhGiaSale(sach) {
    if (!sach) return 0;
    const giaBan = Number(sach.GiaBan || 0);
    const phanTram = Number(sach.PhanTramGiamGia || 0);
    return giaBan * (1 - phanTram / 100);
  },
  async kiemTraConHang(maSach, soLuong = 1) {
    const pool = await getPool();
    const [rows] = await pool.query("SELECT SoLuongTon FROM sach WHERE MaSach = ?", [maSach]);
    if (rows.length === 0) return false;
    return (rows[0].SoLuongTon || 0) >= soLuong;
  },
  async capNhatTonKho(maSach, delta) {
    const pool = await getPool();
    return await pool.query(SQL_IMPORT_STOCK, [delta, maSach]);
  },
  async create(data) {
    const pool = await getPool();
    const params = [
      data.TenSach,
      data.AnhBia || null,
      data.GiaBan || 0,
      data.SoLuongTon || 0,
      data.NamXuatBan || null,
      data.LanTaiBan || null,
      data.MoTa || '',
      data.MaTG || null,
      data.MaNXB || null,
      data.MaLoaiSach || null,
      data.MaDanhMuc || null,
      data.PhanTramGiamGia || 0,
    ];
    const [result] = await pool.query(SQL_CREATE, params);
    return result;
  },
  async update(id, data) {
    const pool = await getPool();
    const params = [
      data.TenSach,
      data.AnhBia || null,
      data.GiaBan,
      data.SoLuongTon,
      data.NamXuatBan,
      data.LanTaiBan,
      data.MoTa,
      data.MaTG,
      data.MaNXB,
      data.MaLoaiSach,
      data.MaDanhMuc,
      data.PhanTramGiamGia || 0,
      id
    ];
    const [result] = await pool.query(SQL_UPDATE, params);
    return result;
  },
  async delete(id) {
    const pool = await getPool();
    try {
      return await pool.query("UPDATE sach SET IsActive = 0 WHERE MaSach = ?", [id]);
    } catch (e) {
      return await pool.query(SQL_DELETE, [id]);
    }
  }
};

export default Sach;