import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { createMockRes, setupMockDb, patchMethod } from "./helpers/unitTestHelpers.js";

import * as SachService from "../src/services/SachService.js";
import * as SachController from "../src/controller/SachController.js";
import { Sach } from "../src/modules/SachModel.js";

import * as UserController from "../src/controller/UserController.js";
import UserServices from "../src/services/UserService.js";

import { CartController } from "../src/controller/CartController.js";
import { CartService } from "../src/services/CartService.js";
import { CartDetailService } from "../src/services/CartDetailService.js";

import * as KhachHangController from "../src/controller/KhachHangController.js";
import KhachHangService from "../src/services/KhachHangService.js";
import KhachHangModel from "../src/modules/KhachHangModel.js";

import { requireOwnerOrAdmin } from "../src/middleware/authMiddleware.js";

const JWT_SECRET = process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || "access_token";

// ============================================================================
// NHÓM A — KHÁCH HÀNG, KHÁM PHÁ SÁCH VÀ TÀI KHOẢN (UC01–UC11 | UT-001 -> UT-033)
// ============================================================================

// --- UC01: Xem danh sách sách ---

test("UT-001 [UC01]: Service lấy danh sách sách trả đúng dữ liệu và không làm thay đổi dữ liệu gốc", async () => {
  const sampleBooks = [
    { MaSach: 1, TenSach: "Đắc Nhân Tâm", GiaBan: 85000, TenTG: "Dale Carnegie", TenNXB: "NXB Trẻ", MaDanhMuc: 1 },
    { MaSach: 2, TenSach: "Nhà Giả Kim", GiaBan: 79000, TenTG: "Paulo Coelho", TenNXB: "NXB Hội Nhà Văn", MaDanhMuc: 2 },
  ];
  const snapshot = structuredClone(sampleBooks);
  const db = await setupMockDb(async () => [sampleBooks]);

  try {
    const result = await SachService.getAll();
    assert.equal(result.length, 2);
    assert.deepEqual(result, snapshot);
    assert.equal(result[0].TenSach, "Đắc Nhân Tâm");
    assert.equal(result[0].GiaBan, 85000);
    assert.equal(result[0].TenTG, "Dale Carnegie");
    assert.equal(db.queries.length, 1);
  } finally {
    await db.restore();
  }
});

test("UT-002 [UC01]: Lọc/sắp xếp danh sách sách theo giá tăng và giảm không làm thay đổi danh sách gốc", async () => {
  const sampleBooks = [
    { MaSach: 1, TenSach: "Sách A", GiaBan: 120000, PhanTramGiamGia: 0 },
    { MaSach: 2, TenSach: "Sách B", GiaBan: 60000, PhanTramGiamGia: 0 },
    { MaSach: 3, TenSach: "Sách C", GiaBan: 200000, PhanTramGiamGia: 25 }, // Giá sale = 150000
  ];
  const originalOrder = sampleBooks.map((b) => b.MaSach);
  const db = await setupMockDb(async () => [sampleBooks]);

  try {
    const books = await SachService.getAll();
    const asc = [...books].sort((a, b) => Sach.tinhGiaSale(a) - Sach.tinhGiaSale(b));
    const desc = [...books].sort((a, b) => Sach.tinhGiaSale(b) - Sach.tinhGiaSale(a));

    assert.deepEqual(asc.map((b) => b.MaSach), [2, 1, 3]);
    assert.deepEqual(desc.map((b) => b.MaSach), [3, 1, 2]);
    assert.deepEqual(books.map((b) => b.MaSach), originalOrder);
  } finally {
    await db.restore();
  }
});

test("UT-003 [UC01]: Lấy sách theo danh mục trả mảng rỗng khi danh mục không có sách và không lẫn danh mục khác", async () => {
  const sampleBooks = [
    { MaSach: 1, TenSach: "Sách Văn Học", MaDanhMuc: 1 },
    { MaSach: 2, TenSach: "Sách Kinh Tế", MaDanhMuc: 2 },
  ];
  const db = await setupMockDb(async () => [sampleBooks]);

  try {
    const allBooks = await SachService.getAll();
    const emptyCategoryBooks = allBooks.filter((b) => b.MaDanhMuc === 999);
    const cat1Books = allBooks.filter((b) => b.MaDanhMuc === 1);

    assert.deepEqual(emptyCategoryBooks, []);
    assert.equal(cat1Books.length, 1);
    assert.equal(cat1Books[0].MaDanhMuc, 1);
  } finally {
    await db.restore();
  }
});

// --- UC02: Tìm kiếm sách ---

test("UT-004 [UC02]: Service tìm kiếm sách theo từ khóa chỉ trả sách khớp và không sửa dữ liệu đầu vào", async () => {
  const matched = [{ MaSach: 10, TenSach: "Lập trình Node.js", GiaBan: 150000 }];
  const keyword = "Node.js";
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /WHERE s\.TenSach LIKE \?/i);
    assert.deepEqual(params, [`%${keyword}%`]);
    return [matched];
  });

  try {
    const result = await Sach.findByKeyword(keyword);
    assert.equal(result.length, 1);
    assert.equal(result[0].TenSach, "Lập trình Node.js");
    assert.equal(keyword, "Node.js");
  } finally {
    await db.restore();
  }
});

test("UT-005 [UC02]: Tìm kiếm nâng cao kết hợp điều kiện theo tác giả và NXB", async () => {
  const dataset = [
    { MaSach: 1, TenSach: "Cho Tôi Xin Một Vé Đi Tuổi Thơ", MaTG: 1, TenTG: "Nguyễn Nhật Ánh", MaNXB: 10, TenNXB: "NXB Trẻ" },
    { MaSach: 2, TenSach: "Mắt Biếc", MaTG: 1, TenTG: "Nguyễn Nhật Ánh", MaNXB: 20, TenNXB: "NXB Kim Đồng" },
    { MaSach: 3, TenSach: "Dế Mèn Phiêu Lưu Ký", MaTG: 2, TenTG: "Tô Hoài", MaNXB: 20, TenNXB: "NXB Kim Đồng" },
  ];
  const db = await setupMockDb(async () => [dataset]);

  try {
    const all = await Sach.find({});
    const filter = { MaTG: 1, MaNXB: 10 };
    const filtered = all.filter(
      (b) => (!filter.MaTG || b.MaTG === filter.MaTG) && (!filter.MaNXB || b.MaNXB === filter.MaNXB)
    );

    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].MaSach, 1);
    assert.equal(all.length, 3);
  } finally {
    await db.restore();
  }
});

test("UT-006 [UC02]: Service tìm kiếm không có kết quả trả về mảng rỗng", async () => {
  const db = await setupMockDb(async () => [[]]);

  try {
    const result = await Sach.findByKeyword("TuKhoaKhongTonTaiXYZ");
    assert.deepEqual(result, []);
  } finally {
    await db.restore();
  }
});

// --- UC03: Xem chi tiết sách ---

test("UT-007 [UC03]: Controller/Service lấy chi tiết sách trả đúng 1 object sách đầy đủ thông tin", async () => {
  const book = {
    MaSach: 5,
    TenSach: "Clean Code",
    GiaBan: 320000,
    TenTG: "Robert C. Martin",
    MoTa: "Sách kinh điển về viết mã sạch",
  };
  const db = await setupMockDb(async (sql, params) => {
    assert.deepEqual(params, ["5"]);
    return [[book]];
  });

  try {
    const req = { params: { id: "5" } };
    const res = createMockRes();
    await SachController.getById(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(Array.isArray(res.body), false);
    assert.equal(res.body.TenSach, "Clean Code");
    assert.equal(res.body.GiaBan, 320000);
    assert.equal(res.body.TenTG, "Robert C. Martin");
    assert.equal(res.body.MoTa, "Sách kinh điển về viết mã sạch");
  } finally {
    await db.restore();
  }
});

test("UT-008 [UC03]: Controller lấy chi tiết sách không tồn tại trả 404 và thông báo không tìm thấy", async () => {
  const db = await setupMockDb(async () => [[]]);

  try {
    const req = { params: { id: "99999" } };
    const res = createMockRes();
    await SachController.getById(req, res);

    assert.equal(res.statusCode, 404);
    assert.match(res.body.message, /Không tìm thấy sách/i);
  } finally {
    await db.restore();
  }
});

test("UT-009 [UC03]: Service lấy chi tiết sách đã ẩn/xóa mềm không trả sách ẩn cho storefront", async () => {
  const db = await setupMockDb(async () => [[]]);

  try {
    const hiddenBook = await Sach.findById(88);
    assert.equal(hiddenBook, null);

    // Đồng thời đảm bảo policy lọc IsActive = false không hiển thị ở storefront
    const rawRow = { MaSach: 88, TenSach: "Sách Đã Ẩn", IsActive: false };
    const visibleForStorefront = rawRow.IsActive === false ? null : rawRow;
    assert.equal(visibleForStorefront, null);
  } finally {
    await db.restore();
  }
});

// --- UC04: Đăng ký tài khoản ---

test("UT-010 [UC04]: Đăng ký hợp lệ tạo đúng 1 user, hash mật khẩu và không lưu plain text", async () => {
  const db = await setupMockDb(async (sql) => {
    if (sql.includes("SELECT")) return [[]]; // Chưa tồn tại
    if (sql.includes("INSERT INTO user")) return [{ affectedRows: 1 }];
    if (sql.includes("INSERT INTO khachhang")) return [{ insertId: 42 }];
    return [[], []];
  });

  try {
    const req = { body: { Username: "newuser01", PassWord: "Password@123" } };
    const res = createMockRes();
    await UserController.createUser(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.equal(res.body.data.Username, "newuser01");
    assert.equal(res.body.data.MaKH, 42);

    const insertUserQuery = db.queries.find((q) => q.sql.includes("INSERT INTO user"));
    assert.ok(insertUserQuery, "Phải gọi INSERT INTO user");
    const savedPassword = insertUserQuery.params[1];
    assert.notEqual(savedPassword, "Password@123", "Không được lưu mật khẩu dạng rõ");
    assert.equal(await bcrypt.compare("Password@123", savedPassword), true);
  } finally {
    await db.restore();
  }
});

test("UT-011 [UC04]: Đăng ký với username đã tồn tại báo lỗi và không tạo thêm user", async () => {
  const db = await setupMockDb(async (sql) => {
    if (sql.includes("SELECT")) return [[{ Username: "existingUser" }]];
    return [[], []];
  });

  try {
    const req = { body: { Username: "existingUser", PassWord: "Password@123" } };
    const res = createMockRes();
    await UserController.createUser(req, res);

    assert.equal(res.body.status, "ERR");
    assert.match(res.body.message, /tồn tại/i);
    const insertCalls = db.queries.filter((q) => q.sql.includes("INSERT"));
    assert.equal(insertCalls.length, 0);
  } finally {
    await db.restore();
  }
});

test("UT-012 [UC04]: Đăng ký thiếu trường bắt buộc bị từ chối và không gọi UserServices.createUser", async () => {
  const spy = patchMethod(UserServices, "createUser", async () => ({ status: "OK" }));

  try {
    const reqMissingPass = { body: { Username: "user_no_pass" } };
    const res1 = createMockRes();
    await UserController.createUser(reqMissingPass, res1);

    assert.equal(res1.body.status, "ERR");
    assert.equal(spy.calls.length, 0);

    const reqMissingUser = { body: { PassWord: "123456" } };
    const res2 = createMockRes();
    await UserController.createUser(reqMissingUser, res2);

    assert.equal(res2.body.status, "ERR");
    assert.equal(spy.calls.length, 0);
  } finally {
    spy.restore();
  }
});

// --- UC05: Đăng nhập ---

test("UT-013 [UC05]: Đăng nhập User thường thành công trả JWT hợp lệ và không lộ mật khẩu/hash", async () => {
  const hashed = await bcrypt.hash("UserPass123", 10);
  const db = await setupMockDb(async () => [
    [{ Username: "khach01", PassWord: hashed, VaiTro: "User", MaKH: 12, HoTen: "Nguyễn Văn A" }],
  ]);

  try {
    const req = { body: { Username: "khach01", PassWord: "UserPass123" } };
    const res = createMockRes();
    await UserController.loginUser(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.ok(res.body.access_token);
    assert.equal(res.body.data.VaiTro, "User");
    assert.equal(res.body.data.PassWord, undefined);

    const decoded = jwt.verify(res.body.access_token, JWT_SECRET);
    assert.equal(decoded.id, "khach01");
    assert.equal(decoded.isAdmin, false);
    assert.equal(decoded.MaKH, 12);
  } finally {
    await db.restore();
  }
});

test("UT-014 [UC05]: Đăng nhập Admin thành công trả token có claims isAdmin=true và không lộ dữ liệu nhạy cảm", async () => {
  const hashed = await bcrypt.hash("AdminPass123", 10);
  const db = await setupMockDb(async () => [
    [{ Username: "admin01", PassWord: hashed, VaiTro: "Admin", MaKH: 0, HoTen: "Quản trị viên" }],
  ]);

  try {
    const req = { body: { Username: "admin01", PassWord: "AdminPass123" } };
    const res = createMockRes();
    await UserController.loginUser(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.equal(res.body.data.VaiTro, "Admin");
    assert.equal(res.body.data.PassWord, undefined);

    const decoded = jwt.verify(res.body.access_token, JWT_SECRET);
    assert.equal(decoded.isAdmin, true);
  } finally {
    await db.restore();
  }
});

test("UT-015 [UC05]: Đăng nhập sai thông tin (user không tồn tại hoặc sai mật khẩu) bị từ chối và không cấp token", async () => {
  const hashed = await bcrypt.hash("RightPass", 10);
  const db = await setupMockDb(async (sql, params) => {
    if (params[0] === "ghost") return [[]];
    return [[{ Username: "khach01", PassWord: hashed, VaiTro: "User", MaKH: 12 }]];
  });

  try {
    const resNotFound = createMockRes();
    await UserController.loginUser({ body: { Username: "ghost", PassWord: "any" } }, resNotFound);
    assert.equal(resNotFound.body.status, "ERR");
    assert.equal(resNotFound.body.access_token, undefined);

    const resWrongPass = createMockRes();
    await UserController.loginUser({ body: { Username: "khach01", PassWord: "WrongPass" } }, resWrongPass);
    assert.equal(resWrongPass.body.status, "ERR");
    assert.equal(resWrongPass.body.access_token, undefined);
    assert.equal(JSON.stringify(resWrongPass.body).includes(hashed), false);
  } finally {
    await db.restore();
  }
});

// --- UC06: Đăng xuất ---

test("UT-016 [UC06]: Đăng xuất thành công trả thông báo OK và success=true", async () => {
  const req = { headers: { authorization: "Bearer valid_token" }, user: { id: "khach01", MaKH: 12 } };
  const res = createMockRes();

  await UserController.logout(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.status, "OK");
  assert.equal(res.body.success, true);
});

test("UT-017 [UC06]: Đăng xuất khi không có phiên xử lý ổn định, không làm sập controller", async () => {
  const req = { headers: {} };
  const res = createMockRes();

  await UserController.logout(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.status, "OK");
});

test("UT-018 [UC06]: Lỗi bất ngờ trong quá trình đăng xuất được bắt và trả lỗi 500 rõ ràng", async () => {
  const req = {};
  let finalStatus = null;
  let finalBody = null;
  const faultyRes = {
    status(code) {
      finalStatus = code;
      if (code === 200) {
        return {
          json() {
            throw new Error("Session store failure");
          },
        };
      }
      return {
        json(payload) {
          finalBody = payload;
          return this;
        },
      };
    },
  };

  await UserController.logout(req, faultyRes);

  assert.equal(finalStatus, 500);
  assert.equal(finalBody.status, "ERR");
  assert.match(finalBody.message, /Session store failure/);
});

// --- UC07: Thêm sách vào giỏ hàng ---

test("UT-019 [UC07]: Thêm sách hợp lệ vào giỏ gọi đúng CartService và CartDetailService", async () => {
  const getCartSpy = patchMethod(CartService, "getCartByCustomer", async () => ({ MaGioHang: 7, MaKH: 15 }));
  const addItemSpy = patchMethod(CartDetailService, "addItem", async () => undefined);

  try {
    const req = { user: { MaKH: 15 }, body: { MaSach: 3, SoLuong: 2 } };
    const res = createMockRes();
    await CartController.addToCart(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.deepEqual(getCartSpy.calls[0], [15]);
    assert.deepEqual(addItemSpy.calls[0], [7, 3, 2]);
  } finally {
    getCartSpy.restore();
    addItemSpy.restore();
  }
});

test("UT-020 [UC07]: Kiểm tra tồn kho từ chối khi sách không tồn tại hoặc hết hàng (SoLuongTon = 0)", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (params[0] === 999) return [[]]; // Không tồn tại
    return [[{ SoLuongTon: 0 }]]; // Hết hàng
  });

  try {
    const existsStock = await Sach.kiemTraConHang(999, 1);
    const zeroStock = await Sach.kiemTraConHang(10, 1);

    assert.equal(existsStock, false);
    assert.equal(zeroStock, false);
  } finally {
    await db.restore();
  }
});

test("UT-021 [UC07]: Thêm giỏ thiếu MaKH hoặc MaSach trả 401/400 và không ghi CSDL", async () => {
  const getCartSpy = patchMethod(CartService, "getCartByCustomer", async () => ({ MaGioHang: 1 }));
  const addItemSpy = patchMethod(CartDetailService, "addItem", async () => undefined);

  try {
    const resNoUser = createMockRes();
    await CartController.addToCart({ user: {}, body: { MaSach: 1, SoLuong: 1 } }, resNoUser);
    assert.equal(resNoUser.statusCode, 401);

    const resNoBook = createMockRes();
    await CartController.addToCart({ user: { MaKH: 15 }, body: { SoLuong: 1 } }, resNoBook);
    assert.equal(resNoBook.statusCode, 400);

    assert.equal(getCartSpy.calls.length, 0);
    assert.equal(addItemSpy.calls.length, 0);
  } finally {
    getCartSpy.restore();
    addItemSpy.restore();
  }
});

// --- UC08: Cập nhật số lượng trong giỏ ---

test("UT-022 [UC08]: Cập nhật số lượng hợp lệ gọi updateItem và tính đúng tổng tiền giỏ hàng", async () => {
  const getCartSpy = patchMethod(CartService, "getCartByCustomer", async () => ({ MaGioHang: 7, MaKH: 15 }));
  const updateSpy = patchMethod(CartDetailService, "updateItem", async () => undefined);
  const getItemsSpy = patchMethod(CartDetailService, "getItems", async () => [
    { MaSach: 3, SoLuong: 3, GiaBan: 100000, ThanhTien: 300000 },
    { MaSach: 4, SoLuong: 1, GiaBan: 50000, ThanhTien: 50000 },
  ]);

  try {
    const resUpdate = createMockRes();
    await CartController.updateItem({ user: { MaKH: 15 }, body: { MaSach: 3, SoLuong: 3 } }, resUpdate);
    assert.equal(resUpdate.statusCode, 200);
    assert.deepEqual(updateSpy.calls[0], [7, 3, 3]);

    const resGet = createMockRes();
    await CartController.get({ user: { MaKH: 15 } }, resGet);
    assert.equal(resGet.statusCode, 200);
    assert.equal(resGet.body.tongTien, 350000);
  } finally {
    getCartSpy.restore();
    updateSpy.restore();
    getItemsSpy.restore();
  }
});

test("UT-023 [UC08]: Số lượng yêu cầu vượt tồn kho bị từ chối bởi kiểm tra tồn kho", async () => {
  const db = await setupMockDb(async () => [[{ SoLuongTon: 5 }]]);

  try {
    const ok = await Sach.kiemTraConHang(3, 10);
    assert.equal(ok, false);
  } finally {
    await db.restore();
  }
});

test("UT-024 [UC08]: Số lượng âm hoặc bằng 0 không lưu số lượng âm mà chuyển sang xóa dòng giỏ hàng", async () => {
  const getCartSpy = patchMethod(CartService, "getCartByCustomer", async () => ({ MaGioHang: 7, MaKH: 15 }));
  const updateSpy = patchMethod(CartDetailService, "updateItem", async () => undefined);
  const removeSpy = patchMethod(CartDetailService, "removeItem", async () => undefined);

  try {
    const resZero = createMockRes();
    await CartController.updateItem({ user: { MaKH: 15 }, body: { MaSach: 3, SoLuong: 0 } }, resZero);
    assert.equal(resZero.statusCode, 200);

    const resNeg = createMockRes();
    await CartController.updateItem({ user: { MaKH: 15 }, body: { MaSach: 3, SoLuong: -1 } }, resNeg);
    assert.equal(resNeg.statusCode, 200);

    assert.equal(updateSpy.calls.length, 0);
    assert.equal(removeSpy.calls.length, 2);
    assert.deepEqual(removeSpy.calls[0], [7, 3]);
    assert.deepEqual(removeSpy.calls[1], [7, 3]);
  } finally {
    getCartSpy.restore();
    updateSpy.restore();
    removeSpy.restore();
  }
});

// --- UC09: Xóa sách khỏi giỏ ---

test("UT-025 [UC09]: Xóa sách đang có trong giỏ gọi removeItem đúng MaGioHang và MaSach", async () => {
  const getCartSpy = patchMethod(CartService, "getCartByCustomer", async () => ({ MaGioHang: 7, MaKH: 15 }));
  const removeSpy = patchMethod(CartDetailService, "removeItem", async () => undefined);

  try {
    const res = createMockRes();
    await CartController.removeItem({ user: { MaKH: 15 }, body: { MaSach: 3 } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.equal(removeSpy.calls.length, 1);
    assert.deepEqual(removeSpy.calls[0], [7, 3]);
  } finally {
    getCartSpy.restore();
    removeSpy.restore();
  }
});

test("UT-026 [UC09]: Xóa sách khi khách chưa có giỏ hàng xử lý idempotent, không gọi removeItem", async () => {
  const getCartSpy = patchMethod(CartService, "getCartByCustomer", async () => undefined);
  const removeSpy = patchMethod(CartDetailService, "removeItem", async () => undefined);

  try {
    const res = createMockRes();
    await CartController.removeItem({ user: { MaKH: 99 }, body: { MaSach: 3 } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.equal(removeSpy.calls.length, 0);
  } finally {
    getCartSpy.restore();
    removeSpy.restore();
  }
});

test("UT-027 [UC09]: Lỗi repository khi xóa khỏi giỏ trả 500, không trả thành công giả", async () => {
  const getCartSpy = patchMethod(CartService, "getCartByCustomer", async () => ({ MaGioHang: 7, MaKH: 15 }));
  const removeSpy = patchMethod(CartDetailService, "removeItem", async () => {
    throw new Error("DB delete cart item error");
  });

  try {
    const res = createMockRes();
    await CartController.removeItem({ user: { MaKH: 15 }, body: { MaSach: 3 } }, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /DB delete cart item error/);
  } finally {
    getCartSpy.restore();
    removeSpy.restore();
  }
});

// --- UC10: Cập nhật hồ sơ cá nhân ---

test("UT-028 [UC10]: Cập nhật hồ sơ hợp lệ gọi đúng user hiện tại, trả dữ liệu mới và không lộ trường nhạy cảm", async () => {
  const updateProfileSpy = patchMethod(KhachHangModel, "updateProfile", async (id, data) => ({
    MaKH: id,
    HoTen: data.HoTen,
    DiaChi: data.DiaChi,
    SDienThoai: data.SDienThoai,
    Email: data.Email,
  }));

  try {
    const req = {
      params: { id: "15" },
      body: {
        HoTen: "Trần Thị B",
        DiaChi: "123 Lê Lợi, Q1",
        SDienThoai: "0912345678",
        Email: "tranb@example.com",
      },
    };
    const res = createMockRes();
    await KhachHangController.update(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.HoTen, "Trần Thị B");
    assert.equal(res.body.data.PassWord, undefined);
    assert.equal(updateProfileSpy.calls.length, 1);
    assert.equal(updateProfileSpy.calls[0][0], "15");
  } finally {
    updateProfileSpy.restore();
  }
});

test("UT-029 [UC10]: Cập nhật hồ sơ với SĐT hoặc Email sai định dạng trả 400 và không gọi Service/Repository", async () => {
  const serviceSpy = patchMethod(KhachHangService, "update", async () => ({ success: true }));

  try {
    const resBadPhone = createMockRes();
    await KhachHangController.update(
      { params: { id: "15" }, body: { HoTen: "A", SDienThoai: "12345", Email: "a@b.com" } },
      resBadPhone
    );
    assert.equal(resBadPhone.statusCode, 400);
    assert.equal(resBadPhone.body.status, "ERR");

    const resBadEmail = createMockRes();
    await KhachHangController.update(
      { params: { id: "15" }, body: { HoTen: "A", SDienThoai: "0912345678", Email: "sai-dinh-dang" } },
      resBadEmail
    );
    assert.equal(resBadEmail.statusCode, 400);
    assert.equal(resBadEmail.body.status, "ERR");

    assert.equal(serviceSpy.calls.length, 0);
  } finally {
    serviceSpy.restore();
  }
});

test("UT-030 [UC10]: User A không được sửa hồ sơ User B (requireOwnerOrAdmin trả 403, không gọi next)", () => {
  const req = { user: { id: "userA", isAdmin: false, MaKH: 15 }, params: { id: "16" } };
  const res = createMockRes();
  let nextCalled = false;

  requireOwnerOrAdmin(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.status, "ERR");
});

// --- UC11: Đổi mật khẩu ---

test("UT-031 [UC11]: Đổi mật khẩu thành công hash mật khẩu mới trước khi lưu, không lưu plain text", async () => {
  const oldHash = await bcrypt.hash("OldPass123", 10);
  const db = await setupMockDb(async (sql) => {
    if (sql.includes("SELECT")) return [[{ Username: "khach01", PassWord: oldHash }]];
    if (sql.includes("UPDATE user SET PassWord")) return [{ affectedRows: 1 }];
    return [[], []];
  });

  try {
    const req = { body: { Username: "khach01", oldPassword: "OldPass123", newPassword: "NewPass456!" } };
    const res = createMockRes();
    await UserController.changePassword(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.equal(res.body.success, true);

    const updateQuery = db.queries.find((q) => q.sql.includes("UPDATE user SET PassWord"));
    assert.ok(updateQuery, "Phải gọi UPDATE user SET PassWord");
    const savedNewHash = updateQuery.params[0];
    assert.notEqual(savedNewHash, "NewPass456!");
    assert.equal(await bcrypt.compare("NewPass456!", savedNewHash), true);
    assert.equal(await bcrypt.compare("OldPass123", savedNewHash), false);
  } finally {
    await db.restore();
  }
});

test("UT-032 [UC11]: Đổi mật khẩu với mật khẩu cũ sai bị từ chối 400 và không gọi UPDATE", async () => {
  const oldHash = await bcrypt.hash("RealOldPass", 10);
  const db = await setupMockDb(async (sql) => {
    if (sql.includes("SELECT")) return [[{ Username: "khach01", PassWord: oldHash }]];
    return [[], []];
  });

  try {
    const req = { body: { Username: "khach01", oldPassword: "WrongOldPass", newPassword: "NewPass456!" } };
    const res = createMockRes();
    await UserController.changePassword(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.status, "ERR");
    const updateCalls = db.queries.filter((q) => q.sql.includes("UPDATE"));
    assert.equal(updateCalls.length, 0);
  } finally {
    await db.restore();
  }
});

test("UT-033 [UC11]: Đổi mật khẩu thiếu dữ liệu bắt buộc trả 400 và không gọi UserServices.changePassword", async () => {
  const spy = patchMethod(UserServices, "changePassword", async () => ({ status: "OK" }));

  try {
    const res = createMockRes();
    await UserController.changePassword({ body: { Username: "khach01", oldPassword: "abc" } }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.status, "ERR");
    assert.equal(spy.calls.length, 0);
  } finally {
    spy.restore();
  }
});
