import express from "express";
import * as danhmucController from "../controller/DanhMucController.js";
import { verifyToken, requireAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public
router.get("/", danhmucController.getAll);           // Lấy hết
router.get("/:id", danhmucController.getById);       // Lấy 1 cái

// Admin only
router.post("/", verifyToken, requireAdmin, danhmucController.create);          // Thêm mới
router.put("/:id", verifyToken, requireAdmin, danhmucController.update);        // Sửa
router.delete("/:id", verifyToken, requireAdmin, danhmucController.remove);     // Xóa

export default router;