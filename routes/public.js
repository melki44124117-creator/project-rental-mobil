// =====================================================
// NUMPANG ID - ROUTE PUBLIK (HALAMAN BOOKING PELANGGAN)
// =====================================================

const express = require("express");
const multer = require("multer");
const { query, queryOne, withTransaction, getConfig, getSyncVersion, saveBase64Upload, saveBufferUpload, bumpSyncVersion, hariIni, tambahHari } = require("../db");

const router = express.Router();

const uploadFields = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }
}).fields([
    { name: "ktp", maxCount: 1 },
    { name: "sim", maxCount: 1 },
    { name: "buktiBayar", maxCount: 1 }
]);

function parseJSON(str, fb) {
    try { return str ? JSON.parse(str) : fb; }
    catch { return fb; }
}

// Cek versi sinkronisasi terbaru untuk halaman booking publik
router.get("/version", async (req, res) => {
    try {
        res.set("Cache-Control", "no-store");
        res.json({ ok: true, version: await getSyncVersion() });
    } catch (err) {
        console.error("Public version error:", err);
        res.status(500).json({ ok: false, pesan: "Gagal mengecek versi." });
    }
});

// Data publik untuk halaman booking.html
router.get("/init", async (req, res) => {
    try {
        res.set("Cache-Control", "no-store");
        const today = hariIni();
        const [version, armadaRaw, tarif, sopirRaw, mouRows, promo, bookedSlots, website, sistem, reviewRows, reviewCounts, asuransiRows] = await Promise.all([
            getSyncVersion(),
            query("SELECT id, plat, nama, jenis, tahun, status, harga_harian AS hargaHarian, harga_supir AS hargaSupir FROM armada WHERE status NOT IN ('Rusak', 'Terjual', 'Nonaktif') ORDER BY id"),
            query("SELECT jenis, harian, supir, denda FROM tarif ORDER BY id"),
            query("SELECT id, nama, telepon, pengalaman, rating, keahlian FROM sopir WHERE aktif = 1 ORDER BY id"),
            query("SELECT id, jenis, judul, untuk, versi, pasal_json FROM mou WHERE status = 'Aktif' ORDER BY id"),
            query("SELECT id, kode, judul, diskon, mulai, selesai FROM promo WHERE aktif = 1 AND mulai <= ? AND selesai >= ?", [today, today]),
            query("SELECT id, armada_id AS armadaId, sopir_id AS sopirId, mulai, selesai, status FROM bookings WHERE status IN ('Disetujui', 'Menunggu')"),
            getConfig("website", {}),
            getConfig("sistemIT", {}),
            query("SELECT id, driver_id AS driverId, driver_name AS driverName, reviewer, stars, comment, created_at FROM driver_reviews ORDER BY id DESC LIMIT 30"),
            query("SELECT driver_id, COUNT(*) AS cnt FROM driver_reviews GROUP BY driver_id"),
            query("SELECT armada_id, penanggung, jenis_polis, berlaku, keterangan FROM dokumen_kendaraan WHERE jenis = 'Asuransi' ORDER BY berlaku DESC")
        ]);

        const asuransiMap = {};
        asuransiRows.forEach(x => {
            if (!asuransiMap[x.armada_id]) {
                asuransiMap[x.armada_id] = {
                    penanggung: x.penanggung || "",
                    jenisPolis: x.jenis_polis || "Asuransi Aktif",
                    berlaku: x.berlaku || "",
                    keterangan: x.keterangan || ""
                };
            }
        });
        const armada = armadaRaw.map(a => ({ ...a, asuransi: asuransiMap[a.id] || null }));

        const countMap = {};
        reviewCounts.forEach(r => { countMap[r.driver_id] = Number(r.cnt || 0); });
        const sopir = sopirRaw.map(s => ({
            ...s,
            ratingCount: 10 + (countMap[s.id] || 0)
        }));

        const driverReviews = reviewRows.map(r => ({
            id: r.id,
            driverId: r.driverId,
            driverName: r.driverName,
            reviewer: r.reviewer,
            stars: Number(r.stars),
            comment: r.comment || "",
            date: r.created_at ? new Date(r.created_at).toLocaleDateString("id-ID") : "Baru saja"
        }));

        const mou = mouRows.map(m => ({
            id: m.id, jenis: m.jenis, judul: m.judul, untuk: m.untuk,
            versi: m.versi, pasal: parseJSON(m.pasal_json, [])
        }));

        res.json({
            ok: true,
            version,
            armada,
            tarif,
            sopir,
            driverReviews,
            mou,
            promo,
            bookedSlots,
            website,
            konfig: sistem.konfig || {}
        });
    } catch (err) {
        console.error("Public init error:", err);
        res.status(500).json({ ok: false, pesan: "Gagal memuat data awal." });
    }
});

// Simpan rating & ulasan supir ke MySQL
router.post("/driver-ratings", async (req, res) => {
    try {
        const body = req.body || {};
        const driverId = String(body.driverId || "").trim();
        const reviewer = String(body.reviewer || "").trim();
        const comment = String(body.comment || "").trim();
        const stars = Math.min(5, Math.max(1, parseInt(body.stars, 10) || 5));

        if (!driverId || !reviewer) {
            return res.status(400).json({ ok: false, pesan: "Mohon pilih supir dan isi nama Anda." });
        }

        const driver = await queryOne("SELECT * FROM sopir WHERE id = ? AND aktif = 1", [driverId]);
        if (!driver) {
            return res.status(404).json({ ok: false, pesan: "Supir tidak ditemukan." });
        }

        const countRow = await queryOne("SELECT COUNT(*) AS cnt FROM driver_reviews WHERE driver_id = ?", [driver.id]);
        const oldCount = 10 + Number((countRow && countRow.cnt) || 0);
        const oldAvg = parseFloat(driver.rating) || 4.8;
        const newCount = oldCount + 1;
        const newRating = ((oldAvg * oldCount + stars) / newCount).toFixed(1);

        await withTransaction(async conn => {
            await query(
                "INSERT INTO driver_reviews (driver_id, driver_name, reviewer, stars, comment) VALUES (?, ?, ?, ?, ?)",
                [driver.id, driver.nama, reviewer, stars, comment],
                conn
            );
            await query("UPDATE sopir SET rating = ? WHERE id = ?", [newRating, driver.id], conn);
            await bumpSyncVersion(conn);
        });

        res.status(201).json({
            ok: true,
            rating: newRating,
            ratingCount: newCount,
            review: {
                driverId: driver.id,
                driverName: driver.nama,
                reviewer,
                stars,
                comment,
                date: "Baru saja"
            }
        });
    } catch (err) {
        console.error("Error driver rating:", err);
        res.status(500).json({ ok: false, pesan: "Gagal menyimpan ulasan supir." });
    }
});

// Helper: catat pembayaran QRIS dari website ke modul Keuangan + kirim notifikasi Akuntansi & Administrasi
async function catatPembayaranQrisWebsite(conn, opts) {
    const {
        bookingId, payId, pelanggan, carNama, carPlat, bayar, totalSetelah, totalTagihan,
        metodeBayar = "QRIS", persenBayar = 0, tglHariIni, waktuSekarang, autoCocok = true
    } = opts;
    const lunasSekarang = totalSetelah >= totalTagihan;
    const katUm = lunasSekarang ? "Pelunasan booking" : "DP booking";
    const umId = `UM-${bookingId}-${payId}`;
    const qrisId = `QR-${bookingId}-${payId}`;
    const ket = `Pembayaran ${metodeBayar} ${bookingId} (${pelanggan})`;

    await query(
        "INSERT INTO keuangan_uang_masuk (id, tanggal, kategori, keterangan, metode, jumlah, booking_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [umId, tglHariIni, katUm, ket, metodeBayar, bayar, bookingId],
        conn
    );
    await query(
        "INSERT INTO keuangan_qris (id, booking, pelanggan, nominal, diterima, status, tanggal) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [qrisId, bookingId, pelanggan, bayar, autoCocok ? bayar : 0, autoCocok ? "Cocok" : "Belum diperiksa", tglHariIni],
        conn
    );
    const noJ = `JU-WEB-${bookingId}-${String(payId).slice(-4)}`;
    await query(
        "INSERT INTO keuangan_jurnal (tanggal, nomor, akun, keterangan, debit, kredit) VALUES (?, ?, 'Bank / QRIS', ?, ?, 0)",
        [tglHariIni, noJ, ket, bayar],
        conn
    );
    await query(
        "INSERT INTO keuangan_jurnal (tanggal, nomor, akun, keterangan, debit, kredit) VALUES (?, ?, 'Pendapatan Sewa Kendaraan', ?, 0, ?)",
        [tglHariIni, noJ, ket, bayar],
        conn
    );
    if (lunasSekarang) {
        await query(
            `INSERT INTO keuangan_booking_lunas (id, pelanggan, kendaraan, total, tanggal, status)
             VALUES (?, ?, ?, ?, ?, 'Lunas')
             ON DUPLICATE KEY UPDATE total=VALUES(total), tanggal=VALUES(tanggal), status='Lunas'`,
            [bookingId, pelanggan, `${carNama || "-"} (${carPlat || "-"})`, totalTagihan, tglHariIni],
            conn
        );
    }

    const pctInfo = persenBayar ? ` (${persenBayar}%)` : "";
    const sisaSetelah = Math.max(0, totalTagihan - totalSetelah);
    const statusTeks = lunasSekarang ? "LUNAS" : `Sisa Rp${sisaSetelah.toLocaleString("id-ID")}`;

    await query(
        `INSERT INTO notifikasi (id, pengirim, penerima, judul, pesan, kategori, waktu, dibaca)
         VALUES (?, 'Website', 'keuangan', ?, ?, 'Informasi', ?, 0)`,
        [
            `${Date.now()}-${String(payId).slice(-4)}-keu`,
            `Pembayaran QRIS Masuk: ${bookingId}`,
            `${pelanggan} membayar ${metodeBayar} Rp${bayar.toLocaleString("id-ID")}${pctInfo} (${statusTeks}). Tercatat otomatis ke Uang Masuk, Jurnal & Rekonsiliasi QRIS (${autoCocok ? "Cocok" : "Perlu cek"}).`,
            waktuSekarang
        ],
        conn
    );

    await query(
        `INSERT INTO notifikasi (id, pengirim, penerima, judul, pesan, kategori, waktu, dibaca)
         VALUES (?, 'Website', 'administrasi', ?, ?, 'Informasi', ?, 0)`,
        [
            `${Date.now()}-${String(payId).slice(-4)}-adm`,
            `Pembayaran QRIS Masuk: ${bookingId}`,
            `${pelanggan} membayar ${metodeBayar} Rp${bayar.toLocaleString("id-ID")}${pctInfo} (${statusTeks}). Status pembayaran booking sudah tersinkron dengan Keuangan.`,
            waktuSekarang
        ],
        conn
    );
}

// Cek status booking oleh pelanggan (termasuk sisa tagihan untuk pembayaran QRIS lanjutan)
router.get("/bookings/:id", async (req, res) => {
    try {
        const code = String(req.params.id || "").trim().toUpperCase();
        const b = await queryOne(
            `SELECT b.id, b.pelanggan, b.mulai, b.selesai, b.layanan, b.sopir_nama, b.status,
                    b.total, b.dibayar, b.lokasi, b.jam, b.pembayaran_json,
                    a.nama AS armada_nama, a.plat AS armada_plat
             FROM bookings b
             LEFT JOIN armada a ON a.id = b.armada_id
             WHERE UPPER(b.id) = ?`,
            [code]
        );
        if (!b) return res.status(404).json({ ok: false, pesan: "Kode booking tidak ditemukan." });
        const total = Number(b.total || 0);
        const dibayar = Number(b.dibayar || 0);
        res.json({
            ok: true,
            booking: {
                id: b.id,
                pelanggan: b.pelanggan,
                mulai: b.mulai,
                selesai: b.selesai,
                layanan: b.layanan,
                sopir_nama: b.sopir_nama,
                status: b.status,
                total,
                dibayar,
                sisaBayar: Math.max(0, total - dibayar),
                lokasi: b.lokasi,
                jam: b.jam,
                armada_nama: b.armada_nama,
                armada_plat: b.armada_plat,
                pembayaran: parseJSON(b.pembayaran_json, [])
            }
        });
    } catch (err) {
        console.error("Public booking lookup error:", err);
        res.status(500).json({ ok: false, pesan: "Gagal mengecek booking." });
    }
});

// Pembayaran QRIS langsung untuk booking yang sudah ada (DP tambahan atau pelunasan)
router.post("/bookings/:id/pay-qris", (req, res) => {
    uploadFields(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ ok: false, pesan: "Ukuran berkas terlalu besar (maksimal 5 MB)." });
        }
        try {
            const code = String(req.params.id || "").trim().toUpperCase();
            const body = req.body || {};
            const row = await queryOne(
                `SELECT b.*, a.nama AS armada_nama, a.plat AS armada_plat
                 FROM bookings b
                 LEFT JOIN armada a ON a.id = b.armada_id
                 WHERE UPPER(b.id) = ?`,
                [code]
            );
            if (!row) {
                return res.status(404).json({ ok: false, pesan: "Kode booking tidak ditemukan." });
            }
            if (["Ditolak", "Dibatalkan"].includes(row.status)) {
                return res.status(400).json({ ok: false, pesan: `Booking ${row.id} berstatus ${row.status} sehingga tidak dapat dibayar.` });
            }

            const total = Number(row.total || 0);
            const sudah = Number(row.dibayar || 0);
            const sisa = Math.max(0, total - sudah);
            if (sisa <= 0) {
                return res.status(400).json({ ok: false, pesan: `Booking ${row.id} sudah lunas.` });
            }

            const nominalReq = Number(body.nominalBayar || sisa);
            const bayar = Math.min(sisa, Math.max(1, Math.round(nominalReq)));
            const dibayarBaru = sudah + bayar;
            const persenBayar = total > 0 ? Math.round((bayar / total) * 100) : 100;
            const metodeBayar = String(body.metodeBayar || "QRIS").trim() || "QRIS";
            const sekarang = new Date().toISOString();
            const tglHariIni = sekarang.slice(0, 10);
            const payId = Date.now();
            const qrisRef = String(body.qrisRef || `QRIS-${row.id}-${String(payId).slice(-5)}`).trim();

            const buktiFile = req.files && req.files.buktiBayar && req.files.buktiBayar[0];
            const buktiBase64 = body.buktiBayarBase64;
            let buktiRow = null;
            if (buktiFile) {
                buktiRow = {
                    jenis: "Bukti Bayar QRIS",
                    nama: buktiFile.originalname || "bukti-qris.jpg",
                    url: saveBufferUpload(buktiFile.buffer, buktiFile.originalname, "berkas", `${row.id}-QRIS`)
                };
            } else if (buktiBase64) {
                buktiRow = {
                    jenis: "Bukti Bayar QRIS",
                    nama: body.buktiBayarName || "bukti-qris.jpg",
                    url: saveBase64Upload(buktiBase64, "berkas", `${row.id}-QRIS`)
                };
            }

            const pembayaranList = parseJSON(row.pembayaran_json, []);
            pembayaranList.push({
                id: payId,
                waktu: sekarang,
                jumlah: bayar,
                metode: metodeBayar,
                catatan: `Pembayaran QRIS langsung (${qrisRef}) dari Website`,
                oleh: "Website"
            });

            const riwayatList = parseJSON(row.riwayat_json, []);
            riwayatList.push({
                waktu: sekarang,
                teks: `Pembayaran QRIS langsung Rp${bayar.toLocaleString("id-ID")} (${qrisRef})${dibayarBaru >= total ? " · LUNAS" : ""}.`,
                oleh: "Website"
            });

            await withTransaction(async conn => {
                await query(
                    `UPDATE bookings
                     SET dibayar = ?, lunas_at = ?, pembayaran_json = ?, riwayat_json = ?
                     WHERE id = ?`,
                    [
                        dibayarBaru,
                        dibayarBaru >= total ? (row.lunas_at || sekarang) : row.lunas_at,
                        JSON.stringify(pembayaranList),
                        JSON.stringify(riwayatList),
                        row.id
                    ],
                    conn
                );

                if (buktiRow) {
                    await query(
                        "INSERT INTO booking_berkas (booking_id, jenis, nama_file, file_path) VALUES (?, ?, ?, ?)",
                        [row.id, buktiRow.jenis, buktiRow.nama, buktiRow.url],
                        conn
                    );
                }

                await catatPembayaranQrisWebsite(conn, {
                    bookingId: row.id,
                    payId,
                    pelanggan: row.pelanggan,
                    carNama: row.armada_nama,
                    carPlat: row.armada_plat,
                    bayar,
                    totalSetelah: dibayarBaru,
                    totalTagihan: total,
                    metodeBayar,
                    persenBayar,
                    tglHariIni,
                    waktuSekarang: sekarang,
                    autoCocok: true
                });

                await bumpSyncVersion(conn);
            });

            res.json({
                ok: true,
                bookingId: row.id,
                bayar,
                total,
                dibayar: dibayarBaru,
                sisaBayar: Math.max(0, total - dibayarBaru),
                lunas: dibayarBaru >= total,
                qrisRef
            });
        } catch (e) {
            console.error("Error pay-qris:", e);
            res.status(500).json({ ok: false, pesan: "Gagal memproses pembayaran QRIS." });
        }
    });
});

// Submit booking baru dari pelanggan (mendukung identitas + bukti bayar QRIS)
router.post("/bookings", (req, res) => {
    uploadFields(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ ok: false, pesan: "Ukuran berkas terlalu besar (maksimal 5 MB per foto)." });
        }
        try {
            const body = req.body || {};
            const name = String(body.name || "").trim();
            const phone = String(body.phone || "").trim();
            const startDate = String(body.startDate || "").trim();
            const duration = Math.min(30, Math.max(1, parseInt(body.duration, 10) || 1));
            const carId = String(body.carId || "").trim();
            const isWithDriver = body.isWithDriver === true || body.isWithDriver === "true" || body.isWithDriver === "1";
            const driverId = body.driverId ? String(body.driverId).trim() : null;
            const promoCode = String(body.promoCode || "").trim().toUpperCase();
            const simSetuju = body.simSetuju === true || body.simSetuju === "true" || body.simSetuju === "1";
            const mouSetuju = body.mouSetuju === true || body.mouSetuju === "true" || body.mouSetuju === "1";

            if (!name || !phone || !startDate || !carId) {
                return res.status(400).json({ ok: false, pesan: "Mohon lengkapi Nama, Nomor WhatsApp, Tanggal Mulai, dan Armada." });
            }

            const car = await queryOne("SELECT * FROM armada WHERE id = ?", [carId]);
            if (!car || ["Rusak", "Terjual", "Nonaktif"].includes(car.status)) {
                return res.status(400).json({ ok: false, pesan: "Armada tidak tersedia." });
            }

            const selesai = tambahHari(duration - 1, startDate);

            const conflictCar = await queryOne(
                `SELECT id, mulai, selesai FROM bookings
                 WHERE armada_id = ? AND status IN ('Disetujui', 'Menunggu')
                   AND mulai <= ? AND selesai >= ?`,
                [car.id, selesai, startDate]
            );
            if (conflictCar) {
                return res.status(409).json({ ok: false, pesan: `Maaf, ${car.nama} bentrok dengan jadwal ${conflictCar.mulai} s.d. ${conflictCar.selesai}.` });
            }

            let driver = null;
            if (isWithDriver) {
                if (!driverId) {
                    return res.status(400).json({ ok: false, pesan: "Silakan pilih supir." });
                }
                driver = await queryOne("SELECT * FROM sopir WHERE id = ? AND aktif = 1", [driverId]);
                if (!driver) {
                    return res.status(400).json({ ok: false, pesan: "Supir yang dipilih tidak tersedia." });
                }
                const conflictDrv = await queryOne(
                    `SELECT id, mulai, selesai FROM bookings
                     WHERE sopir_id = ? AND status IN ('Disetujui', 'Menunggu')
                       AND mulai <= ? AND selesai >= ?`,
                    [driver.id, selesai, startDate]
                );
                if (conflictDrv) {
                    return res.status(409).json({ ok: false, pesan: `Supir ${driver.nama} sudah terjadwal pada ${conflictDrv.mulai} s.d. ${conflictDrv.selesai}.` });
                }
            } else {
                if (!simSetuju || !mouSetuju) {
                    return res.status(400).json({ ok: false, pesan: "Untuk Lepas Kunci, wajib menyetujui pernyataan SIM A dan MoU." });
                }
            }

            const ktpFile = req.files && req.files.ktp && req.files.ktp[0];
            const simFile = req.files && req.files.sim && req.files.sim[0];
            const buktiFile = req.files && req.files.buktiBayar && req.files.buktiBayar[0];
            const ktpBase64 = body.ktpBase64;
            const simBase64 = body.simBase64;
            const buktiBase64 = body.buktiBayarBase64;

            if (!ktpFile && !ktpBase64) {
                return res.status(400).json({ ok: false, pesan: "Mohon unggah foto KTP." });
            }
            if (!isWithDriver && !simFile && !simBase64) {
                return res.status(400).json({ ok: false, pesan: "Untuk Lepas Kunci, mohon unggah foto SIM A." });
            }

            // Total biaya: prioritaskan harga_harian / harga_supir per unit dari database (bila diisi), lalu tarif kategori
            const tarifRows = await query("SELECT * FROM tarif");
            const matchTarif = tarifRows.find(t => String(t.jenis).toLowerCase().indexOf(String(car.jenis || "").toLowerCase()) === 0);
            const dailyRate = (car.harga_harian !== null && Number(car.harga_harian) > 0)
                ? Number(car.harga_harian)
                : (matchTarif ? Number(matchTarif.harian) : (car.jenis === "Minibus" ? 700000 : 400000));
            const driverRate = (car.harga_supir !== null && Number(car.harga_supir) > 0)
                ? Number(car.harga_supir)
                : (matchTarif && matchTarif.supir ? Number(matchTarif.supir) : 150000);
            const tarifSubtotal = (dailyRate * duration) + (isWithDriver ? driverRate * duration : 0);
            const clientTotal = Number(body.totalEstimasi || 0);
            const subtotal = tarifSubtotal > 0 ? Math.round(tarifSubtotal) : Math.round(clientTotal);

            let diskon = 0;
            let appliedPromo = null;
            if (promoCode) {
                const today = hariIni();
                const promo = await queryOne(
                    "SELECT * FROM promo WHERE UPPER(kode) = ? AND aktif = 1 AND mulai <= ? AND selesai >= ?",
                    [promoCode, today, today]
                );
                if (promo) {
                    diskon = Math.round(subtotal * Number(promo.diskon || 0) / 100);
                    appliedPromo = promo.kode;
                }
            }
            const total = Math.max(1, subtotal - diskon);

            const persenBayar = Math.min(100, Math.max(0, Number(body.persenBayar || 0)));
            const metodeBayar = String(body.metodeBayar || "QRIS").trim() || "QRIS";
            const qrisPaid = body.qrisPaid === true || body.qrisPaid === "true" || body.qrisPaid === "1";
            const qrisRef = String(body.qrisRef || "").trim();
            const hasPayment = qrisPaid || Boolean(buktiFile || buktiBase64);
            const dibayar = hasPayment && Number(body.nominalBayar || 0) > 0
                ? Math.min(total, Math.max(1, Math.round(Number(body.nominalBayar))))
                : 0;

            const existingIds = await query("SELECT id FROM bookings");
            const maks = existingIds.reduce((m, b) => {
                const n = parseInt(String(b.id).replace(/\D/g, ""), 10);
                return n > m ? n : m;
            }, 0);
            const bookingId = "BK-" + String(maks + 1).padStart(3, "0");
            const sekarang = new Date().toISOString();
            const tglHariIni = sekarang.slice(0, 10);

            const berkasRows = [];
            if (ktpFile) {
                berkasRows.push({
                    jenis: "KTP",
                    nama: ktpFile.originalname || "ktp.jpg",
                    url: saveBufferUpload(ktpFile.buffer, ktpFile.originalname, "berkas", `${bookingId}-KTP`)
                });
            } else if (ktpBase64) {
                berkasRows.push({
                    jenis: "KTP",
                    nama: body.ktpName || "ktp.jpg",
                    url: saveBase64Upload(ktpBase64, "berkas", `${bookingId}-KTP`)
                });
            }

            if (simFile) {
                berkasRows.push({
                    jenis: "SIM A",
                    nama: simFile.originalname || "sim.jpg",
                    url: saveBufferUpload(simFile.buffer, simFile.originalname, "berkas", `${bookingId}-SIM`)
                });
            } else if (simBase64) {
                berkasRows.push({
                    jenis: "SIM A",
                    nama: body.simName || "sim.jpg",
                    url: saveBase64Upload(simBase64, "berkas", `${bookingId}-SIM`)
                });
            }

            if (buktiFile) {
                berkasRows.push({
                    jenis: "Bukti Bayar QRIS",
                    nama: buktiFile.originalname || "bukti-qris.jpg",
                    url: saveBufferUpload(buktiFile.buffer, buktiFile.originalname, "berkas", `${bookingId}-QRIS`)
                });
            } else if (buktiBase64) {
                berkasRows.push({
                    jenis: "Bukti Bayar QRIS",
                    nama: body.buktiBayarName || "bukti-qris.jpg",
                    url: saveBase64Upload(buktiBase64, "berkas", `${bookingId}-QRIS`)
                });
            }

            const payId = Date.now();
            const layanan = isWithDriver ? "Dengan supir" : "Lepas kunci";
            const pembayaran = dibayar > 0 ? [{
                id: payId,
                waktu: sekarang,
                jumlah: dibayar,
                metode: metodeBayar,
                catatan: `Pembayaran ${persenBayar || Math.round(dibayar / total * 100)}% via ${metodeBayar}${qrisRef ? " (" + qrisRef + ")" : ""} dari Website`,
                oleh: "Website"
            }] : [];

            const riwayat = [{
                waktu: sekarang,
                teks: `Booking dibuat dari website dengan ${berkasRows.length} berkas.${dibayar > 0 ? ` Pembayaran ${metodeBayar} Rp${dibayar.toLocaleString("id-ID")} diterima${qrisRef ? " (" + qrisRef + ")" : ""}.` : ""}${appliedPromo ? " Promo " + appliedPromo + "." : ""}`
            }];

            await withTransaction(async conn => {
                await query(
                    `INSERT INTO bookings (
                        id, pelanggan, kontak, armada_id, mulai, selesai, tanggal_masuk, layanan,
                        sopir_id, sopir_nama, sopir_status, berkas_status, sim_setuju, mou_setuju,
                        total, dibayar, status, sumber, lunas_at, promo_kode, diskon, pembayaran_json, riwayat_json, extra_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Belum diperiksa', ?, ?, ?, ?, 'Menunggu', 'Website', ?, ?, ?, ?, ?, '{}')`,
                    [
                        bookingId, name, phone, car.id, startDate, selesai, tglHariIni, layanan,
                        driver ? driver.id : null, driver ? driver.nama : null,
                        isWithDriver ? "Belum ditanya" : "-",
                        !isWithDriver ? 1 : 0, !isWithDriver ? 1 : 0,
                        total, dibayar, dibayar >= total ? sekarang : null,
                        appliedPromo, diskon, JSON.stringify(pembayaran), JSON.stringify(riwayat)
                    ],
                    conn
                );

                for (const br of berkasRows) {
                    await query(
                        "INSERT INTO booking_berkas (booking_id, jenis, nama_file, file_path) VALUES (?, ?, ?, ?)",
                        [bookingId, br.jenis, br.nama, br.url],
                        conn
                    );
                }

                // Jika ada pembayaran QRIS dari website, teruskan otomatis ke Akuntansi & beri tahu Administrasi + Keuangan
                if (dibayar > 0) {
                    await catatPembayaranQrisWebsite(conn, {
                        bookingId,
                        payId,
                        pelanggan: name,
                        carNama: car.nama,
                        carPlat: car.plat,
                        bayar: dibayar,
                        totalSetelah: dibayar,
                        totalTagihan: total,
                        metodeBayar,
                        persenBayar,
                        tglHariIni,
                        waktuSekarang: sekarang,
                        autoCocok: qrisPaid
                    });
                }

                await query(
                    `INSERT INTO notifikasi (id, pengirim, penerima, judul, pesan, kategori, waktu, dibaca)
                     VALUES (?, 'Website', 'administrasi', ?, ?, 'Tugas', ?, 0)`,
                    [
                        `${Date.now()}-${String(payId).slice(-4)}-web`,
                        `Booking Baru dari Website: ${name}`,
                        `${car.nama} · ${startDate} s.d. ${selesai} · ${layanan}${driver ? " (" + driver.nama + ")" : ""}${dibayar > 0 ? " · QRIS Rp" + dibayar.toLocaleString("id-ID") : ""} · kode ${bookingId}`,
                        sekarang
                    ],
                    conn
                );

                await bumpSyncVersion(conn);
            });

            res.status(201).json({ ok: true, id: bookingId, total, dibayar, diskon, promoKode: appliedPromo });
        } catch (e) {
            console.error("Error public booking:", e);
            res.status(500).json({ ok: false, pesan: "Terjadi kesalahan saat menyimpan booking." });
        }
    });
});

module.exports = router;
