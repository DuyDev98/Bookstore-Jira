import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Nạp bộ dữ liệu thật đầy đủ (322 đầu sách phủ kín 100% danh mục Sidebar, 62 tác giả, 31 NXB, 50 đơn hàng, 30 bình luận)
 */
export async function seedRealisticData(conn) {
  const [[sachCountRow]] = await conn.query("SELECT COUNT(*) AS cnt FROM sach");
  if (sachCountRow.cnt >= 300) {
    return;
  }

  const seedSqlPath = path.resolve(__dirname, "../../database/full_seed_data.sql");
  if (!fs.existsSync(seedSqlPath)) {
    console.warn("[Seed] Không tìm thấy file database/full_seed_data.sql");
    return;
  }

  console.log(`[Seed] Hiện có ${sachCountRow.cnt} sách (< 300). Đang nạp bộ dữ liệu đầy đủ từ full_seed_data.sql...`);
  const sql = fs.readFileSync(seedSqlPath, "utf8");
  await conn.query(sql);
  console.log("[Seed] ✅ Đã nạp thành công toàn bộ 320+ đầu sách, danh mục, tác giả, NXB, 50 đơn hàng & 30 bình luận!");
}
