import bcrypt from "bcrypt";

/**
 * Nạp bộ dữ liệu giả phong phú và giống thật vào MySQL (chạy tự động nếu dữ liệu còn ít)
 */
export async function seedRealisticData(conn) {
  const [[sachCountRow]] = await conn.query("SELECT COUNT(*) AS cnt FROM sach");
  const [[orderCountRow]] = await conn.query("SELECT COUNT(*) AS cnt FROM donhang");

  if (sachCountRow.cnt >= 20 && orderCountRow.cnt >= 10) {
    return;
  }

  console.log("[Seed] Đang nạp dữ liệu mẫu phong phú giống thật...");

  // 1. Tài khoản & Khách hàng
  const defaultPass = await bcrypt.hash("123456", 10);
  const customers = [
    ["khachhang1", "Nguyễn Văn An", "Số 123 Đường Cầu Giấy, Cầu Giấy, Hà Nội", "0912345678", "an.nguyen@gmail.com"],
    ["khachhang2", "Trần Thị Bình", "456 Nguyễn Huệ, Quận 1, TP.HCM", "0987654321", "binh.tran@gmail.com"],
    ["khachhang3", "Lê Minh Hoàng", "45 Phố Huế, Hai Bà Trưng, Hà Nội", "0903112233", "hoang.le@gmail.com"],
    ["khachhang4", "Phạm Thu Hà", "78 Lê Lợi, Bến Thành, Quận 1, TP.HCM", "0938445566", "ha.pham@gmail.com"],
    ["khachhang5", "Đỗ Quang Dũng", "12 Nguyễn Văn Linh, Hải Châu, Đà Nẵng", "0977889900", "dung.do@gmail.com"],
    ["khachhang6", "Vũ Ngọc Mai", "99 Trần Hưng Đạo, Ninh Kiều, Cần Thơ", "0918223344", "mai.vu@gmail.com"],
    ["khachhang7", "Bùi Đức Thành", "210 Lạch Tray, Ngô Quyền, Hải Phòng", "0965334455", "thanh.bui@gmail.com"],
    ["khachhang8", "Hoàng Lan Anh", "55 Lê Duẩn, Thanh Khê, Đà Nẵng", "0944556677", "lananh.hoang@gmail.com"],
  ];

  await conn.query("INSERT IGNORE INTO user (Username, PassWord, VaiTro) VALUES (?, ?, 'Admin')", ["admin", defaultPass]);
  for (const [username, hoTen, diaChi, sdt, email] of customers) {
    await conn.query("INSERT IGNORE INTO user (Username, PassWord, VaiTro) VALUES (?, ?, 'User')", [username, defaultPass]);
    await conn.query(
      "INSERT IGNORE INTO khachhang (Username, HoTen, DiaChi, SDienThoai, Email) VALUES (?, ?, ?, ?, ?)",
      [username, hoTen, diaChi, sdt, email]
    );
  }

  // 2. Danh mục phân cấp
  const categories = [
    [1, "Văn Học", null],
    [2, "Kinh Tế & Quản Trị", null],
    [3, "Công Nghệ Thông Tin", null],
    [4, "Kỹ Năng Sống", null],
    [5, "Thiếu Nhi", null],
    [6, "Tâm Lý - Khoa Học", null],
    [7, "Tiểu Thuyết", 1],
    [8, "Truyện Ngắn - Tản Văn", 1],
    [9, "Khởi Nghiệp - Làm Giàu", 2],
    [10, "Lập Trình Phần Mềm", 3],
    [11, "AI & Khoa Học Dữ Liệu", 3],
    [12, "Truyện Tranh - Manga", 5],
  ];
  for (const [id, name, parent] of categories) {
    await conn.query(
      "INSERT IGNORE INTO danhmuc (MaDanhMuc, TenDanhMuc, ParentID) VALUES (?, ?, ?)",
      [id, name, parent]
    );
  }

  // 3. Tác giả
  const authors = [
    [1, "Nguyễn Nhật Ánh", 1955, "Quảng Nam", null],
    [2, "Dale Carnegie", 1888, "Hoa Kỳ", 1955],
    [3, "Robert C. Martin", 1952, "Hoa Kỳ", null],
    [4, "Paulo Coelho", 1947, "Brazil", null],
    [5, "Robert Kiyosaki", 1947, "Hoa Kỳ", null],
    [6, "Tô Hoài", 1920, "Hà Nội", 2014],
    [7, "Haruki Murakami", 1949, "Nhật Bản", null],
    [8, "Yuval Noah Harari", 1976, "Israel", null],
    [9, "James Clear", 1986, "Hoa Kỳ", null],
    [10, "Daniel Kahneman", 1934, "Israel", 2024],
    [11, "Martin Fowler", 1963, "Anh", null],
    [12, "Rosie Nguyễn", 1987, "TP.HCM", null],
  ];
  for (const [id, name, birth, origin, death] of authors) {
    await conn.query(
      "INSERT IGNORE INTO tacgia (MaTG, TenTG, NamSinh, QueQuan, NamMat) VALUES (?, ?, ?, ?, ?)",
      [id, name, birth, origin, death]
    );
  }

  // 4. Nhà xuất bản
  const publishers = [
    [1, "NXB Trẻ", 1981, "161B Lý Chính Thắng, Quận 3, TP.HCM"],
    [2, "NXB Tổng Hợp TP.HCM", 1977, "62 Nguyễn Thị Minh Khai, Quận 1, TP.HCM"],
    [3, "NXB Kim Đồng", 1957, "55 Quang Trung, Hai Bà Trưng, Hà Nội"],
    [4, "NXB Nhã Nam", 2005, "59 Đỗ Quang, Cầu Giấy, Hà Nội"],
    [5, "NXB Thế Giới", 1957, "46 Trần Hưng Đạo, Hoàn Kiếm, Hà Nội"],
    [6, "NXB Lao Động", 1945, "175 Giảng Võ, Đống Đa, Hà Nội"],
    [7, "NXB Phụ Nữ Việt Nam", 1957, "39 Hàng Chuối, Hai Bà Trưng, Hà Nội"],
    [8, "NXB Văn Học", 1948, "18 Nguyễn Trường Tộ, Ba Đình, Hà Nội"],
  ];
  for (const [id, name, year, addr] of publishers) {
    await conn.query(
      "INSERT IGNORE INTO nhaxuatban (MaNXB, TenNXB, NamThanhLap, DiaChi) VALUES (?, ?, ?, ?)",
      [id, name, year, addr]
    );
  }

  // 5. Loại sách
  const types = [
    [1, "Sách Bìa Mềm"],
    [2, "Sách Bìa Cứng Cao Cấp"],
    [3, "Tái Bản Bổ Sung"],
    [4, "Ấn Bản Đặc Biệt"],
  ];
  for (const [id, name] of types) {
    await conn.query("INSERT IGNORE INTO loaisach (MaLoaiSach, TenLoaiSach) VALUES (?, ?)", [id, name]);
  }

  // 6. Sách (chỉ thêm nếu chưa có tên sách trùng)
  const books = [
    ["Cho Tôi Xin Một Vé Đi Tuổi Thơ", "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&q=80", 90000, 45, 20, 2022, 5, "Cuốn sách đưa người đọc trở về những năm tháng ấu thơ trong trẻo, hồn nhiên đầy ắp tiếng cười.", 1, 1, 1, 8],
    ["Mắt Biếc", "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=500&q=80", 110000, 30, 15, 2021, 8, "Tác phẩm xúc động của nhà văn Nguyễn Nhật Ánh về mối tình đơn phương khắc khoải của Ngạn và Hà Lan.", 1, 1, 1, 7],
    ["Đắc Nhân Tâm (Khổ Lớn)", "https://images.unsplash.com/photo-1589829085413-56de8ae18c73?w=500&q=80", 88000, 120, 25, 2023, 20, "Nghệ thuật thu phục lòng người kinh điển nhất mọi thời đại với những nguyên tắc ứng xử vàng.", 2, 2, 1, 4],
    ["Clean Code: Mã Nguồn Sạch", "https://images.unsplash.com/photo-1532012164546-f432f2e3dd48?w=500&q=80", 320000, 25, 10, 2020, 3, "Cẩm nang gối đầu giường của mọi kỹ sư phần mềm về nghệ thuật viết code sạch, dễ bảo trì.", 3, 6, 2, 10],
    ["Nhà Giả Kim (The Alchemist)", "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=500&q=80", 79000, 8, 0, 2023, 15, "Hành trình theo đuổi ước mơ và lắng nghe tiếng nói trái tim của chàng chăn cừu Santiago.", 4, 1, 1, 7],
    ["Dế Mèn Phiêu Lưu Ký (Ấn Bản Kỷ Niệm)", "https://images.unsplash.com/photo-1519682337058-a94d519337bc?w=500&q=80", 120000, 60, 15, 2023, 10, "Tác phẩm văn học thiếu nhi kinh điển của nhà văn Tô Hoài với tranh minh họa màu sống động.", 6, 3, 2, 5],
    ["Rừng Na Uy (Norwegian Wood)", "https://images.unsplash.com/photo-1476275466078-4007374efbbe?w=500&q=80", 145000, 38, 20, 2022, 14, "Tiểu thuyết nổi tiếng nhất của Haruki Murakami về tuổi trẻ, tình yêu và những mất mát.", 7, 4, 1, 7],
    ["Kafka Bên Bờ Biển", "https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=500&q=80", 168000, 24, 10, 2023, 7, "Hành trình kỳ ảo đan xen giữa hiện thực và siêu thực của cậu bé Kafka Tamura 15 tuổi.", 7, 4, 1, 7],
    ["Sapiens: Lược Sử Loài Người", "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?w=500&q=80", 229000, 52, 25, 2024, 18, "Bức tranh toàn cảnh về lịch sử tiến hóa của loài người từ thời đồ đá đến kỷ nguyên AI.", 8, 5, 3, 6],
    ["Homo Deus: Lược Sử Tương Lai", "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=500&q=80", 245000, 6, 15, 2023, 9, "Dự báo tương lai nhân loại trước làn sóng trí tuệ nhân tạo và công nghệ sinh học.", 8, 5, 2, 6],
    ["Thói Quen Nguyên Tử (Atomic Habits)", "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=500&q=80", 189000, 95, 30, 2024, 15, "Phương pháp xây dựng thói quen tốt và loại bỏ thói quen xấu chỉ bằng thay đổi 1% mỗi ngày.", 9, 5, 1, 4],
    ["Tư Duy Nhanh Và Chậm", "https://images.unsplash.com/photo-1516979187457-637abb4f9353?w=500&q=80", 235000, 42, 35, 2023, 11, "Khám phá hai hệ thống tư duy chi phối mọi quyết định trong cuộc sống và kinh doanh.", 10, 5, 3, 6],
    ["Cha Giàu Cha Nghèo (Tập 1)", "https://images.unsplash.com/photo-1592496431122-2349e0fbc666?w=500&q=80", 125000, 70, 30, 2022, 12, "Thay đổi tư duy tài chính, phân biệt tài sản và tiêu sản để tự do tài chính bền vững.", 5, 1, 1, 9],
    ["Refactoring: Cải Tiến Mã Nguồn", "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=500&q=80", 360000, 18, 10, 2022, 2, "Tài liệu kinh điển giúp lập trình viên tái cấu trúc mã nguồn sạch, tối ưu và dễ bảo trì.", 11, 1, 2, 10],
    ["Clean Architecture: Kiến Trúc Phần Mềm", "https://images.unsplash.com/photo-1516259762381-22954d7d3ad2?w=500&q=80", 340000, 14, 15, 2023, 4, "Nguyên lý thiết kế kiến trúc hệ thống phần mềm bền vững từ chuyên gia Robert C. Martin.", 3, 6, 2, 10],
    ["Nhập Môn Machine Learning & Python", "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=500&q=80", 275000, 4, 20, 2024, 1, "Hướng dẫn từng bước xây dựng mô hình học máy, xử lý dữ liệu và triển khai với Python.", 11, 1, 1, 11],
    ["Tuổi Trẻ Đáng Giá Bao Nhiêu", "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=500&q=80", 95000, 65, 20, 2023, 16, "Cuốn sách truyền cảm hứng học tập, trải nghiệm và khám phá bản thân cho người trẻ Việt.", 12, 4, 1, 4],
    ["Quẳng Gánh Lo Đi Và Vui Sống", "https://images.unsplash.com/photo-1491841550275-ad7854e35ca6?w=500&q=80", 98000, 48, 15, 2023, 12, "Bí quyết vượt qua căng thẳng, lo âu để sống an yên và tích cực hơn mỗi ngày.", 2, 2, 1, 4],
    ["Doraemon Tập 1 - Tuyển Tập Truyện Ngắn", "https://images.unsplash.com/photo-1618519764620-7403abdbdfe9?w=500&q=80", 25000, 150, 0, 2024, 30, "Chú mèo máy đến từ tương lai cùng Nobita với những bảo bối thần kỳ đầy tiếng cười.", 6, 3, 1, 12],
    ["Tôi Thấy Hoa Vàng Trên Cỏ Xanh", "https://images.unsplash.com/photo-1474932430478-367dbb6832c1?w=500&q=80", 115000, 33, 10, 2022, 9, "Những trang viết trong veo về tình anh em, tuổi thơ nghèo mà ấm áp ở miền quê.", 1, 1, 4, 8],
    ["Khởi Nghiệp Tinh Gọn (The Lean Startup)", "https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=500&q=80", 155000, 0, 10, 2022, 8, "Phương pháp xây dựng doanh nghiệp khởi nghiệp hiệu quả, thử nghiệm nhanh và giảm rủi ro.", 5, 1, 1, 9],
    ["Cô Gái Đến Từ Hôm Qua", "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=500&q=80", 96000, 7, 15, 2023, 10, "Câu chuyện tình học trò ngọt ngào, bất ngờ và đầy hoài niệm của Nguyễn Nhật Ánh.", 1, 1, 1, 7],
    ["Nghệ Thuật Sống Tối Giản", "https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?w=500&q=80", 89000, 36, 15, 2023, 5, "Sống nhẹ nhàng hơn, tập trung vào giá trị cốt lõi và tìm thấy hạnh phúc từ sự giản đơn.", 12, 7, 1, 4],
    ["Tuyển Tập Truyện Ngắn Nam Cao", "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=500&q=80", 78000, 29, 10, 2021, 7, "Tập hợp các tác phẩm hiện thực xuất sắc nhất: Chí Phèo, Lão Hạc, Đời Thừa.", 6, 8, 1, 8],
  ];

  for (const b of books) {
    const [tenSach, anhBia, giaBan, ton, giam, namXB, taiBan, moTa, maTG, maNXB, maLoai, maDM] = b;
    const [exists] = await conn.query("SELECT MaSach FROM sach WHERE TenSach = ?", [tenSach]);
    if (exists.length === 0) {
      const isSale = giam > 0 ? 1 : 0;
      const giaSale = giam > 0 ? Math.round((giaBan * (100 - giam)) / 100) : null;
      await conn.query(
        `INSERT INTO sach (TenSach, AnhBia, GiaBan, SoLuongTon, PhanTramGiamGia, GiaSale, IsSale, NamXuatBan, LanTaiBan, MoTa, MaTG, MaNXB, MaLoaiSach, MaDanhMuc)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [tenSach, anhBia, giaBan, ton, giam, giaSale, isSale, namXB, taiBan, moTa, maTG, maNXB, maLoai, maDM]
      );
    }
  }

  // 7. Đơn hàng mẫu 7 ngày gần nhất
  if (orderCountRow.cnt < 5) {
    const [allKH] = await conn.query("SELECT MaKH, DiaChi FROM khachhang ORDER BY MaKH ASC");
    const [allBooks] = await conn.query("SELECT MaSach, GiaBan, GiaSale, IsSale FROM sach ORDER BY MaSach ASC");

    if (allKH.length > 0 && allBooks.length >= 10) {
      const orderTemplates = [
        { daysAgo: 6, status: "Đã giao", items: [[0, 2], [2, 1]], note: "Giao giờ hành chính" },
        { daysAgo: 6, status: "Đã giao", items: [[3, 1]], note: "Kiểm tra kỹ sách trước khi nhận" },
        { daysAgo: 5, status: "Đã giao", items: [[8, 1], [10, 2]], note: "Bọc chống sốc giúp mình" },
        { daysAgo: 5, status: "Đã giao", items: [[6, 1], [1, 1]], note: null },
        { daysAgo: 4, status: "Đã giao", items: [[11, 1], [12, 2]], note: "Gọi trước khi giao" },
        { daysAgo: 4, status: "Đã hủy", items: [[5, 1]], note: "Khách đổi ý chọn bản bìa cứng" },
        { daysAgo: 3, status: "Đã giao", items: [[13, 1], [14, 1]], note: null },
        { daysAgo: 3, status: "Đã giao", items: [[16, 2], [18, 4]], note: "Giao nhanh cuối tuần" },
        { daysAgo: 2, status: "Đã giao", items: [[7, 2], [9, 1]], note: "Đóng gói cẩn thận" },
        { daysAgo: 2, status: "Đã giao", items: [[17, 1], [19, 1]], note: null },
        { daysAgo: 1, status: "Đã giao", items: [[4, 2], [10, 1]], note: "Giao sau 17h" },
        { daysAgo: 1, status: "Đang giao", items: [[3, 1], [15, 1]], note: "Shipper đang trên đường" },
        { daysAgo: 1, status: "Đang giao", items: [[8, 1]], note: null },
        { daysAgo: 0, status: "Đã giao", items: [[0, 1], [1, 1], [11, 1]], note: "Giao hỏa tốc nội thành" },
        { daysAgo: 0, status: "Đang xử lý", items: [[12, 2], [16, 1]], note: "Đang đóng gói tại kho" },
        { daysAgo: 0, status: "ChoDuyet", items: [[13, 1], [2, 2]], note: "Nhờ shop xuất hóa đơn đỏ" },
        { daysAgo: 0, status: "ChoDuyet", items: [[6, 1], [18, 3]], note: null },
        { daysAgo: 0, status: "ChoDuyet", items: [[9, 1]], note: "Giao trong sáng mai" },
      ];

      for (let i = 0; i < orderTemplates.length; i++) {
        const tpl = orderTemplates[i];
        const kh = allKH[i % allKH.length];
        const phiShip = 30000;
        let tongHang = 0;
        const details = [];

        for (const [bookIdx, qty] of tpl.items) {
          const book = allBooks[bookIdx % allBooks.length];
          const donGia = book.IsSale && book.GiaSale ? Number(book.GiaSale) : Number(book.GiaBan);
          tongHang += donGia * qty;
          details.push({ MaSach: book.MaSach, SoLuong: qty, DonGia: donGia });
        }

        const ngayDat = new Date(Date.now() - tpl.daysAgo * 86400000);
        ngayDat.setHours(9 + (i % 10), (i * 13) % 60, 0, 0);

        const [orderRes] = await conn.query(
          `INSERT INTO donhang (MaKH, NgayDat, TongTien, PhiVanChuyen, DiaChiGiaoHang, GhiChuGiaoHang, TrangThai)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [kh.MaKH, ngayDat, tongHang + phiShip, phiShip, kh.DiaChi || "Hà Nội", tpl.note, tpl.status]
        );

        for (const d of details) {
          await conn.query(
            "INSERT INTO chitietdonhang (MaDH, MaSach, SoLuong, DonGia) VALUES (?, ?, ?, ?)",
            [orderRes.insertId, d.MaSach, d.SoLuong, d.DonGia]
          );
        }
      }
    }
  }

  // 8. Bình luận đánh giá mẫu
  const [[commentCountRow]] = await conn.query("SELECT COUNT(*) AS cnt FROM binhluan");
  if (commentCountRow.cnt < 5) {
    const [allKH] = await conn.query("SELECT MaKH FROM khachhang ORDER BY MaKH ASC");
    const [allBooks] = await conn.query("SELECT MaSach FROM sach ORDER BY MaSach ASC");

    if (allKH.length > 0 && allBooks.length >= 10) {
      const comments = [
        [0, "approved", 5, "Sách rất hay và cảm động, đọc xong như được trở về tuổi thơ!"],
        [0, "approved", 2, "Bìa sách đẹp, giấy mịn, giao hàng cực nhanh trong ngày."],
        [1, "approved", 4, "Mắt Biếc đọc đi đọc lại vẫn thấy day dứt, đóng gói rất cẩn thận."],
        [2, "approved", 3, "Cuốn sách ai cũng nên đọc ít nhất một lần trong đời!"],
        [3, "approved", 1, "Clean Code bản dịch rõ ràng, ví dụ rất thực tế cho sinh viên IT."],
        [5, "approved", 3, "Bản kỷ niệm Dế Mèn tranh màu rất đẹp, bé nhà mình thích mê."],
        [6, "approved", 2, "Bản dịch của Nhã Nam rất mượt, đọc cuốn hút từ trang đầu tiên."],
        [8, "approved", 1, "Sapiens mở mang rất nhiều kiến thức về lịch sử loài người. Rất đáng tiền!"],
        [10, "approved", 1, "Atomic Habits thực sự giúp mình duy trì thói quen đọc sách mỗi tối."],
        [3, "pending", 0, "Mình mới nhận sách hôm nay, đóng gói 2 lớp chống sốc rất kỹ."],
        [7, "pending", 0, "Sách nguyên seal, giao hàng đúng hẹn, rất hài lòng."],
        [11, "pending", 0, "Nội dung sâu sắc, cần đọc chậm để nghiền ngẫm từng chương."],
        [18, "pending", 0, "Truyện Doraemon in sắc nét, giá rẻ hơn ngoài nhà sách."],
        [4, "rejected", 2, "Quảng cáo bán sim số đẹp giá rẻ liên hệ ngay..."],
        [2, "rejected", 1, "Bình luận spam không liên quan tới sản phẩm."],
      ];

      for (let i = 0; i < comments.length; i++) {
        const [bookIdx, status, daysAgo, text] = comments[i];
        const kh = allKH[i % allKH.length];
        const book = allBooks[bookIdx % allBooks.length];
        const ngayBL = new Date(Date.now() - daysAgo * 86400000);
        await conn.query(
          "INSERT INTO binhluan (MaKH, MaSach, NoiDung, NgayBinhLuan, TrangThai) VALUES (?, ?, ?, ?, ?)",
          [kh.MaKH, book.MaSach, text, ngayBL, status]
        );
      }
    }
  }

  console.log("[Seed] ✅ Hoàn tất nạp dữ liệu giả phong phú!");
}
