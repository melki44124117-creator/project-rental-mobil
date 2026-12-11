// =====================================================
// NUMPANG ID - BACKEND SERVER (EXPRESS + MYSQL XAMPP)
// =====================================================

const express = require("express");
const path = require("path");
const session = require("express-session");

const { initDatabase, DB_CONFIG } = require("./db");
const authRoutes = require("./routes/auth");
const publicRoutes = require("./routes/public");
const uploadRoutes = require("./routes/upload");
const stateRoutes = require("./routes/state");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

app.use(session({
    name: "numpang.sid",
    secret: process.env.SESSION_SECRET || "numpang-id-dev-secret-2026-ganti-di-produksi",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 8 * 60 * 60 * 1000 // 8 jam
    }
}));

// Health check
app.get("/api/health", (req, res) => {
    res.json({ ok: true, service: "numpang-id-backend", database: "mysql", time: new Date().toISOString() });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/public", publicRoutes);
app.use("/api", uploadRoutes);
app.use("/api/state", stateRoutes);

// Halaman depan terpadu: Web Booking tanpa login (/) + Login Internal (/login, /internal)
app.get(["/booking", "/booking.html", "/booking_rental_mobil_efisien*"], (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});
app.get(["/login", "/internal", "/internal-login"], (req, res) => {
    res.sendFile(path.join(__dirname, "public", "login.html"));
});

// Static frontend files
app.use(express.static(path.join(__dirname, "public")));

async function start() {
    try {
        await initDatabase();
        app.listen(PORT, () => {
            console.log(`Server Numpang ID (MySQL: ${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database}) berjalan di http://localhost:${PORT}`);
            console.log(`- Web Booking (Utama): http://localhost:${PORT}/`);
            console.log(`- Login Internal     : http://localhost:${PORT}/login.html`);
        });
    } catch (err) {
        console.error("Gagal terhubung ke MySQL (pastikan MySQL di XAMPP sudah Start!):", err.message);
        process.exit(1);
    }
}

start();
