import { getPool } from "../config/db.js";
import * as model from "../modules/HoaDonModel.js";

export const createHoaDon = async (maKH, tongTien, items = []) => {
  const pool = await getPool();
  const [result] = await pool.query(model.SQL_CREATE_HOADON, [
    maKH,
    tongTien,
    "ChuaThanhToan",
  ]);

  const maHoaDon = result.insertId;

  for (const it of items) {
    await pool.query(model.SQL_INSERT_CHITIET, [
      maHoaDon,
      it.MaSach,
      it.SoLuong,
      it.DonGia,
    ]);
  }

  return { MaHoaDon: maHoaDon };
};
