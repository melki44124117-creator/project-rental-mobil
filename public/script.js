// ==========================================
// LOGIN NUMPANG ID (TERHUBUNG KE BACKEND)
// ==========================================

// 1. Fitur tampilkan dan sembunyikan password
const pass = document.getElementById("password");

document.getElementById("showPassword").onclick = function () {
    pass.type = pass.type === "password" ? "text" : "password";
    this.textContent = pass.type === "password" ? "Lihat" : "Sembunyi";
};

// 2. Proses login ke server (/api/auth/login)
document.getElementById("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const errorEl = document.getElementById("errorMessage");
    errorEl.textContent = "";

    const username = document.getElementById("username").value.trim();
    const password = pass.value.trim();

    if (!username || !password) {
        errorEl.textContent = "Username dan password wajib diisi.";
        return;
    }

    const submitBtn = this.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const res = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ username, password })
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok || !data.ok || !data.user) {
            errorEl.textContent = data.pesan || "Username atau password salah.";
            if (submitBtn) submitBtn.disabled = false;
            return;
        }

        localStorage.setItem("numpangUser", JSON.stringify({
            nama: data.user.nama,
            username: data.user.username,
            role: data.user.role
        }));

        document.getElementById("splashScreen").classList.add("active");

        setTimeout(() => {
            location.href = data.user.url;
        }, 1200);
    } catch (err) {
        errorEl.textContent = "Gagal terhubung ke server. Pastikan backend aktif.";
        if (submitBtn) submitBtn.disabled = false;
    }
});
