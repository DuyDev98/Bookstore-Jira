import { getPool } from "../config/db.js";

// File này chỉ chứa các câu lệnh SQL, KHÔNG chứa logic

// 1. Tìm thông tin User (Kèm MaKH từ bảng khachhang)
export const SQL_GET_USER_BY_USERNAME = `
  SELECT u.*, k.MaKH, k.HoTen, k.Email
  FROM user u
  LEFT JOIN khachhang k ON u.Username = k.Username
  WHERE u.Username = ? 
  LIMIT 1
`;

// 2. Tìm thông tin User theo Email hoặc Username
export const SQL_GET_USER_BY_EMAIL_OR_USERNAME = `
  SELECT u.*, k.MaKH, k.HoTen, k.Email
  FROM user u
  LEFT JOIN khachhang k ON u.Username = k.Username
  WHERE k.Email = ? OR u.Username = ?
  LIMIT 1
`;

// 3. Thêm tài khoản vào bảng User
export const SQL_ADD_USER = `
  INSERT INTO user (Username, PassWord, VaiTro) 
  VALUES (?, ?, ?)
`;

// 4. Thêm thông tin vào bảng Khách Hàng (Quan trọng: Để sinh ra MaKH)
export const SQL_ADD_CUSTOMER = `
  INSERT INTO khachhang (Username, HoTen) 
  VALUES (?, ?)
`;

// 5. Thêm thông tin vào bảng Khách Hàng kèm Email (Dành cho Google Login)
export const SQL_ADD_CUSTOMER_WITH_EMAIL = `
  INSERT INTO khachhang (Username, HoTen, Email) 
  VALUES (?, ?, ?)
`;

// --- Entity User theo đúng chuẩn Sequence Diagram (UC04, UC05, UC11) ---
export const User = {
  async create({ Username, PassWord, VaiTro = "User" }) {
    const pool = await getPool();
    const [result] = await pool.query(SQL_ADD_USER, [Username, PassWord, VaiTro]);
    return result;
  },
  async login(Username) {
    const pool = await getPool();
    const [rows] = await pool.query(SQL_GET_USER_BY_USERNAME, [Username]);
    return rows[0] || null;
  },
  async changePassword(Username, newHashedPassword) {
    const pool = await getPool();
    const [result] = await pool.query("UPDATE user SET PassWord = ? WHERE Username = ?", [newHashedPassword, Username]);
    return result;
  }
};

export default User;
