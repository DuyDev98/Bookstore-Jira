import express from "express";
import {
  getAllOrders,
  getOrderDetails,
  updateOrderStatus,
  cancelOrder,
  createOrder,
  getTopSelling,
  removeOrderItem,
  getOrdersByCustomer,
} from "../controller/OrderController.js";
import { verifyToken, requireAdmin, requireOwnerOrAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public: Sản phẩm bán chạy cho trang chủ
router.get("/best-sellers", getTopSelling);

// Authenticated Customer / Owner or Admin
router.get("/customer/:maKH", verifyToken, requireOwnerOrAdmin, getOrdersByCustomer);
router.post("/create", verifyToken, requireOwnerOrAdmin, createOrder);
router.get("/:id", verifyToken, getOrderDetails);
router.put("/:id/cancel", verifyToken, cancelOrder);

// Admin only
router.get("/", verifyToken, requireAdmin, getAllOrders);
router.put("/:id/status", verifyToken, requireAdmin, updateOrderStatus);
router.delete("/:id/items/:bookId", verifyToken, requireAdmin, removeOrderItem);

export default router;
