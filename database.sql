-- =====================================================
-- NUMPANG ID - SKEMA DATABASE MYSQL / MARIADB (XAMPP)
-- Sistem Persewaan Mobil Terpadu
-- =====================================================

CREATE DATABASE IF NOT EXISTS `numpang_id`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `numpang_id`;

-- 1. PENGGUNA & AUTENTIKASI
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    nama VARCHAR(191) NOT NULL,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('owner', 'adminit', 'administrasi', 'lapangan', 'keuangan') NOT NULL,
    aktif TINYINT(1) NOT NULL DEFAULT 1,
    bawaan TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. KONFIGURASI SISTEM, HAK AKSES, INTEGRASI, WEBSITE, MASTER DATA
CREATE TABLE IF NOT EXISTS system_config (
    `key` VARCHAR(64) PRIMARY KEY,
    value_json LONGTEXT NOT NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. TARIF & PROMO
CREATE TABLE IF NOT EXISTS tarif (
    id INT AUTO_INCREMENT PRIMARY KEY,
    jenis VARCHAR(191) NOT NULL,
    harian BIGINT NOT NULL DEFAULT 0,
    supir BIGINT NOT NULL DEFAULT 0,
    denda BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promo (
    id VARCHAR(64) PRIMARY KEY,
    kode VARCHAR(64) NOT NULL UNIQUE,
    judul VARCHAR(191) NOT NULL,
    diskon INT NOT NULL DEFAULT 0,
    mulai VARCHAR(20) NOT NULL,
    selesai VARCHAR(20) NOT NULL,
    aktif TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. BACKUP SNAPSHOT
CREATE TABLE IF NOT EXISTS backups (
    id VARCHAR(64) PRIMARY KEY,
    waktu VARCHAR(40) NOT NULL,
    ukuran BIGINT NOT NULL DEFAULT 0,
    data_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. ARMADA & PENGAJUAN ARMADA
CREATE TABLE IF NOT EXISTS armada (
    id VARCHAR(64) PRIMARY KEY,
    plat VARCHAR(40) NOT NULL UNIQUE,
    nama VARCHAR(191) NOT NULL,
    jenis VARCHAR(64) NOT NULL,
    tahun INT NULL,
    km BIGINT NOT NULL DEFAULT 0,
    km_servis BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(40) NOT NULL DEFAULT 'Tersedia',
    pemilik VARCHAR(191) NOT NULL DEFAULT 'Numpang ID',
    mou_ids_json TEXT NOT NULL,
    harga_harian BIGINT NULL DEFAULT NULL,
    harga_supir BIGINT NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS armada_pengajuan (
    id VARCHAR(64) PRIMARY KEY,
    tipe VARCHAR(40) NOT NULL DEFAULT 'tambah',
    armada_id VARCHAR(64) NULL,
    plat VARCHAR(40) NOT NULL,
    nama VARCHAR(191) NOT NULL,
    jenis VARCHAR(64) NOT NULL,
    tahun INT NULL,
    km BIGINT NOT NULL DEFAULT 0,
    pemilik VARCHAR(191) NOT NULL DEFAULT 'Numpang ID',
    mou_ids_json TEXT NOT NULL,
    harga_harian BIGINT NULL DEFAULT NULL,
    harga_supir BIGINT NULL DEFAULT NULL,
    status_baru VARCHAR(40) NULL,
    catatan TEXT,
    pengaju VARCHAR(191),
    status VARCHAR(40) NOT NULL DEFAULT 'Menunggu',
    alasan TEXT,
    waktu VARCHAR(40) NOT NULL,
    diputus VARCHAR(40) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. SOPIR
CREATE TABLE IF NOT EXISTS sopir (
    id VARCHAR(64) PRIMARY KEY,
    nama VARCHAR(191) NOT NULL,
    telepon VARCHAR(40) NOT NULL,
    pengalaman VARCHAR(191),
    rating VARCHAR(16) DEFAULT '4.8',
    keahlian TEXT,
    aktif TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS driver_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    driver_id VARCHAR(64) NOT NULL,
    driver_name VARCHAR(191) NOT NULL,
    reviewer VARCHAR(191) NOT NULL,
    stars INT NOT NULL,
    comment TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_driver_reviews_driver (driver_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. BOOKING, BERKAS UPLOAD, REQUEST BOOKING
CREATE TABLE IF NOT EXISTS bookings (
    id VARCHAR(64) PRIMARY KEY,
    pelanggan VARCHAR(191) NOT NULL,
    kontak VARCHAR(64),
    armada_id VARCHAR(64) NOT NULL,
    mulai VARCHAR(20) NOT NULL,
    selesai VARCHAR(20) NOT NULL,
    tanggal_masuk VARCHAR(20) NOT NULL,
    layanan VARCHAR(40) NOT NULL DEFAULT 'Lepas kunci',
    sopir_id VARCHAR(64) NULL,
    sopir_nama VARCHAR(191) NULL,
    sopir_usulan VARCHAR(64) NULL,
    sopir_status VARCHAR(40) NOT NULL DEFAULT '-',
    berkas_status VARCHAR(40) NOT NULL DEFAULT 'Belum diperiksa',
    sim_setuju TINYINT(1) NOT NULL DEFAULT 0,
    mou_setuju TINYINT(1) NOT NULL DEFAULT 0,
    total BIGINT NOT NULL DEFAULT 0,
    dibayar BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(40) NOT NULL DEFAULT 'Menunggu',
    sumber VARCHAR(40) NOT NULL DEFAULT 'Website',
    lokasi VARCHAR(191) NULL,
    jam VARCHAR(20) NULL,
    batas_bayar VARCHAR(20) NULL,
    alasan TEXT,
    disetujui_at VARCHAR(40) NULL,
    dibatalkan_at VARCHAR(40) NULL,
    lunas_at VARCHAR(40) NULL,
    promo_kode VARCHAR(64) NULL,
    diskon BIGINT NOT NULL DEFAULT 0,
    pembayaran_json LONGTEXT NOT NULL,
    riwayat_json LONGTEXT NOT NULL,
    extra_json LONGTEXT NOT NULL,
    INDEX idx_bookings_status_dates (status, mulai, selesai),
    INDEX idx_bookings_armada (armada_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_berkas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL,
    jenis VARCHAR(64) NOT NULL,
    nama_file VARCHAR(255) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_berkas_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_requests (
    id VARCHAR(64) PRIMARY KEY,
    pelanggan VARCHAR(191) NOT NULL,
    kontak VARCHAR(64),
    armada_id VARCHAR(64),
    mulai VARCHAR(20) NOT NULL,
    selesai VARCHAR(20) NOT NULL,
    layanan VARCHAR(40) NOT NULL,
    prioritas VARCHAR(40) DEFAULT 'Biasa',
    catatan TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'Dikirim',
    waktu VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. JADWAL & PEMERIKSAAN LAPANGAN
CREATE TABLE IF NOT EXISTS jadwal (
    id VARCHAR(64) PRIMARY KEY,
    booking_id VARCHAR(64) NULL,
    armada_id VARCHAR(64) NOT NULL,
    sopir_id VARCHAR(64) NULL,
    sopir VARCHAR(191) NULL,
    pelanggan VARCHAR(191) NOT NULL,
    mulai VARCHAR(20) NOT NULL,
    selesai VARCHAR(20) NOT NULL,
    lokasi VARCHAR(191),
    jam VARCHAR(20),
    layanan VARCHAR(40),
    status VARCHAR(40) NOT NULL DEFAULT 'Terjadwal',
    km_keluar BIGINT NULL,
    km_kembali BIGINT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cek_kendaraan (
    id VARCHAR(64) PRIMARY KEY,
    jadwal_id VARCHAR(64) NULL,
    booking_id VARCHAR(64) NULL,
    armada_id VARCHAR(64) NOT NULL,
    jenis VARCHAR(40) NOT NULL,
    km BIGINT NOT NULL DEFAULT 0,
    bbm VARCHAR(40),
    kondisi VARCHAR(191),
    checklist_json LONGTEXT NOT NULL,
    catatan TEXT,
    foto_paths_json LONGTEXT NOT NULL,
    waktu VARCHAR(40) NOT NULL,
    petugas VARCHAR(191),
    extra_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS servis (
    id VARCHAR(64) PRIMARY KEY,
    armada_id VARCHAR(64) NOT NULL,
    jenis VARCHAR(191) NOT NULL,
    tanggal VARCHAR(20) NOT NULL,
    bengkel VARCHAR(191),
    estimasi BIGINT NOT NULL DEFAULT 0,
    biaya_akhir BIGINT NULL,
    catatan TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'Dijadwalkan'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS dokumen_kendaraan (
    id VARCHAR(64) PRIMARY KEY,
    armada_id VARCHAR(64) NOT NULL,
    jenis VARCHAR(64) NOT NULL,
    nomor VARCHAR(100),
    berlaku VARCHAR(20) NOT NULL,
    penanggung VARCHAR(120) NULL,
    jenis_polis VARCHAR(64) NULL,
    risiko_sendiri BIGINT NOT NULL DEFAULT 0,
    premi BIGINT NOT NULL DEFAULT 0,
    keterangan TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pemeriksaan_armada (
    id VARCHAR(64) PRIMARY KEY,
    plat VARCHAR(40) NOT NULL,
    nama VARCHAR(191) NOT NULL,
    jenis VARCHAR(64) NOT NULL,
    tahun INT NULL,
    km BIGINT NOT NULL DEFAULT 0,
    hasil VARCHAR(40) NOT NULL,
    masalah_json TEXT NOT NULL,
    catatan TEXT,
    waktu VARCHAR(40) NOT NULL,
    petugas VARCHAR(191)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS laporan_kerusakan (
    id VARCHAR(64) PRIMARY KEY,
    armada_id VARCHAR(64) NOT NULL,
    jadwal_id VARCHAR(64) NULL,
    pelanggan VARCHAR(191),
    tingkat VARCHAR(40) NOT NULL DEFAULT 'Ringan',
    deskripsi TEXT NOT NULL,
    foto_path VARCHAR(255),
    estimasi BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(40) NOT NULL DEFAULT 'Dilaporkan',
    waktu VARCHAR(40) NOT NULL,
    pelapor VARCHAR(191),
    extra_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. KONTRAK, MOU, KERJA SAMA, PEMBATALAN, PENOMORAN
CREATE TABLE IF NOT EXISTS mou (
    id VARCHAR(64) PRIMARY KEY,
    jenis VARCHAR(64) NOT NULL,
    judul VARCHAR(191) NOT NULL,
    untuk VARCHAR(64) NOT NULL DEFAULT 'Semua',
    versi INT NOT NULL DEFAULT 1,
    status VARCHAR(40) NOT NULL DEFAULT 'Aktif',
    pasal_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS kerja_sama (
    id VARCHAR(64) PRIMARY KEY,
    jenis VARCHAR(191) NOT NULL,
    mitra VARCHAR(191) NOT NULL,
    kontak VARCHAR(64),
    kendaraan VARCHAR(191) NOT NULL,
    plat VARCHAR(40),
    tahun INT NULL,
    mulai VARCHAR(20),
    selesai VARCHAR(20),
    skema VARCHAR(100),
    nilai BIGINT DEFAULT 0,
    ketentuan TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'Menunggu persetujuan',
    tiket_id VARCHAR(64) NULL,
    armada_diajukan TINYINT(1) NOT NULL DEFAULT 0,
    diputus VARCHAR(40) NULL,
    alasan_batal TEXT,
    dibatalkan_at VARCHAR(40) NULL,
    extra_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pembatalan (
    id VARCHAR(64) PRIMARY KEY,
    jenis VARCHAR(64) NOT NULL,
    ref VARCHAR(64) NOT NULL,
    pihak VARCHAR(191) NOT NULL,
    alasan TEXT NOT NULL,
    jumlah BIGINT NOT NULL DEFAULT 0,
    refund_id VARCHAR(64),
    waktu VARCHAR(40) NOT NULL,
    oleh VARCHAR(191)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nomor_dokumen (
    ref VARCHAR(64) PRIMARY KEY,
    mou VARCHAR(64) NULL,
    mou_tgl VARCHAR(40) NULL,
    sj VARCHAR(64) NULL,
    sj_tgl VARCHAR(40) NULL,
    pks VARCHAR(64) NULL,
    pks_tgl VARCHAR(40) NULL,
    ttd TINYINT(1) NOT NULL DEFAULT 0,
    extra_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. KEUANGAN
CREATE TABLE IF NOT EXISTS keuangan_uang_masuk (
    id VARCHAR(64) PRIMARY KEY,
    tanggal VARCHAR(20) NOT NULL,
    kategori VARCHAR(100),
    keterangan TEXT,
    metode VARCHAR(64),
    jumlah BIGINT NOT NULL DEFAULT 0,
    booking_id VARCHAR(64) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_uang_keluar (
    id VARCHAR(64) PRIMARY KEY,
    tanggal VARCHAR(20) NOT NULL,
    kategori VARCHAR(100),
    keterangan TEXT,
    metode VARCHAR(64),
    jumlah BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_booking_lunas (
    id VARCHAR(64) PRIMARY KEY,
    pelanggan VARCHAR(191),
    kendaraan VARCHAR(191),
    total BIGINT NOT NULL DEFAULT 0,
    tanggal VARCHAR(20),
    status VARCHAR(40) NOT NULL DEFAULT 'Lunas'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_piutang (
    id VARCHAR(64) PRIMARY KEY,
    booking VARCHAR(64),
    pelanggan VARCHAR(191),
    total BIGINT NOT NULL DEFAULT 0,
    dibayar BIGINT NOT NULL DEFAULT 0,
    jatuh_tempo VARCHAR(20),
    status VARCHAR(40) NOT NULL DEFAULT 'Belum lunas'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_qris (
    id VARCHAR(64) PRIMARY KEY,
    booking VARCHAR(64),
    pelanggan VARCHAR(191),
    nominal BIGINT NOT NULL DEFAULT 0,
    diterima BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(40) NOT NULL DEFAULT 'Belum diperiksa',
    tanggal VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_payroll (
    id VARCHAR(64) PRIMARY KEY,
    nama VARCHAR(191) NOT NULL,
    jabatan VARCHAR(100),
    periode VARCHAR(64),
    gaji BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(40) NOT NULL DEFAULT 'Menunggu persetujuan',
    diputus VARCHAR(40) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_aset (
    id VARCHAR(64) PRIMARY KEY,
    armada_id VARCHAR(64) NULL,
    kode VARCHAR(64),
    kendaraan VARCHAR(191),
    plat VARCHAR(40),
    kepemilikan VARCHAR(64),
    harga BIGINT NOT NULL DEFAULT 0,
    kondisi VARCHAR(40),
    tanggal_perolehan VARCHAR(20) NULL,
    umur_ekonomis_tahun INT NOT NULL DEFAULT 5,
    nilai_residu BIGINT NOT NULL DEFAULT 0,
    estimasi_total_km BIGINT NOT NULL DEFAULT 200000,
    km_awal BIGINT NOT NULL DEFAULT 0,
    km_terakhir_susut BIGINT NOT NULL DEFAULT 0,
    akumulasi_penyusutan BIGINT NOT NULL DEFAULT 0,
    status_aset VARCHAR(40) NOT NULL DEFAULT 'Aktif',
    tanggal_jual VARCHAR(20) NULL,
    harga_jual BIGINT NOT NULL DEFAULT 0,
    laba_rugi_jual BIGINT NOT NULL DEFAULT 0,
    pengganti_untuk_id VARCHAR(64) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_refund (
    id VARCHAR(64) PRIMARY KEY,
    booking VARCHAR(64),
    pelanggan VARCHAR(191),
    jumlah BIGINT NOT NULL DEFAULT 0,
    alasan TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'Menunggu',
    tanggal VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_jurnal (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tanggal VARCHAR(20),
    nomor VARCHAR(64),
    akun VARCHAR(191),
    keterangan TEXT,
    debit BIGINT NOT NULL DEFAULT 0,
    kredit BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS keuangan_bagi_hasil (
    id VARCHAR(64) PRIMARY KEY,
    mitra VARCHAR(191),
    periode VARCHAR(64),
    nominal BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(40)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. NOTIFIKASI, TIKET BANTUAN, LOG AKTIVITAS
CREATE TABLE IF NOT EXISTS notifikasi (
    id VARCHAR(64) PRIMARY KEY,
    pengirim VARCHAR(191) NOT NULL,
    penerima VARCHAR(64) NOT NULL,
    judul VARCHAR(191) NOT NULL,
    pesan LONGTEXT NOT NULL,
    kategori VARCHAR(64) NOT NULL DEFAULT 'Informasi',
    waktu VARCHAR(40) NOT NULL,
    dibaca TINYINT(1) NOT NULL DEFAULT 0,
    INDEX idx_notifikasi_penerima (penerima, dibaca)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tiket (
    id VARCHAR(64) PRIMARY KEY,
    dari VARCHAR(64) NOT NULL,
    pelapor VARCHAR(191),
    tujuan_json TEXT NOT NULL,
    kategori VARCHAR(100),
    komponen VARCHAR(100),
    prioritas VARCHAR(40),
    dampak VARCHAR(40),
    judul VARCHAR(191) NOT NULL,
    deskripsi LONGTEXT NOT NULL,
    status VARCHAR(40) NOT NULL DEFAULT 'Terkirim',
    disiarkan TINYINT(1) NOT NULL DEFAULT 0,
    waktu VARCHAR(40) NOT NULL,
    selesai VARCHAR(40) NULL,
    diputus VARCHAR(40) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS log_aktivitas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    waktu VARCHAR(40) NOT NULL,
    sumber VARCHAR(64) NOT NULL,
    pelaku VARCHAR(191),
    aksi TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_meta (
    id INT PRIMARY KEY,
    version BIGINT NOT NULL DEFAULT 1,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO sync_meta (id, version) VALUES (1, 1);
