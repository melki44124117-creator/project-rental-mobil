-- =====================================================
-- NUMPANG ID - SKEMA DATABASE SQLITE
-- Sistem Persewaan Mobil Terpadu
-- =====================================================

PRAGMA foreign_keys = ON;

-- 1. PENGGUNA & AUTENTIKASI
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    nama TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner', 'adminit', 'administrasi', 'lapangan', 'keuangan')),
    aktif INTEGER NOT NULL DEFAULT 1,
    bawaan INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. KONFIGURASI SISTEM, HAK AKSES, INTEGRASI, WEBSITE, MASTER DATA
CREATE TABLE IF NOT EXISTS system_config (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 3. TARIF & PROMO
CREATE TABLE IF NOT EXISTS tarif (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    jenis TEXT NOT NULL,
    harian INTEGER NOT NULL DEFAULT 0,
    supir INTEGER NOT NULL DEFAULT 0,
    denda INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS promo (
    id TEXT PRIMARY KEY,
    kode TEXT NOT NULL UNIQUE,
    judul TEXT NOT NULL,
    diskon INTEGER NOT NULL DEFAULT 0,
    mulai TEXT NOT NULL,
    selesai TEXT NOT NULL,
    aktif INTEGER NOT NULL DEFAULT 1
);

-- 4. BACKUP SNAPSHOT
CREATE TABLE IF NOT EXISTS backups (
    id TEXT PRIMARY KEY,
    waktu TEXT NOT NULL,
    ukuran INTEGER NOT NULL DEFAULT 0,
    data_json TEXT NOT NULL
);

-- 5. ARMADA & PENGAJUAN ARMADA
CREATE TABLE IF NOT EXISTS armada (
    id TEXT PRIMARY KEY,
    plat TEXT NOT NULL UNIQUE,
    nama TEXT NOT NULL,
    jenis TEXT NOT NULL,
    tahun INTEGER,
    km INTEGER NOT NULL DEFAULT 0,
    km_servis INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Tersedia',
    pemilik TEXT NOT NULL DEFAULT 'Numpang ID',
    mou_ids_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS armada_pengajuan (
    id TEXT PRIMARY KEY,
    plat TEXT NOT NULL,
    nama TEXT NOT NULL,
    jenis TEXT NOT NULL,
    tahun INTEGER,
    km INTEGER NOT NULL DEFAULT 0,
    pemilik TEXT NOT NULL DEFAULT 'Numpang ID',
    mou_ids_json TEXT NOT NULL DEFAULT '[]',
    catatan TEXT,
    pengaju TEXT,
    status TEXT NOT NULL DEFAULT 'Menunggu',
    alasan TEXT,
    waktu TEXT NOT NULL,
    diputus TEXT
);

-- 6. SOPIR
CREATE TABLE IF NOT EXISTS sopir (
    id TEXT PRIMARY KEY,
    nama TEXT NOT NULL,
    telepon TEXT NOT NULL,
    pengalaman TEXT,
    rating TEXT DEFAULT '4.8',
    keahlian TEXT,
    aktif INTEGER NOT NULL DEFAULT 1
);

-- 7. BOOKING, BERKAS UPLOAD, REQUEST BOOKING
CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    pelanggan TEXT NOT NULL,
    kontak TEXT,
    armada_id TEXT NOT NULL,
    mulai TEXT NOT NULL,
    selesai TEXT NOT NULL,
    tanggal_masuk TEXT NOT NULL,
    layanan TEXT NOT NULL DEFAULT 'Lepas kunci',
    sopir_id TEXT,
    sopir_nama TEXT,
    sopir_usulan TEXT,
    sopir_status TEXT NOT NULL DEFAULT '-',
    berkas_status TEXT NOT NULL DEFAULT 'Belum diperiksa',
    sim_setuju INTEGER NOT NULL DEFAULT 0,
    mou_setuju INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    dibayar INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Menunggu',
    sumber TEXT NOT NULL DEFAULT 'Website',
    lokasi TEXT,
    jam TEXT,
    batas_bayar TEXT,
    alasan TEXT,
    disetujui_at TEXT,
    dibatalkan_at TEXT,
    lunas_at TEXT,
    promo_kode TEXT,
    diskon INTEGER NOT NULL DEFAULT 0,
    pembayaran_json TEXT NOT NULL DEFAULT '[]',
    riwayat_json TEXT NOT NULL DEFAULT '[]',
    extra_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_bookings_status_dates ON bookings(status, mulai, selesai);
CREATE INDEX IF NOT EXISTS idx_bookings_armada ON bookings(armada_id);

CREATE TABLE IF NOT EXISTS booking_berkas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id TEXT NOT NULL,
    jenis TEXT NOT NULL,
    nama_file TEXT NOT NULL,
    file_path TEXT NOT NULL,
    uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS booking_requests (
    id TEXT PRIMARY KEY,
    pelanggan TEXT NOT NULL,
    kontak TEXT,
    armada_id TEXT,
    mulai TEXT NOT NULL,
    selesai TEXT NOT NULL,
    layanan TEXT NOT NULL,
    prioritas TEXT DEFAULT 'Biasa',
    catatan TEXT,
    status TEXT NOT NULL DEFAULT 'Dikirim',
    waktu TEXT NOT NULL
);

-- 8. JADWAL & PEMERIKSAAN LAPANGAN
CREATE TABLE IF NOT EXISTS jadwal (
    id TEXT PRIMARY KEY,
    booking_id TEXT,
    armada_id TEXT NOT NULL,
    sopir_id TEXT,
    sopir TEXT,
    pelanggan TEXT NOT NULL,
    mulai TEXT NOT NULL,
    selesai TEXT NOT NULL,
    lokasi TEXT,
    jam TEXT,
    layanan TEXT,
    status TEXT NOT NULL DEFAULT 'Terjadwal',
    km_keluar INTEGER,
    km_kembali INTEGER
);

CREATE TABLE IF NOT EXISTS cek_kendaraan (
    id TEXT PRIMARY KEY,
    jadwal_id TEXT,
    booking_id TEXT,
    armada_id TEXT NOT NULL,
    jenis TEXT NOT NULL,
    km INTEGER NOT NULL DEFAULT 0,
    bbm TEXT,
    kondisi TEXT,
    checklist_json TEXT NOT NULL DEFAULT '[]',
    catatan TEXT,
    foto_paths_json TEXT NOT NULL DEFAULT '[]',
    waktu TEXT NOT NULL,
    petugas TEXT,
    extra_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS servis (
    id TEXT PRIMARY KEY,
    armada_id TEXT NOT NULL,
    jenis TEXT NOT NULL,
    tanggal TEXT NOT NULL,
    bengkel TEXT,
    estimasi INTEGER NOT NULL DEFAULT 0,
    biaya_akhir INTEGER,
    catatan TEXT,
    status TEXT NOT NULL DEFAULT 'Dijadwalkan'
);

CREATE TABLE IF NOT EXISTS dokumen_kendaraan (
    id TEXT PRIMARY KEY,
    armada_id TEXT NOT NULL,
    jenis TEXT NOT NULL,
    nomor TEXT,
    berlaku TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pemeriksaan_armada (
    id TEXT PRIMARY KEY,
    plat TEXT NOT NULL,
    nama TEXT NOT NULL,
    jenis TEXT NOT NULL,
    tahun INTEGER,
    km INTEGER NOT NULL DEFAULT 0,
    hasil TEXT NOT NULL,
    masalah_json TEXT NOT NULL DEFAULT '[]',
    catatan TEXT,
    waktu TEXT NOT NULL,
    petugas TEXT
);

CREATE TABLE IF NOT EXISTS laporan_kerusakan (
    id TEXT PRIMARY KEY,
    armada_id TEXT NOT NULL,
    jadwal_id TEXT,
    pelanggan TEXT,
    tingkat TEXT NOT NULL DEFAULT 'Ringan',
    deskripsi TEXT NOT NULL,
    foto_path TEXT,
    estimasi INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Dilaporkan',
    waktu TEXT NOT NULL,
    pelapor TEXT,
    extra_json TEXT NOT NULL DEFAULT '{}'
);

-- 9. KONTRAK, MOU, KERJA SAMA, PEMBATALAN, PENOMORAN
CREATE TABLE IF NOT EXISTS mou (
    id TEXT PRIMARY KEY,
    jenis TEXT NOT NULL,
    judul TEXT NOT NULL,
    untuk TEXT NOT NULL DEFAULT 'Semua',
    versi INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'Aktif',
    pasal_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS kerja_sama (
    id TEXT PRIMARY KEY,
    jenis TEXT NOT NULL,
    mitra TEXT NOT NULL,
    kontak TEXT,
    kendaraan TEXT NOT NULL,
    plat TEXT,
    tahun INTEGER,
    mulai TEXT,
    selesai TEXT,
    skema TEXT,
    nilai INTEGER DEFAULT 0,
    ketentuan TEXT,
    status TEXT NOT NULL DEFAULT 'Menunggu persetujuan',
    tiket_id TEXT,
    armada_diajukan INTEGER NOT NULL DEFAULT 0,
    diputus TEXT,
    alasan_batal TEXT,
    dibatalkan_at TEXT,
    extra_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS pembatalan (
    id TEXT PRIMARY KEY,
    jenis TEXT NOT NULL,
    ref TEXT NOT NULL,
    pihak TEXT NOT NULL,
    alasan TEXT NOT NULL,
    jumlah INTEGER NOT NULL DEFAULT 0,
    refund_id TEXT,
    waktu TEXT NOT NULL,
    oleh TEXT
);

CREATE TABLE IF NOT EXISTS nomor_dokumen (
    ref TEXT PRIMARY KEY,
    mou TEXT,
    mou_tgl TEXT,
    sj TEXT,
    sj_tgl TEXT,
    pks TEXT,
    pks_tgl TEXT,
    ttd INTEGER NOT NULL DEFAULT 0,
    extra_json TEXT NOT NULL DEFAULT '{}'
);

-- 10. KEUANGAN
CREATE TABLE IF NOT EXISTS keuangan_uang_masuk (
    id TEXT PRIMARY KEY,
    tanggal TEXT NOT NULL,
    kategori TEXT,
    keterangan TEXT,
    metode TEXT,
    jumlah INTEGER NOT NULL DEFAULT 0,
    booking_id TEXT
);

CREATE TABLE IF NOT EXISTS keuangan_uang_keluar (
    id TEXT PRIMARY KEY,
    tanggal TEXT NOT NULL,
    kategori TEXT,
    keterangan TEXT,
    metode TEXT,
    jumlah INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS keuangan_booking_lunas (
    id TEXT PRIMARY KEY,
    pelanggan TEXT,
    kendaraan TEXT,
    total INTEGER NOT NULL DEFAULT 0,
    tanggal TEXT,
    status TEXT NOT NULL DEFAULT 'Lunas'
);

CREATE TABLE IF NOT EXISTS keuangan_piutang (
    id TEXT PRIMARY KEY,
    booking TEXT,
    pelanggan TEXT,
    total INTEGER NOT NULL DEFAULT 0,
    dibayar INTEGER NOT NULL DEFAULT 0,
    jatuh_tempo TEXT,
    status TEXT NOT NULL DEFAULT 'Belum lunas'
);

CREATE TABLE IF NOT EXISTS keuangan_qris (
    id TEXT PRIMARY KEY,
    booking TEXT,
    pelanggan TEXT,
    nominal INTEGER NOT NULL DEFAULT 0,
    diterima INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Belum diperiksa',
    tanggal TEXT
);

CREATE TABLE IF NOT EXISTS keuangan_payroll (
    id TEXT PRIMARY KEY,
    nama TEXT NOT NULL,
    jabatan TEXT,
    periode TEXT,
    gaji INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Menunggu persetujuan',
    diputus TEXT
);

CREATE TABLE IF NOT EXISTS keuangan_aset (
    id TEXT PRIMARY KEY,
    kode TEXT,
    kendaraan TEXT,
    plat TEXT,
    kepemilikan TEXT,
    harga INTEGER NOT NULL DEFAULT 0,
    kondisi TEXT
);

CREATE TABLE IF NOT EXISTS keuangan_refund (
    id TEXT PRIMARY KEY,
    booking TEXT,
    pelanggan TEXT,
    jumlah INTEGER NOT NULL DEFAULT 0,
    alasan TEXT,
    status TEXT NOT NULL DEFAULT 'Menunggu',
    tanggal TEXT
);

CREATE TABLE IF NOT EXISTS keuangan_jurnal (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tanggal TEXT,
    nomor TEXT,
    akun TEXT,
    keterangan TEXT,
    debit INTEGER NOT NULL DEFAULT 0,
    kredit INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS keuangan_bagi_hasil (
    id TEXT PRIMARY KEY,
    mitra TEXT,
    periode TEXT,
    nominal INTEGER NOT NULL DEFAULT 0,
    status TEXT
);

-- 11. NOTIFIKASI, TIKET BANTUAN, LOG AKTIVITAS
CREATE TABLE IF NOT EXISTS notifikasi (
    id TEXT PRIMARY KEY,
    pengirim TEXT NOT NULL,
    penerima TEXT NOT NULL,
    judul TEXT NOT NULL,
    pesan TEXT NOT NULL,
    kategori TEXT NOT NULL DEFAULT 'Informasi',
    waktu TEXT NOT NULL,
    dibaca INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_notifikasi_penerima ON notifikasi(penerima, dibaca);

CREATE TABLE IF NOT EXISTS tiket (
    id TEXT PRIMARY KEY,
    dari TEXT NOT NULL,
    pelapor TEXT,
    tujuan_json TEXT NOT NULL DEFAULT '[]',
    kategori TEXT,
    komponen TEXT,
    prioritas TEXT,
    dampak TEXT,
    judul TEXT NOT NULL,
    deskripsi TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Terkirim',
    disiarkan INTEGER NOT NULL DEFAULT 0,
    waktu TEXT NOT NULL,
    selesai TEXT,
    diputus TEXT
);

CREATE TABLE IF NOT EXISTS log_aktivitas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    waktu TEXT NOT NULL,
    sumber TEXT NOT NULL,
    pelaku TEXT,
    aksi TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_meta (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    version INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO sync_meta (id, version) VALUES (1, 1);
