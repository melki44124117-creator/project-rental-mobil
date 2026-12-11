// =====================================================
// NUMPANG ID - ROUTE SINKRONISASI STATE MYSQL
// =====================================================

const express = require("express");
const { getFullState, saveStateKey, getSyncVersion } = require("../db");
const { requireAuth } = require("./middleware");

const router = express.Router();

const ALLOWED_KEYS = new Set([
    "numpangSistemIT",
    "numpangAkunBaru",
    "numpangUserNonaktif",
    "numpangArmada",
    "numpangArmadaPengajuan",
    "numpangSopir",
    "numpangBooking",
    "numpangBerkas",
    "numpangBookingRequest",
    "numpangJadwal",
    "numpangCekKendaraan",
    "numpangServis",
    "numpangDokumen",
    "numpangPemeriksaan",
    "numpangKerusakan",
    "numpangMou",
    "numpangKerjaSama",
    "numpangPembatalan",
    "numpangNomorDokumen",
    "numpangKeuangan",
    "numpangNotifikasi",
    "numpangTiketMasuk",
    "numpangLogAktivitas",
    "numpangTarif",
    "numpangPromo",
    "numpangWebsite",
    "numpangMaster",
    "numpangBackupIT"
]);

const ROLE_ONLY_KEYS = {
    numpangAkunBaru: ["adminit"],
    numpangUserNonaktif: ["adminit"],
    numpangTarif: ["adminit"],
    numpangPromo: ["adminit"],
    numpangWebsite: ["adminit"],
    numpangBackupIT: ["adminit"],
    numpangMaster: ["adminit", "owner"]
};

router.get("/version", requireAuth, async (req, res) => {
    try {
        res.set("Cache-Control", "no-store");
        res.json({ ok: true, version: await getSyncVersion() });
    } catch (err) {
        console.error("Version error:", err);
        res.status(500).json({ ok: false, pesan: "Gagal membaca versi database." });
    }
});

router.get("/", requireAuth, async (req, res) => {
    try {
        res.set("Cache-Control", "no-store");
        const [version, state] = await Promise.all([getSyncVersion(), getFullState()]);
        res.json({ ok: true, version, state });
    } catch (err) {
        console.error("Get state error:", err);
        res.status(500).json({ ok: false, pesan: "Gagal membaca state database." });
    }
});

router.put("/:key", requireAuth, async (req, res) => {
    const key = req.params.key;
    if (!ALLOWED_KEYS.has(key)) {
        return res.status(400).json({ ok: false, pesan: "Key state tidak dikenal." });
    }

    const restricted = ROLE_ONLY_KEYS[key];
    if (restricted && !restricted.includes(req.session.user.role)) {
        return res.status(403).json({ ok: false, pesan: "Role Anda tidak diizinkan mengubah data ini." });
    }

    try {
        await saveStateKey(key, req.body ? req.body.value : null);
        res.json({ ok: true, version: await getSyncVersion() });
    } catch (err) {
        console.error(`Gagal menyimpan state ${key}:`, err);
        res.status(500).json({ ok: false, pesan: `Gagal menyimpan ${key} ke database: ${err.sqlMessage || err.message}` });
    }
});

module.exports = router;
