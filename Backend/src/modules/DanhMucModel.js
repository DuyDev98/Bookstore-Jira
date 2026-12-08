// Lưu ý: Đảm bảo bảng trong CSDL của bạn có cột 'ParentID' (hoặc MaDMCha).
// Nếu chưa có, hãy chạy SQL: ALTER TABLE danhmuc ADD COLUMN ParentID INT DEFAULT NULL;

export const SQL_GET_ALL_DANHMUC = `
  SELECT * FROM danhmuc
`;

export const SQL_GET_DANHMUC_BY_ID = `
  SELECT * FROM danhmuc WHERE MaDanhMuc = ?
`;

export const SQL_CREATE_DANHMUC = `
  INSERT INTO danhmuc (TenDanhMuc) VALUES (?)
`;

export const SQL_UPDATE_DANHMUC = `
  UPDATE danhmuc SET TenDanhMuc = ? WHERE MaDanhMuc = ?
`;

export const SQL_DELETE_DANHMUC = `
  DELETE FROM danhmuc WHERE MaDanhMuc = ?
`;

import { getPool } from "../config/db.js";

// --- Entity DanhMuc theo đúng chuẩn Sequence Diagram (UC12, UC13, UC14, UC15) ---
export const DanhMuc = {
  async getAll() {
    const pool = await getPool();
    const [rows] = await pool.query(SQL_GET_ALL_DANHMUC);
    return rows;
  },
  async getSubCategories() {
    return await this.getAll();
  },
  async getById(id) {
    const pool = await getPool();
    const [rows] = await pool.query(SQL_GET_DANHMUC_BY_ID, [id]);
    return rows[0] || null;
  },
  async create(TenDanhMuc) {
    const pool = await getPool();
    const [result] = await pool.query(SQL_CREATE_DANHMUC, [TenDanhMuc]);
    return result;
  },
  async update(MaDanhMuc, TenDanhMuc) {
    const pool = await getPool();
    const [result] = await pool.query(SQL_UPDATE_DANHMUC, [TenDanhMuc, MaDanhMuc]);
    return result;
  },
  async delete(MaDanhMuc) {
    const pool = await getPool();
    const [result] = await pool.query(SQL_DELETE_DANHMUC, [MaDanhMuc]);
    return result;
  }
};

export default DanhMuc;