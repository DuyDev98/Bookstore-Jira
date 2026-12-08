/* ==========================================================================
   0. TỰ ĐỘNG NHÚNG TOASTIFY & LÀM ĐẸP THÔNG BÁO (Auto-Inject)
   ========================================================================== */
(function setupToastifyUser() {
    // 1. Tự động chèn CSS Toastify nếu chưa có
    if (!document.querySelector('link[href*="toastify"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://cdn.jsdelivr.net/npm/toastify-js/src/toastify.min.css";
        document.head.appendChild(link);
    }

    // 2. Tự động chèn JS Toastify nếu chưa có
    if (!document.querySelector('script[src*="toastify"]')) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/toastify-js";
        script.onload = () => {
            overrideUserAlert(); // Kích hoạt ghi đè alert sau khi thư viện tải xong
        };
        document.head.appendChild(script);
    }
})();

function overrideUserAlert() {
    // Giữ lại alert gốc (đề phòng)
    const originalAlert = window.alert;

    // Định nghĩa lại hàm alert
    window.alert = function (message) {
        if (!window.Toastify) {
            // Nếu mạng chậm, thư viện chưa tải xong thì dùng tạm alert cũ
            originalAlert(message);
            return;
        }

        const msgStr = String(message).toLowerCase();
        // Tự động đoán màu dựa vào nội dung tin nhắn
        const isError = msgStr.includes("lỗi") || msgStr.includes("error") ||
            msgStr.includes("thất bại") || msgStr.includes("không thể") ||
            msgStr.includes("vui lòng");

        const bgColors = isError
            ? "linear-gradient(to right, #ff5f6d, #ffc371)" // Đỏ cam (Lỗi)
            : "linear-gradient(to right, #00b09b, #96c93d)"; // Xanh lá (Thành công)

        Toastify({
            text: message,
            duration: 3000,
            close: true,
            gravity: "top",
            position: "right",
            stopOnFocus: true,
            style: {
                background: bgColors,
                borderRadius: "8px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                zIndex: 999999 // Đảm bảo nổi lên trên cùng (trên cả Modal)
            }
        }).showToast();

        console.log(`[Web Alert]: ${message}`);
    };
}
/* ==========================================================================
   1. CẤU HÌNH & TIỆN ÍCH CHUNG
   ========================================================================== */
const API_BASE_URL = "/api";

// Lấy thông tin User
const CURRENT_USER_ID = localStorage.getItem("MaKH");
let CURRENT_USER_INFO = null;
try {
    const userStr = localStorage.getItem("user");
    if (userStr && userStr !== "undefined") CURRENT_USER_INFO = JSON.parse(userStr);
} catch (e) { }

const formatCurrency = (amount) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

// Hàm lấy Header chứa Token
function getAuthHeaders() {
    const token = localStorage.getItem("token");
    return {
        "Content-Type": "application/json",
        "Authorization": token || ""
    };
}

// Hàm kiểm tra lỗi Token hết hạn
function checkAuthError(res) {
    if (res.status === 401 || res.status === 403) {
        alert("Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại!");
        if (typeof window.logoutUser === 'function') window.logoutUser();
        return true;
    }
    return false;
}

/* ==========================================================================
   2. CÁC HÀM XỬ LÝ SÁCH & GIAO DIỆN
   ========================================================================== */
function getRootPrefix() {
    const path = window.location.pathname;
    const slashCount = (path.match(/\//g) || []).length;
    if (slashCount <= 1) return "";
    if (slashCount === 2) return "../";
    return "../../";
}

// Hàm cập nhật số lượng ở trang chi tiết (+/-)
function updateQuantity(change) {
    const input = document.getElementById("quantity-input");
    if (input) {
        let newVal = parseInt(input.value) + change;
        if (newVal >= 1) input.value = newVal;
    }
}

async function loadComponent(id, file) {
    const el = document.getElementById(id);
    if (!el) return;
    const root = getRootPrefix();

    try {
        const res = await fetch(root + "components/" + file);
        if (!res.ok) throw new Error();
        el.innerHTML = await res.text();

        // Fix ảnh
        el.querySelectorAll("img").forEach(img => {
            const src = img.getAttribute("src");
            if (src && !src.startsWith("http") && !src.startsWith("data:") && !src.startsWith("../")) {
                img.src = root + (src.startsWith("/") ? src.substring(1) : src);
            }
        });

        // Fix link
        el.querySelectorAll("a").forEach(a => {
            let href = a.getAttribute("href");
            if (!href || href.startsWith("http") || href.startsWith("#") || href.startsWith("javascript")) return;
            if (href === "index.html" || href === "/index.html") a.href = root + "index.html";
            else if (href.startsWith("pages/")) a.href = root + href;
        });

        // LOGIC HEADER: HIỂN THỊ TÊN VÀ NÚT ĐĂNG XUẤT RÕ RÀNG
        if (file.includes("header")) {
            const tr = el.querySelector(".top-right");
            if (tr) {
                if (CURRENT_USER_INFO) {
                    const displayName = CURRENT_USER_INFO.hoTen || CURRENT_USER_INFO.username;
                    const avatarHtml = CURRENT_USER_INFO.photoUrl
                        ? `<img src="${CURRENT_USER_INFO.photoUrl}" alt="Avatar" class="rounded-circle me-1 border border-light" style="width: 22px; height: 22px; object-fit: cover;">`
                        : `<i class="bi bi-person-circle"></i>`;

                    tr.innerHTML = `
                    <div class="d-flex align-items-center">
                       <a href="${root}pages/profile.html" class="text-white fw-bold me-2 text-decoration-none d-flex align-items-center" title="Xem thông tin tài khoản">
                         ${avatarHtml} <span class="ms-1">Xin chào, ${displayName}</span>
                       </a>
                        <span class="text-white mx-2">|</span>
                        <a href="${root}pages/profile.html#orders" class="text-white text-decoration-none me-2" title="Xem lịch sử đơn hàng">
                          <i class="bi bi-box-seam"></i> Đơn hàng
                        </a>
                        <span class="text-white mx-2">|</span>
                        <a href="#" onclick="logoutUser()" class="text-white text-decoration-none fw-bold" style="background: rgba(255,255,255,0.2); padding: 2px 8px; border-radius: 4px;">
                            Đăng xuất <i class="bi bi-box-arrow-right"></i>
                        </a>
                    </div>
                `;
                } else {
                    const loginBtn = tr.querySelector(".login-btn-login");
                    const registerBtn = tr.querySelector(".login-btn-register");
                    if (loginBtn) loginBtn.onclick = () => window.location.href = root + "components/login.html";
                    if (registerBtn) registerBtn.onclick = () => window.location.href = root + "components/register.html";
                }
            }
            updateCartBadge();
            const sBtn = el.querySelector("#search-btn"), sInp = el.querySelector("#search-input");
            if (sBtn && sInp) {
                const doS = () => { if (sInp.value.trim()) window.location.href = root + `pages/search.html?q=${encodeURIComponent(sInp.value.trim())}`; };
                sBtn.onclick = doS; sInp.onkeypress = e => { if (e.key === "Enter") doS(); };
            }
        }
    } catch (e) { }
}

function renderBooks(container, books) {
    container.innerHTML = "";
    if (!books || !books.length) {
        container.innerHTML = `<p class="text-center py-5 text-muted w-100">Không tìm thấy sách.</p>`;
        return;
    }

    const root = getRootPrefix();
    const detailUrl = root + "pages/detail-book.html";
    const isSlider = container.classList.contains("book-slider-container");

    let html = "";
    books.forEach(b => {
        let img = (b.AnhBia && b.AnhBia !== 'null') ? b.AnhBia : "https://placehold.co/200x300";
        if (!img.startsWith("http")) img = root + img;

        const wrapperClass = isSlider ? "book-slider-item" : "col-6 col-md-3 mb-4";

        // --- SỬA LOGIC HIỂN THỊ GIÁ TẠI ĐÂY ---
        const isSale = b.PhanTramGiamGia > 0;
        const badgeHTML = isSale ? `<span class="badge bg-danger position-absolute top-0 start-0 m-2">-${b.PhanTramGiamGia}%</span>` : '';

        // Nếu có sale: Hiện GiaSale màu đỏ, GiaBan gạch ngang. Nếu không: Hiện GiaBan bình thường.
        const priceHTML = isSale ?
            `<div class="d-flex align-items-center justify-content-between mb-2">
                <span class="text-danger fw-bold">${formatCurrency(b.GiaSale)}</span>
                <small class="text-decoration-line-through text-muted" style="font-size:11px">${formatCurrency(b.GiaBan)}</small>
            </div>` :
            `<div class="mb-2"><span class="text-danger fw-bold">${formatCurrency(b.GiaBan)}</span></div>`;

        html += `
        <div class="${wrapperClass}">
            <div class="card h-100 shadow-sm border-0 position-relative">
                ${badgeHTML}
                <div class="p-3 text-center">
                    <a href="${detailUrl}?id=${b.MaSach}">
                        <img src="${img}" class="card-img-top" style="height:200px; object-fit:contain;">
                    </a>
                </div>
                <div class="card-body d-flex flex-column">
                    <h6 class="text-truncate mb-2">
                        <a href="${detailUrl}?id=${b.MaSach}" class="text-dark fw-bold text-decoration-none" title="${b.TenSach}">${b.TenSach}</a>
                    </h6>
                    <div class="mt-auto">
                        ${priceHTML}
                        <button class="btn btn-outline-danger w-100 btn-sm" onclick="addToCart(${b.MaSach})">
                            <i class="bi bi-cart-plus"></i> Thêm
                        </button>
                    </div>
                </div>
            </div>
        </div>`;
    });
    container.innerHTML = html;
}
/* ==========================================================================
   3. GIỎ HÀNG
   ========================================================================== */
async function updateCartBadge() {
    const badge = document.getElementById("cart-badge");
    if (!badge || !localStorage.getItem("token")) return;
    try {
        const res = await fetch(`${API_BASE_URL}/cart/${CURRENT_USER_ID}`, { headers: getAuthHeaders() });
        if (!checkAuthError(res)) {
            const d = await res.json();
            badge.style.display = (d.status === "OK" && d.data.length > 0) ? "block" : "none";
        }
    } catch (e) { }
}

window.addToCart = async function (id, qty = 1) {
    const userId = localStorage.getItem("MaKH");
    if (!userId || userId === "undefined" || userId === "null") {
        if (confirm("Bạn cần đăng nhập để mua hàng. Đến trang đăng nhập ngay?")) {
            window.location.href = getRootPrefix() + "components/login.html";
        }
        return;
    }
    if (!id) {
        const urlParams = new URLSearchParams(window.location.search);
        id = urlParams.get("id");
    }
    const qtyInput = document.getElementById("quantity-input");
    if (qtyInput) qty = parseInt(qtyInput.value) || 1;
    if (!id) { alert("Lỗi: Không tìm thấy mã sách!"); return; }

    try {
        const res = await fetch(`${API_BASE_URL}/cart/add`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ MaKH: userId, MaSach: id, SoLuong: qty })
        });
        const data = await res.json();
        if (res.ok && data.status === "OK") {
            alert("✅ Đã thêm vào giỏ!");
            if (typeof updateCartBadge === 'function') updateCartBadge();
        } else {
            alert("❌ Lỗi từ Server: " + (data.message || "Không thể thêm"));
        }
    } catch (err) { console.error(err); alert("Lỗi kết nối Server!"); }
}

async function loadCartPage() {
    const tbody = document.getElementById("cart-body");
    if (!tbody) return;
    if (!localStorage.getItem("token")) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5">Vui lòng đăng nhập</td></tr>`;
        return;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/cart/${CURRENT_USER_ID}`, { headers: getAuthHeaders() });
        if (checkAuthError(res)) return;

        const d = await res.json();
        if (d.status !== "OK" || !d.data.length) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-5">Giỏ hàng trống</td></tr>`;
            if (document.getElementById("cart-total-price")) document.getElementById("cart-total-price").innerText = "0 đ";
            return;
        }

        const root = getRootPrefix();
        let html = "";
        d.data.forEach(i => {
            let img = (i.AnhBia && i.AnhBia !== 'null') ? i.AnhBia : "https://placehold.co/100";
            if (!img.startsWith("http")) img = root + img;
            html += `<tr class="border-bottom"><td class="ps-4 text-start"><div class="d-flex align-items-center"><img src="${img}" style="width:60px;height:80px;object-fit:cover" class="me-3 border"><h6>${i.TenSach}</h6></div></td><td>${formatCurrency(i.GiaBan)}</td><td><div class="input-group input-group-sm m-auto" style="width:100px"><button class="btn btn-outline-secondary" onclick="changeQty(${i.MaSach}, ${i.SoLuong - 1})">-</button><input class="form-control text-center bg-white" value="${i.SoLuong}" readonly><button class="btn btn-outline-secondary" onclick="changeQty(${i.MaSach}, ${i.SoLuong + 1})">+</button></div></td><td class="text-danger fw-bold">${formatCurrency(i.ThanhTien)}</td><td><button class="btn text-danger" onclick="removeItem(${i.MaSach})"><i class="bi bi-trash3-fill"></i></button></td></tr>`;
        });
        tbody.innerHTML = html;
        if (document.getElementById("cart-total-price")) document.getElementById("cart-total-price").innerText = formatCurrency(d.tongTien || 0);
        if (document.getElementById("cart-count-item")) document.getElementById("cart-count-item").innerText = d.data.length;
    } catch (e) { }
}

window.changeQty = async function (id, q) {
    if (q < 1) { if (confirm("Xóa?")) removeItem(id); return; }
    await fetch(`${API_BASE_URL}/cart/update`, { method: "POST", headers: getAuthHeaders(), body: JSON.stringify({ MaSach: id, SoLuong: q }) });
    loadCartPage();
}
window.removeItem = async function (id) {
    if (!confirm("Xóa?")) return;
    await fetch(`${API_BASE_URL}/cart/remove`, { method: "POST", headers: getAuthHeaders(), body: JSON.stringify({ MaSach: id }) });
    loadCartPage(); updateCartBadge();
}

/* ==========================================================================
   4. LOAD SÁCH THEO DANH MỤC
   ========================================================================== */
const CATEGORY_MAP = {
    // --- Các loại cũ (1-22) ---
    "hot-sale": -1,             // Giả định -1 là lấy sách đang Sale
    "ngoai-thuong": 3,
    "marketing-ban-hang": 4,
    "tai-chinh-tien-te": 5,
    "quan-tri-lanh-dao": 6,
    "khoa-hoc-xa-hoi": 7,
    "am-nhac-my-thuat": 8,
    "truyen-tranh": 9,
    "phe-binh-van-hoc": 10,
    "phong-su-ky-su": 11,
    "tho-ca": 12,
    "tieu-thuyet": 13,
    "bi-quyet-lam-dep": 14,
    "gia-dinh-hanh-phuc": 15,
    // Gom nhóm
    "nha-o-vat-nuoi": 16,

    "hoc-lam-nguoi": 17,

    "danh-nhan": 18,

    "tam-ly-ky-nang-song": 19,
    "pt-ban-than": 19,

    "sach-giao-khoa": 20,

    "giao-trinh-dai-hoc": 21,
    "sgk-giao-trinh": 21,

    "sach-ngoai-ngu": 22,

    "tin-hoc": 24
};

const BOOKS_PER_PAGE = 8;
window._categoryBookLists = window._categoryBookLists || {};

function renderPaginatedBooks(container, fullList, page = 1) {
    const containerId = container.id || "product-list";
    window._categoryBookLists[containerId] = fullList;

    const totalItems = fullList.length;
    const totalPages = Math.ceil(totalItems / BOOKS_PER_PAGE) || 1;
    const currentPage = Math.max(1, Math.min(page, totalPages));

    const startIndex = (currentPage - 1) * BOOKS_PER_PAGE;
    const pageItems = fullList.slice(startIndex, startIndex + BOOKS_PER_PAGE);

    // 1. Render sách của trang hiện tại
    renderBooks(container, pageItems);

    // 2. Tìm hoặc tạo container phân trang ngay dưới container sách
    let nav = container.parentNode.querySelector(`.pagination-nav[data-for="${containerId}"]`);
    if (!nav) {
        nav = document.createElement("nav");
        nav.className = "pagination-nav d-flex justify-content-center mt-4 w-100";
        nav.setAttribute("data-for", containerId);
        nav.setAttribute("aria-label", "Phân trang danh mục");
        container.parentNode.insertBefore(nav, container.nextSibling);
    }

    // Nếu không có sách hoặc chỉ có 1 trang
    if (totalItems <= BOOKS_PER_PAGE) {
        nav.innerHTML = "";
        return;
    }

    let paginationHTML = `<ul class="pagination pagination-md mb-2">`;

    // Nút Trang trước
    const prevDisabled = currentPage === 1 ? "disabled" : "";
    paginationHTML += `
        <li class="page-item ${prevDisabled}">
            <a class="page-link" href="javascript:void(0)" onclick="goToCategoryPage('${containerId}', ${currentPage - 1})" aria-label="Trang trước">
                &laquo; Trang trước
            </a>
        </li>`;

    // Các nút số trang rút gọn với dấu ... chuẩn UX/UI
    const pages = typeof getPaginationRange === "function"
        ? getPaginationRange(currentPage, totalPages)
        : (function (c, t) {
            if (t <= 7) return Array.from({ length: t }, (_, i) => i + 1);
            if (c <= 4) return [1, 2, 3, 4, 5, '...', t];
            if (c >= t - 3) return [1, '...', t - 4, t - 3, t - 2, t - 1, t];
            return [1, '...', c - 1, c, c + 1, '...', t];
        })(currentPage, totalPages);

    pages.forEach(p => {
        if (p === '...') {
            paginationHTML += `
                <li class="page-item disabled">
                    <span class="page-link" style="user-select:none; border:none; background:transparent;">&hellip;</span>
                </li>`;
        } else {
            const activeClass = p === currentPage ? "active" : "";
            paginationHTML += `
                <li class="page-item ${activeClass}">
                    <a class="page-link" href="javascript:void(0)" onclick="goToCategoryPage('${containerId}', ${p})">
                        ${p}
                    </a>
                </li>`;
        }
    });

    // Nút Trang sau
    const nextDisabled = currentPage === totalPages ? "disabled" : "";
    paginationHTML += `
        <li class="page-item ${nextDisabled}">
            <a class="page-link" href="javascript:void(0)" onclick="goToCategoryPage('${containerId}', ${currentPage + 1})" aria-label="Trang sau">
                Trang sau &raquo;
            </a>
        </li>`;

    paginationHTML += `</ul>`;
    paginationHTML += `<div class="text-muted small mt-1">Trang <strong>${currentPage}</strong> / <strong>${totalPages}</strong> &bull; Tổng cộng <strong>${totalItems}</strong> cuốn sách</div>`;
    nav.innerHTML = paginationHTML;
}

window.goToCategoryPage = function (containerId, page) {
    const container = document.getElementById(containerId);
    if (!container || !window._categoryBookLists[containerId]) return;
    renderPaginatedBooks(container, window._categoryBookLists[containerId], page);
    container.scrollIntoView({ behavior: "smooth", block: "start" });
};

function initSidebarFilters(fullList, container) {
    const filterBtn = document.querySelector(".btn-filter-green, .filter-box button");
    if (!filterBtn || filterBtn.dataset.filterBound) return;
    filterBtn.dataset.filterBound = "true";

    filterBtn.addEventListener("click", () => {
        let filtered = [...fullList];
        const p1 = document.getElementById("price1"); // 50.000đ - 99.000đ
        const p2 = document.getElementById("price2"); // 100.000đ - 150.000đ
        const p3 = document.getElementById("price3"); // Trên 150.000đ
        const promo = document.getElementById("promo"); // Sách khuyến mãi

        if (p1 && p1.checked) {
            filtered = filtered.filter(b => {
                const price = b.PhanTramGiamGia > 0 ? (Number(b.GiaSale) || Number(b.GiaBan)) : Number(b.GiaBan);
                return price >= 50000 && price <= 99000;
            });
        } else if (p2 && p2.checked) {
            filtered = filtered.filter(b => {
                const price = b.PhanTramGiamGia > 0 ? (Number(b.GiaSale) || Number(b.GiaBan)) : Number(b.GiaBan);
                return price >= 100000 && price <= 150000;
            });
        } else if (p3 && p3.checked) {
            filtered = filtered.filter(b => {
                const price = b.PhanTramGiamGia > 0 ? (Number(b.GiaSale) || Number(b.GiaBan)) : Number(b.GiaBan);
                return price > 150000;
            });
        }

        if (promo && promo.checked) {
            filtered = filtered.filter(b => b.PhanTramGiamGia > 0);
        }

        renderPaginatedBooks(container, filtered, 1);
    });
}

async function loadBooksForPage() {
    const containers = document.querySelectorAll("[data-api-category]");
    if (containers.length === 0) return;

    try {
        const res = await fetch(`${API_BASE_URL}/sach`);
        const data = await res.json();
        const allBooks = Array.isArray(data) ? data : (data.data || []);

        containers.forEach(container => {
            const slug = container.getAttribute("data-api-category");
            let list = [];

            if (slug === "search") {
                const k = (new URLSearchParams(window.location.search).get("q") || "").toLowerCase();
                list = k ? allBooks.filter(b => b.TenSach.toLowerCase().includes(k)) : [];
            }
            // LỌC SÁCH GIẢM GIÁ DỰA TRÊN PHẦN TRĂM > 0
            else if (slug === "flash-sale") {
                list = allBooks.filter(b => b.PhanTramGiamGia > 0).sort((a, b) => b.PhanTramGiamGia - a.PhanTramGiamGia);
            }
            else if (slug === "hot-sale") { list = allBooks.slice(-10).reverse(); }
            else if (slug === "recommended") { list = [...allBooks].sort(() => 0.5 - Math.random()).slice(0, 10); }
            else if (slug === "best-seller") { list = [...allBooks].sort(() => 0.5 - Math.random()).slice(0, 10); }
            else if (CATEGORY_MAP[slug]) { list = allBooks.filter(b => b.MaLoaiSach == CATEGORY_MAP[slug]); }

            if (container.classList.contains("book-slider-container")) {
                renderBooks(container, list);
            } else {
                renderPaginatedBooks(container, list, 1);
                initSidebarFilters(list, container);
            }
        });
    } catch (e) { console.error("Lỗi tải sách:", e); }
}
// Hàm xử lý khi bấm nút mũi tên
function scrollSlider(id, amount) {
    const container = document.getElementById(id);
    if (container) {
        container.scrollLeft += amount;
    }
}
/* ==========================================================================
   [NEW] HÀM LOAD SẢN PHẨM TƯƠNG TỰ
   ========================================================================== */
async function loadSimilarBooks(currentBook) {
    const container = document.getElementById("similar-books-list");
    if (!container) return; // Không tìm thấy chỗ chứa thì thoát

    try {
        // Gọi lại API lấy tất cả sách (hoặc dùng biến toàn cục nếu đã lưu)
        const res = await fetch(`${API_BASE_URL}/sach`);
        const data = await res.json();
        const allBooks = Array.isArray(data) ? data : (data.data || []);

        // LOGIC LỌC:
        // 1. Cùng mã loại sách (MaLoaiSach)
        // 2. Không trùng với cuốn đang xem (MaSach)
        const similarBooks = allBooks.filter(b =>
            b.MaLoaiSach == currentBook.MaLoaiSach &&
            b.MaSach != currentBook.MaSach
        );

        // Lấy ngẫu nhiên 5 cuốn hoặc 5 cuốn đầu tiên
        const limitList = similarBooks
            .sort(() => 0.5 - Math.random()) // Xáo trộn ngẫu nhiên
            .slice(0, 5); // Lấy 5 cuốn

        // Render ra HTML
        if (limitList.length === 0) {
            container.innerHTML = '<p class="text-center small text-muted">Chưa có sản phẩm tương tự.</p>';
            return;
        }

        const root = getRootPrefix(); // Hàm có sẵn trong script.js
        let html = "";



        limitList.forEach(b => {
            let img = (b.AnhBia && b.AnhBia !== 'null') ? b.AnhBia : "https://placehold.co/100x150";
            if (!img.startsWith("http")) img = root + img;
            const currentPrice = (b.PhanTramGiamGia > 0) ? b.GiaSale : b.GiaBan;
            html += `
            <div class="d-flex mb-3 align-items-center border-bottom pb-2">
                <a href="detail-book.html?id=${b.MaSach}">
                    <img src="${img}" class="rounded border me-2" alt="${b.TenSach}" style="width: 50px; height: 70px; object-fit: cover;">
                </a>
                <div>
                    <a href="detail-book.html?id=${b.MaSach}" class="text-decoration-none text-dark small fw-bold d-block text-truncate" style="max-width: 130px;" title="${b.TenSach}">
                        ${b.TenSach}
                    </a>
                    <span class="text-danger fw-bold small">${formatCurrency(currentPrice)}</span>
                </div>
            </div>`;
        });

        container.innerHTML = html;

    } catch (e) {
        console.error("Lỗi load sách tương tự:", e);
        container.innerHTML = '<p class="text-center small text-danger">Lỗi tải dữ liệu.</p>';
    }
}
/* ==========================================================================
   5. ✅ HÀM LOAD CHI TIẾT SÁCH - HIỂN THỊ ĐẦY ĐỦ
   ========================================================================== */
async function loadBookDetail() {
    if (!document.getElementById("book-title")) return;

    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) return alert("Không tìm thấy mã sách!");

    const root = getRootPrefix();

    try {
        const res = await fetch(`${API_BASE_URL}/sach/${id}`);
        if (!res.ok) throw new Error("Không tìm thấy sách");

        const book = await res.json();

        loadSimilarBooks(book);

        console.log("📚 Chi tiết sách:", book);

        // ========== 1. HIỂN THỊ ẢNH BÌA ==========
        const imgEl = document.getElementById("main-image");
        if (imgEl) {
            let imgPath = (book.AnhBia && book.AnhBia !== 'null') ? book.AnhBia : "https://placehold.co/400x600?text=No+Image";
            if (!imgPath.startsWith("http")) imgPath = root + imgPath;
            imgEl.src = imgPath;
        }

        // ========== 2. TÊN SÁCH & GIÁ ==========
        document.title = book.TenSach || "Chi tiết sách";

        const titleEl = document.getElementById("book-title");
        if (titleEl) titleEl.innerText = book.TenSach || "---";

        const breadcrumbEl = document.getElementById("breadcrumb-title");
        if (breadcrumbEl) breadcrumbEl.innerText = book.TenSach || "Sách";

        const priceEl = document.getElementById("price-final");
        if (priceEl) {
            // Nếu có giảm giá thì hiện GiaSale, không thì hiện GiaBan
            const displayPrice = (book.PhanTramGiamGia > 0) ? book.GiaSale : book.GiaBan;
            priceEl.innerText = formatCurrency(displayPrice || 0);
        }

        // ========== 3. MÃ SÁCH ==========
        const skuEl = document.getElementById("book-sku");
        if (skuEl) skuEl.innerText = book.MaSach || "---";

        // ========== 4. TÁC GIẢ ==========
        const authorEl = document.getElementById("book-author");
        if (authorEl) authorEl.innerText = book.TenTG || "Đang cập nhật";

        // ========== 5. NHÀ XUẤT BẢN ==========
        const publisherEl = document.getElementById("book-publisher");
        if (publisherEl) publisherEl.innerText = book.TenNXB || "Đang cập nhật";

        // ========== 6. GIỚI THIỆU NỘI DUNG (MÔ TẢ) ==========
        const descEl = document.getElementById("book-description");
        if (descEl) {
            descEl.innerHTML = book.MoTa ? book.MoTa.replace(/\n/g, "<br>") : "Đang cập nhật nội dung...";
        }

        // ========== 7. THÔNG TIN CHI TIẾT (BẢNG) ==========
        const specsEl = document.getElementById("book-specs");
        if (specsEl) {
            specsEl.innerHTML = `
                <table class="table table-bordered table-sm">
                    <tbody>
                        <tr>
                            <td class="text-muted bg-light" style="width: 35%"><strong>Mã sách</strong></td>
                            <td>${book.MaSach || "---"}</td>
                        </tr>
                        <tr>
                            <td class="text-muted bg-light"><strong>Tác giả</strong></td>
                            <td>${book.TenTG || "Đang cập nhật"}</td>
                        </tr>
                        <tr>
                            <td class="text-muted bg-light"><strong>Nhà xuất bản</strong></td>
                            <td>${book.TenNXB || "Đang cập nhật"}</td>
                        </tr>
                        <tr>
                            <td class="text-muted bg-light"><strong>Năm xuất bản</strong></td>
                            <td>${book.NamXuatBan || "---"}</td>
                        </tr>
                        <tr>
                            <td class="text-muted bg-light"><strong>Lần tái bản</strong></td>
                            <td>${book.LanTaiBan || "1"}</td>
                        </tr>
                        <tr>
                            <td class="text-muted bg-light"><strong>Loại sách</strong></td>
                            <td>${book.TenLoaiSach || "---"}</td>
                        </tr>
                        <tr>
                            <td class="text-muted bg-light"><strong>Danh mục</strong></td>
                            <td>${book.TenDanhMuc || "---"}</td>
                        </tr>
                        <tr>
                            <td class="text-muted bg-light"><strong>Số lượng tồn</strong></td>
                            <td><span class="badge bg-success">${book.SoLuongTon || 0} cuốn</span></td>
                        </tr>
                    </tbody>
                </table>
            `;
        }

        // ========== 8. GÁN SỰ KIỆN CHO NÚT THÊM GIỎ HÀNG ==========
        const addToCartBtn = document.querySelector("button[onclick*='addToCart']");
        if (addToCartBtn) {
            addToCartBtn.onclick = () => {
                const qtyInput = document.getElementById("quantity-input");
                const qty = qtyInput ? parseInt(qtyInput.value) : 1;
                addToCart(book.MaSach, qty);
            };
        }

    } catch (e) {
        console.error("❌ Lỗi load chi tiết sách:", e);
        alert("Không thể tải thông tin sách!");
    }
}

/* ==========================================================================
   6. CHỨC NĂNG ĐĂNG XUẤT
   ========================================================================== */
window.logoutUser = function () {
    if (confirm("Bạn có chắc chắn muốn đăng xuất?")) {
        localStorage.clear();
        window.location.href = getRootPrefix() + "index.html";
    }
};

/* ==========================================================================
   7. KHỞI CHẠY
   ========================================================================== */
window.addEventListener("DOMContentLoaded", () => {
    // Load components (header, footer)
    document.querySelectorAll("[data-component-file]").forEach(el =>
        loadComponent(el.id, el.getAttribute("data-component-file"))
    );

    // Highlight active menu
    setTimeout(() => {
        const fn = window.location.pathname.split("/").pop();
        if (fn && fn !== "index.html") {
            document.querySelectorAll(".sidebar a").forEach(l => {
                const href = l.getAttribute("href");
                if (href && href.includes(fn)) {
                    l.classList.remove("text-dark");
                    l.classList.add("active", "text-danger", "fw-bold");
                    l.closest(".submenu")?.setAttribute("style", "display:block");
                }
            });
        }
    }, 300);

    // Load data dựa trên trang
    loadBooksForPage();
    loadBookDetail();
    loadCartPage();
});

