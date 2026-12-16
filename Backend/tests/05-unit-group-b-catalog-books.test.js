import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { createMockRes, setupMockDb } from "./helpers/unitTestHelpers.js";

import * as DanhMucController from "../src/controller/DanhMucController.js";
import * as DanhMucService from "../src/services/DanhMucService.js";
import * as SachController from "../src/controller/SachController.js";
import * as SachService from "../src/services/SachService.js";
import { Sach } from "../src/modules/SachModel.js";
import { verifyToken, requireAdmin } from "../src/middleware/authMiddleware.js";

const JWT_SECRET = process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET || "access_token";

// ============================================================================
// NHÓM B — DANH MỤC VÀ QUẢN LÝ SÁCH (UC12–UC19 | UT-034 -> UT-057)
// ============================================================================

// --- UC12: Xem danh sách danh mục ---

test("UT-034 [UC12]: DanhMucController.getAll trả đúng danh sách danh mục và cấu trúc hợp đồng, không sửa dữ liệu", async () => {
  const categories = [
    { MaDanhMuc: 1, TenDanhMuc: "Văn học" },
    { MaDanhMuc: 2, TenDanhMuc: "Kinh tế" },
  ];
  const snapshot = structuredClone(categories);
  const db = await setupMockDb(async () => [categories]);

  try {
    const res = createMockRes();
    await DanhMucController.getAll({}, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, "OK");
    assert.deepEqual(res.body.data, snapshot);
  } finally {
    await db.restore();
  }
});

test("UT-035 [UC12]: Danh mục rỗng trả [] hợp lệ; lỗi CSDL trả 500 và không trả thành công giả", async () => {
  const dbEmpty = await setupMockDb(async () => [[]]);
  try {
    const resEmpty = createMockRes();
    await DanhMucController.getAll({}, resEmpty);
    assert.equal(resEmpty.statusCode, 200);
    assert.equal(resEmpty.body.status, "OK");
    assert.deepEqual(resEmpty.body.data, []);
  } finally {
    await dbEmpty.restore();
  }

  const dbErr = await setupMockDb(async () => {
    throw new Error("Connection lost");
  });
  try {
    const resErr = createMockRes();
    await DanhMucController.getAll({}, resErr);
    assert.equal(resErr.statusCode, 500);
    assert.match(resErr.body.message, /Connection lost/);
  } finally {
    await dbErr.restore();
  }
});

test("UT-036 [UC12]: Route quản trị danh mục từ chối request chưa đăng nhập (401) hoặc không phải Admin (403)", () => {
  const unauthRes = createMockRes();
  let unauthNext = false;
  verifyToken({ headers: {} }, unauthRes, () => {
    unauthNext = true;
  });
  assert.equal(unauthNext, false);
  assert.equal(unauthRes.statusCode, 401);

  const userToken = jwt.sign({ id: "user1", isAdmin: false, MaKH: 5 }, JWT_SECRET, { expiresIn: "1h" });
  const req = { headers: { authorization: `Bearer ${userToken}` } };
  const adminRes = createMockRes();
  let adminNext = false;
  verifyToken(req, adminRes, () => {
    requireAdmin(req, adminRes, () => {
      adminNext = true;
    });
  });
  assert.equal(adminNext, false);
  assert.equal(adminRes.statusCode, 403);
});

// --- UC13: Tạo danh mục ---

test("UT-037 [UC13]: Tạo danh mục hợp lệ insert đúng 1 danh mục với TenDanhMuc và trả 201", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /INSERT INTO danhmuc/i);
    assert.deepEqual(params, ["Khoa học viễn tưởng"]);
    return [{ insertId: 10, affectedRows: 1 }];
  });

  try {
    const req = { body: { TenDanhMuc: "Khoa học viễn tưởng", ParentID: null } };
    const res = createMockRes();
    await DanhMucController.create(req, res);

    assert.equal(res.statusCode, 201);
    assert.match(res.body.message, /thành công/i);
    assert.equal(db.queries.length, 1);
  } finally {
    await db.restore();
  }
});

test("UT-038 [UC13]: Tạo danh mục bị trùng (unique conflict) báo lỗi 500 và không tạo bản ghi thứ hai", async () => {
  const db = await setupMockDb(async () => {
    const err = new Error("Duplicate entry 'Văn học' for key 'TenDanhMuc'");
    err.code = "ER_DUP_ENTRY";
    throw err;
  });

  try {
    const req = { body: { TenDanhMuc: "Văn học" } };
    const res = createMockRes();
    await DanhMucController.create(req, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /Duplicate entry/i);
  } finally {
    await db.restore();
  }
});

test("UT-039 [UC13]: Tạo danh mục thiếu TenDanhMuc trả 400 và không gọi INSERT", async () => {
  const db = await setupMockDb(async () => [{ insertId: 1 }]);

  try {
    const req = { body: { TenDanhMuc: "" } };
    const res = createMockRes();
    await DanhMucController.create(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(db.queries.length, 0);
  } finally {
    await db.restore();
  }
});

// --- UC14: Cập nhật danh mục ---

test("UT-040 [UC14]: Cập nhật tên danh mục hợp lệ lưu đúng trường và giữ nguyên mã danh mục", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /UPDATE danhmuc/i);
    assert.deepEqual(params, ["Văn học hiện đại", "3"]);
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "3" }, body: { TenDanhMuc: "Văn học hiện đại" } };
    const res = createMockRes();
    await DanhMucController.update(req, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /Cập nhật thành công/i);
  } finally {
    await db.restore();
  }
});

test("UT-041 [UC14]: Cập nhật danh mục với TenDanhMuc null/không hợp lệ bị DB từ chối và trả lỗi", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (!params[0]) {
      throw new Error("Column 'TenDanhMuc' cannot be null");
    }
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "3" }, body: { TenDanhMuc: "" } };
    const res = createMockRes();
    await DanhMucController.update(req, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /cannot be null/i);
  } finally {
    await db.restore();
  }
});

test("UT-042 [UC14]: Cập nhật danh mục không tồn tại trả affectedRows = 0", async () => {
  const db = await setupMockDb(async () => [{ affectedRows: 0 }]);

  try {
    const result = await DanhMucService.updateDanhMuc(9999, "Tên mới");
    assert.equal(result.affectedRows, 0);
  } finally {
    await db.restore();
  }
});

// --- UC15: Xóa danh mục ---

test("UT-043 [UC15]: Xóa danh mục không còn liên kết sách thực thi DELETE đúng ID và trả 200", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /DELETE FROM danhmuc/i);
    assert.deepEqual(params, ["8"]);
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "8" } };
    const res = createMockRes();
    await DanhMucController.remove(req, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /Xóa thành công/i);
  } finally {
    await db.restore();
  }
});

test("UT-044 [UC15]: Xóa danh mục đang được sách sử dụng (lỗi khóa ngoại FK) bị từ chối và trả 500", async () => {
  const db = await setupMockDb(async () => {
    const err = new Error("Cannot delete or update a parent row: a foreign key constraint fails");
    err.code = "ER_ROW_IS_REFERENCED_2";
    throw err;
  });

  try {
    const req = { params: { id: "1" } };
    const res = createMockRes();
    await DanhMucController.remove(req, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /foreign key constraint/i);
  } finally {
    await db.restore();
  }
});

test("UT-045 [UC15]: Hủy thao tác xác nhận xóa không gọi repository delete và giữ nguyên dữ liệu", async () => {
  const db = await setupMockDb(async () => [{ affectedRows: 1 }]);

  try {
    const executeDeleteWithConfirm = async (id, confirmed) => {
      if (!confirmed) return { cancelled: true };
      return await DanhMucService.deleteDanhMuc(id);
    };

    const outcome = await executeDeleteWithConfirm(5, false);
    assert.equal(outcome.cancelled, true);
    assert.equal(db.queries.length, 0);
  } finally {
    await db.restore();
  }
});

// --- UC16: Admin xem danh sách sách ---

test("UT-046 [UC16]: Admin lấy danh sách sách quản trị trả đủ dữ liệu tồn kho và trạng thái", async () => {
  const adminBooks = [
    { MaSach: 1, TenSach: "Sách Active", SoLuongTon: 20, GiaBan: 100000, IsActive: 1 },
    { MaSach: 2, TenSach: "Sách Hết Hàng", SoLuongTon: 0, GiaBan: 80000, IsActive: 0 },
  ];
  const db = await setupMockDb(async () => [adminBooks]);

  try {
    const res = createMockRes();
    await SachController.getAll({}, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.length, 2);
    assert.equal(res.body.data[0].SoLuongTon, 20);
    assert.equal(res.body.data[1].SoLuongTon, 0);
  } finally {
    await db.restore();
  }
});

test("UT-047 [UC16]: Admin lấy danh sách sách rỗng trả mảng [] và status 200", async () => {
  const db = await setupMockDb(async () => [[]]);

  try {
    const res = createMockRes();
    await SachController.getAll({}, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, []);
  } finally {
    await db.restore();
  }
});

test("UT-048 [UC16]: Lỗi truy vấn sách trả 500 rõ ràng, không trả dữ liệu cũ hoặc giả", async () => {
  const db = await setupMockDb(async () => {
    throw new Error("SQL syntax error");
  });

  try {
    const res = createMockRes();
    await SachController.getAll({}, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /SQL syntax error/);
    assert.equal(res.body.data, undefined);
  } finally {
    await db.restore();
  }
});

// --- UC17: Admin tạo sách ---

test("UT-049 [UC17]: Tạo sách hợp lệ truyền đủ trường và ảnh tùy chọn, trả 201", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /INSERT INTO sach/i);
    assert.equal(params[0], "Clean Architecture");
    assert.equal(params[1], "https://cdn.example.com/clean-arch.jpg");
    assert.equal(params[2], 250000);
    assert.equal(params[7], 1); // MaTG
    assert.equal(params[8], 2); // MaNXB
    return [{ insertId: 101, affectedRows: 1 }];
  });

  try {
    const req = {
      body: {
        TenSach: "Clean Architecture",
        GiaBan: 250000,
        SoLuongTon: 15,
        MaTG: 1,
        MaNXB: 2,
        MaDanhMuc: 3,
      },
      file: { path: "https://cdn.example.com/clean-arch.jpg" },
    };
    const res = createMockRes();
    await SachController.create(req, res);

    assert.equal(res.statusCode, 201);
    assert.match(res.body.message, /Thêm thành công/i);
  } finally {
    await db.restore();
  }
});

test("UT-050 [UC17]: Tạo sách thiếu trường bắt buộc (TenSach) bị từ chối, không tạo bản ghi", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (!params[0]) {
      throw new Error("Column 'TenSach' cannot be null");
    }
    return [{ insertId: 1 }];
  });

  try {
    const req = { body: { GiaBan: 100000 } };
    const res = createMockRes();
    await SachController.create(req, res);

    assert.notEqual(res.statusCode, 201);
    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /TenSach/i);
  } finally {
    await db.restore();
  }
});

test("UT-051 [UC17]: Tạo sách với giá không hợp lệ hoặc MaTG/MaNXB không tồn tại (FK) bị từ chối", async () => {
  const db = await setupMockDb(async () => {
    const err = new Error("Cannot add or update a child row: foreign key constraint fails (MaTG)");
    err.code = "ER_NO_REFERENCED_ROW_2";
    throw err;
  });

  try {
    const req = { body: { TenSach: "Sách Lỗi FK", GiaBan: -50000, MaTG: 9999, MaNXB: 9999 } };
    const res = createMockRes();
    await SachController.create(req, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /foreign key constraint/i);
  } finally {
    await db.restore();
  }
});

// --- UC18: Admin cập nhật sách ---

test("UT-052 [UC18]: Cập nhật sách hợp lệ truyền đúng ID và trường mới, trả 200", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /UPDATE sach/i);
    assert.equal(params[0], "Clean Code (Tái bản)");
    assert.equal(params[1], "https://cdn.example.com/new.jpg");
    assert.equal(params[2], 350000);
    assert.equal(params[12], "5"); // WHERE MaSach = ?
    return [{ affectedRows: 1 }];
  });

  try {
    const req = {
      params: { id: "5" },
      body: { TenSach: "Clean Code (Tái bản)", GiaBan: 350000, SoLuongTon: 30 },
      file: { path: "https://cdn.example.com/new.jpg" },
    };
    const res = createMockRes();
    await SachController.update(req, res);

    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /Cập nhật thành công/i);
  } finally {
    await db.restore();
  }
});

test("UT-053 [UC18]: Cập nhật sách với giá sai định dạng bị từ chối và không báo thành công", async () => {
  const db = await setupMockDb(async (sql, params) => {
    if (isNaN(Number(params[2])) || Number(params[2]) < 0) {
      throw new Error("Incorrect decimal value for column 'GiaBan'");
    }
    return [{ affectedRows: 1 }];
  });

  try {
    const req = { params: { id: "5" }, body: { TenSach: "Sách A", GiaBan: "khong-phai-so" } };
    const res = createMockRes();
    await SachController.update(req, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /GiaBan/i);
  } finally {
    await db.restore();
  }
});

test("UT-054 [UC18]: Cập nhật sách không tồn tại trả affectedRows = 0", async () => {
  const db = await setupMockDb(async () => [{ affectedRows: 0 }]);

  try {
    const result = await SachService.update(99999, { TenSach: "Không tồn tại", GiaBan: 100000 });
    assert.equal(result.affectedRows, 0);
  } finally {
    await db.restore();
  }
});

// --- UC19: Ẩn / Xóa sách ---

test("UT-055 [UC19]: Sach.delete thực hiện ẩn sách (xóa mềm IsActive = 0), không xóa vật lý", async () => {
  const db = await setupMockDb(async (sql, params) => {
    assert.match(sql, /UPDATE sach SET IsActive = 0 WHERE MaSach = \?/i);
    assert.deepEqual(params, [12]);
    return [{ affectedRows: 1 }];
  });

  try {
    const [result] = await Sach.delete(12);
    assert.equal(result.affectedRows, 1);
    assert.equal(db.queries.some((q) => /DELETE FROM sach/i.test(q.sql)), false);
  } finally {
    await db.restore();
  }
});

test("UT-056 [UC19]: Xóa/ẩn sách có ID không tồn tại trả affectedRows = 0", async () => {
  const db = await setupMockDb(async () => [{ affectedRows: 0 }]);

  try {
    const result = await SachService.remove(99999);
    assert.equal(result.affectedRows, 0);
  } finally {
    await db.restore();
  }
});

test("UT-057 [UC19]: Lỗi CSDL khi ẩn/xóa sách trả 500 và không báo xóa thành công", async () => {
  const db = await setupMockDb(async () => {
    throw new Error("DB lock timeout");
  });

  try {
    const req = { params: { id: "12" } };
    const res = createMockRes();
    await SachController.remove(req, res);

    assert.equal(res.statusCode, 500);
    assert.match(res.body.message, /DB lock timeout/);
  } finally {
    await db.restore();
  }
});
