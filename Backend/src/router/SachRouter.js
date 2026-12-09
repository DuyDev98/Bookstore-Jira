import express from "express";
import multer from "multer";
import * as sachController from "../controller/SachController.js"; // Chú ý: controller không có s
import { verifyToken, requireAdmin } from "../middleware/authMiddleware.js";

// 1. Import Cloudinary
import { v2 as cloudinary } from "cloudinary";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import dotenv from "dotenv";
dotenv.config();

const router = express.Router();

// 2. CẤU HÌNH CLOUDINARY (Lấy từ .env)
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY || process.env.API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET || process.env.API_SECRET,
});

// 3. Cấu hình Storage
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "bookstore_anh_bia",
    allowed_formats: ["jpg", "png", "jpeg", "webp"],
  },
});

const upload = multer({ storage: storage });

// --- ĐỊNH NGHĨA ROUTE ---
// Public routes
router.get("/", sachController.getAll);
router.get("/related/:id", sachController.getRelated);

// Admin only routes (đặt route tĩnh /thong-ke/* trước /:id)
router.get("/thong-ke/sap-het-hang", verifyToken, requireAdmin, sachController.getLowStockStats);
router.get("/thong-ke/bieu-do", verifyToken, requireAdmin, sachController.getDashboardCharts);
router.post("/", verifyToken, requireAdmin, upload.single("AnhBia"), sachController.create);
router.put("/:id", verifyToken, requireAdmin, upload.single("AnhBia"), sachController.update);
router.delete("/:id", verifyToken, requireAdmin, sachController.remove);
router.put("/:id/nhap-hang", verifyToken, requireAdmin, sachController.nhapHang);

// Public chi tiết sách (đặt dưới các route tĩnh)
router.get("/:id", sachController.getById);

export default router;
