import express from "express";
import { thanhToan } from "../controller/PaymentController.js";

const router = express.Router();

router.post("/checkout", thanhToan);

export default router;
