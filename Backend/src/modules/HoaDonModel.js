export const SQL_CREATE_HOADON = `
  INSERT INTO hoadon (MaKH, TongTien, TrangThai)
  VALUES (?, ?, ?)
`;

export const SQL_GET_HOADON_BY_ID = `SELECT * FROM hoadon WHERE MaHoaDon = ?`;

export const SQL_INSERT_CHITIET = `
  INSERT INTO chitiethoadon (MaHoaDon, MaSach, SoLuong, DonGia)
  VALUES (?, ?, ?, ?)
`;
