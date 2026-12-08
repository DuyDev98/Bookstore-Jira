import UserServices from "../services/UserService.js";

// --- ĐĂNG KÝ ---
export const createUser = async (req, res) => {
  try {
    const { Username, PassWord } = req.body;

    if (!Username || !PassWord) {
      return res.status(200).json({
        status: "ERR",
        message: "Nhập đầy đủ thông tin",
      });
    }

    const response = await UserServices.createUser({
      Username,
      PassWord,
    });

    return res.status(200).json(response);
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

// --- ĐĂNG NHẬP THƯỜNG ---
export const loginUser = async (req, res) => {
  try {
    const { Username, PassWord } = req.body;
    if (!Username || !PassWord) {
      return res.status(200).json({
        status: "ERR",
        message: "Nhập đầy đủ thông tin",
      });
    }

    const response = await UserServices.loginUser({ Username, PassWord });
    return res.status(200).json(response);
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

// --- ĐĂNG NHẬP BẰNG GOOGLE QUA FIREBASE ---
export const googleLogin = async (req, res) => {
  try {
    const { idToken, email, displayName, photoUrl, uid } = req.body;

    if (!email && !idToken) {
      return res.status(400).json({
        status: "ERR",
        message: "Thiếu thông tin xác thực Google",
      });
    }

    const response = await UserServices.googleLogin({
      idToken,
      email,
      displayName,
      photoUrl,
      uid,
    });

    return res.status(200).json(response);
  } catch (e) {
    console.error("Lỗi Google Login:", e);
    return res.status(500).json({ status: "ERR", message: e.message });
  }
};

// --- LẤY CẤU HÌNH FIREBASE CHO CLIENT ---
export const getFirebaseConfig = async (req, res) => {
  try {
    const config = UserServices.getFirebaseConfig();
    return res.status(200).json({ status: "OK", data: config });
  } catch (e) {
    return res.status(500).json({ status: "ERR", message: e.message });
  }
};

// --- TẠO ADMIN ---
export const createAdmin = async (req, res) => {
  try {
    const { Username, PassWord } = req.body;

    if (!Username || !PassWord) {
      return res.status(200).json({
        status: "ERR",
        message: "Nhập đầy đủ thông tin",
      });
    }

    const response = await UserServices.createAdmin({
      Username,
      PassWord,
    });

    return res.status(200).json(response);
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

// --- ĐĂNG XUẤT (UC06: Sơ đồ tuần tự Đăng xuất) ---
export const logout = async (req, res) => {
  try {
    return res.status(200).json({
      status: "OK",
      success: true,
      message: "Đăng xuất thành công. Phiên làm việc đã được xóa."
    });
  } catch (e) {
    return res.status(500).json({ status: "ERR", message: e.message });
  }
};

// --- ĐỔI MẬT KHẨU (UC11: Sơ đồ tuần tự Đổi mật khẩu) ---
export const changePassword = async (req, res) => {
  try {
    const { Username, oldPassword, newPassword } = req.body;
    if (!Username || !oldPassword || !newPassword) {
      return res.status(400).json({
        status: "ERR",
        message: "Vui lòng nhập đầy đủ Username, mật khẩu cũ và mật khẩu mới"
      });
    }

    const result = await UserServices.changePassword({ Username, oldPassword, newPassword });
    if (result.status === "ERR") {
      return res.status(400).json(result);
    }
    return res.status(200).json(result);
  } catch (e) {
    return res.status(500).json({ status: "ERR", message: e.message });
  }
};

// Alias UsersController theo chuẩn Sequence Diagram Báo Cáo Buổi 1
export const UsersController = {
  createUser,
  loginUser,
  logout,
  changePassword,
  googleLogin,
  getFirebaseConfig,
  createAdmin
};

export default UsersController;
