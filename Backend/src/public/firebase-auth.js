/**
 * Firebase Authentication & Google Sign-In Module cho Bookstore
 * Sử dụng Firebase SDK v10 Modular qua Google Official CDN
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// Cấu hình Firebase mặc định dự phòng
let firebaseConfig = {
  apiKey: "AIzaSyCoYrmTo_vCez9wIZ03zCsFi-b8o0YYiMs",
  authDomain: "nihongo-2ec28.firebaseapp.com",
  projectId: "nihongo-2ec28",
  storageBucket: "nihongo-2ec28.firebasestorage.app",
  messagingSenderId: "676227557232",
  appId: "1:676227557232:web:143a269b43b8319d4e11b5",
  measurementId: "G-GS4DV7MRVR"
};

let auth = null;
let provider = null;

/**
 * Khởi tạo Firebase App và Google Auth Provider
 */
export async function initFirebase() {
  if (auth && provider) return { auth, provider };

  try {
    const res = await fetch("/api/user/firebase-config");
    if (res.ok) {
      const result = await res.json();
      if (result.status === "OK" && result.data && result.data.apiKey) {
        firebaseConfig = result.data;
      }
    }
  } catch (e) {
    console.log("[Firebase] Sử dụng cấu hình mặc định:", e.message);
  }

  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  provider = new GoogleAuthProvider();
  // Luôn hiển thị hộp thoại chọn tài khoản Google
  provider.setCustomParameters({ prompt: "select_account" });

  return { auth, provider };
}

/**
 * Thực hiện đăng nhập Google với Popup và gửi dữ liệu về Backend
 */
export async function loginWithGoogle() {
  await initFirebase();
  const result = await signInWithPopup(auth, provider);
  const user = result.user;
  const idToken = await user.getIdToken();

  const response = await fetch("/api/user/google-login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      idToken,
      email: user.email,
      displayName: user.displayName,
      photoUrl: user.photoURL,
      uid: user.uid
    })
  });

  const data = await response.json();
  return data;
}

/**
 * Handler toàn cục gán vào window để HTML gọi trực tiếp onclick="handleGoogleLogin(this)"
 */
window.handleGoogleLogin = async function(btnElement) {
  const originalHtml = btnElement ? btnElement.innerHTML : "";
  if (btnElement) {
    btnElement.disabled = true;
    btnElement.innerHTML = `
      <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
      <span>Đang kết nối Google...</span>
    `;
  }

  try {
    const data = await loginWithGoogle();

    if (data.status === "OK") {
      // 1. Lưu JWT token vào localStorage
      localStorage.setItem("token", "Bearer " + data.access_token);

      // 2. Lưu MaKH (Đồng bộ với cart, checkout, comment, profile)
      const userId = data.data.MaKH || data.data.id || data.data._id;
      localStorage.setItem("MaKH", userId);

      // 3. Lưu thông tin hiển thị của User
      const userInfo = {
        username: data.data.Username,
        role: data.data.VaiTro,
        MaKH: userId,
        hoTen: data.data.HoTen,
        email: data.data.Email,
        photoUrl: data.data.PhotoUrl
      };
      localStorage.setItem("user", JSON.stringify(userInfo));

      // 4. Thông báo thành công
      alert("🎉 Đăng nhập Google thành công! Chào mừng " + (data.data.HoTen || data.data.Username));

      // 5. Chuyển hướng
      setTimeout(() => {
        if (data.data.VaiTro === "Admin") {
          window.location.href = "/admin/dashboard.html";
        } else {
          // Nếu có param redirect thì ưu tiên chuyển về đó, nếu không thì về index
          const params = new URLSearchParams(window.location.search);
          const redirect = params.get("redirect") || "../index.html";
          window.location.href = redirect;
        }
      }, 500);

    } else {
      alert("❌ Lỗi: " + (data.message || "Đăng nhập Google thất bại"));
    }
  } catch (error) {
    console.error("[Firebase Auth Error]:", error);
    if (error.code === "auth/popup-closed-by-user") {
      console.log("Cửa sổ đăng nhập Google đã đóng.");
    } else if (error.code === "auth/cancelled-popup-request") {
      console.log("Yêu cầu popup bị hủy.");
    } else if (error.code === "auth/unauthorized-domain") {
      alert("⚠️ Domain hiện tại chưa được ủy quyền trong Firebase Console. Vui lòng thêm localhost vào Authorized Domains.");
    } else {
      alert("⚠️ Lỗi đăng nhập Google: " + (error.message || error));
    }
  } finally {
    if (btnElement) {
      btnElement.disabled = false;
      btnElement.innerHTML = originalHtml;
    }
  }
};

// Tự động khởi tạo Firebase ngay khi tải trang
initFirebase().catch(err => console.warn("Lỗi khởi tạo Firebase ban đầu:", err));
