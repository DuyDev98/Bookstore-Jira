import express from "express";
import * as ctrl from "../controller/KhachHangController.js";
import { verifyToken, requireAdmin, requireOwnerOrAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", verifyToken, requireAdmin, ctrl.getAll);
router.get("/:id", verifyToken, requireOwnerOrAdmin, ctrl.getById);
router.post("/", verifyToken, requireAdmin, ctrl.create);
router.put("/:id", verifyToken, requireOwnerOrAdmin, ctrl.update);
router.delete("/:id", verifyToken, requireAdmin, ctrl.remove);

export default router;
