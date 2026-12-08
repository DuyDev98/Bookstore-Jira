import KhachHang from "../modules/KhachHangModel.js";

const createKH = (khData) => {
  return new Promise(async (resolve, reject) => {
    try {
      const exists = await KhachHang.exists(khData);
      if (exists) {
        return resolve({ status: "ERR", message: "Khách hàng đã tồn tại" });
      }
      const created = await KhachHang.create(khData);
      resolve({ status: "OK", message: "Thêm khách hàng thành công", data: created });
    } catch (e) {
      reject(e);
    }
  });
};

const getAllKH = () => {
  return new Promise(async (resolve, reject) => {
    try {
      const data = await KhachHang.getAllKH();
      resolve({ status: "OK", data });
    } catch (e) {
      reject(e);
    }
  });
};

// --- [MỚI THÊM] Hàm xử lý lấy ID ---
const getKHById = (id) => {
  return new Promise(async (resolve, reject) => {
    try {
      const data = await KhachHang.getById(id);
      if (!data) {
        resolve({ status: "ERR", message: "Khách hàng không tồn tại" });
      } else {
        resolve({ status: "OK", data });
      }
    } catch (e) {
      reject(e);
    }
  });
};
// --- Hàm cập nhật theo chuẩn Sequence Diagram UC10 ---
const update = (idOrUsername, updateData) => {
  return new Promise(async (resolve, reject) => {
    try {
      const result = await KhachHang.updateProfile(idOrUsername, updateData);
      resolve({ 
        success: true, 
        status: "OK", 
        message: "Cập nhật thành công", 
        updatedProfile: result,
        data: result 
      });
    } catch (e) {
      reject(e);
    }
  });
};

const updateKH = update;

export const KhachHangService = { createKH, getAllKH, getKHById, update, updateKH };
export { createKH, getAllKH, getKHById, update, updateKH };
export default KhachHangService;