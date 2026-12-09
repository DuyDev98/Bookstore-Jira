import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, "..");
const SRC_ROOT = path.join(BACKEND_ROOT, "src");

function walkFiles(dir, { excludeDirs = [], extensions = [".js"] } = {}) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (excludeDirs.includes(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, { excludeDirs, extensions }));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

test("1. Toàn bộ đường dẫn import tương đối khớp chính xác chữ hoa/thường (tương thích Linux)", () => {
  const jsFiles = walkFiles(SRC_ROOT, {
    excludeDirs: ["public", "node_modules"],
    extensions: [".js"],
  });

  const mismatches = [];
  const importRegex = /(?:import|from)\s+["'](\.[^"']+)["']/g;

  for (const file of jsFiles) {
    const content = fs.readFileSync(file, "utf8");
    for (const match of content.matchAll(importRegex)) {
      const importPath = match[1];
      const resolved = path.resolve(path.dirname(file), importPath);
      const dir = path.dirname(resolved);
      const base = path.basename(resolved);

      if (!fs.existsSync(dir)) {
        mismatches.push(`${path.relative(BACKEND_ROOT, file)} -> thiếu thư mục cho '${importPath}'`);
        continue;
      }

      const entries = fs.readdirSync(dir);
      if (!entries.includes(base)) {
        mismatches.push(`${path.relative(BACKEND_ROOT, file)} -> '${importPath}' không khớp tên file thực tế`);
      }
    }
  }

  assert.deepEqual(mismatches, [], `Phát hiện lỗi import phân biệt chữ hoa/thường:\n${mismatches.join("\n")}`);
});

test("2. Câu truy vấn SQL chỉ dùng tên bảng chữ thường khớp với schema MySQL trên Linux", () => {
  const jsFiles = walkFiles(SRC_ROOT, {
    excludeDirs: ["public", "node_modules"],
    extensions: [".js"],
  });

  const forbiddenTablePattern =
    /\b(?:FROM|JOIN|INTO|UPDATE|TABLE)\s+(?:User|KhachHang|DanhMuc|TacGia|NhaXuatBan|LoaiSach|Sach|GioHang|ChiTietGioHang|DonHang|ChiTietDonHang|BinhLuan|HoaDon|ChiTietHoaDon)\b/g;

  const violations = [];
  for (const file of jsFiles) {
    const content = fs.readFileSync(file, "utf8");
    const found = content.match(forbiddenTablePattern);
    if (found) {
      violations.push(`${path.relative(BACKEND_ROOT, file)}: ${found.join(", ")}`);
    }
  }

  assert.deepEqual(violations, [], `Phát hiện tên bảng viết hoa trong SQL:\n${violations.join("\n")}`);
});

test("3. Giao diện Frontend không còn chứa đường dẫn cứng localhost:5001 / 127.0.0.1:5001", () => {
  const publicDir = path.join(SRC_ROOT, "public");
  const frontendFiles = walkFiles(publicDir, {
    excludeDirs: ["images", "logo"],
    extensions: [".html", ".js"],
  });

  const hardcoded = [];
  for (const file of frontendFiles) {
    const content = fs.readFileSync(file, "utf8");
    if (/http:\/\/(?:localhost|127\.0\.0\.1):5001/i.test(content)) {
      hardcoded.push(path.relative(BACKEND_ROOT, file));
    }
  }

  assert.deepEqual(hardcoded, [], `Các file vẫn gán cứng cổng 5001:\n${hardcoded.join("\n")}`);
});

test("4. Schema SQL chuẩn có đầy đủ các bảng cốt lõi của hệ thống Bookstore", () => {
  const schemaPath = path.join(BACKEND_ROOT, "database", "schema_clean.sql");
  assert.ok(fs.existsSync(schemaPath), "Thiếu file database/schema_clean.sql");

  const sql = fs.readFileSync(schemaPath, "utf8").toLowerCase();
  const requiredTables = [
    "user",
    "khachhang",
    "danhmuc",
    "tacgia",
    "nhaxuatban",
    "loaisach",
    "sach",
    "giohang",
    "chitietgiohang",
    "donhang",
    "chitietdonhang",
    "binhluan",
  ];

  for (const tbl of requiredTables) {
    assert.match(
      sql,
      new RegExp(`create\\s+table(?:\\s+if\\s+not\\s+exists)?\\s+${tbl}\\b`),
      `Thiếu định nghĩa bảng '${tbl}' trong schema_clean.sql`
    );
  }
});
