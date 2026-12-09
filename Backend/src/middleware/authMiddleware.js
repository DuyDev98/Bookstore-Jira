import jwt from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config();

export const verifyToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  // Hỗ trợ cả "Bearer <token>" và "<token>"
  const token = authHeader
    ? authHeader.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : authHeader
    : null;

  if (!token) {
    return res.status(401).json({ status: "ERR", message: "Bạn chưa đăng nhập (Thiếu Token)" });
  }

  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || "access_token", (err, decoded) => {
    if (err) return res.status(403).json({ status: "ERR", message: "Token hết hạn hoặc không hợp lệ" });

    // Lưu thông tin user (có MaKH) vào request
    req.user = decoded;
    req.userRole = decoded.isAdmin ? "ADMIN" : "USER";
    next();
  });
};

export const requireAdmin = (req, res, next) => {
  if (req.user && req.user.isAdmin) next();
  else res.status(403).json({ status: "ERR", message: "Không có quyền Admin" });
};

export const requireOwnerOrAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ status: "ERR", message: "Bạn chưa đăng nhập" });
  }
  if (req.user.isAdmin) return next();

  const targetMaKH = req.params.maKH || req.params.id || req.body?.MaKH || req.query?.maKH || req.query?.MaKH;
  if (targetMaKH && Number(req.user.MaKH) === Number(targetMaKH)) {
    return next();
  }

  return res.status(403).json({
    status: "ERR",
    message: "Bạn không có quyền truy cập dữ liệu của người dùng khác",
  });
};