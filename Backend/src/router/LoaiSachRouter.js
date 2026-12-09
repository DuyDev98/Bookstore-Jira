import express from "express";
import * as loaisachController from "../controller/LoaiSachController.js";
import { verifyToken, requireAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public
router.get("/", loaisachController.getAllCategories);
router.get("/:id", loaisachController.getCategoryById);

// Admin only
router.post("/", verifyToken, requireAdmin, loaisachController.addCategory);
router.put("/:id", verifyToken, requireAdmin, loaisachController.updateCategory);
router.delete("/:id", verifyToken, requireAdmin, loaisachController.deleteCategory);

export default router;
