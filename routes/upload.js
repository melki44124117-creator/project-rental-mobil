// =====================================================
// NUMPANG ID - ROUTE UPLOAD & AKSES BERKAS FOTO
// =====================================================

const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const { UPLOADS_ROOT, saveBase64Upload, saveBufferUpload } = require("../db");
const { requireAuth } = require("./middleware");

const router = express.Router();

const uploadMem = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }
});

// Upload foto dari dashboard (base64 atau multipart)
router.post("/upload", requireAuth, uploadMem.single("file"), (req, res) => {
    try {
        const folder = req.body && req.body.folder === "lapangan" ? "lapangan" : "berkas";
        const prefix = (req.body && req.body.prefix) || "img";

        if (req.file) {
            const url = saveBufferUpload(req.file.buffer, req.file.originalname, folder, prefix);
            return res.json({ ok: true, url });
        }
        if (req.body && req.body.dataUrl) {
            const url = saveBase64Upload(req.body.dataUrl, folder, prefix);
            if (!url) return res.status(400).json({ ok: false, pesan: "Format gambar tidak valid." });
            return res.json({ ok: true, url });
        }
        res.status(400).json({ ok: false, pesan: "Tidak ada berkas yang diunggah." });
    } catch (err) {
        res.status(500).json({ ok: false, pesan: "Gagal menyimpan berkas." });
    }
});

// Akses file upload secara aman (hanya staff yang login)
router.get("/uploads/:folder/:filename", requireAuth, (req, res) => {
    const folder = req.params.folder === "lapangan" ? "lapangan" : req.params.folder === "berkas" ? "berkas" : null;
    if (!folder) return res.status(404).end();

    const safeName = path.basename(req.params.filename);
    const fullPath = path.join(UPLOADS_ROOT, folder, safeName);
    if (!fullPath.startsWith(path.join(UPLOADS_ROOT, folder)) || !fs.existsSync(fullPath)) {
        return res.status(404).end();
    }
    res.sendFile(fullPath);
});

module.exports = router;
