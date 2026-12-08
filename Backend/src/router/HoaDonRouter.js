import express from "express";
import * as ctrl from "../controller/HoaDonController.js";
const r = express.Router();

r.post("/", ctrl.createHD);

export default r;
