// File: js/admin-guard.js

/* =============================================================
   PHẦN 1: BẢO VỆ TRANG & ĐĂNG XUẤT (Giữ nguyên logic cũ)
   ============================================================= */
(function() {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    
    // 1. Kiểm tra đăng nhập
    if (!token) {
        // Tránh loop vô tận nếu đang ở trang login
        if (!window.location.href.includes("login.html")) {
            window.location.href = "../../components/login.html";
        }
        return;
    }

    // 2. Kiểm tra quyền Admin (không phân biệt chữ hoa/thường)
    if (userStr) {
        try {
            const user = JSON.parse(userStr);
            if ((user.role || "").toLowerCase() !== "admin" && !window.location.href.includes("index.html")) {
                alert("Bạn không có quyền truy cập trang quản trị!");
                window.location.href = "../../index.html";
                return;
            }
        } catch (e) {
            localStorage.clear();
            window.location.href = "../../components/login.html";
        }
    }

    // 3. Tự động đính kèm Authorization Token cho toàn bộ fetch API trên trang Admin
    const originalFetch = window.fetch.bind(window);
    window.fetch = async function (input, init = {}) {
        const url = typeof input === "string" ? input : (input && input.url) || "";
        if (url.includes("/api/")) {
            const currentToken = localStorage.getItem("token");
            const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined) || {});
            if (currentToken && !headers.has("Authorization")) {
                headers.set("Authorization", currentToken);
            }
            init = { ...init, headers };
        }
        const response = await originalFetch(input, init);
        if (url.includes("/api/") && response.status === 401) {
            localStorage.clear();
            if (!window.location.href.includes("login.html")) {
                window.location.href = "../../components/login.html";
            }
        }
        return response;
    };
})();

function adminLogout() {
    if(confirm("Bạn có chắc chắn muốn đăng xuất?")) {
        localStorage.clear();
        window.location.href = "../../components/login.html";
    }
}

/* =============================================================
   PHẦN 2: TỰ ĐỘNG BIẾN HÌNH ALERT -> TOASTIFY (MỚI)
   ============================================================= */
(function setupToastify() {
    // 1. Tự động chèn CSS Toastify vào <head>
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://cdn.jsdelivr.net/npm/toastify-js/src/toastify.min.css";
    document.head.appendChild(link);

    // 2. Tự động chèn JS Toastify vào <head>
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/toastify-js";
    script.onload = () => {
        // Sau khi thư viện tải xong, ta sẽ GHI ĐÈ hàm alert mặc định
        overrideNativeAlert();
    };
    document.head.appendChild(script);
})();

function overrideNativeAlert() {
    // Lưu lại alert gốc (phòng khi cần dùng để debug)
    const originalAlert = window.alert;

    // Định nghĩa lại hàm alert của trình duyệt
    window.alert = function(message) {
        // Kiểm tra xem tin nhắn là "Lỗi" hay "Thành công" để chọn màu
        const msgStr = String(message).toLowerCase();
        const isError = msgStr.includes("lỗi") || msgStr.includes("error") || msgStr.includes("thất bại") || msgStr.includes("cảnh báo");

        // Màu sắc: Đỏ cho lỗi, Xanh Gradient cho thành công
        const bgColors = isError 
            ? "linear-gradient(to right, #ff5f6d, #ffc371)" // Đỏ cam
            : "linear-gradient(to right, #00b09b, #96c93d)"; // Xanh lá

        // Gọi Toastify thay vì hiện popup
        Toastify({
            text: message,
            duration: 3000,       // Tự tắt sau 3 giây
            close: true,          // Hiện nút đóng
            gravity: "top",       // Hiện ở trên cùng
            position: "right",    // Hiện bên phải
            stopOnFocus: true,    // Di chuột vào thì không tắt
            style: {
                background: bgColors,
                borderRadius: "8px",
                boxShadow: "0 3px 6px rgba(0,0,0,0.16)"
            },
            onClick: function(){} // Callback khi click
        }).showToast();
        
        // Console log ra để dev vẫn đọc được
        console.log(`[System Alert]: ${message}`);
    };
}

/* =============================================================
   PHẦN 3: HỖ TRỢ PHÂN TRANG CHUẨN UX/UI (ELLIPSIS ...)
   ============================================================= */
(function setupPaginationStyles() {
    const style = document.createElement("style");
    style.innerHTML = `
        /* Pagination Styling chuẩn UX/UI */
        .pagination {
            display: flex !important;
            justify-content: center !important;
            align-items: center !important;
            gap: 4px !important;
            margin: 18px 0 !important;
            padding: 0 !important;
            list-style: none !important;
        }
        .pagination .page-item .page-link {
            border-radius: 8px !important;
            margin: 0 2px !important;
            border: 1px solid #e2e8f0 !important;
            color: #475569 !important;
            font-weight: 500 !important;
            font-size: 0.9rem !important;
            min-width: 38px !important;
            height: 38px !important;
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            padding: 0 12px !important;
            background-color: #ffffff !important;
            text-decoration: none !important;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
            transition: all 0.2s ease-in-out !important;
        }
        .pagination .page-item .page-link:hover {
            background-color: #f1f5f9 !important;
            color: #0d6efd !important;
            border-color: #cbd5e1 !important;
            transform: translateY(-1px) !important;
        }
        .pagination .page-item.active .page-link {
            background: linear-gradient(135deg, #0d6efd, #0b5ed7) !important;
            border-color: #0d6efd !important;
            color: #ffffff !important;
            font-weight: 600 !important;
            box-shadow: 0 3px 8px rgba(13, 110, 253, 0.35) !important;
        }
        .pagination .page-item.disabled .page-link {
            color: #94a3b8 !important;
            background-color: #f8fafc !important;
            border-color: #e2e8f0 !important;
            cursor: not-allowed !important;
            box-shadow: none !important;
            transform: none !important;
        }
        .pagination .page-item.disabled .ellipsis-link {
            background: transparent !important;
            border: none !important;
            cursor: default !important;
            font-size: 1.1rem !important;
            letter-spacing: 2px !important;
            box-shadow: none !important;
        }
    `;
    document.head.appendChild(style);
})();

window.getPaginationRange = function(current, total) {
    if (total <= 7) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (current <= 4) {
        return [1, 2, 3, 4, 5, '...', total];
    }
    if (current >= total - 3) {
        return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
    }
    return [1, '...', current - 1, current, current + 1, '...', total];
};

window.renderSmartPagination = function(paginationUl, currentPage, totalPages, onPageClickFn) {
    if (!paginationUl) return;
    paginationUl.innerHTML = "";
    if (totalPages <= 1) return;

    // Nút Trang trước
    const prevLi = document.createElement("li");
    prevLi.className = `page-item ${currentPage <= 1 ? "disabled" : ""}`;
    const prevA = document.createElement("a");
    prevA.className = "page-link";
    prevA.href = "javascript:void(0)";
    prevA.innerHTML = "&laquo; Trước";
    if (currentPage > 1) {
        prevA.onclick = (e) => { e.preventDefault(); onPageClickFn(currentPage - 1); };
    }
    prevLi.appendChild(prevA);
    paginationUl.appendChild(prevLi);

    // Danh sách trang & dấu ...
    const pages = window.getPaginationRange(currentPage, totalPages);
    pages.forEach(p => {
        const li = document.createElement("li");
        if (p === '...') {
            li.className = "page-item disabled";
            li.innerHTML = '<span class="page-link ellipsis-link">&hellip;</span>';
        } else {
            li.className = `page-item ${p === currentPage ? "active" : ""}`;
            const a = document.createElement("a");
            a.className = "page-link";
            a.href = "javascript:void(0)";
            a.textContent = p;
            a.onclick = (e) => { e.preventDefault(); onPageClickFn(p); };
            li.appendChild(a);
        }
        paginationUl.appendChild(li);
    });

    // Nút Trang sau
    const nextLi = document.createElement("li");
    nextLi.className = `page-item ${currentPage >= totalPages ? "disabled" : ""}`;
    const nextA = document.createElement("a");
    nextA.className = "page-link";
    nextA.href = "javascript:void(0)";
    nextA.innerHTML = "Sau &raquo;";
    if (currentPage < totalPages) {
        nextA.onclick = (e) => { e.preventDefault(); onPageClickFn(currentPage + 1); };
    }
    nextLi.appendChild(nextA);
    paginationUl.appendChild(nextLi);
};