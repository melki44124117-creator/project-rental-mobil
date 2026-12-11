// =====================================================
// NUMPANG ID - KONEKSI MYSQL (XAMPP), SEED & MAPPER
// =====================================================

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

const SCHEMA_PATH = path.join(__dirname, "database.sql");
const UPLOADS_ROOT = path.join(__dirname, "uploads");

fs.mkdirSync(path.join(UPLOADS_ROOT, "berkas"), { recursive: true });
fs.mkdirSync(path.join(UPLOADS_ROOT, "lapangan"), { recursive: true });

const DB_CONFIG = {
    host: process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD !== undefined ? process.env.MYSQL_PASSWORD : "",
    database: process.env.MYSQL_DATABASE || "numpang_id",
    waitForConnections: true,
    connectionLimit: 10,
    charset: "utf8mb4"
};

let pool = null;

function getPool() {
    if (!pool) {
        pool = mysql.createPool(DB_CONFIG);
    }
    return pool;
}

async function query(sql, params = [], conn = null) {
    const target = conn || getPool();
    const [rows] = await target.query(sql, params);
    return rows;
}

async function queryOne(sql, params = [], conn = null) {
    const rows = await query(sql, params, conn);
    return rows[0] || null;
}

async function withTransaction(fn) {
    const conn = await getPool().getConnection();
    try {
        await conn.beginTransaction();
        const res = await fn(conn);
        await conn.commit();
        return res;
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
}

function isoTgl(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function tambahHari(n, dasar) {
    const d = dasar ? new Date(dasar + "T00:00:00") : new Date();
    d.setDate(d.getDate() + n);
    return isoTgl(d);
}
const hariIni = () => tambahHari(0);

function parseJSON(str, fallback) {
    try { return str ? JSON.parse(str) : fallback; }
    catch { return fallback; }
}

// Simpan gambar base64 ke folder uploads/ dan kembalikan URL path
function saveBase64Upload(dataUrl, folder = "berkas", prefix = "file") {
    if (!dataUrl || typeof dataUrl !== "string") return dataUrl;
    if (!dataUrl.startsWith("data:image/")) return dataUrl;

    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
    if (!match) return "";

    const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], "base64");
    const safeFolder = folder === "lapangan" ? "lapangan" : "berkas";
    const safePrefix = String(prefix || "img").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);
    const filename = `${safePrefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    const fullPath = path.join(UPLOADS_ROOT, safeFolder, filename);
    fs.writeFileSync(fullPath, buffer);
    return `/api/uploads/${safeFolder}/${filename}`;
}

function saveBufferUpload(buffer, originalName = "file.jpg", folder = "berkas", prefix = "file") {
    const extRaw = path.extname(originalName || "").toLowerCase().replace(/[^a-z0-9.]/g, "");
    const ext = [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(extRaw) ? extRaw : ".jpg";
    const safeFolder = folder === "lapangan" ? "lapangan" : "berkas";
    const safePrefix = String(prefix || "img").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);
    const filename = `${safePrefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    const fullPath = path.join(UPLOADS_ROOT, safeFolder, filename);
    fs.writeFileSync(fullPath, buffer);
    return `/api/uploads/${safeFolder}/${filename}`;
}

// =====================================================
// INISIALISASI SKEMA & SEED DATA AWAL
// =====================================================
async function initDatabase() {
    const bootConn = await mysql.createConnection({
        host: DB_CONFIG.host,
        port: DB_CONFIG.port,
        user: DB_CONFIG.user,
        password: DB_CONFIG.password,
        multipleStatements: true,
        charset: "utf8mb4"
    });

    try {
        if (fs.existsSync(SCHEMA_PATH)) {
            const schemaSql = fs.readFileSync(SCHEMA_PATH, "utf-8");
            await bootConn.query(schemaSql);
        }
    } finally {
        await bootConn.end();
    }

    getPool();
    await ensureExtendedColumns();
    await seedDatabase();
}

async function ensureColumn(table, column, definition) {
    const row = await queryOne(
        `SELECT COUNT(*) AS c FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [DB_CONFIG.database, table, column]
    );
    if (!row || Number(row.c) === 0) {
        await query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
}

async function ensureExtendedColumns() {
    await ensureColumn("armada", "harga_harian", "BIGINT NULL DEFAULT NULL");
    await ensureColumn("armada", "harga_supir", "BIGINT NULL DEFAULT NULL");

    await ensureColumn("armada_pengajuan", "tipe", "VARCHAR(40) NOT NULL DEFAULT 'tambah'");
    await ensureColumn("armada_pengajuan", "armada_id", "VARCHAR(64) NULL");
    await ensureColumn("armada_pengajuan", "harga_harian", "BIGINT NULL DEFAULT NULL");
    await ensureColumn("armada_pengajuan", "harga_supir", "BIGINT NULL DEFAULT NULL");
    await ensureColumn("armada_pengajuan", "status_baru", "VARCHAR(40) NULL");

    await ensureColumn("dokumen_kendaraan", "penanggung", "VARCHAR(120) NULL");
    await ensureColumn("dokumen_kendaraan", "jenis_polis", "VARCHAR(64) NULL");
    await ensureColumn("dokumen_kendaraan", "risiko_sendiri", "BIGINT NOT NULL DEFAULT 0");
    await ensureColumn("dokumen_kendaraan", "premi", "BIGINT NOT NULL DEFAULT 0");
    await ensureColumn("dokumen_kendaraan", "keterangan", "TEXT NULL");

    await ensureColumn("keuangan_aset", "armada_id", "VARCHAR(64) NULL");
    await ensureColumn("keuangan_aset", "tanggal_perolehan", "VARCHAR(20) NULL");
    await ensureColumn("keuangan_aset", "umur_ekonomis_tahun", "INT NOT NULL DEFAULT 5");
    await ensureColumn("keuangan_aset", "nilai_residu", "BIGINT NOT NULL DEFAULT 0");
    await ensureColumn("keuangan_aset", "estimasi_total_km", "BIGINT NOT NULL DEFAULT 200000");
    await ensureColumn("keuangan_aset", "km_awal", "BIGINT NOT NULL DEFAULT 0");
    await ensureColumn("keuangan_aset", "km_terakhir_susut", "BIGINT NOT NULL DEFAULT 0");
    await ensureColumn("keuangan_aset", "akumulasi_penyusutan", "BIGINT NOT NULL DEFAULT 0");
    await ensureColumn("keuangan_aset", "status_aset", "VARCHAR(40) NOT NULL DEFAULT 'Aktif'");
    await ensureColumn("keuangan_aset", "tanggal_jual", "VARCHAR(20) NULL");
    await ensureColumn("keuangan_aset", "harga_jual", "BIGINT NOT NULL DEFAULT 0");
    await ensureColumn("keuangan_aset", "laba_rugi_jual", "BIGINT NOT NULL DEFAULT 0");
    await ensureColumn("keuangan_aset", "pengganti_untuk_id", "VARCHAR(64) NULL");
}

async function seedDatabase() {
    const uRow = await queryOne("SELECT COUNT(*) AS c FROM users");
    if (!uRow || uRow.c === 0) {
        const salt = bcrypt.genSaltSync(10);
        const rows = [
            ["U1", "Owner", "owner", bcrypt.hashSync("owner123", salt), "owner"],
            ["U2", "Admin IT", "adminit", bcrypt.hashSync("admin123", salt), "adminit"],
            ["U3", "Staff Administrasi", "administrasi", bcrypt.hashSync("admin123", salt), "administrasi"],
            ["U4", "Staff Lapangan", "lapangan", bcrypt.hashSync("lapangan123", salt), "lapangan"],
            ["U5", "Staff Keuangan", "keuangan", bcrypt.hashSync("uang123", salt), "keuangan"]
        ];
        for (const r of rows) {
            await query(
                "INSERT INTO users (id, nama, username, password_hash, role, aktif, bawaan) VALUES (?, ?, ?, ?, ?, 1, 1)",
                r
            );
        }
    }

    const tRow = await queryOne("SELECT COUNT(*) AS c FROM tarif");
    if (!tRow || tRow.c === 0) {
        const rows = [
            ["City car (Brio/Agya)", 300000, 200000, 30000],
            ["MPV (Avanza/Xenia)", 400000, 250000, 40000],
            ["SUV (Fortuner/Pajero)", 900000, 300000, 90000],
            ["Minibus (Hiace)", 700000, 300000, 70000]
        ];
        for (const r of rows) {
            await query("INSERT INTO tarif (jenis, harian, supir, denda) VALUES (?, ?, ?, ?)", r);
        }
    }

    const aRow = await queryOne("SELECT COUNT(*) AS c FROM armada");
    if (!aRow || aRow.c === 0) {
        const rows = [
            ["A1", "H 1234 AB", "Toyota Avanza", "MPV", 2022, 45200, 40000, "Disewa", "Numpang ID", "[]"],
            ["A2", "H 2345 CD", "Daihatsu Xenia", "MPV", 2021, 61800, 50000, "Tersedia", "Numpang ID", "[]"],
            ["A3", "H 3456 EF", "Honda Brio", "City car", 2023, 18900, 15000, "Tersedia", "Numpang ID", "[]"],
            ["A4", "H 4567 GH", "Toyota Fortuner", "SUV", 2022, 38400, 30000, "Tersedia", "Numpang ID", "[]"],
            ["A5", "H 5678 IJ", "Suzuki Ertiga", "MPV", 2020, 87300, 80000, "Servis", "Numpang ID", "[]"],
            ["A6", "H 6789 KL", "Toyota Hiace", "Minibus", 2021, 72100, 70000, "Tersedia", "Numpang ID", "[]"]
        ];
        for (const r of rows) {
            await query(
                "INSERT INTO armada (id, plat, nama, jenis, tahun, km, km_servis, status, pemilik, mou_ids_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                r
            );
        }
    }

    const sRow = await queryOne("SELECT COUNT(*) AS c FROM sopir");
    if (!sRow || sRow.c === 0) {
        const rows = [
            ["drv1", "Pak Hendra Wijaya", "6281211112222", "8 Tahun Pengalaman", "4.9", "Rute Dalam & Luar Kota, Ramah Keluarga"],
            ["drv2", "Mas Dimas Pratama", "6281233334444", "5 Tahun Pengalaman", "4.8", "Wisata Kuliner, Wisata Alam & City Tour"],
            ["drv3", "Pak Bambang Sutrisno", "6281255556666", "12 Tahun Pengalaman", "5.0", "Perjalanan Dinas VIP & Luar Kota"]
        ];
        for (const r of rows) {
            await query("INSERT INTO sopir (id, nama, telepon, pengalaman, rating, keahlian, aktif) VALUES (?, ?, ?, ?, ?, ?, 1)", r);
        }
    }

    const revRow = await queryOne("SELECT COUNT(*) AS c FROM driver_reviews");
    if (!revRow || revRow.c === 0) {
        await query(
            "INSERT INTO driver_reviews (driver_id, driver_name, reviewer, stars, comment) VALUES (?, ?, ?, ?, ?)",
            ["drv1", "Pak Hendra Wijaya", "Andi Saputra", 5, "Menyetir sangat halus, tepat waktu, dan hafal rute alternatif anti macet."]
        );
        await query(
            "INSERT INTO driver_reviews (driver_id, driver_name, reviewer, stars, comment) VALUES (?, ?, ?, ?, ?)",
            ["drv2", "Mas Dimas Pratama", "Siti Nurhaliza", 5, "Ramah sekali dan banyak rekomendasi tempat makan enak selama perjalanan."]
        );
    }

    const mRow = await queryOne("SELECT COUNT(*) AS c FROM mou");
    if (!mRow || mRow.c === 0) {
        await query(
            "INSERT INTO mou (id, jenis, judul, untuk, versi, status, pasal_json) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [
                "MOU-001", "Peraturan peminjaman", "Syarat Lepas Kunci", "Semua", 1, "Aktif",
                JSON.stringify([
                    "Penyewa wajib menunjukkan SIM A asli yang masih berlaku saat serah terima unit.",
                    "Penyewa wajib membawa KTP asli sebagai jaminan identitas.",
                    "Unit dikembalikan dalam kondisi bersih dengan bahan bakar sesuai saat diterima."
                ])
            ]
        );
        await query(
            "INSERT INTO mou (id, jenis, judul, untuk, versi, status, pasal_json) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [
                "MOU-002", "MoU", "MoU Digital Lepas Kunci", "Semua", 1, "Aktif",
                JSON.stringify([
                    "Jika terjadi kerusakan dan mobil harus masuk bengkel, penyewa wajib tetap membayar biaya sewa harian selama masa perbaikan di bengkel.",
                    "Biaya perbaikan bengkel tidak dibebankan kepada penyewa karena ditanggung asuransi."
                ])
            ]
        );
    }

    const pRow = await queryOne("SELECT COUNT(*) AS c FROM armada_pengajuan");
    if (!pRow || pRow.c === 0) {
        await query(
            "INSERT INTO armada_pengajuan (id, plat, nama, jenis, tahun, km, pemilik, mou_ids_json, catatan, pengaju, status, waktu) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                "PA-001", "H 7788 MN", "Mitsubishi Xpander", "MPV", 2023, 12000,
                "Mitra: Bapak Hendra", JSON.stringify(["MOU-002"]),
                "Data contoh: unit titipan mitra.", "Staff Administrasi", "Menunggu", new Date().toISOString()
            ]
        );
    }

    const srvRow = await queryOne("SELECT COUNT(*) AS c FROM servis");
    if (!srvRow || srvRow.c === 0) {
        await query(
            "INSERT INTO servis (id, armada_id, jenis, tanggal, bengkel, estimasi, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
            ["S1", "A5", "Servis berkala", tambahHari(-1), "Bengkel Jaya Motor", 1200000, "Proses"]
        );
    }

    const dokRow = await queryOne("SELECT COUNT(*) AS c FROM dokumen_kendaraan");
    if (!dokRow || dokRow.c === 0) {
        const docs = [
            ["D1", "A1", "STNK", "STNK-001", tambahHari(200), "Samsat", "-", 0, 0, "STNK aktif 5 tahunan"],
            ["D2", "A1", "Pajak", "PJK-001", tambahHari(120), "Samsat", "-", 0, 2800000, "Pajak tahunan PKB"],
            ["D3", "A2", "Pajak", "PJK-002", tambahHari(12), "Samsat", "-", 0, 2400000, "Segera perpanjang PKB tahunan"],
            ["D4", "A5", "KIR", "KIR-005", tambahHari(-5), "Dishub", "-", 0, 350000, "Uji berkala kendaraan"],
            ["D5", "A4", "Asuransi", "ASR-004", tambahHari(25), "Garda Oto", "All Risk", 300000, 4800000, "All Risk + perluasan banjir, bengkel rekanan resmi."],
            ["D6", "A3", "STNK", "STNK-003", tambahHari(400), "Samsat", "-", 0, 0, "STNK aktif 5 tahunan"]
        ];
        for (const d of docs) {
            await query(
                "INSERT INTO dokumen_kendaraan (id, armada_id, jenis, nomor, berlaku, penanggung, jenis_polis, risiko_sendiri, premi, keterangan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                d
            );
        }
    } else {
        // Lengkapi keterangan contoh asuransi pada D5 jika masih kosong
        await query(
            `UPDATE dokumen_kendaraan
             SET penanggung = COALESCE(NULLIF(penanggung, ''), 'Garda Oto'),
                 jenis_polis = COALESCE(NULLIF(jenis_polis, ''), 'All Risk'),
                 risiko_sendiri = CASE WHEN risiko_sendiri = 0 THEN 300000 ELSE risiko_sendiri END,
                 premi = CASE WHEN premi = 0 THEN 4800000 ELSE premi END,
                 keterangan = COALESCE(NULLIF(keterangan, ''), 'All Risk + perluasan banjir, bengkel rekanan resmi.')
             WHERE id = 'D5' AND jenis = 'Asuransi' AND (keterangan IS NULL OR keterangan = '')`
        );
    }

    const bkRow = await queryOne("SELECT COUNT(*) AS c FROM bookings");
    if (!bkRow || bkRow.c === 0) {
        let seedAcak = 20260;
        const acak = () => {
            seedAcak = (seedAcak * 1664525 + 1013904223) % 4294967296;
            return seedAcak / 4294967296;
        };
        const bobot = [0.8, 0.7, 0.9, 1.1, 1.0, 1.2, 1.5, 1.0, 0.8, 0.8, 0.9, 1.6];
        const nama = [
            "Budi Santoso", "Sari Wulandari", "PT Maju Jaya", "Rombongan PKK", "Andi Pratama", "Dewi Lestari",
            "CV Karya Mandiri", "Rina Kusuma", "Hendra Wijaya", "Yuni Astuti", "Bimo Saputra", "Lia Permata",
            "Agus Salim", "Nanda Putri", "Tour Semarang Trip", "Dedi Kurniawan"
        ];
        const armadaList = await query("SELECT * FROM armada");
        const tarifList = await query("SELECT * FROM tarif");
        const harianArmada = a => {
            const c = tarifList.find(x => String(x.jenis).toLowerCase().indexOf(String(a.jenis || "").toLowerCase()) === 0);
            if (c) return Number(c.harian);
            return a.jenis === "Minibus" ? 700000 : 400000;
        };
        const awal = tambahHari(-330);
        const akhir = tambahHari(-1);
        const sekarang = hariIni();
        let no = 0;

        await withTransaction(async conn => {
            for (const a of armadaList) {
                let kursor = tambahHari(Math.floor(acak() * 6), awal);
                while (kursor <= akhir) {
                    const w = bobot[new Date(kursor + "T00:00:00").getMonth()];
                    const lama = 1 + Math.floor(acak() * 4);
                    const selesai = tambahHari(lama - 1, kursor);
                    const lampau = selesai < sekarang;
                    const r = acak();
                    const status = lampau ? (r < 0.9 ? "Disetujui" : "Ditolak") : (r < 0.7 ? "Disetujui" : "Menunggu");
                    const supir = acak() < 0.35;
                    const total = Math.round(harianArmada(a) * lama * (supir ? 1.25 : 1));
                    no++;
                    await query(
                        `INSERT INTO bookings (
                            id, pelanggan, kontak, armada_id, mulai, selesai, tanggal_masuk, layanan,
                            sopir_status, berkas_status, total, dibayar, status, sumber, pembayaran_json, riwayat_json, extra_json
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', '{}')`,
                        [
                            "BK-" + String(no).padStart(3, "0"),
                            nama[Math.floor(acak() * nama.length)],
                            "08" + String(1000000000 + Math.floor(acak() * 899999999)).slice(0, 10),
                            a.id, kursor, selesai,
                            tambahHari(-(1 + Math.floor(acak() * 9)), kursor),
                            supir ? "Dengan supir" : "Lepas kunci",
                            supir ? (status === "Disetujui" ? "Bersedia" : "Belum ditanya") : "-",
                            status === "Disetujui" ? "Lengkap" : "Belum diperiksa",
                            total,
                            status === "Disetujui" ? (lampau ? total : Math.round(total / 2)) : 0,
                            status,
                            "Website"
                        ],
                        conn
                    );
                    kursor = tambahHari(lama + Math.round(acak() * 9 / w), kursor);
                }
            }

            const contohDepan = [
                { armada: armadaList.find(x => x.id === "A4") || armadaList[0], nama: "PT Maju Jaya", offset: 14, lama: 2, status: "Disetujui" },
                { armada: armadaList.find(x => x.id === "A6") || armadaList[0], nama: "Rombongan PKK", offset: 20, lama: 2, status: "Menunggu" }
            ];
            for (const c of contohDepan) {
                if (!c.armada) continue;
                no++;
                const m = tambahHari(c.offset);
                const s = tambahHari(c.offset + c.lama - 1);
                const total = Math.round(harianArmada(c.armada) * c.lama);
                await query(
                    `INSERT INTO bookings (
                        id, pelanggan, kontak, armada_id, mulai, selesai, tanggal_masuk, layanan,
                        sopir_status, berkas_status, total, dibayar, status, sumber, pembayaran_json, riwayat_json, extra_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Lepas kunci', '-', ?, ?, ?, ?, 'Website', '[]', '[]', '{}')`,
                    [
                        "BK-" + String(no).padStart(3, "0"),
                        c.nama, "081234567890", c.armada.id, m, s, sekarang,
                        c.status === "Disetujui" ? "Lengkap" : "Belum diperiksa",
                        total, c.status === "Disetujui" ? Math.round(total / 2) : 0, c.status
                    ],
                    conn
                );
            }
        });
    }

    const setCfgIfMissing = async (key, val) => {
        const row = await queryOne("SELECT `key` FROM system_config WHERE `key` = ?", [key]);
        if (!row) {
            await query("INSERT INTO system_config (`key`, value_json) VALUES (?, ?)", [key, JSON.stringify(val)]);
        }
    };

    await setCfgIfMissing("master", {
        "Kategori mobil": ["City car", "MPV", "SUV", "Minibus"],
        "Lokasi pengambilan": ["Kantor pusat", "Bandara", "Stasiun"],
        "Metode pembayaran": ["QRIS", "Transfer bank", "Tunai"],
        "Kategori pengeluaran": ["Servis", "BBM", "Gaji", "Operasional"]
    });

    await setCfgIfMissing("website", {
        hero: { judul: "Sewa Mobil Mudah, Perjalanan Nyaman", sub: "Armada terawat, harga transparan, layanan siap membantu.", tombol: "Pesan Sekarang" },
        banner: { promoId: "", teks: "" },
        pengumuman: { aktif: false, teks: "" },
        kontak: { wa: "6283840207401", email: "halo@numpang.id", alamat: "Semarang, Indonesia", jam: "08.00 - 20.00" },
        faq: [{ t: "Apa syarat sewa mobil?", j: "KTP dan SIM A yang masih berlaku." }],
        diubah: null
    });

    await setCfgIfMissing("sistemIT", {
        komponen: [
            { nama: "Server aplikasi", persen: 99.8 },
            { nama: "Database", persen: 99.5 },
            { nama: "Integrasi pembayaran (QRIS)", persen: 98.2 },
            { nama: "Penyimpanan tersedia", persen: 76 },
            { nama: "Keberhasilan backup", persen: 100 }
        ],
        akses: {
            "Dashboard": ["owner", "adminit", "administrasi", "lapangan", "keuangan"],
            "Booking": ["owner", "administrasi"],
            "Jadwal": ["owner", "administrasi", "lapangan"],
            "Armada": ["owner", "administrasi", "lapangan"],
            "Cek keluar / cek kembali": ["lapangan"],
            "Uang masuk / keluar": ["owner", "keuangan"],
            "Payroll": ["owner", "keuangan"],
            "Laporan": ["owner", "keuangan"],
            "Ekspor CSV": ["owner", "keuangan"],
            "Tarif dan promo": ["adminit"],
            "Konten website": ["adminit"],
            "Manajemen user": ["adminit"],
            "Role dan hak akses": ["adminit"],
            "Konfigurasi sistem": ["adminit"],
            "Backup dan restore": ["adminit"],
            "Log aktivitas": ["owner", "adminit"],
            "Data master": ["owner", "adminit"]
        },
        integrasi: [
            { nama: "Pembayaran QRIS", ket: "Pencatatan pembayaran otomatis", aktif: true, cek: null },
            { nama: "WhatsApp Notifikasi", ket: "Pengiriman info booking ke pelanggan", aktif: true, cek: null },
            { nama: "Email (SMTP)", ket: "Pengiriman kontrak dan invoice", aktif: true, cek: null },
            { nama: "Google Maps", ket: "Lokasi jemput dan antar", aktif: false, cek: null }
        ],
        konfig: {
            namaUsaha: "Numpang ID",
            zona: "WIB",
            dpMinimal: 30,
            batasLunasJam: 24,
            dendaPerJam: 10,
            sesiMenit: 30,
            maintenance: false,
            pesanMaintenance: "Sistem sedang dalam pemeliharaan. Mohon tunggu informasi berikutnya."
        }
    });
}

// =====================================================
// SYNC VERSION & CONFIG
// =====================================================
async function getSyncVersion() {
    const row = await queryOne("SELECT version FROM sync_meta WHERE id = 1");
    return row ? Number(row.version) : 1;
}

async function bumpSyncVersion(conn = null) {
    await query("UPDATE sync_meta SET version = version + 1 WHERE id = 1", [], conn);
    const row = await queryOne("SELECT version FROM sync_meta WHERE id = 1", [], conn);
    return row ? Number(row.version) : 1;
}

async function getConfig(key, fallback) {
    const row = await queryOne("SELECT value_json FROM system_config WHERE `key` = ?", [key]);
    return row ? parseJSON(row.value_json, fallback) : fallback;
}

async function setConfig(key, val, conn = null) {
    await query(
        `INSERT INTO system_config (\`key\`, value_json)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
        [key, JSON.stringify(val)],
        conn
    );
}

// =====================================================
// BANGUN STATE LENGKAP DARI MYSQL -> FORMAT FRONTEND
// =====================================================
async function getFullState() {
    const [
        usersRaw, sistemCfg, tiketRows, logsRows, armadaRows, pengRows, sopirRows,
        bookingRows, berkasRows, reqRows, jadwalRows, cekRows, servisRows, dokRows,
        periksaRows, rusakRows, mouRows, ksRows, batalRows, noDokRows,
        umRows, ukRows, blRows, ptRows, qrisRows, pryRows, asetRows, rfRows, jrnRows, bhRows,
        notifRows, tarifRows, promoRows, websiteCfg, masterCfg, backupRows
    ] = await Promise.all([
        query("SELECT id, nama, username, role, aktif, bawaan FROM users ORDER BY created_at, id"),
        getConfig("sistemIT", {}),
        query("SELECT * FROM tiket ORDER BY waktu DESC"),
        query("SELECT * FROM log_aktivitas ORDER BY id DESC LIMIT 200"),
        query("SELECT * FROM armada ORDER BY id"),
        query("SELECT * FROM armada_pengajuan ORDER BY waktu DESC"),
        query("SELECT * FROM sopir ORDER BY id"),
        query("SELECT * FROM bookings ORDER BY id"),
        query("SELECT * FROM booking_berkas ORDER BY id"),
        query("SELECT * FROM booking_requests ORDER BY waktu DESC"),
        query("SELECT * FROM jadwal ORDER BY mulai, id"),
        query("SELECT * FROM cek_kendaraan ORDER BY waktu DESC"),
        query("SELECT * FROM servis ORDER BY tanggal DESC, id DESC"),
        query("SELECT * FROM dokumen_kendaraan ORDER BY id"),
        query("SELECT * FROM pemeriksaan_armada ORDER BY waktu DESC"),
        query("SELECT * FROM laporan_kerusakan ORDER BY waktu DESC"),
        query("SELECT * FROM mou ORDER BY id"),
        query("SELECT * FROM kerja_sama ORDER BY id DESC"),
        query("SELECT * FROM pembatalan ORDER BY waktu DESC"),
        query("SELECT * FROM nomor_dokumen"),
        query("SELECT * FROM keuangan_uang_masuk ORDER BY tanggal DESC, id DESC"),
        query("SELECT * FROM keuangan_uang_keluar ORDER BY tanggal DESC, id DESC"),
        query("SELECT * FROM keuangan_booking_lunas ORDER BY tanggal DESC, id DESC"),
        query("SELECT * FROM keuangan_piutang ORDER BY id DESC"),
        query("SELECT * FROM keuangan_qris ORDER BY id DESC"),
        query("SELECT * FROM keuangan_payroll ORDER BY id DESC"),
        query("SELECT * FROM keuangan_aset ORDER BY id DESC"),
        query("SELECT * FROM keuangan_refund ORDER BY id DESC"),
        query("SELECT * FROM keuangan_jurnal ORDER BY id DESC"),
        query("SELECT * FROM keuangan_bagi_hasil ORDER BY id DESC"),
        query("SELECT * FROM notifikasi ORDER BY waktu DESC"),
        query("SELECT jenis, harian, supir, denda FROM tarif ORDER BY id"),
        query("SELECT * FROM promo ORDER BY mulai DESC, id DESC"),
        getConfig("website", {}),
        getConfig("master", {}),
        query("SELECT * FROM backups ORDER BY waktu DESC LIMIT 3")
    ]);

    const users = usersRaw.map(u => ({
        id: u.id, nama: u.nama, username: u.username, role: u.role, aktif: !!u.aktif, bawaan: !!u.bawaan
    }));

    const tiketAll = tiketRows.map(t => ({
        id: t.id, dari: t.dari, pelapor: t.pelapor, tujuan: parseJSON(t.tujuan_json, []),
        kategori: t.kategori, komponen: t.komponen, prioritas: t.prioritas, dampak: t.dampak,
        judul: t.judul, deskripsi: t.deskripsi, status: t.status, disiarkan: !!t.disiarkan,
        waktu: t.waktu, dibuat: t.waktu, selesai: t.selesai, diputus: t.diputus
    }));

    const numpangSistemIT = {
        ...sistemCfg,
        users,
        tiket: tiketAll.filter(t => t.dari === "adminit"),
        log: logsRows.filter(l => l.sumber === "Admin IT").map(l => ({ waktu: l.waktu, aksi: l.aksi }))
    };

    const numpangArmada = armadaRows.map(a => ({
        id: a.id, plat: a.plat, nama: a.nama, jenis: a.jenis, tahun: a.tahun,
        km: Number(a.km), kmServis: Number(a.km_servis), status: a.status,
        pemilik: a.pemilik, mouIds: parseJSON(a.mou_ids_json, []),
        hargaHarian: a.harga_harian !== null && a.harga_harian !== undefined ? Number(a.harga_harian) : null,
        hargaSupir: a.harga_supir !== null && a.harga_supir !== undefined ? Number(a.harga_supir) : null
    }));

    const numpangArmadaPengajuan = pengRows.map(p => ({
        id: p.id,
        tipe: p.tipe || "tambah",
        armadaId: p.armada_id || "",
        plat: p.plat, nama: p.nama, jenis: p.jenis, tahun: p.tahun, km: Number(p.km),
        pemilik: p.pemilik, mouIds: parseJSON(p.mou_ids_json, []),
        hargaHarian: p.harga_harian !== null && p.harga_harian !== undefined ? Number(p.harga_harian) : null,
        hargaSupir: p.harga_supir !== null && p.harga_supir !== undefined ? Number(p.harga_supir) : null,
        statusBaru: p.status_baru || "",
        catatan: p.catatan,
        pengaju: p.pengaju, status: p.status, alasan: p.alasan, waktu: p.waktu, diputus: p.diputus
    }));

    const numpangSopir = sopirRows.map(s => ({
        id: s.id, nama: s.nama, telepon: s.telepon, pengalaman: s.pengalaman,
        rating: s.rating, keahlian: s.keahlian, aktif: !!s.aktif
    }));

    const numpangBooking = bookingRows.map(b => ({
        ...parseJSON(b.extra_json, {}),
        id: b.id, pelanggan: b.pelanggan, kontak: b.kontak, armadaId: b.armada_id,
        mulai: b.mulai, selesai: b.selesai, tanggalMasuk: b.tanggal_masuk, layanan: b.layanan,
        sopirId: b.sopir_id, sopirNama: b.sopir_nama, sopirUsulan: b.sopir_usulan,
        sopirStatus: b.sopir_status, berkasStatus: b.berkas_status,
        simSetuju: !!b.sim_setuju, mouSetuju: !!b.mou_setuju,
        total: Number(b.total), dibayar: Number(b.dibayar), status: b.status, sumber: b.sumber,
        lokasi: b.lokasi, jam: b.jam, batasBayar: b.batas_bayar, alasan: b.alasan,
        disetujuiAt: b.disetujui_at, dibatalkanAt: b.dibatalkan_at, lunasAt: b.lunas_at,
        promoKode: b.promo_kode, diskon: Number(b.diskon || 0),
        pembayaran: parseJSON(b.pembayaran_json, []),
        riwayat: parseJSON(b.riwayat_json, [])
    }));

    const numpangBerkas = {};
    berkasRows.forEach(f => {
        if (!numpangBerkas[f.booking_id]) numpangBerkas[f.booking_id] = [];
        numpangBerkas[f.booking_id].push({ jenis: f.jenis, nama: f.nama_file, data: f.file_path });
    });

    const numpangBookingRequest = reqRows.map(r => ({
        id: r.id, pelanggan: r.pelanggan, kontak: r.kontak, armadaId: r.armada_id,
        mulai: r.mulai, selesai: r.selesai, layanan: r.layanan,
        prioritas: r.prioritas, catatan: r.catatan, status: r.status, waktu: r.waktu
    }));

    const numpangJadwal = jadwalRows.map(j => ({
        id: j.id, bookingId: j.booking_id, armadaId: j.armada_id, sopirId: j.sopir_id,
        sopir: j.sopir, pelanggan: j.pelanggan, mulai: j.mulai, selesai: j.selesai,
        lokasi: j.lokasi, jam: j.jam, layanan: j.layanan, status: j.status,
        kmKeluar: j.km_keluar !== null ? Number(j.km_keluar) : null,
        kmKembali: j.km_kembali !== null ? Number(j.km_kembali) : null
    }));

    const numpangCekKendaraan = cekRows.map(c => ({
        ...parseJSON(c.extra_json, {}),
        id: c.id, jadwalId: c.jadwal_id, bookingId: c.booking_id, armadaId: c.armada_id,
        jenis: c.jenis, km: Number(c.km), bbm: c.bbm, kondisi: c.kondisi,
        checklist: parseJSON(c.checklist_json, []), catatan: c.catatan,
        foto: parseJSON(c.foto_paths_json, []), waktu: c.waktu, petugas: c.petugas
    }));

    const numpangServis = servisRows.map(s => ({
        id: s.id, armadaId: s.armada_id, jenis: s.jenis, tanggal: s.tanggal,
        bengkel: s.bengkel, estimasi: Number(s.estimasi),
        biayaAkhir: s.biaya_akhir !== null ? Number(s.biaya_akhir) : null,
        catatan: s.catatan, status: s.status
    }));

    const numpangDokumen = dokRows.map(d => ({
        id: d.id, armadaId: d.armada_id, jenis: d.jenis, nomor: d.nomor, berlaku: d.berlaku,
        penanggung: d.penanggung || "", jenisPolis: d.jenis_polis || "",
        risikoSendiri: Number(d.risiko_sendiri || 0), premi: Number(d.premi || 0),
        keterangan: d.keterangan || ""
    }));

    const numpangPemeriksaan = periksaRows.map(p => ({
        id: p.id, plat: p.plat, nama: p.nama, jenis: p.jenis, tahun: p.tahun, km: Number(p.km),
        hasil: p.hasil, masalah: parseJSON(p.masalah_json, []), catatan: p.catatan,
        waktu: p.waktu, petugas: p.petugas
    }));

    const numpangKerusakan = rusakRows.map(k => ({
        ...parseJSON(k.extra_json, {}),
        id: k.id, armadaId: k.armada_id, jadwalId: k.jadwal_id, pelanggan: k.pelanggan,
        tingkat: k.tingkat, deskripsi: k.deskripsi, foto: k.foto_path,
        estimasi: Number(k.estimasi), status: k.status, waktu: k.waktu, pelapor: k.pelapor
    }));

    const numpangMou = mouRows.map(m => ({
        id: m.id, jenis: m.jenis, judul: m.judul, untuk: m.untuk,
        versi: Number(m.versi), status: m.status, pasal: parseJSON(m.pasal_json, [])
    }));

    const numpangKerjaSama = ksRows.map(k => ({
        ...parseJSON(k.extra_json, {}),
        id: k.id, jenis: k.jenis, mitra: k.mitra, kontak: k.kontak, kendaraan: k.kendaraan,
        plat: k.plat, tahun: k.tahun, mulai: k.mulai, selesai: k.selesai, skema: k.skema,
        nilai: Number(k.nilai || 0), ketentuan: k.ketentuan, status: k.status, tiketId: k.tiket_id,
        armadaDiajukan: !!k.armada_diajukan, diputus: k.diputus,
        alasanBatal: k.alasan_batal, dibatalkanAt: k.dibatalkan_at
    }));

    const numpangPembatalan = batalRows.map(p => ({
        id: p.id, jenis: p.jenis, ref: p.ref, pihak: p.pihak, alasan: p.alasan,
        jumlah: Number(p.jumlah), refundId: p.refund_id, waktu: p.waktu, oleh: p.oleh
    }));

    const numpangNomorDokumen = {};
    noDokRows.forEach(n => {
        numpangNomorDokumen[n.ref] = {
            ...parseJSON(n.extra_json, {}),
            mou: n.mou, mouTgl: n.mou_tgl, sj: n.sj, sjTgl: n.sj_tgl,
            pks: n.pks, pksTgl: n.pks_tgl, ttd: !!n.ttd
        };
    });

    const numpangKeuangan = {
        uangMasuk: umRows.map(x => ({ ...x, jumlah: Number(x.jumlah), bookingId: x.booking_id })),
        uangKeluar: ukRows.map(x => ({ ...x, jumlah: Number(x.jumlah) })),
        bookingLunas: blRows.map(x => ({ ...x, total: Number(x.total) })),
        piutang: ptRows.map(x => ({
            id: x.id, booking: x.booking, pelanggan: x.pelanggan, total: Number(x.total),
            dibayar: Number(x.dibayar), jatuhTempo: x.jatuh_tempo, status: x.status
        })),
        qris: qrisRows.map(x => ({ ...x, nominal: Number(x.nominal), diterima: Number(x.diterima) })),
        payroll: pryRows.map(x => ({ ...x, gaji: Number(x.gaji) })),
        aset: asetRows.map(x => ({
            id: x.id,
            armadaId: x.armada_id || "",
            kode: x.kode || "",
            kendaraan: x.kendaraan || "",
            plat: x.plat || "",
            kepemilikan: x.kepemilikan || "Perusahaan",
            harga: Number(x.harga || 0),
            kondisi: x.kondisi || "Baik",
            tanggalPerolehan: x.tanggal_perolehan || "",
            umurEkonomisTahun: Number(x.umur_ekonomis_tahun || 5),
            nilaiResidu: Number(x.nilai_residu || 0),
            estimasiTotalKm: Number(x.estimasi_total_km || 200000),
            kmAwal: Number(x.km_awal || 0),
            kmTerakhirSusut: Number(x.km_terakhir_susut || 0),
            akumulasiPenyusutan: Number(x.akumulasi_penyusutan || 0),
            statusAset: x.status_aset || "Aktif",
            tanggalJual: x.tanggal_jual || "",
            hargaJual: Number(x.harga_jual || 0),
            labaRugiJual: Number(x.laba_rugi_jual || 0),
            penggantiUntukId: x.pengganti_untuk_id || ""
        })),
        refund: rfRows.map(x => ({ ...x, jumlah: Number(x.jumlah) })),
        jurnal: jrnRows.map(x => ({ ...x, debit: Number(x.debit), kredit: Number(x.kredit) })),
        bagiHasil: bhRows.map(x => ({ ...x, nominal: Number(x.nominal) }))
    };

    const numpangNotifikasi = notifRows.map(n => ({
        id: n.id, pengirim: n.pengirim, penerima: n.penerima, judul: n.judul,
        pesan: n.pesan, kategori: n.kategori, waktu: n.waktu, dibaca: !!n.dibaca
    }));

    const numpangTiketMasuk = tiketAll.filter(t => t.dari !== "adminit");
    const numpangLogAktivitas = logsRows.filter(l => l.sumber !== "Admin IT").map(l => ({
        waktu: l.waktu, pelaku: l.pelaku, aksi: l.aksi
    }));

    const numpangTarif = tarifRows.map(t => ({
        jenis: t.jenis, harian: Number(t.harian), supir: Number(t.supir), denda: Number(t.denda)
    }));
    const numpangPromo = promoRows.map(p => ({
        id: p.id, kode: p.kode, judul: p.judul, diskon: Number(p.diskon),
        mulai: p.mulai, selesai: p.selesai, aktif: !!p.aktif
    }));
    const numpangBackupIT = backupRows.map(b => ({
        id: b.id, waktu: b.waktu, ukuran: Number(b.ukuran), data: parseJSON(b.data_json, {})
    }));
    const numpangUserNonaktif = users.filter(u => !u.aktif).map(u => u.username);
    const ROLE_URL = { owner: "owner.html", adminit: "adminit.html", administrasi: "administrasi.html", lapangan: "lapangan.html", keuangan: "staffkeuangan.html" };
    const numpangAkunBaru = users.filter(u => !u.bawaan).map(u => ({
        u: u.username, p: "", nama: u.nama, role: u.role, url: ROLE_URL[u.role] || "index.html"
    }));

    return {
        numpangSistemIT,
        numpangAkunBaru,
        numpangArmada,
        numpangArmadaPengajuan,
        numpangSopir,
        numpangBooking,
        numpangBerkas,
        numpangBookingRequest,
        numpangJadwal,
        numpangCekKendaraan,
        numpangServis,
        numpangDokumen,
        numpangPemeriksaan,
        numpangKerusakan,
        numpangMou,
        numpangKerjaSama,
        numpangPembatalan,
        numpangNomorDokumen,
        numpangKeuangan,
        numpangNotifikasi,
        numpangTiketMasuk,
        numpangLogAktivitas,
        numpangTarif,
        numpangPromo,
        numpangWebsite: websiteCfg,
        numpangMaster: masterCfg,
        numpangBackupIT,
        numpangUserNonaktif
    };
}

// =====================================================
// SIMPAN PERUBAHAN STATE DARI FRONTEND -> TABEL MYSQL
// =====================================================
async function saveStateKey(key, value, retried = false) {
    try {
        await withTransaction(async conn => {
            switch (key) {
                case "numpangArmada": {
                    const list = Array.isArray(value) ? value : [];
                    await query("DELETE FROM armada", [], conn);
                    for (const a of list) {
                        const hh = a.hargaHarian !== null && a.hargaHarian !== undefined && a.hargaHarian !== "" && Number(a.hargaHarian) > 0 ? Math.round(Number(a.hargaHarian)) : null;
                        const hs = a.hargaSupir !== null && a.hargaSupir !== undefined && a.hargaSupir !== "" && !isNaN(Number(a.hargaSupir)) && Number(a.hargaSupir) >= 0 ? Math.round(Number(a.hargaSupir)) : null;
                        await query(
                            "INSERT INTO armada (id, plat, nama, jenis, tahun, km, km_servis, status, pemilik, mou_ids_json, harga_harian, harga_supir) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                            [String(a.id || ""), String(a.plat || "").trim(), String(a.nama || ""), a.jenis || "MPV", a.tahun || null, Number(a.km || 0), Number(a.kmServis || 0), a.status || "Tersedia", a.pemilik || "Numpang ID", JSON.stringify(a.mouIds || []), hh, hs],
                            conn
                        );
                    }
                    break;
                }
                case "numpangArmadaPengajuan": {
                    const list = Array.isArray(value) ? value : [];
                    await query("DELETE FROM armada_pengajuan", [], conn);
                    for (const p of list) {
                        const hh = p.hargaHarian !== null && p.hargaHarian !== undefined && p.hargaHarian !== "" && Number(p.hargaHarian) > 0 ? Math.round(Number(p.hargaHarian)) : null;
                        const hs = p.hargaSupir !== null && p.hargaSupir !== undefined && p.hargaSupir !== "" && !isNaN(Number(p.hargaSupir)) && Number(p.hargaSupir) >= 0 ? Math.round(Number(p.hargaSupir)) : null;
                        await query(
                            "INSERT INTO armada_pengajuan (id, tipe, armada_id, plat, nama, jenis, tahun, km, pemilik, mou_ids_json, harga_harian, harga_supir, status_baru, catatan, pengaju, status, alasan, waktu, diputus) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                            [
                                String(p.id || ""), p.tipe || "tambah", p.armadaId ? String(p.armadaId).slice(0, 64) : null,
                                String(p.plat || "").trim(), String(p.nama || ""), p.jenis || "MPV",
                                p.tahun || null, Number(p.km || 0), p.pemilik || "Numpang ID",
                                JSON.stringify(p.mouIds || []), hh, hs, p.statusBaru ? String(p.statusBaru).slice(0, 40) : null,
                                p.catatan || "", p.pengaju || "", p.status || "Menunggu",
                                p.alasan || "", p.waktu ? String(p.waktu).slice(0, 40) : new Date().toISOString(),
                                p.diputus ? String(p.diputus).slice(0, 40) : null
                            ],
                            conn
                        );
                    }
                    break;
                }
            case "numpangSopir": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM sopir", [], conn);
                for (const s of list) {
                    await query(
                        "INSERT INTO sopir (id, nama, telepon, pengalaman, rating, keahlian, aktif) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        [s.id, s.nama, s.telepon || "", s.pengalaman || "", String(s.rating || "4.8"), s.keahlian || "", s.aktif === false ? 0 : 1],
                        conn
                    );
                }
                break;
            }
            case "numpangBooking": {
                const list = Array.isArray(value) ? value : [];
                const ids = list.map(b => b.id).filter(Boolean);
                const existing = (await query("SELECT id FROM bookings", [], conn)).map(r => r.id);
                for (const eid of existing) {
                    if (!ids.includes(eid)) await query("DELETE FROM bookings WHERE id = ?", [eid], conn);
                }
                const known = new Set([
                    "id", "pelanggan", "kontak", "armadaId", "mulai", "selesai", "tanggalMasuk", "layanan",
                    "sopirId", "sopirNama", "sopirUsulan", "sopirStatus", "berkasStatus", "simSetuju", "mouSetuju",
                    "total", "dibayar", "status", "sumber", "lokasi", "jam", "batasBayar", "alasan",
                    "disetujuiAt", "dibatalkanAt", "lunasAt", "promoKode", "diskon", "pembayaran", "riwayat"
                ]);
                for (const b of list) {
                    const extra = {};
                    Object.keys(b).forEach(k => { if (!known.has(k)) extra[k] = b[k]; });
                    await query(
                        `INSERT INTO bookings (
                            id, pelanggan, kontak, armada_id, mulai, selesai, tanggal_masuk, layanan,
                            sopir_id, sopir_nama, sopir_usulan, sopir_status, berkas_status,
                            sim_setuju, mou_setuju, total, dibayar, status, sumber, lokasi, jam,
                            batas_bayar, alasan, disetujui_at, dibatalkan_at, lunas_at, promo_kode, diskon,
                            pembayaran_json, riwayat_json, extra_json
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ON DUPLICATE KEY UPDATE
                            pelanggan=VALUES(pelanggan), kontak=VALUES(kontak), armada_id=VALUES(armada_id),
                            mulai=VALUES(mulai), selesai=VALUES(selesai), tanggal_masuk=VALUES(tanggal_masuk),
                            layanan=VALUES(layanan), sopir_id=VALUES(sopir_id), sopir_nama=VALUES(sopir_nama),
                            sopir_usulan=VALUES(sopir_usulan), sopir_status=VALUES(sopir_status),
                            berkas_status=VALUES(berkas_status), sim_setuju=VALUES(sim_setuju),
                            mou_setuju=VALUES(mou_setuju), total=VALUES(total), dibayar=VALUES(dibayar),
                            status=VALUES(status), sumber=VALUES(sumber), lokasi=VALUES(lokasi), jam=VALUES(jam),
                            batas_bayar=VALUES(batas_bayar), alasan=VALUES(alasan), disetujui_at=VALUES(disetujui_at),
                            dibatalkan_at=VALUES(dibatalkan_at), lunas_at=VALUES(lunas_at),
                            promo_kode=VALUES(promo_kode), diskon=VALUES(diskon),
                            pembayaran_json=VALUES(pembayaran_json), riwayat_json=VALUES(riwayat_json),
                            extra_json=VALUES(extra_json)`,
                        [
                            b.id, b.pelanggan || "", b.kontak || "", b.armadaId || "",
                            b.mulai || "", b.selesai || "", b.tanggalMasuk || hariIni(), b.layanan || "Lepas kunci",
                            b.sopirId || null, b.sopirNama || null, b.sopirUsulan || null,
                            b.sopirStatus || "-", b.berkasStatus || "Belum diperiksa",
                            b.simSetuju ? 1 : 0, b.mouSetuju ? 1 : 0,
                            Number(b.total || 0), Number(b.dibayar || 0),
                            b.status || "Menunggu", b.sumber || "Website",
                            b.lokasi || null, b.jam || null, b.batasBayar || null, b.alasan || null,
                            b.disetujuiAt || null, b.dibatalkanAt || null, b.lunasAt || null,
                            b.promoKode || null, Number(b.diskon || 0),
                            JSON.stringify(b.pembayaran || []), JSON.stringify(b.riwayat || []),
                            JSON.stringify(extra)
                        ],
                        conn
                    );
                }
                break;
            }
            case "numpangBerkas": {
                const map = value && typeof value === "object" ? value : {};
                await query("DELETE FROM booking_berkas", [], conn);
                for (const [bookingId, arr] of Object.entries(map)) {
                    const exists = await queryOne("SELECT id FROM bookings WHERE id = ?", [bookingId], conn);
                    if (!exists || !Array.isArray(arr)) continue;
                    for (let idx = 0; idx < arr.length; idx++) {
                        const f = arr[idx];
                        const fileUrl = saveBase64Upload(f.data, "berkas", `${bookingId}-${f.jenis || idx}`);
                        await query(
                            "INSERT INTO booking_berkas (booking_id, jenis, nama_file, file_path) VALUES (?, ?, ?, ?)",
                            [bookingId, f.jenis || "Berkas", f.nama || "file.jpg", fileUrl],
                            conn
                        );
                    }
                }
                break;
            }
            case "numpangBookingRequest": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM booking_requests", [], conn);
                for (const r of list) {
                    await query(
                        "INSERT INTO booking_requests (id, pelanggan, kontak, armada_id, mulai, selesai, layanan, prioritas, catatan, status, waktu) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [r.id, r.pelanggan, r.kontak || "", r.armadaId || "", r.mulai, r.selesai, r.layanan || "Lepas kunci", r.prioritas || "Biasa", r.catatan || "", r.status || "Dikirim", r.waktu || new Date().toISOString()],
                        conn
                    );
                }
                break;
            }
            case "numpangJadwal": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM jadwal", [], conn);
                for (const j of list) {
                    await query(
                        "INSERT INTO jadwal (id, booking_id, armada_id, sopir_id, sopir, pelanggan, mulai, selesai, lokasi, jam, layanan, status, km_keluar, km_kembali) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [j.id, j.bookingId || null, j.armadaId || "", j.sopirId || null, j.sopir || null, j.pelanggan || "", j.mulai || "", j.selesai || "", j.lokasi || "", j.jam || "", j.layanan || "", j.status || "Terjadwal", j.kmKeluar ?? null, j.kmKembali ?? null],
                        conn
                    );
                }
                break;
            }
            case "numpangCekKendaraan": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM cek_kendaraan", [], conn);
                const known = new Set(["id", "jadwalId", "bookingId", "armadaId", "jenis", "km", "bbm", "kondisi", "checklist", "catatan", "foto", "waktu", "petugas"]);
                for (let idx = 0; idx < list.length; idx++) {
                    const c = list[idx];
                    const fotos = Array.isArray(c.foto)
                        ? c.foto.map((f, fi) => saveBase64Upload(f, "lapangan", `cek-${c.id || idx}-${fi}`))
                        : [];
                    const extra = {};
                    Object.keys(c).forEach(k => { if (!known.has(k)) extra[k] = c[k]; });
                    await query(
                        "INSERT INTO cek_kendaraan (id, jadwal_id, booking_id, armada_id, jenis, km, bbm, kondisi, checklist_json, catatan, foto_paths_json, waktu, petugas, extra_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [c.id || `CK-${Date.now()}-${idx}`, c.jadwalId || null, c.bookingId || null, c.armadaId || "", c.jenis || "Keluar", Number(c.km || 0), c.bbm || "", c.kondisi || "", JSON.stringify(c.checklist || []), c.catatan || "", JSON.stringify(fotos), c.waktu || new Date().toISOString(), c.petugas || "", JSON.stringify(extra)],
                        conn
                    );
                }
                break;
            }
            case "numpangServis": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM servis", [], conn);
                for (const s of list) {
                    await query(
                        "INSERT INTO servis (id, armada_id, jenis, tanggal, bengkel, estimasi, biaya_akhir, catatan, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [s.id, s.armadaId, s.jenis, s.tanggal, s.bengkel || "", Number(s.estimasi || 0), s.biayaAkhir ?? null, s.catatan || "", s.status || "Dijadwalkan"],
                        conn
                    );
                }
                break;
            }
            case "numpangDokumen": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM dokumen_kendaraan", [], conn);
                for (const d of list) {
                    await query(
                        "INSERT INTO dokumen_kendaraan (id, armada_id, jenis, nomor, berlaku, penanggung, jenis_polis, risiko_sendiri, premi, keterangan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [
                            d.id, d.armadaId, d.jenis, d.nomor || "-", d.berlaku,
                            d.penanggung || "", d.jenisPolis || "",
                            Number(d.risikoSendiri || 0), Number(d.premi || 0), d.keterangan || ""
                        ],
                        conn
                    );
                }
                break;
            }
            case "numpangPemeriksaan": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM pemeriksaan_armada", [], conn);
                for (const p of list) {
                    await query(
                        "INSERT INTO pemeriksaan_armada (id, plat, nama, jenis, tahun, km, hasil, masalah_json, catatan, waktu, petugas) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [p.id, p.plat, p.nama, p.jenis, p.tahun || null, Number(p.km || 0), p.hasil, JSON.stringify(p.masalah || []), p.catatan || "", p.waktu || new Date().toISOString(), p.petugas || ""],
                        conn
                    );
                }
                break;
            }
            case "numpangKerusakan": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM laporan_kerusakan", [], conn);
                const known = new Set(["id", "armadaId", "jadwalId", "pelanggan", "tingkat", "deskripsi", "foto", "estimasi", "status", "waktu", "pelapor"]);
                for (let idx = 0; idx < list.length; idx++) {
                    const k = list[idx];
                    const fotoUrl = k.foto ? saveBase64Upload(k.foto, "lapangan", `rusak-${k.id || idx}`) : "";
                    const extra = {};
                    Object.keys(k).forEach(key2 => { if (!known.has(key2)) extra[key2] = k[key2]; });
                    await query(
                        "INSERT INTO laporan_kerusakan (id, armada_id, jadwal_id, pelanggan, tingkat, deskripsi, foto_path, estimasi, status, waktu, pelapor, extra_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [k.id, k.armadaId, k.jadwalId || null, k.pelanggan || "", k.tingkat || "Ringan", k.deskripsi || "", fotoUrl, Number(k.estimasi || 0), k.status || "Dilaporkan", k.waktu || new Date().toISOString(), k.pelapor || "", JSON.stringify(extra)],
                        conn
                    );
                }
                break;
            }
            case "numpangMou": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM mou", [], conn);
                for (const m of list) {
                    await query(
                        "INSERT INTO mou (id, jenis, judul, untuk, versi, status, pasal_json) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        [m.id, m.jenis, m.judul, m.untuk || "Semua", Number(m.versi || 1), m.status || "Aktif", JSON.stringify(m.pasal || [])],
                        conn
                    );
                }
                break;
            }
            case "numpangKerjaSama": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM kerja_sama", [], conn);
                const known = new Set(["id", "jenis", "mitra", "kontak", "kendaraan", "plat", "tahun", "mulai", "selesai", "skema", "nilai", "ketentuan", "status", "tiketId", "armadaDiajukan", "diputus", "alasanBatal", "dibatalkanAt"]);
                for (const k of list) {
                    const extra = {};
                    Object.keys(k).forEach(key2 => { if (!known.has(key2)) extra[key2] = k[key2]; });
                    await query(
                        "INSERT INTO kerja_sama (id, jenis, mitra, kontak, kendaraan, plat, tahun, mulai, selesai, skema, nilai, ketentuan, status, tiket_id, armada_diajukan, diputus, alasan_batal, dibatalkan_at, extra_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [k.id, k.jenis, k.mitra, k.kontak || "", k.kendaraan, k.plat || "", k.tahun || null, k.mulai || "", k.selesai || "", k.skema || "", Number(k.nilai || 0), k.ketentuan || "", k.status || "Menunggu persetujuan", k.tiketId || null, k.armadaDiajukan ? 1 : 0, k.diputus || null, k.alasanBatal || null, k.dibatalkanAt || null, JSON.stringify(extra)],
                        conn
                    );
                }
                break;
            }
            case "numpangPembatalan": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM pembatalan", [], conn);
                for (const p of list) {
                    await query(
                        "INSERT INTO pembatalan (id, jenis, ref, pihak, alasan, jumlah, refund_id, waktu, oleh) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [p.id, p.jenis, p.ref, p.pihak, p.alasan, Number(p.jumlah || 0), p.refundId || "", p.waktu || new Date().toISOString(), p.oleh || ""],
                        conn
                    );
                }
                break;
            }
            case "numpangNomorDokumen": {
                const map = value && typeof value === "object" ? value : {};
                await query("DELETE FROM nomor_dokumen", [], conn);
                const known = new Set(["mou", "mouTgl", "sj", "sjTgl", "pks", "pksTgl", "ttd"]);
                for (const [ref, rec] of Object.entries(map)) {
                    const extra = {};
                    Object.keys(rec || {}).forEach(k => { if (!known.has(k)) extra[k] = rec[k]; });
                    await query(
                        "INSERT INTO nomor_dokumen (ref, mou, mou_tgl, sj, sj_tgl, pks, pks_tgl, ttd, extra_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [ref, rec.mou || null, rec.mouTgl || null, rec.sj || null, rec.sjTgl || null, rec.pks || null, rec.pksTgl || null, rec.ttd ? 1 : 0, JSON.stringify(extra)],
                        conn
                    );
                }
                break;
            }
            case "numpangKeuangan": {
                const k = value && typeof value === "object" ? value : {};
                const clearAndInsert = async (table, cols, rows, mapper) => {
                    if (!Array.isArray(rows)) return;
                    await query(`DELETE FROM ${table}`, [], conn);
                    const placeholders = cols.map(() => "?").join(", ");
                    const sql = `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`;
                    for (let idx = 0; idx < rows.length; idx++) {
                        await query(sql, mapper(rows[idx], idx), conn);
                    }
                };
                await clearAndInsert("keuangan_uang_masuk", ["id", "tanggal", "kategori", "keterangan", "metode", "jumlah", "booking_id"], k.uangMasuk, (x, i) => [
                    x.id || `UM-${Date.now()}-${i}`, x.tanggal || hariIni(), x.kategori || "", x.keterangan || "", x.metode || "", Number(x.jumlah || 0), x.bookingId || x.booking_id || null
                ]);
                await clearAndInsert("keuangan_uang_keluar", ["id", "tanggal", "kategori", "keterangan", "metode", "jumlah"], k.uangKeluar, (x, i) => [
                    x.id || `UK-${Date.now()}-${i}`, x.tanggal || hariIni(), x.kategori || "", x.keterangan || "", x.metode || "", Number(x.jumlah || 0)
                ]);
                await clearAndInsert("keuangan_booking_lunas", ["id", "pelanggan", "kendaraan", "total", "tanggal", "status"], k.bookingLunas, (x, i) => [
                    x.id || `BL-${Date.now()}-${i}`, x.pelanggan || "", x.kendaraan || "", Number(x.total || 0), x.tanggal || hariIni(), x.status || "Lunas"
                ]);
                await clearAndInsert("keuangan_piutang", ["id", "booking", "pelanggan", "total", "dibayar", "jatuh_tempo", "status"], k.piutang, (x, i) => [
                    x.id || `PT-${Date.now()}-${i}`, x.booking || "", x.pelanggan || "", Number(x.total || 0), Number(x.dibayar || 0), x.jatuhTempo || "", x.status || "Belum lunas"
                ]);
                await clearAndInsert("keuangan_qris", ["id", "booking", "pelanggan", "nominal", "diterima", "status", "tanggal"], k.qris, (x, i) => [
                    x.id || `QR-${Date.now()}-${i}`, x.booking || "", x.pelanggan || "", Number(x.nominal || 0), Number(x.diterima || 0), x.status || "Belum diperiksa", x.tanggal || hariIni()
                ]);
                await clearAndInsert("keuangan_payroll", ["id", "nama", "jabatan", "periode", "gaji", "status", "diputus"], k.payroll, (x, i) => [
                    x.id || `PRY-${Date.now()}-${i}`, x.nama || "", x.jabatan || "", x.periode || "", Number(x.gaji || 0), x.status || "Menunggu persetujuan", x.diputus || null
                ]);
                await clearAndInsert("keuangan_aset", [
                    "id", "armada_id", "kode", "kendaraan", "plat", "kepemilikan", "harga", "kondisi",
                    "tanggal_perolehan", "umur_ekonomis_tahun", "nilai_residu", "estimasi_total_km",
                    "km_awal", "km_terakhir_susut", "akumulasi_penyusutan", "status_aset",
                    "tanggal_jual", "harga_jual", "laba_rugi_jual", "pengganti_untuk_id"
                ], k.aset, (x, i) => [
                    x.id || `AS-${Date.now()}-${i}`,
                    x.armadaId || null,
                    x.kode || "",
                    x.kendaraan || "",
                    x.plat || "",
                    x.kepemilikan || "Perusahaan",
                    Number(x.harga || 0),
                    x.kondisi || "Baik",
                    x.tanggalPerolehan || null,
                    Number(x.umurEkonomisTahun || 5),
                    Number(x.nilaiResidu || 0),
                    Number(x.estimasiTotalKm || 200000),
                    Number(x.kmAwal || 0),
                    Number(x.kmTerakhirSusut || 0),
                    Number(x.akumulasiPenyusutan || 0),
                    x.statusAset || "Aktif",
                    x.tanggalJual || null,
                    Number(x.hargaJual || 0),
                    Number(x.labaRugiJual || 0),
                    x.penggantiUntukId || null
                ]);
                await clearAndInsert("keuangan_refund", ["id", "booking", "pelanggan", "jumlah", "alasan", "status", "tanggal"], k.refund, (x, i) => [
                    x.id || `RF-${Date.now()}-${i}`, x.booking || "", x.pelanggan || "", Number(x.jumlah || 0), x.alasan || "", x.status || "Menunggu", x.tanggal || hariIni()
                ]);
                await clearAndInsert("keuangan_jurnal", ["tanggal", "nomor", "akun", "keterangan", "debit", "kredit"], k.jurnal, x => [
                    x.tanggal || hariIni(), x.nomor || "", x.akun || "", x.keterangan || "", Number(x.debit || 0), Number(x.kredit || 0)
                ]);
                await clearAndInsert("keuangan_bagi_hasil", ["id", "mitra", "periode", "nominal", "status"], k.bagiHasil, (x, i) => [
                    x.id || `BH-${Date.now()}-${i}`, x.mitra || "", x.periode || "", Number(x.nominal || 0), x.status || ""
                ]);
                break;
            }
            case "numpangNotifikasi": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM notifikasi", [], conn);
                for (let i = 0; i < list.length; i++) {
                    const n = list[i];
                    await query(
                        "INSERT INTO notifikasi (id, pengirim, penerima, judul, pesan, kategori, waktu, dibaca) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                        [String(n.id || `${Date.now()}-${i}`), n.pengirim || "Sistem", n.penerima, n.judul || "", n.pesan || "", n.kategori || "Informasi", n.waktu || new Date().toISOString(), n.dibaca ? 1 : 0],
                        conn
                    );
                }
                break;
            }
            case "numpangTiketMasuk": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM tiket WHERE dari != 'adminit'", [], conn);
                for (const t of list) {
                    await query(
                        `REPLACE INTO tiket (id, dari, pelapor, tujuan_json, kategori, komponen, prioritas, dampak, judul, deskripsi, status, disiarkan, waktu, selesai, diputus)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [t.id, t.dari || "staff", t.pelapor || "", JSON.stringify(t.tujuan || []), t.kategori || "", t.komponen || "", t.prioritas || "Biasa", t.dampak || "", t.judul || "", t.deskripsi || "", t.status || "Terkirim", t.disiarkan ? 1 : 0, t.waktu || new Date().toISOString(), t.selesai || null, t.diputus || null],
                        conn
                    );
                }
                break;
            }
            case "numpangLogAktivitas": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM log_aktivitas WHERE sumber != 'Admin IT'", [], conn);
                for (const l of list.slice().reverse()) {
                    await query(
                        "INSERT INTO log_aktivitas (waktu, sumber, pelaku, aksi) VALUES (?, 'Owner', ?, ?)",
                        [l.waktu || new Date().toISOString(), l.pelaku || "", l.aksi || ""],
                        conn
                    );
                }
                break;
            }
            case "numpangTarif": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM tarif", [], conn);
                for (const t of list) {
                    await query("INSERT INTO tarif (jenis, harian, supir, denda) VALUES (?, ?, ?, ?)", [t.jenis, Number(t.harian || 0), Number(t.supir || 0), Number(t.denda || 0)], conn);
                }
                break;
            }
            case "numpangPromo": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM promo", [], conn);
                for (const p of list) {
                    await query("INSERT INTO promo (id, kode, judul, diskon, mulai, selesai, aktif) VALUES (?, ?, ?, ?, ?, ?, ?)", [p.id, p.kode, p.judul, Number(p.diskon || 0), p.mulai, p.selesai, p.aktif ? 1 : 0], conn);
                }
                break;
            }
            case "numpangWebsite": {
                await setConfig("website", value || {}, conn);
                break;
            }
            case "numpangMaster": {
                await setConfig("master", value || {}, conn);
                break;
            }
            case "numpangBackupIT": {
                const list = Array.isArray(value) ? value : [];
                await query("DELETE FROM backups", [], conn);
                for (const b of list.slice(0, 3)) {
                    await query("INSERT INTO backups (id, waktu, ukuran, data_json) VALUES (?, ?, ?, ?)", [b.id, b.waktu, Number(b.ukuran || 0), JSON.stringify(b.data || {})], conn);
                }
                break;
            }
            case "numpangSistemIT": {
                const s = value && typeof value === "object" ? value : {};
                await setConfig("sistemIT", {
                    komponen: s.komponen || [],
                    akses: s.akses || {},
                    integrasi: s.integrasi || [],
                    konfig: s.konfig || {}
                }, conn);
                if (Array.isArray(s.tiket)) {
                    await query("DELETE FROM tiket WHERE dari = 'adminit'", [], conn);
                    for (const t of s.tiket) {
                        if (t.dari && t.dari !== "adminit") continue;
                        await query(
                            `REPLACE INTO tiket (id, dari, pelapor, tujuan_json, kategori, komponen, prioritas, dampak, judul, deskripsi, status, disiarkan, waktu, selesai, diputus)
                             VALUES (?, 'adminit', 'Admin IT', '[]', 'Kendala sistem', ?, '', ?, ?, ?, ?, ?, ?, ?, NULL)`,
                            [t.id, t.komponen || "", t.dampak || "Sedang", t.judul || "", t.deskripsi || "", t.status || "Terbuka", t.disiarkan ? 1 : 0, t.dibuat || t.waktu || new Date().toISOString(), t.selesai || null],
                            conn
                        );
                    }
                }
                if (Array.isArray(s.log)) {
                    await query("DELETE FROM log_aktivitas WHERE sumber = 'Admin IT'", [], conn);
                    for (const l of s.log.slice().reverse()) {
                        await query("INSERT INTO log_aktivitas (waktu, sumber, pelaku, aksi) VALUES (?, 'Admin IT', 'Admin IT', ?)", [l.waktu || new Date().toISOString(), l.aksi || ""], conn);
                    }
                }
                if (Array.isArray(s.users)) {
                    const usernames = s.users.map(u => u.username);
                    const existing = await query("SELECT username, bawaan FROM users", [], conn);
                    for (const eu of existing) {
                        if (!eu.bawaan && !usernames.includes(eu.username)) {
                            await query("DELETE FROM users WHERE username = ?", [eu.username], conn);
                        }
                    }
                    for (const u of s.users) {
                        await query("UPDATE users SET aktif = ?, role = ?, nama = ? WHERE username = ?", [u.aktif ? 1 : 0, u.role, u.nama, u.username], conn);
                    }
                }
                break;
            }
            case "numpangAkunBaru": {
                const list = Array.isArray(value) ? value : [];
                const salt = bcrypt.genSaltSync(10);
                const nonBawaan = (await query("SELECT username FROM users WHERE bawaan = 0", [], conn)).map(r => r.username);
                const newUsernames = list.map(a => a.u);
                for (const un of nonBawaan) {
                    if (!newUsernames.includes(un)) await query("DELETE FROM users WHERE username = ? AND bawaan = 0", [un], conn);
                }
                for (const a of list) {
                    const row = await queryOne("SELECT id, password_hash FROM users WHERE username = ?", [a.u], conn);
                    if (!row) {
                        await query(
                            "INSERT INTO users (id, nama, username, password_hash, role, aktif, bawaan) VALUES (?, ?, ?, ?, ?, 1, 0)",
                            ["U" + Date.now() + Math.floor(Math.random() * 100), a.nama, a.u, bcrypt.hashSync(a.p, salt), a.role],
                            conn
                        );
                    } else {
                        const passChanged = a.p && !bcrypt.compareSync(a.p, row.password_hash);
                        if (passChanged) {
                            await query("UPDATE users SET password_hash = ?, nama = ?, role = ? WHERE username = ?", [bcrypt.hashSync(a.p, salt), a.nama, a.role, a.u], conn);
                        } else {
                            await query("UPDATE users SET nama = ?, role = ? WHERE username = ?", [a.nama, a.role, a.u], conn);
                        }
                    }
                }
                break;
            }
            case "numpangUserNonaktif": {
                const list = Array.isArray(value) ? value : [];
                await query("UPDATE users SET aktif = 1", [], conn);
                for (const un of list) {
                    await query("UPDATE users SET aktif = 0 WHERE username = ? AND username != 'adminit'", [un], conn);
                }
                break;
            }
            default:
                break;
        }
        await bumpSyncVersion(conn);
    });
    } catch (err) {
        if (!retried && err && (err.code === "ER_BAD_FIELD_ERROR" || err.errno === 1054)) {
            await ensureExtendedColumns();
            return saveStateKey(key, value, true);
        }
        throw err;
    }
}

module.exports = {
    DB_CONFIG,
    UPLOADS_ROOT,
    initDatabase,
    getPool,
    query,
    queryOne,
    withTransaction,
    saveBase64Upload,
    saveBufferUpload,
    getSyncVersion,
    bumpSyncVersion,
    getConfig,
    setConfig,
    getFullState,
    saveStateKey,
    hariIni,
    tambahHari
};
