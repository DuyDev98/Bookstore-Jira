import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { verifyToken, requireAdmin } from "../src/middleware/authMiddleware.js";
import { Sach } from "../src/modules/SachModel.js";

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
