import { getPool } from "../config/db.js";

const Order = {
  getAll: async () => {
    const pool = await getPool();
    const sql = `
      SELECT d.MaDH, k.HoTen, d.NgayDat, d.TongTien, d.TrangThai 
      FROM donhang d
      JOIN khachhang k ON d.MaKH = k.MaKH
      ORDER BY d.NgayDat DESC
    `;
    const [rows] = await pool.query(sql);
    return rows;
  },

  getById: async (id) => {
    const pool = await getPool();
    const sqlOrder = `
      SELECT d.*, k.HoTen, k.Email, k.SDienThoai 
      FROM donhang d
      JOIN khachhang k ON d.MaKH = k.MaKH
      WHERE d.MaDH = ?
    `;
    const sqlItems = `
      SELECT c.MaSach, c.SoLuong, c.DonGia, s.TenSach, s.AnhBia
      FROM chitietdonhang c
      JOIN sach s ON c.MaSach = s.MaSach
      WHERE c.MaDH = ?
    `;

    const [orderRows] = await pool.query(sqlOrder, [id]);
    const [itemRows] = await pool.query(sqlItems, [id]);

    if (orderRows.length === 0) return null;

    return {
      info: orderRows[0],
      items: itemRows,
    };
  },

  updateStatus: async (id, newStatus) => {
    const pool = await getPool();
    const sql = "UPDATE donhang SET TrangThai = ? WHERE MaDH = ?";
    const [result] = await pool.query(sql, [newStatus, id]);
    return result.affectedRows > 0;
  },

  cancelOrder: async (id) => {
    return await Order.cancelOrderWithRestock(id);
  },

  cancelOrderWithRestock: async (id) => {
    const pool = await getPool();
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      // 1. Kiểm tra đơn hàng hiện tại
      const [orderRows] = await connection.query(
        "SELECT TrangThai FROM donhang WHERE MaDH = ? FOR UPDATE",
        [id]
      );
      if (orderRows.length === 0) {
        throw new Error("Không tìm thấy đơn hàng");
      }

      const currentStatus = orderRows[0].TrangThai;
      if (currentStatus === "Đã hủy") {
        throw new Error("Đơn hàng này đã được hủy trước đó");
      }
      if (currentStatus === "Đã giao") {
        throw new Error("Không thể hủy đơn hàng đã giao");
      }

      // 2. Lấy danh sách sản phẩm trong đơn để hoàn lại tồn kho
      const [items] = await connection.query(
        "SELECT MaSach, SoLuong FROM chitietdonhang WHERE MaDH = ?",
        [id]
      );

      // 3. Hoàn tồn kho cho từng sản phẩm
      for (const item of items) {
        await connection.query(
          "UPDATE sach SET SoLuongTon = IFNULL(SoLuongTon, 0) + ? WHERE MaSach = ?",
          [item.SoLuong, item.MaSach]
        );
      }

      // 4. Cập nhật trạng thái đơn hàng thành 'Đã hủy'
      const [result] = await connection.query(
        "UPDATE donhang SET TrangThai = 'Đã hủy' WHERE MaDH = ?",
        [id]
      );

      await connection.commit();
      return result.affectedRows > 0;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  // 1. Lấy dữ liệu sách từ bảng chi tiết giỏ hàng
  getCartItemsForCheckout: async (connection, maKH) => {
    // Lấy thêm s.SoLuongTon và s.TenSach để kiểm tra tồn kho
    const sql = `
      SELECT c.MaSach, c.SoLuong, s.GiaBan, s.PhanTramGiamGia, s.SoLuongTon, s.TenSach 
      FROM giohang g
      JOIN chitietgiohang c ON g.MaGioHang = c.MaGioHang
      JOIN sach s ON c.MaSach = s.MaSach
      WHERE g.MaKH = ?
    `;
    const [rows] = await connection.query(sql, [maKH]);
    return rows;
  },

  // 2. Insert header đơn hàng
  insertOrder: async (connection, data) => {
    const sql = `
      INSERT INTO donhang 
      (MaKH, TongTien, PhiVanChuyen, DiaChiGiaoHang, GhiChuGiaoHang, TrangThai, NgayDat)
      VALUES (?, ?, ?, ?, ?, ?, NOW())
    `;
    const [result] = await connection.query(sql, [
      data.MaKH,
      data.TongTien,
      data.PhiVanChuyen,
      data.DiaChiGiaoHang,
      data.GhiChuGiaoHang,
      data.TrangThai,
    ]);
    return result.insertId;
  },

  // 3. Insert chi tiết đơn hàng (Bulk Insert)
  insertOrderDetails: async (connection, values) => {
    const sql = `INSERT INTO chitietdonhang (MaDH, MaSach, SoLuong, DonGia) VALUES ?`;
    await connection.query(sql, [values]);
  },

  // 4. Xóa sạch giỏ hàng sau khi mua
  // ... (Phần code bên trên của hàm clearCartAfterCheckout giữ nguyên)
  clearCartAfterCheckout: async (connection, maKH) => {
    const sql = `
      DELETE c FROM chitietgiohang c 
      JOIN giohang g ON c.MaGioHang = g.MaGioHang 
      WHERE g.MaKH = ?
    `;
    await connection.query(sql, [maKH]);
  },

  // 5. Xóa 1 sản phẩm khỏi đơn hàng và tính lại tổng tiền
  removeOrderItem: async (orderId, bookId) => {
    const pool = await getPool();
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      // Lấy số lượng sản phẩm để hoàn kho trước khi xóa
      const [itemRows] = await connection.query(
        "SELECT SoLuong FROM chitietdonhang WHERE MaDH = ? AND MaSach = ?",
        [orderId, bookId]
      );

      if (itemRows.length === 0) {
        throw new Error("Không tìm thấy sản phẩm trong đơn hàng này");
      }

      const qty = itemRows[0].SoLuong;

      // Xóa sản phẩm khỏi chi tiết đơn hàng
      const sqlDelete = `DELETE FROM chitietdonhang WHERE MaDH = ? AND MaSach = ?`;
      await connection.query(sqlDelete, [orderId, bookId]);

      // Hoàn lại số lượng tồn kho
      await connection.query(
        "UPDATE sach SET SoLuongTon = IFNULL(SoLuongTon, 0) + ? WHERE MaSach = ?",
        [qty, bookId]
      );

      // Lấy PhiVanChuyen của đơn hàng hiện tại
      const sqlGetFee = `SELECT PhiVanChuyen FROM donhang WHERE MaDH = ?`;
      const [orderRows] = await connection.query(sqlGetFee, [orderId]);
      const phiVanChuyen = orderRows.length > 0 ? Number(orderRows[0].PhiVanChuyen) : 0;

      // Tính lại tổng tiền của các sản phẩm còn lại
      const sqlSum = `SELECT SUM(SoLuong * DonGia) AS TongTienMoi FROM chitietdonhang WHERE MaDH = ?`;
      const [sumRows] = await connection.query(sqlSum, [orderId]);
      
      const newTotal = (Number(sumRows[0].TongTienMoi) || 0) + phiVanChuyen;

      // Cập nhật lại TongTien trong bảng donhang
      const sqlUpdate = `UPDATE donhang SET TongTien = ? WHERE MaDH = ?`;
      await connection.query(sqlUpdate, [newTotal, orderId]);

      await connection.commit();
      return newTotal;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  // --- DÁN ĐOẠN NÀY VÀO TRƯỚC KHI ĐÓNG OBJECT ---
  getTopSelling: async () => {
    const pool = await getPool();
    const sql = `
      SELECT s.TenSach, SUM(c.SoLuong) as TongSoLuong
      FROM chitietdonhang c
      JOIN sach s ON c.MaSach = s.MaSach
      JOIN donhang d ON c.MaDH = d.MaDH
      WHERE d.TrangThai = 'Đã giao' 
      GROUP BY s.MaSach, s.TenSach
      ORDER BY TongSoLuong DESC
      LIMIT 5
    `;
    const [rows] = await pool.query(sql);
    return rows;
  },

  getByCustomer: async (maKH) => {
    const pool = await getPool();
    const sqlOrders = `
      SELECT d.MaDH, d.MaKH, d.NgayDat, d.TongTien, d.PhiVanChuyen, d.DiaChiGiaoHang, d.GhiChuGiaoHang, d.TrangThai,
             k.HoTen, k.Email, k.SDienThoai
      FROM donhang d
      JOIN khachhang k ON d.MaKH = k.MaKH
      WHERE d.MaKH = ?
      ORDER BY d.NgayDat DESC
    `;
    const [orders] = await pool.query(sqlOrders, [maKH]);
    if (orders.length === 0) return [];

    const orderIds = orders.map((o) => o.MaDH);
    const sqlItems = `
      SELECT c.MaDH, c.MaSach, c.SoLuong, c.DonGia, s.TenSach, s.AnhBia
      FROM chitietdonhang c
      JOIN sach s ON c.MaSach = s.MaSach
      WHERE c.MaDH IN (?)
    `;
    const [items] = await pool.query(sqlItems, [orderIds]);

    const itemsByOrder = {};
    for (const item of items) {
      if (!itemsByOrder[item.MaDH]) itemsByOrder[item.MaDH] = [];
      itemsByOrder[item.MaDH].push(item);
    }

    return orders.map((order) => ({
      ...order,
      items: itemsByOrder[order.MaDH] || [],
    }));
  },
  // ----------------------------------------------
}; 

// Alias theo đúng chuẩn Sequence Diagram (UC20, UC21, UC22 & Table 3.2)
export const DonHang = Order;
export const ChiTietDonHang = {
  tinhThanhTien: (item) => {
    return Number(item.DonGia || 0) * Number(item.SoLuong || 1);
  }
};

export default Order;
