// routes/nhaxuatban.route.js
import express from "express";
import NXBController from "../controller/NhaXuatBanController.js";
import { verifyToken, requireAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", NXBController.getAll);
router.post("/", verifyToken, requireAdmin, NXBController.create);
router.put("/:id", verifyToken, requireAdmin, NXBController.update);
router.delete("/:id", verifyToken, requireAdmin, NXBController.delete);

export default router;
