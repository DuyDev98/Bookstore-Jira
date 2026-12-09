import express from "express";
import path from "path";
import { fileURLToPath } from "url"; // Import fileURLToPath from url module
import dotenv from "dotenv";
import cors from "cors";
import { ensureDatabase } from "./config/ensureDb.js";

// Load environment variables from .env file
dotenv.config();

// Tự động kiểm tra và khởi động MySQL ngầm nếu chưa chạy (bỏ qua trong môi trường test)
if (process.env.NODE_ENV !== "test") {
  await ensureDatabase();
}

// Define __filename and __dirname for ESModule
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize express app
const app = express();
app.use(express.json()); // Middleware to parse JSON bodies
app.use(express.urlencoded({ extended: true }));
app.use(cors());
// Serve static files from the "public" directory
app.use(express.static(path.join(__dirname, "public")));

// Default route to serve the home page (index.html)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Admin routes
import adminRouter from "./router/AdminRouter.js";
// Serve admin static files (allow direct requests to .html files)
app.use(
  "/admin",
  express.static(path.join(__dirname, "public", "categories", "admin"))
);

// Mount admin router for friendly routes (e.g. /admin/dashboard)
app.use("/admin", adminRouter);

app.use(express.json());
// Other API routes
import orderrouter from "./router/OrderRouter.js";
import NXBRoute from "./router/NhaXuatBanRouter.js";
import danhmucRouter from "./router/DanhMucRouter.js";
import sachRouter from "./router/SachRouter.js";
import cartRouter from "./router/CartRouter.js";
import cartDetailRouter from "./router/CartDetailRouter.js";
import khRouter from "./router/KhachHangRouter.js";
import loaisachRouter from "./router/LoaiSachRouter.js";
import userRouter from "./router/UserRouter.js";
import tacgiaRouter from "./router/TacGiaRouter.js";
import binhLuanRouter from "./router/BinhLuanRouter.js";
// Use API routes
app.use("/api/orders", orderrouter);
app.use("/api/user", userRouter);
app.use("/api/nxb", NXBRoute);
app.use("/api/danhmuc", danhmucRouter);
app.use("/api/sach", sachRouter);
app.use("/api/cart", cartRouter);
app.use("/api/cart-detail", cartDetailRouter);
app.use("/api/khachhang", khRouter);
app.use("/api/loaisach", loaisachRouter);
app.use("/api/tacgia", tacgiaRouter);
app.use("/api/binhluan", binhLuanRouter);
// Fallback route for unknown URLs
// app.use((req, res) => {
//   res.sendFile(path.join(__dirname, "public", "index.html"));
// });

// Start the server (khi không chạy trong bộ test tự động)
const PORT = process.env.PORT || 5001;
if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
  });
}

export default app;
