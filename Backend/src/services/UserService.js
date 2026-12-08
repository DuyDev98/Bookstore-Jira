import { getPool } from "../config/db.js";
// Import các câu lệnh SQL từ Model
import { 
  SQL_GET_USER_BY_USERNAME, 
  SQL_GET_USER_BY_EMAIL_OR_USERNAME,
  SQL_ADD_USER, 
  SQL_ADD_CUSTOMER,
  SQL_ADD_CUSTOMER_WITH_EMAIL
} from "../modules/UserModel.js"; 
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const UserServices = {
  // --- ĐĂNG KÝ ---
  createUser: async ({ Username, PassWord, VaiTro = "User" }) => {
    const pool = await getPool();

    // 1. Kiểm tra tài khoản tồn tại (Dùng SQL)
    const [existingUsers] = await pool.query(SQL_GET_USER_BY_USERNAME, [Username]);
    if (existingUsers.length > 0) {
      return { status: "ERR", message: "Tài khoản đã tồn tại" };
    }

    // 2. Hash mật khẩu
    const hashedPassword = await bcrypt.hash(PassWord, 10);

    // 3. Thêm User (Dùng SQL)
    await pool.query(SQL_ADD_USER, [Username, hashedPassword, VaiTro]);

    // 4. Thêm Khách Hàng (Để có MaKH)
    let newMaKH = null;
    if (VaiTro === "User") {
        const [result] = await pool.query(SQL_ADD_CUSTOMER, [Username, Username]);
        newMaKH = result.insertId;
    }

    return { 
        status: "OK", 
        message: "Tạo tài khoản thành công", 
        data: { Username, VaiTro, MaKH: newMaKH } 
    };
  },

  // --- ĐĂNG NHẬP THƯỜNG ---
  loginUser: async ({ Username, PassWord }) => {
    const pool = await getPool();

    // 1. Tìm user (Dùng SQL)
    const [rows] = await pool.query(SQL_GET_USER_BY_USERNAME, [Username]);
    const user = rows[0];

    if (!user) {
      return { status: "ERR", message: "Tài khoản không tồn tại" };
    }

    // 2. So sánh mật khẩu (hỗ trợ cả hash Node $2b$ và PHP $2y$)
    const dbHash = (user.PassWord || "").replace(/^\$2y\$/, "$2a$");
    const isMatch = await bcrypt.compare(PassWord, dbHash);
    if (!isMatch) {
      return { status: "ERR", message: "Mật khẩu không chính xác" };
    }

    const isAdmin = (user.VaiTro || "").toLowerCase() === "admin";
    const role = isAdmin ? "Admin" : (user.VaiTro || "User");

    // 3. Tạo Token (Bắt buộc có MaKH)
    const jwtSecret = process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || "access_token";
    const access_token = jwt.sign(
      { 
        id: user.Username, 
        isAdmin: isAdmin, 
        MaKH: user.MaKH || 0 
      },
      jwtSecret,
      { expiresIn: "1d" }
    );

    return {
      status: "OK",
      message: "Đăng nhập thành công",
      access_token,
      data: {
        Username: user.Username,
        VaiTro: role,
        MaKH: user.MaKH || 0,
        HoTen: user.HoTen || user.Username
      },
    };
  },

  // --- ĐĂNG NHẬP BẰNG GOOGLE QUA FIREBASE ---
  googleLogin: async ({ idToken, email, displayName, photoUrl, uid }) => {
    let verifiedEmail = (email || "").trim().toLowerCase();
    let verifiedName = (displayName || "").trim();
    let verifiedUid = uid || "";

    // 1. Xác thực ID Token qua Google Identity Toolkit API nếu có idToken
    const apiKey = process.env.FIREBASE_API_KEY || "AIzaSyCoYrmTo_vCez9wIZ03zCsFi-b8o0YYiMs";
    if (idToken) {
      try {
        const verifyRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken })
          }
        );
        if (verifyRes.ok) {
          const verifyData = await verifyRes.json();
          if (verifyData.users && verifyData.users.length > 0) {
            const gUser = verifyData.users[0];
            if (gUser.email) verifiedEmail = gUser.email.toLowerCase();
            if (gUser.displayName) verifiedName = gUser.displayName;
            if (gUser.localId) verifiedUid = gUser.localId;
          }
        } else {
          // Fallback xác thực qua oauth2 tokeninfo của Google
          const tokenInfoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`);
          if (tokenInfoRes.ok) {
            const tData = await tokenInfoRes.json();
            if (tData.email) verifiedEmail = tData.email.toLowerCase();
            if (tData.name) verifiedName = tData.name;
            if (tData.sub) verifiedUid = tData.sub;
          }
        }
      } catch (err) {
        console.warn("[Firebase Auth] Không thể xác thực online với Google API, dùng dữ liệu client:", err.message);
      }
    }

    if (!verifiedEmail) {
      return { status: "ERR", message: "Không tìm thấy thông tin email từ tài khoản Google" };
    }

    const pool = await getPool();

    // 2. Tìm tài khoản theo Email hoặc Username
    const [existingRows] = await pool.query(SQL_GET_USER_BY_EMAIL_OR_USERNAME, [verifiedEmail, verifiedEmail]);
    let user = existingRows[0];
    let username = "";
    let role = "User";
    let maKH = null;
    let hoTen = verifiedName || verifiedEmail.split("@")[0];

    if (user) {
      // Đã có tài khoản
      username = user.Username;
      const isAdmin = (user.VaiTro || "").toLowerCase() === "admin";
      role = isAdmin ? "Admin" : (user.VaiTro || "User");
      maKH = user.MaKH;
      hoTen = user.HoTen || hoTen;

      // Nếu tài khoản chưa có liên kết MaKH thì tạo thêm bản ghi khách hàng
      if (!maKH && role !== "Admin") {
        const [khResult] = await pool.query(SQL_ADD_CUSTOMER_WITH_EMAIL, [username, hoTen, verifiedEmail]);
        maKH = khResult.insertId;
      }
    } else {
      // 3. Người dùng mới -> Tự động đăng ký
      // Sinh username hợp lệ (<= 50 ký tự)
      const baseUsername = verifiedEmail.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "").substring(0, 30) || "user";
      username = baseUsername;
      let counter = 1;
      while (true) {
        const [check] = await pool.query("SELECT Username FROM user WHERE Username = ?", [username]);
        if (check.length === 0) break;
        username = `${baseUsername}${counter++}`;
      }

      // Tạo mật khẩu ngẫu nhiên đã hash (người dùng đăng nhập bằng Google không cần pass này)
      const randomSecret = Math.random().toString(36).substring(2) + Date.now().toString(36);
      const hashedPassword = await bcrypt.hash(randomSecret, 10);

      // Thêm vào bảng user
      await pool.query(SQL_ADD_USER, [username, hashedPassword, "User"]);

      // Thêm vào bảng khachhang để có MaKH
      const [khResult] = await pool.query(SQL_ADD_CUSTOMER_WITH_EMAIL, [username, hoTen, verifiedEmail]);
      maKH = khResult.insertId;
    }

    // 4. Tạo JWT access token cho hệ thống Bookstore
    const jwtSecret = process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || "access_token";
    const access_token = jwt.sign(
      { 
        id: username, 
        isAdmin: role === "Admin", 
        MaKH: maKH || 0 
      },
      jwtSecret,
      { expiresIn: "1d" }
    );

    return {
      status: "OK",
      message: "Đăng nhập Google thành công",
      access_token,
      data: {
        Username: username,
        VaiTro: role,
        MaKH: maKH || 0,
        HoTen: hoTen,
        Email: verifiedEmail,
        PhotoUrl: photoUrl || null
      }
    };
  },

  // --- LẤY CẤU HÌNH FIREBASE PUBLIC CHO CLIENT ---
  getFirebaseConfig: () => {
    return {
      apiKey: process.env.FIREBASE_API_KEY || "AIzaSyCoYrmTo_vCez9wIZ03zCsFi-b8o0YYiMs",
      authDomain: process.env.FIREBASE_AUTH_DOMAIN || "nihongo-2ec28.firebaseapp.com",
      projectId: process.env.FIREBASE_PROJECT_ID || "nihongo-2ec28",
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "nihongo-2ec28.firebasestorage.app",
      messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "676227557232",
      appId: process.env.FIREBASE_APP_ID || "1:676227557232:web:143a269b43b8319d4e11b5",
      measurementId: process.env.FIREBASE_MEASUREMENT_ID || "G-GS4DV7MRVR"
    };
  },

  // --- TẠO ADMIN ---
  createAdmin: async ({ Username, PassWord }) => {
    return await UserServices.createUser({ Username, PassWord, VaiTro: "Admin" });
  },

  // --- ALIAS THEO ĐÚNG CHUẨN SEQUENCE DIAGRAM & TABLE 3.2 ---
  // UC04: UsersService.register()
  register: async (userData) => {
    return await UserServices.createUser(userData);
  },

  // UC05: UsersService.login()
  login: async (credentials) => {
    return await UserServices.loginUser(credentials);
  },

  // UC11: UsersService.changePassword()
  changePassword: async ({ Username, oldPassword, newPassword }) => {
    const pool = await getPool();
    const [rows] = await pool.query(SQL_GET_USER_BY_USERNAME, [Username]);
    const user = rows[0];

    if (!user) {
      return { status: "ERR", message: "Tài khoản không tồn tại" };
    }

    const dbHash = (user.PassWord || "").replace(/^\$2y\$/, "$2a$");
    const isMatch = await bcrypt.compare(oldPassword, dbHash);
    if (!isMatch) {
      return { status: "ERR", message: "Mật khẩu cũ không chính xác" };
    }

    const hashedNew = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE user SET PassWord = ? WHERE Username = ?", [hashedNew, Username]);

    return {
      status: "OK",
      success: true,
      message: "Đổi mật khẩu thành công. Vui lòng đăng nhập lại!"
    };
  }
};

export const UsersService = UserServices;
export { UserServices };
export default UserServices;
