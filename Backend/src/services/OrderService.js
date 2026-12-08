import OrderModel from "../modules/OrderModel.js";
import { getPool } from "../config/db.js";
// Lấy danh sách và format ngày tháng cho đẹp
// ... import

export const getAllOrders = async () => {
  const orders = await OrderModel.getAll();

  return orders.map((order) => ({
    ...order,
    // --- SỬA Ở ĐÂY: ---
    // Không format NgayDat thành chuỗi "dd/mm/yyyy" nữa.
    // Hãy để nguyên object Date hoặc chuỗi ISO từ Database để Frontend tính toán biểu đồ.
    NgayDat: order.NgayDat, 
    // ------------------
    
    TongTienFormatted: new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(order.TongTien),
  }));
};

// ... các hàm khác giữ nguyên
// Lấy chi tiết
export const getOrderDetails = async (id) => {
  const orderData = await OrderModel.getById(id);

  if (!orderData) {
    throw new Error("Đơn hàng không tồn tại"); // Ném lỗi để Controller bắt
  }

  // Có thể thêm logic tính toán lại tổng tiền nếu cần thiết ở đây
  return orderData;
};

// Cập nhật trạng thái
export const updateOrderStatus = async (id, status) => {
  // Logic validation: Chỉ cho phép các trạng thái hợp lệ
  const validStatuses = [
    "Chờ xác nhận",
    "Đang xử lý",
    "Đang giao",
    "Đã giao",
    "Đã hủy",
  ];
  if (!validStatuses.includes(status)) {
    throw new Error("Trạng thái không hợp lệ");
  }

  // Nếu chuyển sang 'Đã hủy', gọi qua hàm cancelOrder để hoàn trả kho
  if (status === "Đã hủy") {
    return await cancelOrder(id);
  }

  // Kiểm tra nếu đơn đã bị hủy trước đó thì không cho đổi trạng thái
  const orderData = await OrderModel.getById(id);
  if (orderData && orderData.info.TrangThai === "Đã hủy") {
    throw new Error("Không thể cập nhật trạng thái của đơn hàng đã hủy");
  }

  const success = await OrderModel.updateStatus(id, status);
  if (!success) {
    throw new Error("Không tìm thấy đơn hàng để cập nhật");
  }
  return true;
};

// Hủy đơn và hoàn tồn kho
export const cancelOrder = async (id) => {
  const orderData = await OrderModel.getById(id);
  if (!orderData) {
    throw new Error("Đơn hàng không tồn tại");
  }

  if (orderData.info.TrangThai === "Đã hủy") {
    throw new Error("Đơn hàng này đã được hủy trước đó");
  }

  if (
    orderData.info.TrangThai === "Đang giao" ||
    orderData.info.TrangThai === "Đã giao"
  ) {
    throw new Error(`Không thể hủy đơn hàng đang ở trạng thái '${orderData.info.TrangThai}'`);
  }

  const success = await OrderModel.cancelOrderWithRestock(id);
  if (!success) {
    throw new Error("Hủy đơn thất bại");
  }
  return true;
};

export const removeOrderItem = async (orderId, bookId) => {
  const orderData = await OrderModel.getById(orderId);
  if (!orderData) {
    throw new Error("Đơn hàng không tồn tại");
  }

  const status = orderData.info.TrangThai;
  if (status === "Đã giao" || status === "Đã hủy") {
    throw new Error(`Không thể xóa sản phẩm khi đơn hàng đang ở trạng thái '${status}'`);
  }

  const newTotal = await OrderModel.removeOrderItem(orderId, bookId);
  return newTotal;
};

export const createClientOrder = async (orderData) => {
  const pool = await getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const {
      MaKH,
      TenNguoiNhan,
      SDT,
      DiaChiGiaoHang,
      GhiChu,
      PhuongThucThanhToan,
    } = orderData;

    // Bước 1: Kiểm tra giỏ hàng
    const cartItems = await OrderModel.getCartItemsForCheckout(
      connection,
      MaKH
    );
    if (!cartItems || cartItems.length === 0) {
      throw new Error("Giỏ hàng trống, không thể thanh toán!");
    }

    // Bước 1.1: Kiểm tra số lượng tồn kho trước khi đặt hàng
    for (const item of cartItems) {
      const stock = item.SoLuongTon !== null && item.SoLuongTon !== undefined ? Number(item.SoLuongTon) : 0;
      if (stock < Number(item.SoLuong)) {
        throw new Error(
          `Sách "${item.TenSach}" trong kho không đủ (còn ${stock} cuốn, bạn đặt ${item.SoLuong} cuốn)!`
        );
      }
    }

    // --- SỬA ĐOẠN TÍNH TỔNG TIỀN NÀY ---
    // Bước 2: Tính tổng tiền (Server tự tính từ DB có áp dụng Sale)
    const tongTien = cartItems.reduce((total, item) => {
      const giaGoc = Number(item.GiaBan);
      const phanTram = Number(item.PhanTramGiamGia || 0);
      let giaThucTe = giaGoc;

      if (phanTram > 0) {
        giaThucTe = giaGoc * (1 - phanTram / 100);
      }
      
      return total + (giaThucTe * item.SoLuong);
    }, 0);
    // -------------------------------------

    // Bước 3: Format ghi chú
    const fullGhiChu = `${GhiChu || ""}`;

    // Bước 4: Tạo đơn hàng
    const newOrderId = await OrderModel.insertOrder(connection, {
      MaKH,
      TongTien: tongTien,
      PhiVanChuyen: 0,
      DiaChiGiaoHang,
      GhiChuGiaoHang: fullGhiChu,
      TrangThai: "Chờ xác nhận",
    });

    // --- SỬA ĐOẠN INSERT CHI TIẾT NÀY ---
    // Bước 5: Tạo chi tiết đơn hàng (Lưu giá thực tế đã giảm vào DB)
    const detailValues = cartItems.map((item) => {
       const giaGoc = Number(item.GiaBan);
       const phanTram = Number(item.PhanTramGiamGia || 0);
       let giaThucTe = giaGoc;

       if (phanTram > 0) {
         giaThucTe = giaGoc * (1 - phanTram / 100);
       }
       
       return [
        newOrderId,
        item.MaSach,
        item.SoLuong,
        giaThucTe, // Lưu giá bán thực tế (Sale) thay vị giá gốc
      ];
    });
    
    await OrderModel.insertOrderDetails(connection, detailValues);
    // -------------------------------------

    // Bước 5.1: Trừ số lượng tồn kho của các sách vừa đặt
    for (const item of cartItems) {
      await connection.query(
        "UPDATE sach SET SoLuongTon = GREATEST(0, IFNULL(SoLuongTon, 0) - ?) WHERE MaSach = ?",
        [item.SoLuong, item.MaSach]
      );
    }

    // Bước 6: Xóa giỏ hàng
    await OrderModel.clearCartAfterCheckout(connection, MaKH);

    await connection.commit();

    return {
      success: true,
      message: "Đặt hàng thành công",
      orderId: newOrderId,
      total: tongTien,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

export const getTopSellingBooks = async () => {
  return await OrderModel.getTopSelling();
};

export const getOrdersByCustomer = async (maKH) => {
  const orders = await OrderModel.getByCustomer(maKH);

  return orders.map((order) => ({
    ...order,
    NgayDat: order.NgayDat,
    TongTienFormatted: new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(order.TongTien),
  }));
};

// --- ALIAS THEO ĐÚNG CHUẨN SEQUENCE DIAGRAM UC20, UC21, UC22 & TABLE 3.2 ---
export const getAll = getAllOrders;
export const updateStatus = updateOrderStatus;
export const create = createClientOrder;
export const getTopSelling = getTopSellingBooks;

export const OrderService = {
  getAll: getAllOrders,
  getAllOrders,
  getOrderDetails,
  updateStatus: updateOrderStatus,
  updateOrderStatus,
  cancelOrder,
  removeOrderItem,
  create: createClientOrder,
  createClientOrder,
  createOrder: createClientOrder,
  getTopSelling: getTopSellingBooks,
  getTopSellingBooks,
  getOrdersByCustomer
};

export default OrderService;
