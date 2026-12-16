import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { createMockRes, setupMockDb, patchMethod } from "./helpers/unitTestHelpers.js";

import * as OrderController from "../src/controller/OrderController.js";
import * as OrderService from "../src/services/OrderService.js";
import OrderModel from "../src/modules/OrderModel.js";

import * as BinhLuanController from "../src/controller/BinhLuanController.js";
import * as BinhLuanService from "../src/services/BinhLuanService.js";

import * as SachController from "../src/controller/SachController.js";

import NXBController from "../src/controller/NhaXuatBanController.js";
import NXBService from "../src/services/NhaXuatBanService.js";

import * as TacGiaController from "../src/controller/TacGiaController.js";

import { verifyToken, requireAdmin } from "../src/middleware/authMiddleware.js";

const JWT_SECRET = process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || "access_token";

// ============================================================================
// NHÓM C — ĐƠN HÀNG, ĐÁNH GIÁ VÀ QUẢN TRỊ (UC20–UC30 | UT-058 -> UT-092)
// ============================================================================

// --- UC20: Admin xem danh sách đơn hàng ---

test("UT-058 [UC20]: Admin lấy danh sách đơn hàng trả đúng cấu trúc và hỗ trợ lọc theo maKH", async () => {
  const sampleOrders = [
    { MaDH: 1, HoTen: "Nguyễn Văn A", NgayDat: "2026-01-10T10:00:00Z", TongTien: 250000, TrangThai: "Chờ xác nhận" },
  ];
  const db = await setupMockDb(async () => [sampleOrders]);

  try {
    const res = createMockRes();
    await OrderController.getAllOrders({ query: {} }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].MaDH, 1);
    assert.ok(res.body[0].TongTienFormatted);
  } finally {
    await db.restore();
  }
});

test("UT-059 [UC20]: Danh sách đơn hàng rỗng trả mảng [] và status 200", async () => {
  const db = await setupMockDb(async () => [[]]);

  try {
    const res = createMockRes();
    await OrderController.getAllOrders({ query: {} }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, []);
  } finally {
    await db.restore();
  }
});

test("UT-060 [UC20]: Lỗi truy vấn đơn hàng trả 500 rõ ràng, không trả thành công giả", async () => {
  const db = await setupMockDb(async () => {
    throw new Error("Order query failed");
  });

  try {
    const res = createMockRes();
    await OrderController.getAllOrders({ query: {} }, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.error, /Order query failed/);
  } finally {
    await db.restore();
  }
});

// --- UC21: Cập nhật trạng thái đơn hàng ---

test("UT-061 [UC21]: Cập nhật trạng thái đơn hàng theo luồng hợp lệ truyền đúng tham số", async () => {
  const getByIdSpy = patchMethod(OrderModel, "getById", async () => ({
    info: { MaDH: 10, TrangThai: "Chờ xác nhận" },
    items: [],
  }));
  const updateSpy = patchMethod(OrderModel, "updateStatus", async () => true);

  try {
    const res = createMockRes();
    await OrderController.updateOrderStatus({ params: { id: "10" }, body: { status: "Đang giao" } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(updateSpy.calls.length, 1);
    assert.deepEqual(updateSpy.calls[0], ["10", "Đang giao"]);
  } finally {
    getByIdSpy.restore();
    updateSpy.restore();
  }
});

test("UT-062 [UC21]: Từ chối chuyển trạng thái của đơn hàng đã hủy, không gọi updateStatus", async () => {
  const getByIdSpy = patchMethod(OrderModel, "getById", async () => ({
    info: { MaDH: 11, TrangThai: "Đã hủy" },
    items: [],
  }));
  const updateSpy = patchMethod(OrderModel, "updateStatus", async () => true);

  try {
    const res = createMockRes();
    await OrderController.updateOrderStatus({ params: { id: "11" }, body: { status: "Đang giao" } }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /đã hủy/i);
    assert.equal(updateSpy.calls.length, 0);
  } finally {
    getByIdSpy.restore();
    updateSpy.restore();
  }
});

test("UT-063 [UC21]: Từ chối trạng thái không hợp lệ hoặc đơn không tồn tại, không ghi CSDL", async () => {
  const getByIdSpy = patchMethod(OrderModel, "getById", async () => null);
  const updateSpy = patchMethod(OrderModel, "updateStatus", async () => false);

  try {
    const resInvalid = createMockRes();
    await OrderController.updateOrderStatus({ params: { id: "10" }, body: { status: "KhongTonTai" } }, resInvalid);
    assert.equal(resInvalid.statusCode, 400);
    assert.equal(updateSpy.calls.length, 0);

    const resNotFound = createMockRes();
    await OrderController.updateOrderStatus({ params: { id: "999" }, body: { status: "Đang xử lý" } }, resNotFound);
    assert.equal(resNotFound.statusCode, 400);
    assert.match(resNotFound.body.message, /Không tìm thấy đơn hàng/i);
  } finally {
    getByIdSpy.restore();
    updateSpy.restore();
  }
});

// --- UC22: Đặt hàng COD / QR & Transaction ---

test("UT-064 [UC22]: Đặt hàng COD thành công tạo đơn, chi tiết đơn, trừ kho, xóa giỏ và commit transaction", async () => {
  const db = await setupMockDb(async (sql) => {
    if (sql.includes("FROM giohang")) {
      return [
        [
          { MaSach: 1, TenSach: "Sách A", SoLuong: 2, GiaBan: 100000, PhanTramGiamGia: 10, SoLuongTon: 10 },
          { MaSach: 2, TenSach: "Sách B", SoLuong: 1, GiaBan: 50000, PhanTramGiamGia: 0, SoLuongTon: 5 },
        ],
      ];
    }
    if (sql.includes("INSERT INTO donhang")) return [{ insertId: 501 }];
    if (sql.includes("INSERT INTO chitietdonhang")) return [{ affectedRows: 2 }];
    if (sql.includes("UPDATE sach SET SoLuongTon")) return [{ affectedRows: 1 }];
    if (sql.includes("DELETE c FROM chitietgiohang")) return [{ affectedRows: 2 }];
    return [[], []];
  });

  try {
    const req = {
      body: {
        MaKH: 15,
        TenNguoiNhan: "Nguyễn Văn A",
        SDT: "0912345678",
        DiaChiGiaoHang: "123 Nguyễn Trãi, Hà Nội",
        GhiChu: "Giao giờ hành chính",
        PhuongThucThanhToan: "COD",
      },
    };
    const res = createMockRes();
    await OrderController.createOrder(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.equal(res.body.data.orderId, 501);
    assert.equal(res.body.data.total, 230000); // 2 * 90000 + 1 * 50000
    assert.deepEqual(db.txEvents, ["beginTransaction", "commit", "release"]);
    assert.equal(db.queries.filter((q) => q.sql.includes("UPDATE sach SET SoLuongTon")).length, 2);
    assert.equal(db.queries.filter((q) => q.sql.includes("DELETE c FROM chitietgiohang")).length, 1);
  } finally {
    await db.restore();
  }
});

test("UT-065 [UC22]: Đặt hàng qua QR tạo đơn đúng 1 lần và tính tổng chính xác", async () => {
  const db = await setupMockDb(async (sql) => {
    if (sql.includes("FROM giohang")) {
      return [[{ MaSach: 3, TenSach: "Sách QR", SoLuong: 2, GiaBan: 120000, PhanTramGiamGia: 25, SoLuongTon: 8 }]];
    }
    if (sql.includes("INSERT INTO donhang")) return [{ insertId: 602 }];
    return [{ affectedRows: 1 }];
  });

  try {
    const result = await OrderService.createClientOrder({
      MaKH: 20,
      TenNguoiNhan: "Trần B",
      SDT: "0988777666",
      DiaChiGiaoHang: "45 Hai Bà Trưng",
      GhiChu: "Thanh toán QR",
      PhuongThucThanhToan: "QR",
    });

    assert.equal(result.success, true);
    assert.equal(result.orderId, 602);
    assert.equal(result.total, 180000); // 2 * (120000 * 0.75)
    assert.equal(db.queries.filter((q) => q.sql.includes("INSERT INTO donhang")).length, 1);
    assert.deepEqual(db.txEvents, ["beginTransaction", "commit", "release"]);
  } finally {
    await db.restore();
  }
});

test("UT-066 [UC22]: Thiếu thông tin giao hàng hoặc giỏ hàng trống trả 400, không tạo đơn/trừ kho/xóa giỏ", async () => {
  const db = await setupMockDb(async (sql) => {
    if (sql.includes("FROM giohang")) return [[]]; // Giỏ trống
    return [[], []];
  });

  try {
    const resMissing = createMockRes();
    await OrderController.createOrder({ body: { MaKH: 15, TenNguoiNhan: "A" } }, resMissing);
    assert.equal(resMissing.statusCode, 400);
    assert.equal(db.queries.length, 0);

    const resEmptyCart = createMockRes();
    await OrderController.createOrder(
      {
        body: {
          MaKH: 15,
          TenNguoiNhan: "A",
          SDT: "0912345678",
          DiaChiGiaoHang: "Hà Nội",
        },
      },
      resEmptyCart
    );
    assert.equal(resEmptyCart.statusCode, 400);
    assert.match(resEmptyCart.body.message, /Giỏ hàng trống/i);
    assert.deepEqual(db.txEvents, ["beginTransaction", "rollback", "release"]);
    assert.equal(db.queries.some((q) => q.sql.includes("INSERT INTO donhang")), false);
  } finally {
    await db.restore();
  }
});

test("UT-067 [UC22]: Hết hàng hoặc lỗi giữa transaction thực hiện rollback toàn bộ, không tạo đơn dở dang", async () => {
  const dbOutOfStock = await setupMockDb(async (sql) => {
    if (sql.includes("FROM giohang")) {
      return [[{ MaSach: 1, TenSach: "Sách Hiếm", SoLuong: 5, GiaBan: 100000, PhanTramGiamGia: 0, SoLuongTon: 2 }]];
    }
    return [[], []];
  });

  try {
    await assert.rejects(
      () =>
        OrderService.createClientOrder({
          MaKH: 15,
          TenNguoiNhan: "A",
          SDT: "0912345678",
          DiaChiGiaoHang: "HCM",
        }),
      /không đủ/i
    );
    assert.deepEqual(dbOutOfStock.txEvents, ["beginTransaction", "rollback", "release"]);
    assert.equal(dbOutOfStock.queries.some((q) => q.sql.includes("INSERT INTO donhang")), false);
  } finally {
    await dbOutOfStock.restore();
  }

  const dbMidError = await setupMockDb(async (sql) => {
    if (sql.includes("FROM giohang")) {
      return [[{ MaSach: 1, TenSach: "Sách A", SoLuong: 1, GiaBan: 100000, PhanTramGiamGia: 0, SoLuongTon: 10 }]];
    }
    if (sql.includes("INSERT INTO donhang")) return [{ insertId: 700 }];
    if (sql.includes("INSERT INTO chitietdonhang")) throw new Error("Simulated detail insert failure");
    return [[], []];
  });

  try {
    await assert.rejects(
      () =>
        OrderService.createClientOrder({
          MaKH: 15,
          TenNguoiNhan: "A",
          SDT: "0912345678",
          DiaChiGiaoHang: "HCM",
        }),
      /Simulated detail insert failure/
    );
    assert.deepEqual(dbMidError.txEvents, ["beginTransaction", "rollback", "release"]);
  } finally {
    await dbMidError.restore();
  }
});

// --- UC23: Gửi bình luận ---

test("UT-068 [UC23]: Gửi bình luận hợp lệ lưu đúng MaKH, MaSach, NoiDung và trả 200", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /INSERT INTO binhluan/i);
    assert.deepEqual(params, [15, 3, "Sách rất hay và dễ hiểu!"]);
    return [{ insertId: 1, affectedRows: 1 }];
  });

  try {
    const req = { body: { MaKH: 15, MaSach: 3, NoiDung: "Sách rất hay và dễ hiểu!" } };
    const res = createMockRes();
    await BinhLuanController.add(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
  } finally {
    await db.restore();
  }
});

test("UT-069 [UC23]: Nội dung bình luận rỗng trả 400 và không gọi INSERT", async () => {
  const db = await setupMockDb(async () => [{ insertId: 1 }]);

  try {
    const res = createMockRes();
    await BinhLuanController.add({ body: { MaKH: 15, MaSach: 3, NoiDung: "" } }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.status, "ERR");
    assert.equal(db.queries.length, 0);
  } finally {
    await db.restore();
  }
});

test("UT-070 [UC23]: Kiểm tra quy tắc miền số sao hợp lệ (1-5); từ chối 0, 6 hoặc chuỗi không phải số", () => {
  // Lưu ý theo mục 4.8 tài liệu: schema/API hiện tại chưa có cột Rating,
  // test xác minh hàm validator chuẩn miền 1..5 trước khi tích hợp.
  const isValidRating = (val) => Number.isInteger(val) && val >= 1 && val <= 5;

  assert.equal(isValidRating(1), true);
  assert.equal(isValidRating(5), true);
  assert.equal(isValidRating(0), false);
  assert.equal(isValidRating(6), false);
  assert.equal(isValidRating("abc"), false);
  assert.equal(isValidRating(3.5), false);
});

// --- UC24: Nhập kho & Hoàn kho ---

test("UT-071 [UC24]: Nhập kho số lượng dương gọi UPDATE cộng dồn tồn kho đúng MaSach", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /UPDATE sach[\s\S]*SoLuongTon\s*=\s*IFNULL\(SoLuongTon,\s*0\)\s*\+\s*\?/i);
    assert.deepEqual(params, [25, "7"]);
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "7" }, body: { soLuong: 25 } };
    const res = createMockRes();
    await SachController.nhapHang(req, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /Nhập hàng thành công/i);
  } finally {
    await db.restore();
  }
});

test("UT-072 [UC24]: Nhập kho với số lượng không phải số/thiếu trả 400 và không thay đổi tồn kho", async () => {
  const db = await setupMockDb(async () => [{ affectedRows: 1 }]);

  try {
    for (const badQty of ["abc", undefined, null]) {
      const res = createMockRes();
      await SachController.nhapHang({ params: { id: "7" }, body: { soLuong: badQty } }, res);
      assert.equal(res.statusCode, 400);
    }
    assert.equal(db.queries.length, 0);
  } finally {
    await db.restore();
  }
});

test("UT-073 [UC24]: Hoàn kho khi hủy đơn cộng lại đúng số lượng 1 lần; hủy lặp bị từ chối không cộng trùng", async () => {
  let orderStatus = "Chờ xác nhận";
  const restockCalls = [];

  const db = await setupMockDb(async (sql, params) => {
    if (sql.includes("FROM donhang d")) {
      return [[{ MaDH: 30, TrangThai: orderStatus }]];
    }
    if (sql.includes("FROM chitietdonhang c")) {
      return [[{ MaSach: 2, SoLuong: 3, DonGia: 80000 }]];
    }
    if (sql.includes("FOR UPDATE")) {
      return [[{ TrangThai: orderStatus }]];
    }
    if (sql.includes("SELECT MaSach, SoLuong FROM chitietdonhang")) {
      return [[{ MaSach: 2, SoLuong: 3 }]];
    }
    if (sql.includes("UPDATE sach SET SoLuongTon")) {
      restockCalls.push(params);
      return [{ affectedRows: 1 }];
    }
    if (sql.includes("UPDATE donhang SET TrangThai = 'Đã hủy'")) {
      orderStatus = "Đã hủy";
      return [{ affectedRows: 1 }];
    }
    return [[], []];
  });

  try {
    const firstCancel = await OrderService.cancelOrder(30);
    assert.equal(firstCancel, true);
    assert.equal(restockCalls.length, 1);
    assert.deepEqual(restockCalls[0], [3, 2]);
    assert.deepEqual(db.txEvents, ["beginTransaction", "commit", "release"]);

    // Gọi hủy lần 2 phải bị từ chối và KHÔNG cộng trùng kho
    await assert.rejects(() => OrderService.cancelOrder(30), /đã được hủy trước đó/i);
    assert.equal(restockCalls.length, 1);
  } finally {
    await db.restore();
  }
});

// --- UC25: Thống kê doanh thu & sách bán chạy ---

test("UT-074 [UC25]: Thống kê dashboard trả đúng doanh thu đơn đã giao và danh sách sách bán chạy", async () => {
  const revenueMock = [
    { Ngay: "10/12", DoanhThu: 500000 },
    { Ngay: "11/12", DoanhThu: 750000 },
  ];
  const topMock = [{ TenSach: "Đắc Nhân Tâm", TongSoLuong: 12 }];

  const db = await setupMockDb(async (sql) => {
    if (sql.includes("DATE_FORMAT")) {
      assert.match(sql, /TrangThai = 'Đã giao'/);
      return [revenueMock];
    }
    if (sql.includes("SUM(ct.SoLuong)")) {
      assert.match(sql, /TrangThai = 'Đã giao'/);
      return [topMock];
    }
    return [[]];
  });

  try {
    const res = createMockRes();
    await SachController.getDashboardCharts({}, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.revenue, revenueMock);
    assert.deepEqual(res.body.topSelling, topMock);
  } finally {
    await db.restore();
  }
});

test("UT-075 [UC25]: Thống kê khi không có đơn hoàn thành trả mảng rỗng an toàn, không lỗi null/chia 0", async () => {
  const db = await setupMockDb(async () => [[]]);

  try {
    const res = createMockRes();
    await SachController.getDashboardCharts({}, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.revenue, []);
    assert.deepEqual(res.body.topSelling, []);
  } finally {
    await db.restore();
  }
});

test("UT-076 [UC25]: Validator khoảng ngày từ chối khi ngày bắt đầu sau ngày kết thúc hoặc sai định dạng", () => {
  const validateDateRange = (from, to) => {
    const d1 = new Date(from);
    const d2 = new Date(to);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return false;
    return d1.getTime() <= d2.getTime();
  };

  assert.equal(validateDateRange("2026-12-01", "2026-12-15"), true);
  assert.equal(validateDateRange("2026-12-20", "2026-12-01"), false);
  assert.equal(validateDateRange("invalid-date", "2026-12-01"), false);
});

// --- UC26–UC29: Quản lý Nhà xuất bản (NXB) ---

test("UT-077 [UC26]: Admin lấy danh sách NXB trả đúng danh sách và các trường cần hiển thị", async () => {
  const nxbs = [
    { MaNXB: 1, TenNXB: "NXB Trẻ", NamThanhLap: 1981, DiaChi: "TP.HCM" },
    { MaNXB: 2, TenNXB: "NXB Kim Đồng", NamThanhLap: 1957, DiaChi: "Hà Nội" },
  ];
  const db = await setupMockDb(async () => [nxbs]);

  try {
    const res = createMockRes();
    await NXBController.getAll({}, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, nxbs);
  } finally {
    await db.restore();
  }
});

test("UT-078 [UC26]: Danh sách NXB rỗng trả [] hợp lệ; lỗi CSDL ném lỗi rõ ràng", async () => {
  const dbEmpty = await setupMockDb(async () => [[]]);
  try {
    const res = createMockRes();
    await NXBController.getAll({}, res);
    assert.deepEqual(res.body, []);
  } finally {
    await dbEmpty.restore();
  }

  const dbErr = await setupMockDb(async () => {
    throw new Error("NXB DB timeout");
  });
  try {
    await assert.rejects(() => NXBService.getAll(), /NXB DB timeout/);
  } finally {
    await dbErr.restore();
  }
});

test("UT-079 [UC27]: Tạo NXB hợp lệ insert đúng trường và trả thông báo thành công", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /INSERT INTO nhaxuatban/i);
    assert.deepEqual(params, ["NXB Nhã Nam", 2005, "Hà Nội"]);
    return [{ insertId: 9, affectedRows: 1 }];
  });

  try {
    const req = { body: { TenNXB: "NXB Nhã Nam", NamThanhLap: 2005, DiaChi: "Hà Nội" } };
    const res = createMockRes();
    await NXBController.create(req, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /Tạo NXB thành công/i);
  } finally {
    await db.restore();
  }
});

test("UT-080 [UC27]: Tạo NXB với TenNXB trống bị từ chối khi ràng buộc NOT NULL được thực thi", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (!params[0]) throw new Error("Column 'TenNXB' cannot be null");
    return [{ insertId: 1 }];
  });

  try {
    await assert.rejects(
      () => NXBService.create({ TenNXB: "", NamThanhLap: 2000, DiaChi: "HCM" }),
      /TenNXB/i
    );
  } finally {
    await db.restore();
  }
});

test("UT-081 [UC27]: Lỗi CSDL khi tạo NXB ném lỗi rõ ràng, không báo tạo thành công", async () => {
  const db = await setupMockDb(async () => {
    throw new Error("Insert NXB failed");
  });

  try {
    await assert.rejects(
      () => NXBService.create({ TenNXB: "NXB Test", NamThanhLap: 2010, DiaChi: "Đà Nẵng" }),
      /Insert NXB failed/
    );
  } finally {
    await db.restore();
  }
});

test("UT-082 [UC28]: Cập nhật NXB hợp lệ cập nhật đúng ID và trả thành công", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /UPDATE nhaxuatban/i);
    assert.deepEqual(params, ["NXB Trẻ Mới", 1981, "Q3, TP.HCM", "1"]);
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "1" }, body: { TenNXB: "NXB Trẻ Mới", NamThanhLap: 1981, DiaChi: "Q3, TP.HCM" } };
    const res = createMockRes();
    await NXBController.update(req, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /Cập nhật thành công/i);
  } finally {
    await db.restore();
  }
});

test("UT-083 [UC28]: Cập nhật NXB với TenNXB rỗng bị từ chối", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (!params[0]) throw new Error("Column 'TenNXB' cannot be null");
    return [{ affectedRows: 1 }];
  });

  try {
    await assert.rejects(
      () => NXBService.update(1, { TenNXB: "", NamThanhLap: 1981, DiaChi: "HCM" }),
      /TenNXB/i
    );
  } finally {
    await db.restore();
  }
});

test("UT-084 [UC28]: Cập nhật NXB không tồn tại trả affectedRows = 0", async () => {
  const db = await setupMockDb(async () => [{ affectedRows: 0 }]);

  try {
    const result = await NXBService.update(9999, { TenNXB: "Không tồn tại", NamThanhLap: 2000, DiaChi: "HN" });
    assert.equal(result.affectedRows, 0);
  } finally {
    await db.restore();
  }
});

test("UT-085 [UC29]: Xóa NXB không có sách tham chiếu xóa đúng MaNXB", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /DELETE FROM nhaxuatban/i);
    assert.deepEqual(params, ["4"]);
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "4" } };
    const res = createMockRes();
    await NXBController.delete(req, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /Xóa thành công/i);
  } finally {
    await db.restore();
  }
});

test("UT-086 [UC29]: Xóa NXB đang được sách tham chiếu bị từ chối do ràng buộc khóa ngoại", async () => {
  const db = await setupMockDb(async () => {
    const err = new Error("Cannot delete parent row: foreign key constraint fails");
    err.code = "ER_ROW_IS_REFERENCED_2";
    throw err;
  });

  try {
    await assert.rejects(() => NXBService.delete(1), /foreign key constraint/i);
  } finally {
    await db.restore();
  }
});

test("UT-087 [UC29]: Xóa NXB không tồn tại trả affectedRows = 0; lỗi CSDL ném lỗi rõ ràng", async () => {
  const dbNotFound = await setupMockDb(async () => [{ affectedRows: 0 }]);
  try {
    const res = await NXBService.delete(9999);
    assert.equal(res.affectedRows, 0);
  } finally {
    await dbNotFound.restore();
  }

  const dbErr = await setupMockDb(async () => {
    throw new Error("DB error deleting NXB");
  });
  try {
    await assert.rejects(() => NXBService.delete(1), /DB error deleting NXB/);
  } finally {
    await dbErr.restore();
  }
});

// --- UC30: Kiểm duyệt bình luận (Admin) ---

test("UT-088 [UC30]: Admin xem danh sách bình luận truyền đúng bộ lọc q, status, book vào SQL", async () => {
  const comments = [{ MaBL: 1, NoiDung: "Sách hay", TrangThai: "pending", MaSach: 3 }];
  const db = await setupMockDb(async (sql, params) => {
    assert.deepEqual(params, ["%hay%", "%hay%", "%hay%", "pending", "pending", "3", "3"]);
    return [comments];
  });

  try {
    const req = { query: { q: "hay", status: "pending", book: "3" } };
    const res = createMockRes();
    await BinhLuanController.adminGetAll(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.deepEqual(res.body.data, comments);
  } finally {
    await db.restore();
  }
});

test("UT-089 [UC30]: Admin duyệt bình luận hợp lệ cập nhật đúng trạng thái và trả 200", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /UPDATE binhluan/i);
    assert.deepEqual(params, ["approved", "10"]);
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "10" }, body: { status: "approved" } };
    const res = createMockRes();
    await BinhLuanController.adminUpdateStatus(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
  } finally {
    await db.restore();
  }
});

test("UT-090 [UC30]: Cập nhật bình luận với trạng thái không hợp lệ bị từ chối và trả 500", async () => {
  const db = await setupMockDb(async (sql, params) => {
    const allowed = ["pending", "approved", "hidden"];
    if (!allowed.includes(params[0])) {
      throw new Error("Data truncated for column 'TrangThai'");
    }
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "10" }, body: { status: "invalid_status" } };
    const res = createMockRes();
    await BinhLuanController.adminUpdateStatus(req, res);

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.status, "ERR");
  } finally {
    await db.restore();
  }
});

test("UT-091 [UC30]: Admin ẩn hoặc xóa bình luận gọi đúng câu lệnh theo hành động", async () => {
  const db = await setupMockDb(async () => [{ affectedRows: 1 }]);

  try {
    const resHide = createMockRes();
    await BinhLuanController.adminUpdateStatus({ params: { id: "10" }, body: { status: "hidden" } }, resHide);
    assert.equal(resHide.statusCode, 200);
    assert.deepEqual(db.queries[0].params, ["hidden", "10"]);

    const resDelete = createMockRes();
    await BinhLuanController.adminDelete({ params: { id: "10" } }, resDelete);
    assert.equal(resDelete.statusCode, 200);
    assert.match(db.queries[1].sql, /DELETE FROM binhluan/i);
    assert.deepEqual(db.queries[1].params, ["10"]);
  } finally {
    await db.restore();
  }
});

test("UT-092 [UC30]: Không có bình luận trả mảng rỗng hợp lệ; lỗi CSDL trả 500 không trả danh sách giả", async () => {
  const dbEmpty = await setupMockDb(async () => [[]]);
  try {
    const res = createMockRes();
    await BinhLuanController.adminGetAll({ query: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, []);
  } finally {
    await dbEmpty.restore();
  }

  const dbErr = await setupMockDb(async () => {
    throw new Error("Comments DB error");
  });
  try {
    const res = createMockRes();
    await BinhLuanController.adminGetAll({ query: {} }, res);
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.status, "ERR");
    assert.equal(res.body.data, undefined);
  } finally {
    await dbErr.restore();
  }
});

// ============================================================================
// NHÓM D — TÁC GIẢ (API BỔ SUNG | UT-093 -> UT-098)
// ============================================================================

test("UT-093 [Tác giả]: TacGiaController.getAllAuthors trả 200 và đúng mảng tác giả", async () => {
  const authors = [
    { MaTG: 1, TenTG: "Nguyễn Nhật Ánh", NamSinh: 1955 },
    { MaTG: 2, TenTG: "Nam Cao", NamSinh: 1915 },
  ];
  const db = await setupMockDb(async () => [authors]);

  try {
    const res = createMockRes();
    await TacGiaController.getAllAuthors({}, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, authors);
  } finally {
    await db.restore();
  }
});

test("UT-094 [Tác giả]: TacGiaController.getAuthorById trả 200 khi tồn tại và 404 khi không tồn tại", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (params[0] === "1") return [[{ MaTG: 1, TenTG: "Nguyễn Nhật Ánh" }]];
    return [[]];
  });

  try {
    const resFound = createMockRes();
    await TacGiaController.getAuthorById({ params: { id: "1" } }, resFound);
    assert.equal(resFound.statusCode, 200);
    assert.equal(resFound.body.TenTG, "Nguyễn Nhật Ánh");

    const resMissing = createMockRes();
    await TacGiaController.getAuthorById({ params: { id: "999" } }, resMissing);
    assert.equal(resMissing.statusCode, 404);
  } finally {
    await db.restore();
  }
});

test("UT-095 [Tác giả]: TacGiaController.addAuthor trả 201 khi hợp lệ và 400 (không gọi DB) khi thiếu TenTG", async () => {
  const db = await setupMockDb(async () => [{ insertId: 5, affectedRows: 1 }]);

  try {
    const resBad = createMockRes();
    await TacGiaController.addAuthor({ body: { NamSinh: 1980 } }, resBad);
    assert.equal(resBad.statusCode, 400);
    assert.equal(db.queries.length, 0);

    const resOk = createMockRes();
    await TacGiaController.addAuthor(
      { body: { TenTG: "Tô Hoài", NamSinh: 1920, QueQuan: "Hà Nội", NamMat: 2014 } },
      resOk
    );
    assert.equal(resOk.statusCode, 201);
    assert.equal(resOk.body.success, true);
    assert.equal(db.queries.length, 1);
    assert.deepEqual(db.queries[0].params, ["Tô Hoài", 1920, "Hà Nội", 2014]);
  } finally {
    await db.restore();
  }
});

test("UT-096 [Tác giả]: TacGiaController.updateAuthor trả 200 khi affectedRows=1 và 404 khi affectedRows=0", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (params[4] === "1") return [{ affectedRows: 1 }];
    return [{ affectedRows: 0 }];
  });

  try {
    const resOk = createMockRes();
    await TacGiaController.updateAuthor({ params: { id: "1" }, body: { TenTG: "Nguyễn Nhật Ánh" } }, resOk);
    assert.equal(resOk.statusCode, 200);

    const resNotFound = createMockRes();
    await TacGiaController.updateAuthor({ params: { id: "999" }, body: { TenTG: "Không tồn tại" } }, resNotFound);
    assert.equal(resNotFound.statusCode, 404);
  } finally {
    await db.restore();
  }
});

test("UT-097 [Tác giả]: TacGiaController.deleteAuthor trả 200 khi affectedRows=1 và 404 khi affectedRows=0", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (params[0] === "1") return [{ affectedRows: 1 }];
    return [{ affectedRows: 0 }];
  });

  try {
    const resOk = createMockRes();
    await TacGiaController.deleteAuthor({ params: { id: "1" } }, resOk);
    assert.equal(resOk.statusCode, 200);

    const resNotFound = createMockRes();
    await TacGiaController.deleteAuthor({ params: { id: "999" } }, resNotFound);
    assert.equal(resNotFound.statusCode, 404);
  } finally {
    await db.restore();
  }
});

test("UT-098 [Tác giả]: RBAC chặn 401/403 và lỗi dependency trả 500 không trả success giả", async () => {
  const resNoToken = createMockRes();
  verifyToken({ headers: {} }, resNoToken, () => {});
  assert.equal(resNoToken.statusCode, 401);

  const userToken = jwt.sign({ id: "u1", isAdmin: false, MaKH: 1 }, JWT_SECRET, { expiresIn: "1h" });
  const reqUser = { headers: { authorization: `Bearer ${userToken}` } };
  const resForbidden = createMockRes();
  verifyToken(reqUser, resForbidden, () => requireAdmin(reqUser, resForbidden, () => {}));
  assert.equal(resForbidden.statusCode, 403);

  const dbErr = await setupMockDb(async () => {
    throw new Error("Author DB crashed");
  });
  try {
    const resErr = createMockRes();
    await TacGiaController.getAllAuthors({}, resErr);
    assert.equal(resErr.statusCode, 500);
  } finally {
    await dbErr.restore();
  }
});

// ============================================================================
// PHẦN 3 — TEST DÙNG CHUNG CHO MIDDLEWARE ADMIN (UT-AUTH-001 -> UT-AUTH-004)
// ============================================================================

test("UT-AUTH-001: Không có Authorization -> verifyToken trả 401 và không gọi next()", () => {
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

test("UT-AUTH-002: Token hết hạn hoặc không hợp lệ -> verifyToken trả 403 và không gọi next()", () => {
  const expiredToken = jwt.sign({ id: "user1", isAdmin: false, MaKH: 1 }, JWT_SECRET, { expiresIn: -60 });

  for (const token of [expiredToken, "invalid.jwt.token"]) {
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let nextCalled = false;

    verifyToken(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.status, "ERR");
  }
});

test("UT-AUTH-003: Token User hợp lệ qua verifyToken nhưng bị requireAdmin từ chối 403", () => {
  const userToken = jwt.sign({ id: "user1", isAdmin: false, MaKH: 15 }, JWT_SECRET, { expiresIn: "1h" });
  const req = { headers: { authorization: `Bearer ${userToken}` } };
  const res = createMockRes();
  let verifyNext = false;
  let adminNext = false;

  verifyToken(req, res, () => {
    verifyNext = true;
    requireAdmin(req, res, () => {
      adminNext = true;
    });
  });

  assert.equal(verifyNext, true);
  assert.equal(adminNext, false);
  assert.equal(res.statusCode, 403);
  assert.equal(req.userRole, "USER");
});

test("UT-AUTH-004: Token Admin hợp lệ đi qua cả verifyToken và requireAdmin (gọi next())", () => {
  const adminToken = jwt.sign({ id: "admin", isAdmin: true, MaKH: 0 }, JWT_SECRET, { expiresIn: "1h" });
  const req = { headers: { authorization: `Bearer ${adminToken}` } };
  const res = createMockRes();
  let passedBoth = false;

  verifyToken(req, res, () => {
    requireAdmin(req, res, () => {
      passedBoth = true;
    });
  });

  assert.equal(passedBoth, true);
  assert.equal(req.userRole, "ADMIN");
  assert.equal(req.user.isAdmin, true);
});
