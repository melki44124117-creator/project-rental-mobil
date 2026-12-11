// =====================================================
// NUMPANG ID - MIGRASI DATA SQLITE (numpang.db) -> MYSQL (XAMPP)
// Jalankan: node migrate-sqlite-to-mysql.js
// =====================================================

const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");
const mysql = require("mysql2/promise");
const { DB_CONFIG } = require("./db");

const SQLITE_PATH = path.join(__dirname, "numpang.db");
const SCHEMA_PATH = path.join(__dirname, "database.sql");

async function migrate() {
    if (!fs.existsSync(SQLITE_PATH)) {
        console.error("File SQLite numpang.db tidak ditemukan di:", SQLITE_PATH);
        process.exit(1);
    }

    const sqlite = new Database(SQLITE_PATH, { readonly: true });
    const conn = await mysql.createConnection({
        host: DB_CONFIG.host,
        port: DB_CONFIG.port,
        user: DB_CONFIG.user,
        password: DB_CONFIG.password,
        multipleStatements: true,
        charset: "utf8mb4"
    });

    try {
        console.log("1. Membuat database & skema tabel MySQL dari database.sql...");
        const schemaSql = fs.readFileSync(SCHEMA_PATH, "utf-8");
        await conn.query(schemaSql);
        await conn.changeUser({ database: DB_CONFIG.database });

        const tablesInDeleteOrder = [
            "booking_berkas",
            "bookings",
            "booking_requests",
            "jadwal",
            "cek_kendaraan",
            "servis",
            "dokumen_kendaraan",
            "pemeriksaan_armada",
            "laporan_kerusakan",
            "armada_pengajuan",
            "armada",
            "sopir",
            "mou",
            "kerja_sama",
            "pembatalan",
            "nomor_dokumen",
            "keuangan_uang_masuk",
            "keuangan_uang_keluar",
            "keuangan_booking_lunas",
            "keuangan_piutang",
            "keuangan_qris",
            "keuangan_payroll",
            "keuangan_aset",
            "keuangan_refund",
            "keuangan_jurnal",
            "keuangan_bagi_hasil",
            "notifikasi",
            "tiket",
            "log_aktivitas",
            "tarif",
            "promo",
            "backups",
            "system_config",
            "users",
            "sync_meta"
        ];

        await conn.beginTransaction();

        await conn.query("SET FOREIGN_KEY_CHECKS = 0");
        for (const t of tablesInDeleteOrder) {
            await conn.query(`DELETE FROM \`${t}\``);
        }

        const copyTable = async (tableName, cols, transform = row => cols.map(c => row[c])) => {
            const exists = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(tableName);
            if (!exists) return 0;
            const rows = sqlite.prepare(`SELECT * FROM ${tableName}`).all();
            if (!rows.length) return 0;
            const colList = cols.map(c => `\`${c}\``).join(", ");
            const placeholders = cols.map(() => "?").join(", ");
            const sql = `INSERT INTO \`${tableName}\` (${colList}) VALUES (${placeholders})`;
            for (const row of rows) {
                await conn.query(sql, transform(row));
            }
            return rows.length;
        };

        const counts = {};
        counts.users = await copyTable("users", ["id", "nama", "username", "password_hash", "role", "aktif", "bawaan"]);
        counts.system_config = await copyTable("system_config", ["key", "value_json"]);
        counts.tarif = await copyTable("tarif", ["id", "jenis", "harian", "supir", "denda"]);
        counts.promo = await copyTable("promo", ["id", "kode", "judul", "diskon", "mulai", "selesai", "aktif"]);
        counts.backups = await copyTable("backups", ["id", "waktu", "ukuran", "data_json"]);
        counts.armada = await copyTable("armada", ["id", "plat", "nama", "jenis", "tahun", "km", "km_servis", "status", "pemilik", "mou_ids_json"]);
        counts.armada_pengajuan = await copyTable("armada_pengajuan", ["id", "plat", "nama", "jenis", "tahun", "km", "pemilik", "mou_ids_json", "catatan", "pengaju", "status", "alasan", "waktu", "diputus"]);
        counts.sopir = await copyTable("sopir", ["id", "nama", "telepon", "pengalaman", "rating", "keahlian", "aktif"]);
        counts.bookings = await copyTable("bookings", [
            "id", "pelanggan", "kontak", "armada_id", "mulai", "selesai", "tanggal_masuk", "layanan",
            "sopir_id", "sopir_nama", "sopir_usulan", "sopir_status", "berkas_status",
            "sim_setuju", "mou_setuju", "total", "dibayar", "status", "sumber", "lokasi", "jam",
            "batas_bayar", "alasan", "disetujui_at", "dibatalkan_at", "lunas_at", "promo_kode", "diskon",
            "pembayaran_json", "riwayat_json", "extra_json"
        ]);
        counts.booking_berkas = await copyTable("booking_berkas", ["id", "booking_id", "jenis", "nama_file", "file_path"]);
        counts.booking_requests = await copyTable("booking_requests", ["id", "pelanggan", "kontak", "armada_id", "mulai", "selesai", "layanan", "prioritas", "catatan", "status", "waktu"]);
        counts.jadwal = await copyTable("jadwal", ["id", "booking_id", "armada_id", "sopir_id", "sopir", "pelanggan", "mulai", "selesai", "lokasi", "jam", "layanan", "status", "km_keluar", "km_kembali"]);
        counts.cek_kendaraan = await copyTable("cek_kendaraan", ["id", "jadwal_id", "booking_id", "armada_id", "jenis", "km", "bbm", "kondisi", "checklist_json", "catatan", "foto_paths_json", "waktu", "petugas", "extra_json"]);
        counts.servis = await copyTable("servis", ["id", "armada_id", "jenis", "tanggal", "bengkel", "estimasi", "biaya_akhir", "catatan", "status"]);
        counts.dokumen_kendaraan = await copyTable("dokumen_kendaraan", ["id", "armada_id", "jenis", "nomor", "berlaku"]);
        counts.pemeriksaan_armada = await copyTable("pemeriksaan_armada", ["id", "plat", "nama", "jenis", "tahun", "km", "hasil", "masalah_json", "catatan", "waktu", "petugas"]);
        counts.laporan_kerusakan = await copyTable("laporan_kerusakan", ["id", "armada_id", "jadwal_id", "pelanggan", "tingkat", "deskripsi", "foto_path", "estimasi", "status", "waktu", "pelapor", "extra_json"]);
        counts.mou = await copyTable("mou", ["id", "jenis", "judul", "untuk", "versi", "status", "pasal_json"]);
        counts.kerja_sama = await copyTable("kerja_sama", ["id", "jenis", "mitra", "kontak", "kendaraan", "plat", "tahun", "mulai", "selesai", "skema", "nilai", "ketentuan", "status", "tiket_id", "armada_diajukan", "diputus", "alasan_batal", "dibatalkan_at", "extra_json"]);
        counts.pembatalan = await copyTable("pembatalan", ["id", "jenis", "ref", "pihak", "alasan", "jumlah", "refund_id", "waktu", "oleh"]);
        counts.nomor_dokumen = await copyTable("nomor_dokumen", ["ref", "mou", "mou_tgl", "sj", "sj_tgl", "pks", "pks_tgl", "ttd", "extra_json"]);
        counts.keuangan_uang_masuk = await copyTable("keuangan_uang_masuk", ["id", "tanggal", "kategori", "keterangan", "metode", "jumlah", "booking_id"]);
        counts.keuangan_uang_keluar = await copyTable("keuangan_uang_keluar", ["id", "tanggal", "kategori", "keterangan", "metode", "jumlah"]);
        counts.keuangan_booking_lunas = await copyTable("keuangan_booking_lunas", ["id", "pelanggan", "kendaraan", "total", "tanggal", "status"]);
        counts.keuangan_piutang = await copyTable("keuangan_piutang", ["id", "booking", "pelanggan", "total", "dibayar", "jatuh_tempo", "status"]);
        counts.keuangan_qris = await copyTable("keuangan_qris", ["id", "booking", "pelanggan", "nominal", "diterima", "status", "tanggal"]);
        counts.keuangan_payroll = await copyTable("keuangan_payroll", ["id", "nama", "jabatan", "periode", "gaji", "status", "diputus"]);
        counts.keuangan_aset = await copyTable("keuangan_aset", ["id", "kode", "kendaraan", "plat", "kepemilikan", "harga", "kondisi"]);
        counts.keuangan_refund = await copyTable("keuangan_refund", ["id", "booking", "pelanggan", "jumlah", "alasan", "status", "tanggal"]);
        counts.keuangan_jurnal = await copyTable("keuangan_jurnal", ["id", "tanggal", "nomor", "akun", "keterangan", "debit", "kredit"]);
        counts.keuangan_bagi_hasil = await copyTable("keuangan_bagi_hasil", ["id", "mitra", "periode", "nominal", "status"]);
        counts.notifikasi = await copyTable("notifikasi", ["id", "pengirim", "penerima", "judul", "pesan", "kategori", "waktu", "dibaca"]);
        counts.tiket = await copyTable("tiket", ["id", "dari", "pelapor", "tujuan_json", "kategori", "komponen", "prioritas", "dampak", "judul", "deskripsi", "status", "disiarkan", "waktu", "selesai", "diputus"]);
        counts.log_aktivitas = await copyTable("log_aktivitas", ["id", "waktu", "sumber", "pelaku", "aksi"]);
        counts.sync_meta = await copyTable("sync_meta", ["id", "version"]);

        await conn.query("SET FOREIGN_KEY_CHECKS = 1");
        await conn.commit();

        console.log("2. Migrasi SQLite -> MySQL selesai!");
        console.table(counts);
    } catch (err) {
        await conn.rollback().catch(() => {});
        console.error("Migrasi gagal:", err.message);
        process.exitCode = 1;
    } finally {
        sqlite.close();
        await conn.end();
    }
}

migrate();
