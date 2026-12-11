// =====================================================
// NUMPANG ID - ROUTE AUTENTIKASI (MYSQL)
// =====================================================

const express = require("express");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const { queryOne } = require("../db");
const { ROLE_URL } = require("./middleware");

const router = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, pesan: "Terlalu banyak percobaan login. Coba lagi dalam beberapa menit." }
});

router.post("/login", loginLimiter, async (req, res) => {
    try {
        const username = String((req.body && req.body.username) || "").trim().toLowerCase();
        const password = String((req.body && req.body.password) || "").trim();

        if (!username || !password) {
            return res.status(400).json({ ok: false, pesan: "Username dan password wajib diisi." });
        }

        const user = await queryOne("SELECT * FROM users WHERE LOWER(username) = ?", [username]);
        if (!user) {
            return res.status(401).json({ ok: false, pesan: "Username atau password salah." });
        }

        const valid = bcrypt.compareSync(password, user.password_hash);
        if (!valid) {
            return res.status(401).json({ ok: false, pesan: "Username atau password salah." });
        }

        if (!user.aktif) {
            return res.status(403).json({ ok: false, pesan: "Akun dinonaktifkan. Hubungi Admin IT." });
        }

        const sessionUser = {
            id: user.id,
            nama: user.nama,
            username: user.username,
            role: user.role,
            url: ROLE_URL[user.role] || "index.html"
        };

        req.session.user = sessionUser;
        res.json({ ok: true, user: sessionUser });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ ok: false, pesan: "Gagal memproses login." });
    }
});

router.post("/logout", (req, res) => {
    req.session.destroy(() => {
        res.clearCookie("numpang.sid");
        res.json({ ok: true });
    });
});

router.get("/me", async (req, res) => {
    try {
        if (!req.session || !req.session.user) {
            return res.status(401).json({ ok: false, pesan: "Belum login." });
        }
        const fresh = await queryOne("SELECT id, nama, username, role, aktif FROM users WHERE id = ?", [req.session.user.id]);
        if (!fresh || !fresh.aktif) {
            req.session.destroy(() => {});
            return res.status(401).json({ ok: false, pesan: "Akun tidak aktif." });
        }
        const user = {
            id: fresh.id,
            nama: fresh.nama,
            username: fresh.username,
            role: fresh.role,
            url: ROLE_URL[fresh.role] || "index.html"
        };
        req.session.user = user;
        res.json({ ok: true, user });
    } catch (err) {
        console.error("Auth /me error:", err);
        res.status(500).json({ ok: false, pesan: "Gagal memeriksa sesi." });
    }
});

module.exports = router;
