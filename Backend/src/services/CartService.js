import { getPool } from "../config/db.js";
import { SQL_CREATE_CART, SQL_GET_CART_BY_CUSTOMER } from "../modules/CartModel.js";
import { CartDetailService } from "./CartDetailService.js";

export const CartService = {
  async createCart(MaKH) {
    const pool = await getPool();
    const [result] = await pool.query(SQL_CREATE_CART, [MaKH]);
    return result.insertId;
  },

  async getCartByCustomer(MaKH) {
    const pool = await getPool();
    const [rows] = await pool.query(SQL_GET_CART_BY_CUSTOMER, [MaKH]);
    return rows[0];
  },

  // Phương thức chuẩn theo Sequence Diagram UC07
  async addItem(MaKH, MaSach, SoLuong = 1) {
    let cart = await this.getCartByCustomer(MaKH);
    let MaGioHang = cart ? cart.MaGioHang : await this.createCart(MaKH);
    await CartDetailService.addItem(MaGioHang, MaSach, SoLuong);
    return { MaGioHang, MaSach, SoLuong };
  },

  // Phương thức chuẩn theo Sequence Diagram UC08
  async updateItem(MaKH, MaSach, SoLuong) {
    const cart = await this.getCartByCustomer(MaKH);
    if (!cart) throw new Error("Không tìm thấy giỏ hàng");
    if (SoLuong <= 0) {
      await CartDetailService.removeItem(cart.MaGioHang, MaSach);
    } else {
      await CartDetailService.updateItem(cart.MaGioHang, MaSach, SoLuong);
    }
    return true;
  },

  // Phương thức chuẩn theo Sequence Diagram UC09
  async removeItem(MaKH, MaSach) {
    const cart = await this.getCartByCustomer(MaKH);
    if (cart) {
      await CartDetailService.removeItem(cart.MaGioHang, MaSach);
    }
    return true;
  },

  // Xóa sạch giỏ hàng (Sau khi đặt hàng UC22)
  async clearCart(MaGioHang) {
    const pool = await getPool();
    await pool.query("DELETE FROM chitietgiohang WHERE MaGioHang = ?", [MaGioHang]);
    return true;
  }
};

export default CartService;
