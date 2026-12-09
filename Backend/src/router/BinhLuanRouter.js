import express from "express";
import * as controller from "../controller/BinhLuanController.js";
import { verifyToken, requireAdmin, requireOwnerOrAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// --- [ADMIN ROUTES] --- (Đặt lên trên /:MaSach để tránh xung đột)
router.get("/admin/all", verifyToken, requireAdmin, controller.adminGetAll);
router.put("/admin/status/:id", verifyToken, requireAdmin, controller.adminUpdateStatus);
router.delete("/admin/delete/:id", verifyToken, requireAdmin, controller.adminDelete);

// Authenticated Customer
router.post("/add", verifyToken, requireOwnerOrAdmin, controller.add);

// Public (chỉ xem bình luận đã duyệt)
router.get("/:MaSach", controller.getByBook);

export default router;