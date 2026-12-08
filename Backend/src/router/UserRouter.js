import express from "express";
// Import tất cả hàm từ UserController
import * as UserController from "../controller/UserController.js";
// Import middleware
import { verifyToken, requireAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public routes (Ai cũng dùng được)
router.post("/signup", UserController.createUser);
router.post("/login", UserController.loginUser);
router.post("/logout", UserController.logout);
router.post("/change-password", UserController.changePassword);
router.post("/google-login", UserController.googleLogin);
router.get("/firebase-config", UserController.getFirebaseConfig);

// Private routes (Chỉ Admin)
router.post(
  "/admin/signup",
  verifyToken,
  requireAdmin,
  UserController.createAdmin
);

export default router;
