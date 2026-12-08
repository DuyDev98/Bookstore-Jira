export const SQL_CREATE_CART = `
  INSERT INTO giohang (MaKH) VALUES (?)
`;

export const SQL_GET_CART_BY_CUSTOMER = `
  SELECT * FROM giohang WHERE MaKH = ?
`;

import { getPool } from "../config/db.js";

// --- Entity GioHang theo đúng chuẩn Sequence Diagram UC07, UC08, UC09 ---
export const GioHang = {
  async themSach(MaGioHang, MaSach, SoLuong) {
    const pool = await getPool();
    const sql = `
      INSERT INTO chitietgiohang (MaGioHang, MaSach, SoLuong)
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE SoLuong = SoLuong + VALUES(SoLuong)
    `;
    return await pool.query(sql, [MaGioHang, MaSach, SoLuong]);
  },
  async capNhatSoLuong(MaGioHang, MaSach, SoLuong) {
    const pool = await getPool();
    return await pool.query(
      "UPDATE chitietgiohang SET SoLuong = ? WHERE MaGioHang = ? AND MaSach = ?",
      [SoLuong, MaGioHang, MaSach]
    );
  },
  async xoaKhoiGio(MaGioHang, MaSach) {
    const pool = await getPool();
    return await pool.query(
      "DELETE FROM chitietgiohang WHERE MaGioHang = ? AND MaSach = ?",
      [MaGioHang, MaSach]
    );
  },
  async tinhTongTien(MaGioHang) {
    const pool = await getPool();
    const query = `
      SELECT SUM(s.GiaBan * (1 - COALESCE(s.PhanTramGiamGia, 0) / 100.0) * ct.SoLuong) AS TongTien
      FROM chitietgiohang ct
      JOIN sach s ON ct.MaSach = s.MaSach
      WHERE ct.MaGioHang = ?
    `;
    const [rows] = await pool.query(query, [MaGioHang]);
    return rows[0]?.TongTien || 0;
  }
};

export default GioHang;
