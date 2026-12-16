import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import bcrypt from "bcrypt";

// Thiết lập môi trường test và database độc lập trước khi nạp ứng dụng
const TEST_DB_NAME = process.env.TEST_DB_NAME || "bookstore_ci_test";
process.env.NODE_ENV = "test";
process.env.DB_NAME = TEST_DB_NAME;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_PATH = path.resolve(__dirname, "../database/schema_clean.sql");

let dbAvailable = false;
let rootConn = null;
let server = null;
let baseUrl = "";
let closePoolFn = null;

// Dữ liệu chia sẻ qua các bước luồng nghiệp vụ
const state = {
  adminToken: "",
  customerToken: "",
  otherCustomerToken: "",
  maKH: 0,
  maSach: 0,
  firstOrderId: 0,
  deliveredOrderId: 0,
  commentId: 0,
};

before(async () => {
  try {
    rootConn = await mysql.createConnection({
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : "",
      multipleStatements: true,
    });

    await rootConn.query(
      `DROP DATABASE IF EXISTS \`${TEST_DB_NAME}\`;
       CREATE DATABASE \`${TEST_DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
       USE \`${TEST_DB_NAME}\`;`
    );

    let schemaSql = fs.readFileSync(SCHEMA_PATH, "utf8");
    schemaSql = schemaSql
      .replace(/DROP DATABASE IF EXISTS[^;]*;/gi, "")
      .replace(/CREATE DATABASE[^;]*;/gi, "")
      .replace(/USE\s+[^;]*;/gi, "");
    await rootConn.query(schemaSql);

    // Chèn danh mục, tác giả, NXB, loại sách cơ bản và tài khoản Admin mẫu cho RBAC test
    const adminHash = await bcrypt.hash("AdminPass123", 10);
    await rootConn.query(`
      INSERT INTO user (Username, PassWord, VaiTro) VALUES ('ci_admin', '${adminHash}', 'Admin');
      INSERT INTO danhmuc (MaDanhMuc, TenDanhMuc, ParentID) VALUES (1, 'Công Nghệ Thông Tin', NULL);
      INSERT INTO tacgia (MaTG, TenTG, NamSinh, QueQuan) VALUES (1, 'Robert C. Martin', 1952, 'Hoa Kỳ');
      INSERT INTO nhaxuatban (MaNXB, TenNXB, NamThanhLap, DiaChi) VALUES (1, 'NXB Trẻ', 1981, 'TP.HCM');
      INSERT INTO loaisach (MaLoaiSach, TenLoaiSach) VALUES (1, 'Bìa Mềm');
    `);

    const { default: app } = await import("../src/index.js");
    const dbMod = await import("../src/config/db.js");
    closePoolFn = dbMod.closePool;

    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    dbAvailable = true;
  } catch (err) {
    if (process.env.CI === "true") {
      throw new Error(`Không thể kết nối MySQL trên môi trường CI: ${err.message}`);
    }
    console.warn(`[Integration Test] Bỏ qua do MySQL local chưa bật: ${err.message}`);
  }
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (closePoolFn) {
    await closePoolFn();
  }
  if (rootConn) {
    await rootConn.query(`DROP DATABASE IF EXISTS \`${TEST_DB_NAME}\`;`).catch(() => { });
    await rootConn.end().catch(() => { });
  }
});

test("Integration 1: Đăng ký tài khoản mới, chặn trùng lặp và đăng nhập cấp JWT Token", async (t) => {
  if (!dbAvailable) return t.skip("MySQL local chưa bật");

  // 1. Đăng ký tài khoản mới
  const signupRes = await fetch(`${baseUrl}/api/user/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ Username: "ci_buyer", PassWord: "Password123" }),
  });
  assert.equal(signupRes.status, 200);
  const signupBody = await signupRes.json();
  assert.equal(signupBody.status, "OK");
  assert.ok(signupBody.data.MaKH > 0, "Phải tự động khởi tạo bản ghi KhachHang có MaKH");

  // 2. Đăng ký trùng Username phải bị từ chối
  const dupRes = await fetch(`${baseUrl}/api/user/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ Username: "ci_buyer", PassWord: "Password123" }),
  });
  const dupBody = await dupRes.json();
  assert.equal(dupBody.status, "ERR");

  // 3. Đăng nhập sai mật khẩu bị chặn
  const wrongLogin = await fetch(`${baseUrl}/api/user/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ Username: "ci_buyer", PassWord: "WrongPass" }),
  });
  const wrongBody = await wrongLogin.json();
  assert.equal(wrongBody.status, "ERR");

  // 4. Đăng nhập đúng nhận JWT Token
  const loginRes = await fetch(`${baseUrl}/api/user/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ Username: "ci_buyer", PassWord: "Password123" }),
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  assert.equal(loginBody.status, "OK");
  assert.ok(loginBody.access_token, "Phải trả về access_token");

  state.customerToken = loginBody.access_token;
  state.maKH = loginBody.data.MaKH;

  // 5. Tạo thêm khách hàng thứ 2 để test kiểm tra quyền sở hữu (Ownership)
  await fetch(`${baseUrl}/api/user/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ Username: "ci_other_buyer", PassWord: "Password123" }),
  });
  const otherLogin = await (await fetch(`${baseUrl}/api/user/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ Username: "ci_other_buyer", PassWord: "Password123" }),
  })).json();
  state.otherCustomerToken = otherLogin.access_token;

  // 6. Đăng nhập Admin nhận adminToken
  const adminLoginRes = await fetch(`${baseUrl}/api/user/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ Username: "ci_admin", PassWord: "AdminPass123" }),
  });
  const adminLoginBody = await adminLoginRes.json();
  assert.equal(adminLoginBody.status, "OK");
  assert.equal(adminLoginBody.data.VaiTro, "Admin");
  state.adminToken = adminLoginBody.access_token;
});

test("Integration 2: Thêm sách, tính giá khuyến mãi tự động và nhập thêm tồn kho", async (t) => {
  if (!dbAvailable) return t.skip("MySQL local chưa bật");

  const [insertRes] = await rootConn.query(
    `INSERT INTO sach (TenSach, AnhBia, GiaBan, SoLuongTon, PhanTramGiamGia, GiaSale, IsSale, NamXuatBan, LanTaiBan, MoTa, MaTG, MaNXB, MaLoaiSach, MaDanhMuc)
     VALUES ('Clean Architecture CI Test', 'images/Kt_01.png', 200000, 10, 20, 160000, 1, 2024, 1, 'Sách kiểm thử tích hợp', 1, 1, 1, 1)`
  );
  state.maSach = insertRes.insertId;

  // RBAC: Khách hàng thường gọi API nhập kho của Admin phải bị chặn 403 Forbidden
  const forbiddenImport = await fetch(`${baseUrl}/api/sach/${state.maSach}/nhap-hang`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({ soLuong: 5 }),
  });
  assert.equal(forbiddenImport.status, 403, "Khách hàng thường không được phép nhập kho sách");

  // Admin hợp lệ nhập thêm 5 cuốn qua API PUT /api/sach/:id/nhap-hang
  const importRes = await fetch(`${baseUrl}/api/sach/${state.maSach}/nhap-hang`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.adminToken}`,
    },
    body: JSON.stringify({ soLuong: 5 }),
  });
  assert.equal(importRes.status, 200);

  // Kiểm tra chi tiết sách qua GET /api/sach/:id
  const detailRes = await fetch(`${baseUrl}/api/sach/${state.maSach}`);
  assert.equal(detailRes.status, 200);
  const book = await detailRes.json();
  assert.equal(Number(book.SoLuongTon), 15);
  assert.equal(Number(book.GiaBan), 200000);
  assert.equal(Number(book.PhanTramGiamGia), 20);
});

test("Integration 3: Bảo mật Giỏ hàng bằng JWT và tính đúng thành tiền sau giảm giá", async (t) => {
  if (!dbAvailable) return t.skip("MySQL local chưa bật");

  // Không có token -> bị chặn 401
  const unauthRes = await fetch(`${baseUrl}/api/cart/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ MaSach: state.maSach, SoLuong: 3 }),
  });
  assert.equal(unauthRes.status, 401);

  // Có token -> thêm 3 cuốn vào giỏ thành công
  const addRes = await fetch(`${baseUrl}/api/cart/add`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({ MaSach: state.maSach, SoLuong: 3 }),
  });
  assert.equal(addRes.status, 200);

  // Xem giỏ hàng -> Giá gốc 200k giảm 20% = 160k x 3 cuốn = 480.000đ
  const getCartRes = await fetch(`${baseUrl}/api/cart/${state.maKH}`, {
    headers: { Authorization: `Bearer ${state.customerToken}` },
  });
  assert.equal(getCartRes.status, 200);
  const cartBody = await getCartRes.json();
  assert.equal(cartBody.status, "OK");
  assert.equal(cartBody.data.length, 1);
  assert.equal(Number(cartBody.tongTien), 480000);
});

test("Integration 4: Đặt hàng chặn vượt tồn kho (Rollback ACID) và trừ kho chính xác khi hợp lệ", async (t) => {
  if (!dbAvailable) return t.skip("MySQL local chưa bật");

  // 1. Thử cập nhật giỏ lên 50 cuốn (vượt quá tồn kho 15 cuốn) rồi đặt hàng -> phải bị từ chối & giữ nguyên kho = 15
  await fetch(`${baseUrl}/api/cart/update`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({ MaSach: state.maSach, SoLuong: 50 }),
  });

  const overOrderRes = await fetch(`${baseUrl}/api/orders/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({
      MaKH: state.maKH,
      TenNguoiNhan: "Người Mua Test",
      SDT: "0912345678",
      DiaChiGiaoHang: "55 Giải Phóng, Hà Nội",
      GhiChu: "Đặt vượt kho",
    }),
  });
  assert.notEqual(overOrderRes.status, 200, "Đặt vượt tồn kho không được phép thành công");

  const [[stockAfterFail]] = await rootConn.query("SELECT SoLuongTon FROM sach WHERE MaSach = ?", [state.maSach]);
  assert.equal(Number(stockAfterFail.SoLuongTon), 15, "Tồn kho phải giữ nguyên 15 sau khi rollback");

  // 2. Chỉnh lại số lượng hợp lệ = 3 cuốn và đặt hàng
  await fetch(`${baseUrl}/api/cart/update`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({ MaSach: state.maSach, SoLuong: 3 }),
  });

  const okOrderRes = await fetch(`${baseUrl}/api/orders/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({
      MaKH: state.maKH,
      TenNguoiNhan: "Người Mua Test",
      SDT: "0912345678",
      DiaChiGiaoHang: "55 Giải Phóng, Hà Nội",
      GhiChu: "Giao giờ hành chính",
    }),
  });
  assert.equal(okOrderRes.status, 200);
  const okOrderBody = await okOrderRes.json();
  assert.equal(okOrderBody.status, "OK");
  assert.equal(okOrderBody.data.success, true);
  assert.equal(Number(okOrderBody.data.total), 480000);
  state.firstOrderId = okOrderBody.data.orderId;

  // Tồn kho phải giảm từ 15 -> 12
  const [[stockAfterOrder]] = await rootConn.query("SELECT SoLuongTon FROM sach WHERE MaSach = ?", [state.maSach]);
  assert.equal(Number(stockAfterOrder.SoLuongTon), 12);

  // Giỏ hàng sau khi đặt phải tự động được dọn trống
  const cartAfterRes = await fetch(`${baseUrl}/api/cart/${state.maKH}`, {
    headers: { Authorization: `Bearer ${state.customerToken}` },
  });
  const cartAfterBody = await cartAfterRes.json();
  assert.equal(cartAfterBody.data.length, 0);
});

test("Integration 5: Hủy đơn tự động hoàn kho và chặn hủy đơn đã giao thành công", async (t) => {
  if (!dbAvailable) return t.skip("MySQL local chưa bật");

  // RBAC Ownership: Khách hàng khác (ci_other_buyer) cố hủy đơn của ci_buyer phải bị chặn 403
  const otherCancelRes = await fetch(`${baseUrl}/api/orders/${state.firstOrderId}/cancel`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${state.otherCustomerToken}` },
  });
  assert.equal(otherCancelRes.status, 403, "Không được phép hủy đơn hàng của người dùng khác");

  // 1. Chủ đơn hàng hủy đơn vừa đặt (3 cuốn) -> Tồn kho phải hoàn lại từ 12 -> 15
  const cancelRes = await fetch(`${baseUrl}/api/orders/${state.firstOrderId}/cancel`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${state.customerToken}` },
  });
  assert.equal(cancelRes.status, 200);

  const [[stockAfterCancel]] = await rootConn.query("SELECT SoLuongTon FROM sach WHERE MaSach = ?", [state.maSach]);
  assert.equal(Number(stockAfterCancel.SoLuongTon), 15, "Hủy đơn phải hoàn trả đủ 3 cuốn về kho");

  // 2. Khách hàng thường tự đổi trạng thái đơn -> bị chặn 403; Admin đổi đơn đã hủy -> bị chặn 400
  const customerUpdateStatus = await fetch(`${baseUrl}/api/orders/${state.firstOrderId}/status`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({ status: "Đã giao" }),
  });
  assert.equal(customerUpdateStatus.status, 403, "Khách hàng thường không được tự duyệt trạng thái đơn");

  const updateCancelledRes = await fetch(`${baseUrl}/api/orders/${state.firstOrderId}/status`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.adminToken}`,
    },
    body: JSON.stringify({ status: "Đã giao" }),
  });
  assert.notEqual(updateCancelledRes.status, 200);

  // 3. Tạo đơn mới (2 cuốn -> kho còn 13), Admin chuyển sang 'Đã giao' rồi thử hủy -> phải bị chặn!
  await fetch(`${baseUrl}/api/cart/add`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({ MaSach: state.maSach, SoLuong: 2 }),
  });
  const order2Res = await fetch(`${baseUrl}/api/orders/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({
      MaKH: state.maKH,
      TenNguoiNhan: "Người Mua Test",
      SDT: "0912345678",
      DiaChiGiaoHang: "55 Giải Phóng, Hà Nội",
    }),
  });
  const order2Body = await order2Res.json();
  state.deliveredOrderId = order2Body.data.orderId;

  const deliverRes = await fetch(`${baseUrl}/api/orders/${state.deliveredOrderId}/status`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.adminToken}`,
    },
    body: JSON.stringify({ status: "Đã giao" }),
  });
  assert.equal(deliverRes.status, 200);

  // Thử hủy đơn 'Đã giao' -> phải bị từ chối, tồn kho giữ nguyên 13
  const cancelDeliveredRes = await fetch(`${baseUrl}/api/orders/${state.deliveredOrderId}/cancel`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${state.customerToken}` },
  });
  assert.notEqual(cancelDeliveredRes.status, 200);

  const [[finalStock]] = await rootConn.query("SELECT SoLuongTon FROM sach WHERE MaSach = ?", [state.maSach]);
  assert.equal(Number(finalStock.SoLuongTon), 13);

  // RBAC: Khách hàng thường xem biểu đồ doanh thu Admin -> bị chặn 403; Admin xem -> 200
  const forbiddenChart = await fetch(`${baseUrl}/api/sach/thong-ke/bieu-do`, {
    headers: { Authorization: `Bearer ${state.customerToken}` },
  });
  assert.equal(forbiddenChart.status, 403);

  const chartRes = await fetch(`${baseUrl}/api/sach/thong-ke/bieu-do`, {
    headers: { Authorization: `Bearer ${state.adminToken}` },
  });
  assert.equal(chartRes.status, 200);
  const chartBody = await chartRes.json();
  const totalRevenue = (chartBody.revenue || []).reduce((sum, r) => sum + Number(r.DoanhThu || 0), 0);
  assert.equal(totalRevenue, 320000, "Doanh thu chỉ được ghi nhận từ đơn hàng ở trạng thái 'Đã giao'");
});

test("Integration 6: Bình luận mới ở trạng thái chờ duyệt (pending) và chỉ hiển thị sau khi Admin duyệt", async (t) => {
  if (!dbAvailable) return t.skip("MySQL local chưa bật");

  // 1. Khách hàng gửi bình luận mới (yêu cầu JWT Token)
  const addCommentRes = await fetch(`${baseUrl}/api/binhluan/add`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({
      MaKH: state.maKH,
      MaSach: state.maSach,
      NoiDung: "Sách in rất đẹp, đóng gói chắc chắn!",
    }),
  });
  assert.equal(addCommentRes.status, 200);

  // 2. Khi chưa duyệt, API công khai chưa hiển thị bình luận này
  const publicBefore = await (await fetch(`${baseUrl}/api/binhluan/${state.maSach}`)).json();
  const listBefore = Array.isArray(publicBefore) ? publicBefore : publicBefore.data || [];
  assert.equal(listBefore.length, 0);

  // 3. Lấy ID bình luận; RBAC: Khách hàng thường tự duyệt bình luận bị chặn 403, Admin duyệt thành công 200
  const [[pendingRow]] = await rootConn.query(
    "SELECT MaBL, TrangThai FROM binhluan WHERE MaSach = ? ORDER BY MaBL DESC LIMIT 1",
    [state.maSach]
  );
  assert.equal(pendingRow.TrangThai, "pending");
  state.commentId = pendingRow.MaBL;

  const customerApproveRes = await fetch(`${baseUrl}/api/binhluan/admin/status/${state.commentId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({ status: "approved" }),
  });
  assert.equal(customerApproveRes.status, 403, "Khách hàng thường không được tự duyệt bình luận");

  const approveRes = await fetch(`${baseUrl}/api/binhluan/admin/status/${state.commentId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.adminToken}`,
    },
    body: JSON.stringify({ status: "approved" }),
  });
  assert.equal(approveRes.status, 200);

  // 4. Sau khi duyệt, API công khai hiển thị đúng bình luận vừa gửi
  const publicAfter = await (await fetch(`${baseUrl}/api/binhluan/${state.maSach}`)).json();
  const listAfter = Array.isArray(publicAfter) ? publicAfter : publicAfter.data || [];
  assert.equal(listAfter.length, 1);
  assert.equal(listAfter[0].NoiDung, "Sách in rất đẹp, đóng gói chắc chắn!");
});

test("Integration 7: CRUD & RBAC cho Danh mục (/api/danhmuc) và chi tiết Sách (/api/sach/:id)", async (t) => {
  if (!dbAvailable) return t.skip("MySQL local chưa bật");

  // 1. Khách hàng thường thêm danh mục -> bị chặn 403
  const forbiddenCreate = await fetch(`${baseUrl}/api/danhmuc`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.customerToken}`,
    },
    body: JSON.stringify({ TenDanhMuc: "Kinh Tế", ParentID: null }),
  });
  assert.equal(forbiddenCreate.status, 403);

  // 2. Admin thêm danh mục mới -> 201; kiểm tra danh sách công khai
  const createRes = await fetch(`${baseUrl}/api/danhmuc`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.adminToken}`,
    },
    body: JSON.stringify({ TenDanhMuc: "Kỹ Năng Sống", ParentID: null }),
  });
  assert.equal(createRes.status, 201);

  const listRes = await fetch(`${baseUrl}/api/danhmuc`);
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.status, "OK");
  const createdCat = (listBody.data || []).find((c) => c.TenDanhMuc === "Kỹ Năng Sống");
  assert.ok(createdCat, "Danh mục mới phải xuất hiện trong GET /api/danhmuc");

  // 3. Lấy chi tiết sách công khai qua GET /api/sach/:id
  const bookDetailRes = await fetch(`${baseUrl}/api/sach/${state.maSach}`);
  assert.equal(bookDetailRes.status, 200);
  const bookDetailBody = await bookDetailRes.json();
  const book = bookDetailBody.data || bookDetailBody;
  assert.equal(Number(book.MaSach), Number(state.maSach));
});

test("Integration 8: Lịch sử đơn hàng theo khách hàng & chi tiết đơn hàng (RBAC Ownership)", async (t) => {
  if (!dbAvailable) return t.skip("MySQL local chưa bật");

  // 1. Khách hàng khác cố xem lịch sử đơn của ci_buyer -> bị chặn 403
  const forbiddenHistory = await fetch(`${baseUrl}/api/orders/customer/${state.maKH}`, {
    headers: { Authorization: `Bearer ${state.otherCustomerToken}` },
  });
  assert.equal(forbiddenHistory.status, 403);

  // 2. Chính chủ xem lịch sử đơn của mình -> 200 và có đủ 2 đơn đã tạo
  const historyRes = await fetch(`${baseUrl}/api/orders/customer/${state.maKH}`, {
    headers: { Authorization: `Bearer ${state.customerToken}` },
  });
  assert.equal(historyRes.status, 200);
  const historyBody = await historyRes.json();
  const orders = Array.isArray(historyBody) ? historyBody : historyBody.data || [];
  assert.ok(orders.length >= 2, "Phải có ít nhất 2 đơn hàng của khách hàng test");

  // 3. Khách hàng khác cố xem chi tiết đơn hàng của ci_buyer -> bị chặn 403; chủ đơn xem -> 200
  const forbiddenDetail = await fetch(`${baseUrl}/api/orders/${state.deliveredOrderId}`, {
    headers: { Authorization: `Bearer ${state.otherCustomerToken}` },
  });
  assert.equal(forbiddenDetail.status, 403);

  const detailRes = await fetch(`${baseUrl}/api/orders/${state.deliveredOrderId}`, {
    headers: { Authorization: `Bearer ${state.customerToken}` },
  });
  assert.equal(detailRes.status, 200);
});
