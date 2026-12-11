# Numpang ID — Sistem Persewaan Mobil Terpadu

Aplikasi web persewaan mobil berbasis **Node.js (Express)**, **MySQL (XAMPP / MariaDB)**, dan frontend terpadu dalam satu website:

- **Halaman Depan (`/`, tanpa login)**: Web Booking pelanggan ([public/index.html](public/index.html) + [public/booking-app.js](public/booking-app.js)) lengkap dengan cek ketersediaan unit & supir, unggah KTP/SIM A, MoU Digital, QRIS terintegrasi, cek/pelunasan tagihan existing, serta rating & ulasan supir.
- **Portal Login Internal (`/login.html` / `/login` / `/internal`)**: Dashboard khusus internal untuk **Owner**, **Admin IT**, **Staff Administrasi**, **Staff Lapangan**, dan **Staff Keuangan**, dengan sinkronisasi real-time ke MySQL.

---

## Prasyarat

- **Node.js** v18 atau lebih baru
- **XAMPP** (atau MySQL / MariaDB Server) berjalan di port default `3306`

---

## Cara Menjalankan di Lokal

1. **Install dependency:**
   ```bash
   npm install
   ```

2. **Siapkan environment variable (opsional bila memakai konfigurasi default XAMPP):**
   Salin `.env.example` menjadi `.env` lalu sesuaikan jika perlu:
   - `MYSQL_HOST=127.0.0.1`
   - `MYSQL_PORT=3306`
   - `MYSQL_USER=root`
   - `MYSQL_PASSWORD=`
   - `MYSQL_DATABASE=numpang_id`
   - `PORT=3000`

3. **Jalankan MySQL di XAMPP:**
   Pastikan modul **MySQL** berstatus **Running**. Saat aplikasi dijalankan, [db.js](db.js) otomatis membuat database `numpang_id`, menjalankan skema [database.sql](database.sql), memigrasi kolom tambahan, dan mengisi data awal jika tabel masih kosong.

4. **Jalankan server:**
   ```bash
   npm start
   ```
   Atau mode development (auto-reload):
   ```bash
   npm run dev
   ```

5. **Akses di browser:**
   - Web Booking Publik (tanpa login): `http://localhost:3000/`
   - Login Internal Staff & Owner: `http://localhost:3000/login.html`

*(Opsional)* Jika memiliki database SQLite lama (`numpang.db`), migrasi ke MySQL dapat dijalankan dengan:
```bash
npm run migrate
```

---

## Struktur Direktori

```text
├── database.sql               # Skema lengkap tabel MySQL (numpang_id)
├── db.js                      # Koneksi MySQL, auto-migrasi kolom, seed & state mapper
├── migrate-sqlite-to-mysql.js # Utilitas migrasi opsional dari SQLite ke MySQL
├── server.js                  # Entrypoint server Express + session + routing
├── package.json
├── .env.example
├── .gitignore
├── routes/
│   ├── auth.js                # Login, logout, dan cek sesi (/api/auth/*)
│   ├── middleware.js          # Middleware autentikasi & role
│   ├── public.js              # API publik web booking & pembayaran QRIS (/api/public/*)
│   ├── state.js               # Sinkronisasi state dashboard ke MySQL (/api/state/*)
│   └── upload.js              # Unggah & akses berkas foto terproteksi (/api/upload)
├── public/
│   ├── index.html             # Halaman depan Web Booking (tanpa login)
│   ├── booking-app.js         # Logika Web Booking, QRIS & sinkronisasi harga armada
│   ├── login.html             # Halaman login Portal Internal
│   ├── script.js              # Logika form login internal
│   ├── api-sync.js            # Jembatan sinkronisasi MySQL & BroadcastChannel
│   ├── modul.js               # Kerangka dashboard, notifikasi & logout
│   ├── gaya.css               # Stylesheet utama portal internal & login
│   ├── owner.html / owner*.js
│   ├── adminit.html / adminit*.js
│   ├── administrasi.html / administrasi*.js
│   ├── lapangan.html / lapangan.js
│   └── staffkeuangan.html / keuangan.js
└── uploads/                   # Penyimpanan lokal berkas KTP/SIM/bukti bayar (diabaikan git)
```

---

## Akun Bawaan (Seed Awal)

Dibuat otomatis saat tabel `users` kosong (ubah password melalui dashboard **Admin IT → Manajemen user** sebelum dipakai di produksi):

| Role | Username | Password |
| :--- | :--- | :--- |
| Owner | `owner` | `owner123` |
| Admin IT | `adminit` | `admin123` |
| Staff Administrasi | `administrasi` | `admin123` |
| Staff Lapangan | `lapangan` | `lapangan123` |
| Staff Keuangan | `keuangan` | `uang123` |
