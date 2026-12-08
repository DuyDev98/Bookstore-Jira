import net from "net";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";
import bcrypt from "bcrypt";
import { seedRealisticData } from "./seedRealisticData.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3306;
const HOST = "127.0.0.1";

const MYSQLD_CANDIDATES = [
  {
    exe: "C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\mysqld.exe",
    datadir: "C:\\ProgramData\\MySQL\\data",
  },
  {
    exe: "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqld.exe",
    datadir: "C:\\ProgramData\\MySQL\\MySQL Server 8.0\\Data",
  },
  {
    exe: "C:\\xampp\\mysql\\bin\\mysqld.exe",
    datadir: "C:\\xampp\\mysql\\data",
  },
];

let mysqlProcess = null;

function isPortOpen(port, host, timeoutMs = 1200) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let isConnected = false;

    socket.setTimeout(timeoutMs);

    socket.once("connect", () => {
      isConnected = true;
      socket.destroy();
      resolve(true);
    });

    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });

    socket.once("error", () => {
      socket.destroy();
      resolve(false);
    });

    socket.connect(port, host);
  });
}

async function waitForDatabaseReady(port, host, maxRetries = 25, intervalMs = 600) {
  for (let i = 0; i < maxRetries; i++) {
    const ready = await isPortOpen(port, host, 500);
    if (ready) return true;
    await new Promise((res) => setTimeout(res, intervalMs));
  }
  return false;
}

export async function ensureDatabase() {
  if (
    process.env.RAILWAY_ENVIRONMENT ||
    (process.env.DB_HOST && !["localhost", "127.0.0.1"].includes(process.env.DB_HOST))
  ) {
    try {
      const conn = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME || "railway",
        port: Number(process.env.DB_PORT) || 3306,
        multipleStatements: true,
      });

      const [tables] = await conn.query("SHOW TABLES LIKE 'sach'");
      if (tables.length === 0) {
        console.log("[Database] Khởi tạo schema & dữ liệu mẫu trên Railway MySQL...");
        const schemaPath = path.resolve(__dirname, "../../database/schema_clean.sql");
        if (fs.existsSync(schemaPath)) {
          let sql = fs.readFileSync(schemaPath, "utf8");
          sql = sql
            .replace(/DROP DATABASE IF EXISTS[^;]*;/gi, "")
            .replace(/CREATE DATABASE[^;]*;/gi, "")
            .replace(/USE\s+[^;]*;/gi, "");
          await conn.query(sql);

          const adminPass = await bcrypt.hash("123456", 10);
          await conn.query(
            "INSERT IGNORE INTO user (Username, PassWord, VaiTro) VALUES (?, ?, 'Admin'), (?, ?, 'User')",
            ["admin", adminPass, "khachhang1", adminPass]
          );
          await conn.query(
            "INSERT IGNORE INTO khachhang (Username, HoTen, DiaChi, SDienThoai, Email) VALUES ('khachhang1', 'Nguyễn Văn An', 'Số 123 Cầu Giấy, Hà Nội', '0912345678', 'an.nguyen@example.com')"
          );
          await conn.query(
            "INSERT IGNORE INTO danhmuc (MaDanhMuc, TenDanhMuc, ParentID) VALUES (1, 'Văn Học', NULL), (2, 'Kinh Tế', NULL), (3, 'Công Nghệ Thông Tin', NULL), (4, 'Kỹ Năng Sống', NULL)"
          );
          await conn.query(
            "INSERT IGNORE INTO tacgia (MaTG, TenTG, NamSinh, QueQuan) VALUES (1, 'Nguyễn Nhật Ánh', 1955, 'Quảng Nam'), (2, 'Dale Carnegie', 1888, 'Hoa Kỳ'), (3, 'Robert C. Martin', 1952, 'Hoa Kỳ')"
          );
          await conn.query(
            "INSERT IGNORE INTO nhaxuatban (MaNXB, TenNXB, NamThanhLap, DiaChi) VALUES (1, 'NXB Trẻ', 1981, 'TP.HCM'), (2, 'NXB Tổng Hợp', 1977, 'TP.HCM')"
          );
          await conn.query(
            "INSERT IGNORE INTO loaisach (MaLoaiSach, TenLoaiSach) VALUES (1, 'Sách Bìa Mềm'), (2, 'Sách Bìa Cứng')"
          );
          await conn.query(`
            INSERT IGNORE INTO sach (TenSach, AnhBia, GiaBan, SoLuongTon, PhanTramGiamGia, GiaSale, IsSale, NamXuatBan, LanTaiBan, MoTa, MaTG, MaNXB, MaLoaiSach, MaDanhMuc) VALUES
            ('Cho Tôi Xin Một Vé Đi Tuổi Thơ', 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&q=80', 90000, 45, 20, 72000, 1, 2022, 5, 'Tác phẩm nổi tiếng của Nguyễn Nhật Ánh', 1, 1, 1, 1),
            ('Mắt Biếc', 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=500&q=80', 110000, 30, 15, 93500, 1, 2021, 8, 'Câu chuyện tình cảm động của Ngạn và Hà Lan', 1, 1, 1, 1),
            ('Đắc Nhân Tâm', 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?w=500&q=80', 88000, 100, 25, 66000, 1, 2023, 20, 'Nghệ thuật thu phục lòng người kinh điển', 2, 2, 1, 4),
            ('Clean Code', 'https://images.unsplash.com/photo-1532012164546-f432f2e3dd48?w=500&q=80', 320000, 20, 10, 288000, 1, 2020, 3, 'Cẩm nang viết mã nguồn sạch cho lập trình viên', 3, 2, 2, 3),
            ('Nhà Giả Kim', 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=500&q=80', 79000, 8, 0, NULL, 0, 2023, 15, 'Hành trình theo đuổi ước mơ của chàng chăn cừu Santiago', 2, 1, 1, 1)
          `);
          console.log("[Database] ✅ Đã khởi tạo schema và dữ liệu mẫu thành công!");
        }
      }
      await seedRealisticData(conn);
      await conn.end();
    } catch (err) {
      console.error("[Database] ⚠️ Lỗi khi khởi tạo schema trên Railway:", err.message);
    }
    return true;
  }

  const isRunning = await isPortOpen(PORT, HOST, 1000);
  if (isRunning) {
    console.log(`[Database] ✅ MySQL Server đang hoạt động trên cổng ${PORT}.`);
    return true;
  }

  console.log(`[Database] ⚠️ MySQL Server chưa chạy trên cổng ${PORT}. Đang tự động kích hoạt...`);

  let chosen = null;
  for (const c of MYSQLD_CANDIDATES) {
    if (fs.existsSync(c.exe)) {
      chosen = c;
      break;
    }
  }

  if (!chosen) {
    console.warn(`[Database] ⚠️ Không tìm thấy file mysqld.exe. Vui lòng đảm bảo MySQL đã có trên máy.`);
    return false;
  }

  try {
    const args = [];
    if (chosen.datadir && fs.existsSync(chosen.datadir)) {
      args.push(`--datadir=${chosen.datadir}`);
    }
    args.push("--console");

    console.log(`[Database] ⚙️ Đang khởi động: "${chosen.exe}"`);

    mysqlProcess = spawn(chosen.exe, args, {
      stdio: "ignore",
      windowsHide: true,
      detached: false,
    });

    mysqlProcess.on("error", (err) => {
      console.error(`[Database] ❌ Lỗi tiến trình MySQL:`, err.message);
    });

    mysqlProcess.on("exit", (code) => {
      if (code !== null && code !== 0) {
        console.warn(`[Database] ⚠️ MySQL đã dừng với mã thoát: ${code}`);
      }
    });

    // Dọn dẹp tiến trình MySQL khi Node.js thoát
    const cleanup = () => {
      if (mysqlProcess && !mysqlProcess.killed) {
        try {
          mysqlProcess.kill();
        } catch (e) {}
      }
    };
    process.on("exit", cleanup);
    process.on("SIGINT", () => {
      cleanup();
      process.exit(0);
    });
    process.on("SIGTERM", () => {
      cleanup();
      process.exit(0);
    });

    console.log(`[Database] ⏳ Đang chờ kết nối MySQL sẵn sàng...`);
    const ready = await waitForDatabaseReady(PORT, HOST, 25, 600);

    if (ready) {
      console.log(`[Database] 🚀 MySQL Server đã sẵn sàng và kết nối thành công trên cổng ${PORT}!`);
      return true;
    } else {
      console.warn(`[Database] ⚠️ Không thể kết nối tới MySQL trên cổng ${PORT}. Tiếp tục chạy backend.`);
      return false;
    }
  } catch (err) {
    console.error(`[Database] ❌ Lỗi khi khởi động MySQL:`, err.message);
    return false;
  }
}
