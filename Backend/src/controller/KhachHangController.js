import KhachHangServices from "../services/KhachHangService.js";

// Lấy tất cả khách hàng
export const getAll = async (req, res) => {
  try {
    const data = await KhachHangServices.getAllKH();
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Lấy khách hàng theo ID
export const getById = async (req, res) => {
  try {
    const id = +req.params.id;
    const data = await KhachHangServices.getKHById(id);
    if (!data) return res.status(404).json({ message: "Not found" });
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Tạo khách hàng mới
export const create = async (req, res) => {
  try {
    const { Username, HoTen, DiaChi, SDienThoai, Email } = req.body;

    if (!Username || !HoTen || !DiaChi || !SDienThoai || !Email) {
      return res
        .status(400)
        .json({ status: "ERR", message: "Nhập đầy đủ thông tin khách hàng" });
    }

    const data = await KhachHangServices.createKH({
      Username,
      HoTen,
      DiaChi,
      SDienThoai,
      Email,
    });

    res.status(201).json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Cập nhật thông tin khách hàng (Chuẩn Sequence Diagram UC10)
export const update = async (req, res) => {
  try {
    const id = req.params.id; // Nhận cả ID số hoặc Username
    const { HoTen, DiaChi, SDienThoai, Email } = req.body;

    // Bước 3 trong Sơ đồ tuần tự: Kiểm tra tính hợp lệ dữ liệu (regex SĐT, Email)
    if (SDienThoai) {
      const phoneRegex = /^(0|\+84)[0-9]{9,10}$/;
      if (!phoneRegex.test(String(SDienThoai).replace(/\s/g, ""))) {
        return res.status(400).json({
          success: false,
          status: "ERR",
          message: "Số điện thoại không hợp lệ! Vui lòng nhập 10 chữ số hợp lệ.",
        });
      }
    }

    if (Email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(String(Email).trim())) {
        return res.status(400).json({
          success: false,
          status: "ERR",
          message: "Địa chỉ email không đúng định dạng!",
        });
      }
    }

    // Bước 4: Gọi KhachHangService.update(MaKH, profileData)
    const result = await KhachHangServices.update(id, req.body);

    // Bước 10: res.status(200).json({ success: true, data: updatedProfile })
    return res.status(200).json({
      success: true,
      status: "OK",
      message: result.message || "Cập nhật thông tin thành công!",
      data: result.updatedProfile || result.data,
      updatedProfile: result.updatedProfile || result.data,
    });
  } catch (err) {
    return res.status(500).json({ success: false, status: "ERR", message: err.message });
  }
};

// Xoá khách hàng
export const remove = async (req, res) => {
  try {
    const id = +req.params.id;
    const data = await KhachHangServices.deleteKH ? KhachHangServices.deleteKH(id) : null;
    res.status(200).json(data || { success: true, message: "Đã xóa" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const KhachHangController = {
  getAll,
  getById,
  create,
  update,
  remove,
};

// EXPORT ĐÚNG CHUẨN SEQUENCE DIAGRAM & RETRO-COMPATIBLE
export default KhachHangController;
