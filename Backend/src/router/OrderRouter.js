import express from "express";
import {
  getAllOrders,
  getOrderDetails,
  updateOrderStatus,
  cancelOrder,
  createOrder,
  getTopSelling, // <-- Đừng quên import hàm này
  removeOrderItem,
  getOrdersByCustomer,
} from "../controller/OrderController.js";

const router = express.Router();

router.get("/", getAllOrders);

// --- QUAN TRỌNG: Phải đặt các route cụ thể LÊN TRÊN dòng /:id ---
router.get("/best-sellers", getTopSelling);
router.get("/customer/:maKH", getOrdersByCustomer);
// --------------------------------------------------------

// Dòng này phải nằm dưới cùng các route GET cụ thể
router.get("/:id", getOrderDetails);

router.put("/:id/status", updateOrderStatus);

router.put("/:id/cancel", cancelOrder);

router.delete("/:id/items/:bookId", removeOrderItem);

router.post("/create", createOrder);

export default router;
