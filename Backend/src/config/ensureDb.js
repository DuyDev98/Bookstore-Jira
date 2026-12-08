import net from "net";
import { spawn } from "child_process";
import fs from "fs";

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
