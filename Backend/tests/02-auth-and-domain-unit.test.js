import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { verifyToken, requireAdmin, requireOwnerOrAdmin } from "../src/middleware/authMiddleware.js";
import { Sach } from "../src/modules/SachModel.js";
import { CartController } from "../src/controller/CartController.js";
import { createOrder, getOrdersByCustomer } from "../src/controller/OrderController.js";

const JWT_SECRET = process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || "access_token";

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test("JWT Auth: Từ chối 401 khi request không đính kèm Authorization token", () => {
  const req = { headers: {} };
  const res = createMockRes();
  let nextCalled = false;

  verifyToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.status, "ERR");
});

test("JWT Auth: Từ chối 403 khi token bị giả mạo hoặc đã hết hạn", () => {
  const expiredToken = jwt.sign({ id: "kh1", isAdmin: false, MaKH: 1 }, JWT_SECRET, {
    expiresIn: -10,
  });

  const req = { headers: { authorization: `Bearer ${expiredToken}` } };
  const res = createMockRes();
  let nextCalled = false;

  verifyToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.status, "ERR");
});

test("JWT Auth & RBAC: Khách hàng hợp lệ qua được verifyToken nhưng bị chặn 403 ở requireAdmin", () => {
  const customerToken = jwt.sign({ id: "khachhang1", isAdmin: false, MaKH: 15 }, JWT_SECRET, {
    expiresIn: "1h",
  });

  const req = { headers: { authorization: `Bearer ${customerToken}` } };
  const res = createMockRes();
  let verified = false;

  verifyToken(req, res, () => {
    verified = true;
  });

  assert.equal(verified, true);
  assert.equal(req.user.MaKH, 15);
  assert.equal(req.userRole, "USER");

  // Thử truy cập route Admin
  const adminRes = createMockRes();
  let adminAllowed = false;
  requireAdmin(req, adminRes, () => {
    adminAllowed = true;
  });

  assert.equal(adminAllowed, false);
  assert.equal(adminRes.statusCode, 403);
});

test("JWT Auth & RBAC: Tài khoản Admin đi qua được cả verifyToken và requireAdmin", () => {
  const adminToken = jwt.sign({ id: "admin", isAdmin: true, MaKH: 0 }, JWT_SECRET, {
    expiresIn: "1h",
  });

  const req = { headers: { authorization: `Bearer ${adminToken}` } };
  const res = createMockRes();
  let passedAdmin = false;

  verifyToken(req, res, () => {
    requireAdmin(req, res, () => {
      passedAdmin = true;
    });
  });

  assert.equal(passedAdmin, true);
  assert.equal(req.userRole, "ADMIN");
});

test("Domain Sach.tinhGiaSale: Tính chính xác giá bán sau khuyến mãi cho mọi trường hợp", () => {
  assert.equal(Sach.tinhGiaSale({ GiaBan: 100000, PhanTramGiamGia: 0 }), 100000);
  assert.equal(Sach.tinhGiaSale({ GiaBan: 120000, PhanTramGiamGia: 25 }), 90000);
  assert.equal(Sach.tinhGiaSale({ GiaBan: 200000, PhanTramGiamGia: 15 }), 170000);
  assert.equal(Sach.tinhGiaSale({ GiaBan: 90000 }), 90000);
  assert.equal(Sach.tinhGiaSale(null), 0);
});

test("Bcrypt Compatibility: Xác thực chính xác cả hash $2b$ (Node.js) và $2y$ (PHP Laravel)", async () => {
  const plain = "MatKhauAnToan123!";
  const nodeHash = await bcrypt.hash(plain, 10);
  const phpStyleHash = nodeHash.replace(/^\$2b\$/, "$2y$");

  // Chuẩn hóa như trong UserService.loginUser
  const normalizedHash = phpStyleHash.replace(/^\$2y\$/, "$2a$");

  assert.equal(await bcrypt.compare(plain, normalizedHash), true);
  assert.equal(await bcrypt.compare("SaiMatKhau", normalizedHash), false);
});

test("JWT Auth: verifyToken chấp nhận token truyền trực tiếp không có tiền tố Bearer", () => {
  const token = jwt.sign({ id: "kh2", isAdmin: false, MaKH: 22 }, JWT_SECRET, {
    expiresIn: "1h",
  });

  const req = { headers: { authorization: token } };
  const res = createMockRes();
  let nextCalled = false;

  verifyToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.user.MaKH, 22);
  assert.equal(req.userRole, "USER");
});

test("RBAC requireOwnerOrAdmin: Chặn 401 khi thiếu req.user và cho phép Admin đi qua mọi tài nguyên", () => {
  const unauthReq = { params: { maKH: "10" } };
  const unauthRes = createMockRes();
  let unauthNext = false;
  requireOwnerOrAdmin(unauthReq, unauthRes, () => {
    unauthNext = true;
  });
  assert.equal(unauthNext, false);
  assert.equal(unauthRes.statusCode, 401);

  const adminReq = { user: { isAdmin: true, MaKH: 0 }, params: { maKH: "99" } };
  const adminRes = createMockRes();
  let adminNext = false;
  requireOwnerOrAdmin(adminReq, adminRes, () => {
    adminNext = true;
  });
  assert.equal(adminNext, true);
});

test("RBAC requireOwnerOrAdmin: Khớp đúng MaKH từ params, body, query và chặn 403 khi khác chủ sở hữu", () => {
  const ownerSources = [
    { params: { maKH: "15" } },
    { params: { id: 15 } },
    { body: { MaKH: "15" }, params: {} },
    { query: { maKH: "15" }, params: {} },
    { query: { MaKH: 15 }, params: {} },
  ];

  for (const source of ownerSources) {
    const req = { user: { isAdmin: false, MaKH: 15 }, ...source };
    const res = createMockRes();
    let allowed = false;
    requireOwnerOrAdmin(req, res, () => {
      allowed = true;
    });
    assert.equal(allowed, true);
  }

  const otherReq = { user: { isAdmin: false, MaKH: 15 }, params: { maKH: "16" } };
  const otherRes = createMockRes();
  let otherAllowed = false;
  requireOwnerOrAdmin(otherReq, otherRes, () => {
    otherAllowed = true;
  });
  assert.equal(otherAllowed, false);
  assert.equal(otherRes.statusCode, 403);

  const missingTargetReq = { user: { isAdmin: false, MaKH: 15 }, params: {} };
  const missingTargetRes = createMockRes();
  let missingTargetAllowed = false;
  requireOwnerOrAdmin(missingTargetReq, missingTargetRes, () => {
    missingTargetAllowed = true;
  });
  assert.equal(missingTargetAllowed, false);
  assert.equal(missingTargetRes.statusCode, 403);
});

test("Domain Sach.tinhGiaSale: Xử lý đúng các biên (giảm 100%, chuỗi số, undefined)", () => {
  assert.equal(Sach.tinhGiaSale({ GiaBan: 150000, PhanTramGiamGia: 100 }), 0);
  assert.equal(Sach.tinhGiaSale({ GiaBan: "200000", PhanTramGiamGia: "10" }), 180000);
  assert.equal(Sach.tinhGiaSale(undefined), 0);
  assert.equal(Sach.tinhGiaSale({}), 0);
});

test("Controller Validation: CartController.addToCart từ chối khi thiếu MaKH trong token hoặc thiếu MaSach", async () => {
  const noCustomerReq = { user: {}, body: { MaSach: 1, SoLuong: 1 } };
  const noCustomerRes = createMockRes();
  await CartController.addToCart(noCustomerReq, noCustomerRes);
  assert.equal(noCustomerRes.statusCode, 401);

  const noBookReq = { user: { MaKH: 5 }, body: { SoLuong: 2 } };
  const noBookRes = createMockRes();
  await CartController.addToCart(noBookReq, noBookRes);
  assert.equal(noBookRes.statusCode, 400);
});

test("Controller Validation: OrderController.createOrder và getOrdersByCustomer trả 400 khi thiếu dữ liệu bắt buộc", async () => {
  const badOrderReq = {
    body: {
      MaKH: 5,
      TenNguoiNhan: "Nguyễn Văn A",
      // Thiếu SDT và DiaChiGiaoHang
    },
  };
  const badOrderRes = createMockRes();
  await createOrder(badOrderReq, badOrderRes);
  assert.equal(badOrderRes.statusCode, 400);
  assert.equal(badOrderRes.body.status, "ERROR");

  const badHistoryReq = { params: {} };
  const badHistoryRes = createMockRes();
  await getOrdersByCustomer(badHistoryReq, badHistoryRes);
  assert.equal(badHistoryRes.statusCode, 400);
});
