/* =====================================================
   NUMPANG ID - MODUL ADMIN IT 
===================================================== */

(function () {

if (ROLE !== "adminit") return;

const IT = window.IT = {
    halaman: {},   // nama menu -> fungsi yang mengembalikan HTML
    aksi: {},      // data-aksi="..."  (klik tombol)
    form: {},      // data-form="..."  (submit form)
    ubah: {},      // data-ubah="..."  (change select/file)
    live: {},      // data-live="..."  (input langsung, mis. preview)
    aktif: "Beranda",
    pesan: ""
};

const esc = escapeHTML;
IT.esc = esc;

/* ---------- 1. KONSTANTA ---------- */

IT.K = {
    sistem: "numpangSistemIT",
    tarif: "numpangTarif",
    promo: "numpangPromo",
    web: "numpangWebsite",
    master: "numpangMaster",
    backup: "numpangBackupIT",
    akunBaru: "numpangAkunBaru",
    nonaktif: "numpangUserNonaktif"
};

IT.SEMUA = ["owner", "administrasi", "lapangan", "keuangan"];

IT.ROLE_LABEL = {
    owner: "Owner",
    adminit: "Admin IT",
    administrasi: "Staff Administrasi",
    lapangan: "Staff Lapangan",
    keuangan: "Staff Keuangan"
};

IT.ROLE_URL = {
    owner: "owner.html",
    adminit: "adminit.html",
    administrasi: "administrasi.html",
    lapangan: "lapangan.html",
    keuangan: "staffkeuangan.html"
};

// Fitur -> role yang boleh mengakses (default)
IT.FITUR = {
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
};

// Fitur yang tidak boleh dicabut dari Admin IT (mencegah terkunci)
IT.TERKUNCI = ["Manajemen user", "Role dan hak akses", "Konfigurasi sistem"];

/* ---------- 2. PENYIMPANAN ---------- */

IT.baca = function (key, awal) {
    try {
        const v = JSON.parse(localStorage.getItem(key));
        return v === null || v === undefined ? awal : v;
    } catch (err) {
        return awal;
    }
};

IT.tulis = function (key, nilai) {
    localStorage.setItem(key, JSON.stringify(nilai));
};

IT.hariIni = function () {
    const d = new Date();
    return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
};

IT.waktu = iso => iso ? new Date(iso).toLocaleString("id-ID") : "-";
IT.tanggal = iso => iso ? new Date(iso).toLocaleDateString("id-ID") : "-";
IT.rupiah = n => "Rp" + Number(n || 0).toLocaleString("id-ID");

// Data utama Admin IT (komponen, tiket, log, user, akses, integrasi, konfigurasi)
IT.data = function () {

    const awal = {
        komponen: [
            { nama: "Server aplikasi", persen: 99.8 },
            { nama: "Database", persen: 99.5 },
            { nama: "Integrasi pembayaran (QRIS)", persen: 98.2 },
            { nama: "Penyimpanan tersedia", persen: 76 },
            { nama: "Keberhasilan backup", persen: 100 }
        ],
        tiket: [],
        log: [],
        users: [
            { id: "U1", nama: "Owner", username: "owner", role: "owner", aktif: true, bawaan: true },
            { id: "U2", nama: "Admin IT", username: "adminit", role: "adminit", aktif: true, bawaan: true },
            { id: "U3", nama: "Staff Administrasi", username: "administrasi", role: "administrasi", aktif: true, bawaan: true },
            { id: "U4", nama: "Staff Lapangan", username: "lapangan", role: "lapangan", aktif: true, bawaan: true },
            { id: "U5", nama: "Staff Keuangan", username: "keuangan", role: "keuangan", aktif: true, bawaan: true }
        ],
        akses: JSON.parse(JSON.stringify(IT.FITUR)),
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
    };

    const t = IT.baca(IT.K.sistem, {});
    const d = { ...awal, ...t };
    d.konfig = { ...awal.konfig, ...(t.konfig || {}) };
    return d;
};

IT.simpan = d => IT.tulis(IT.K.sistem, d);

IT.catat = function (d, aksi) {
    d.log.unshift({ waktu: new Date().toISOString(), aksi: aksi });
    d.log = d.log.slice(0, 100);
};

// Mencatat log tanpa memegang objek data (untuk data di key lain)
IT.catatLangsung = function (aksi) {
    const d = IT.data();
    IT.catat(d, aksi);
    IT.simpan(d);
};

/* Data di key terpisah (dibaca juga oleh website / modul lain) */

IT.tarif = () => IT.baca(IT.K.tarif, [
    { jenis: "City car (Brio/Agya)", harian: 300000, supir: 200000, denda: 30000 },
    { jenis: "MPV (Avanza/Xenia)", harian: 400000, supir: 250000, denda: 40000 },
    { jenis: "SUV (Fortuner/Pajero)", harian: 900000, supir: 300000, denda: 90000 }
]);

IT.promo = () => IT.baca(IT.K.promo, []);

IT.web = () => {
    const w = IT.baca(IT.K.web, {});
    return {
        hero: { judul: "Sewa Mobil Mudah, Perjalanan Nyaman", sub: "Armada terawat, harga transparan, layanan siap membantu.", tombol: "Pesan Sekarang", ...(w.hero || {}) },
        banner: { promoId: "", teks: "", ...(w.banner || {}) },
        pengumuman: { aktif: false, teks: "", ...(w.pengumuman || {}) },
        kontak: { wa: "", email: "", alamat: "", jam: "08.00 - 20.00", ...(w.kontak || {}) },
        faq: w.faq || [{ t: "Apa syarat sewa mobil?", j: "KTP dan SIM A yang masih berlaku." }],
        diubah: w.diubah || null
    };
};

IT.master = () => IT.baca(IT.K.master, {
    "Kategori mobil": ["City car", "MPV", "SUV", "Minibus"],
    "Lokasi pengambilan": ["Kantor pusat", "Bandara", "Stasiun"],
    "Metode pembayaran": ["QRIS", "Transfer bank", "Tunai"],
    "Kategori pengeluaran": ["Servis", "BBM", "Gaji", "Operasional"]
});

IT.backup = () => IT.baca(IT.K.backup, []);

IT.statusPromo = function (p) {
    const h = IT.hariIni();
    if (!p.aktif) return ["Nonaktif", "rendah"];
    if (p.mulai && p.mulai > h) return ["Belum mulai", "sedang"];
    if (p.selesai && p.selesai < h) return ["Berakhir", "kritis"];
    return ["Berlaku", "aktif"];
};

/* ---------- 3. NOTIFIKASI ---------- */

IT.siarkan = function (penerima, judul, pesan, kategori) {
    const semua = ambilNotifikasi();
    penerima.forEach(role => {
        semua.push({
            id: Date.now() + "-" + role + "-" + Math.random().toString(36).slice(2, 7),
            pengirim: user.nama,
            penerima: role,
            judul: judul,
            pesan: pesan,
            kategori: kategori,
            waktu: new Date().toISOString(),
            dibaca: false
        });
    });
    simpanNotifikasi(semua);
    tampilkanNotifikasi();
};

/* ---------- 4. KINERJA DAN LAPORAN KE OWNER ---------- */

IT.statusKomponen = function (persen) {
    if (persen >= 98) return ["Normal", "normal"];
    if (persen >= 90) return ["Terganggu", "terganggu"];
    return ["Gangguan", "gangguan"];
};

IT.kinerja = function (d) {
    const rata = d.komponen.reduce((a, x) => a + x.persen, 0) / d.komponen.length;
    const total = d.tiket.length;
    const selesai = d.tiket.filter(t => t.status === "Selesai");
    const aktif = d.tiket.filter(t => t.status !== "Selesai");
    const persenSelesai = total ? (selesai.length / total) * 100 : 100;
    const jam = selesai.length
        ? selesai.reduce((a, t) => a + (new Date(t.selesai) - new Date(t.dibuat)), 0) / selesai.length / 3600000
        : 0;
    const berat = aktif.filter(t => t.dampak === "Tinggi" || t.dampak === "Kritis").length;
    const skor = rata * 0.6 + persenSelesai * 0.4;
    return { rata, total, selesai: selesai.length, aktif: aktif.length, persenSelesai, jam, berat, skor };
};

IT.bar = function (label, persen) {
    return `
        <div class="it-baris">
            <div class="it-baris-atas">
                <span>${esc(label)}</span>
                <strong>${persen.toFixed(1)}%</strong>
            </div>
            <div class="it-bar">
                <div class="it-bar-isi ${IT.statusKomponen(persen)[1]}"
                     style="width:${Math.min(persen, 100)}%"></div>
            </div>
        </div>`;
};

IT.kirimLaporanKinerja = function (otomatis) {
    const d = IT.data();
    const k = IT.kinerja(d);

    const detail = d.komponen
        .map(x => `${x.nama} ${x.persen.toFixed(1)}% (${IT.statusKomponen(x.persen)[0]})`)
        .join("; ");

    const pesan =
        `Skor pengawasan sistem ${k.skor.toFixed(1)}%. ` +
        `Kesehatan sistem rata-rata ${k.rata.toFixed(1)}%. ` +
        `Komponen: ${detail}. ` +
        `Tiket: total ${k.total}, selesai ${k.selesai} (${k.persenSelesai.toFixed(0)}%), ` +
        `masih aktif ${k.aktif}, berdampak tinggi/kritis ${k.berat}. ` +
        `Rata-rata waktu penanganan ${k.jam.toFixed(1)} jam.`;

    IT.siarkan(["owner"],
        otomatis ? "Laporan Kinerja Sistem Mingguan" : "Laporan Kinerja Pengawasan Sistem",
        pesan, "Laporan");

    IT.catat(d, otomatis ? "Laporan kinerja mingguan terkirim ke Owner"
                         : "Laporan kinerja dikirim manual ke Owner");
    IT.simpan(d);
};

IT.laporanMingguan = function () {
    const now = new Date();
    if (now.getDay() !== 1) return;
    const key = "laporanIT_" + IT.hariIni();
    if (localStorage.getItem(key)) return;
    IT.kirimLaporanKinerja(true);
    localStorage.setItem(key, "terkirim");
};

/* ---------- 5. ROUTER ---------- */

const bukaHalamanLama = window.bukaHalaman;

window.bukaHalaman = function (nama) {

    const fn = IT.halaman[nama];

    // Menu tanpa halaman khusus memakai kerangka bawaan modul.js
    if (!fn) return bukaHalamanLama(nama);

    IT.aktif = nama;
    document.getElementById("judul").textContent = nama;
    document.getElementById("konten").innerHTML =
        `<p id="itPesan" class="it-status"></p>` + fn();

    if (IT.pesan) {
        const p = document.getElementById("itPesan");
        p.textContent = IT.pesan;
        p.scrollIntoView({ block: "nearest" });
        IT.pesan = "";
    }

    document.querySelectorAll(".role-menu a").forEach(a => {
        a.classList.toggle("aktif", a.textContent.trim() === nama);
    });
};

// Render ulang halaman aktif, dengan pesan status di atas
IT.segarkan = function (pesan) {
    if (pesan) IT.pesan = pesan;
    window.bukaHalaman(IT.aktif);
};

/* Event delegation: satu pendengar untuk semua halaman */

const konten = document.getElementById("konten");

konten.addEventListener("click", ev => {
    const el = ev.target.closest("[data-aksi]");
    if (el && IT.aksi[el.dataset.aksi]) IT.aksi[el.dataset.aksi](el);
});

konten.addEventListener("submit", ev => {
    const f = ev.target.closest("form[data-form]");
    if (!f) return;
    ev.preventDefault();
    if (IT.form[f.dataset.form]) IT.form[f.dataset.form](f);
});

konten.addEventListener("change", ev => {
    const el = ev.target.closest("[data-ubah]");
    if (el && IT.ubah[el.dataset.ubah]) IT.ubah[el.dataset.ubah](el);
});

konten.addEventListener("input", ev => {
    const f = ev.target.closest("form[data-live]");
    if (f && IT.live[f.dataset.live]) IT.live[f.dataset.live](f);
});

IT.aksi.buka = el => window.bukaHalaman(el.dataset.h);

const seenNotifIT = new Set();

function tanganiSyncIT() {
    const ae = document.activeElement;
    if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && konten.contains(ae)) return;

    const notifs = typeof ambilNotifikasi === "function" ? ambilNotifikasi() : IT.baca("numpangNotifikasi", []);
    const baru = notifs.find(n => n.penerima === "adminit" && !n.dibaca && !seenNotifIT.has(n.id));
    let msg = "";
    if (baru) {
        seenNotifIT.add(baru.id);
        msg = `🔔 ${baru.judul}: ${baru.pesan}`;
    }
    if (IT.halaman[IT.aktif]) IT.segarkan(msg);
}

window.addEventListener("numpang:synced", tanganiSyncIT);
window.addEventListener("storage", ev => {
    if (ev.key && ev.key.indexOf("numpang") === 0) tanganiSyncIT();
});

/* ---------- 6. HALAMAN: BERANDA (RINGKASAN) ---------- */

IT.halaman["Beranda"] = function () {

    const d = IT.data();
    const k = IT.kinerja(d);

    const userAktif = d.users.filter(u => u.aktif).length;
    const promoBerlaku = IT.promo().filter(p => IT.statusPromo(p)[0] === "Berlaku").length;
    const web = IT.web();
    const bk = IT.backup();
    const master = IT.master();
    const itemMaster = Object.values(master).reduce((a, x) => a + x.length, 0);
    const integAktif = d.integrasi.filter(x => x.aktif).length;

    const kartu = (judul, nilai, ket) => `
        <article class="dashboard-card">
            <small>${judul}</small>
            <strong>${nilai}</strong>
            <small>${ket}</small>
        </article>`;

    const ringkas = [
        ["Manajemen user", `${userAktif} aktif`, `${d.users.length - userAktif} nonaktif`],
        ["Role dan hak akses", `${Object.keys(d.akses).length} fitur`, "Hak akses per role"],
        ["Tarif dan promo", `${IT.tarif().length} tarif`, `${promoBerlaku} promo berlaku`],
        ["Konfigurasi sistem", d.konfig.maintenance ? "Pemeliharaan" : "Normal", d.konfig.maintenance ? "Mode pemeliharaan aktif" : "Sistem berjalan"],
        ["Integrasi", `${integAktif}/${d.integrasi.length}`, "Layanan terhubung"],
        ["Konten website", web.banner.promoId ? "Promo terpasang" : "Tanpa promo", web.diubah ? "Diubah " + IT.tanggal(web.diubah) : "Belum pernah diubah"],
        ["Backup dan restore", bk.length ? IT.tanggal(bk[0].waktu) : "Belum ada", bk.length + " backup tersimpan"],
        ["Log aktivitas", d.log.length, "Catatan tersimpan"],
        ["Data master", itemMaster, Object.keys(master).length + " kelompok data"],
        ["Tiket bantuan", k.aktif + " aktif", k.berat + " berdampak tinggi/kritis"]
    ];

    return `
        <h2>Selamat datang, ${esc(user.nama)}!</h2>
        <p>Ringkasan keseluruhan pengelolaan sistem Numpang ID.</p>

        <div class="dashboard-cards">
            ${kartu("Kesehatan sistem", k.rata.toFixed(1) + "%", "Rata-rata semua komponen")}
            ${kartu("Skor pengawasan", k.skor.toFixed(1) + "%", "Kesehatan + penyelesaian tiket")}
            ${kartu("Tiket selesai", k.persenSelesai.toFixed(0) + "%", k.selesai + " dari " + k.total + " tiket")}
            ${kartu("Pengguna aktif", userAktif, "dari " + d.users.length + " akun")}
        </div>

        <section class="dashboard-panel">
            <h3>Ringkasan Tiap Menu</h3>
            <div class="it-ringkas-grid">
                ${ringkas.map(r => `
                    <article class="it-ringkas">
                        <small>${r[0]}</small>
                        <strong>${esc(String(r[1]))}</strong>
                        <small>${esc(String(r[2]))}</small>
                        <button type="button" class="it-link" data-aksi="buka" data-h="${r[0]}">Buka →</button>
                    </article>`).join("")}
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Kesehatan Komponen</h3>
            ${d.komponen.map(x => IT.bar(x.nama, x.persen)).join("")}
        </section>

        <section class="dashboard-panel">
            <h3>Aktivitas Terakhir</h3>
            ${d.log.slice(0, 5).map(l => `
                <div class="it-log"><small>${IT.waktu(l.waktu)}</small><span>${esc(l.aksi)}</span></div>
            `).join("") || "<p>Belum ada aktivitas.</p>"}
        </section>
    `;
};

/* ---------- 7. HALAMAN: TIKET BANTUAN ---------- */

IT.halaman["Tiket bantuan"] = function () {

    const d = IT.data();
    const k = IT.kinerja(d);

    const daftar = d.tiket.map(t => `
        <article class="it-tiket">
            <div class="it-tiket-atas">
                <strong>${esc(t.id)} · ${esc(t.judul)}</strong>
                <span class="it-label ${t.dampak.toLowerCase()}">${esc(t.dampak)}</span>
            </div>
            <p>${esc(t.deskripsi)}</p>
            <small>
                ${esc(t.komponen)} · Dibuat ${IT.waktu(t.dibuat)}
                ${t.selesai ? " · Selesai " + IT.waktu(t.selesai) : ""}
                ${t.disiarkan ? " · Diumumkan ke semua modul" : ""}
            </small>
            <div class="it-aksi">
                <span class="it-status-tiket">${esc(t.status)}</span>
                ${t.status === "Terbuka" ? `<button class="it-kecil" data-aksi="statusTiket" data-id="${esc(t.id)}" data-ke="Ditangani">Tandai ditangani</button>` : ""}
                ${t.status !== "Selesai" ? `<button class="it-kecil hijau" data-aksi="statusTiket" data-id="${esc(t.id)}" data-ke="Selesai">Tandai selesai</button>` : ""}
            </div>
        </article>`).join("");

    return `
        <section class="dashboard-panel">
            <h3>Laporkan Kendala Sistem</h3>
            <p>Tiket yang diumumkan akan masuk ke notifikasi Owner, Administrasi, Lapangan, dan Keuangan.</p>
            <form data-form="tiket" class="it-form">
                <label>Judul kendala
                    <input type="text" name="judul" placeholder="Contoh: Pembayaran QRIS gagal" required>
                </label>
                <label>Komponen terdampak
                    <select name="komponen" required>
                        ${d.komponen.map(x => `<option>${esc(x.nama)}</option>`).join("")}
                        <option>Lainnya</option>
                    </select>
                </label>
                <label>Tingkat dampak
                    <select name="dampak" required>
                        <option>Rendah</option><option selected>Sedang</option>
                        <option>Tinggi</option><option>Kritis</option>
                    </select>
                </label>
                <label>Deskripsi
                    <textarea name="deskripsi" placeholder="Jelaskan kendala dan dampaknya..." required></textarea>
                </label>
                <label class="it-cek">
                    <input type="checkbox" name="siarkan" checked>
                    Beritahu semua modul
                </label>
                <button type="submit" class="it-tombol">Buat Tiket dan Kirim</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Laporan Kinerja Pengawasan ke Owner</h3>
            <p>Skor pengawasan saat ini ${k.skor.toFixed(1)}%. Laporan juga terkirim otomatis tiap hari Senin.</p>
            <button type="button" class="it-tombol" data-aksi="laporOwner">Kirim Laporan ke Owner</button>
        </section>

        <section class="dashboard-panel">
            <h3>Daftar Tiket (${d.tiket.length})</h3>
            ${daftar || "<p>Belum ada tiket.</p>"}
        </section>
    `;
};

IT.form.tiket = function (f) {

    const d = IT.data();
    const v = n => f.elements[n].value.trim();
    const siarkan = f.elements.siarkan.checked;

    const t = {
        id: "TKT-" + String(d.tiket.length + 1).padStart(3, "0"),
        judul: v("judul"),
        komponen: v("komponen"),
        dampak: v("dampak"),
        deskripsi: v("deskripsi"),
        status: "Terbuka",
        dibuat: new Date().toISOString(),
        selesai: null,
        disiarkan: siarkan
    };

    d.tiket.unshift(t);
    IT.catat(d, `Tiket ${t.id} dibuat (${t.dampak}): ${t.judul}`);
    IT.simpan(d);

    if (siarkan) {
        IT.siarkan(IT.SEMUA, "Kendala Sistem: " + t.judul,
            `Komponen ${t.komponen} sedang bermasalah (dampak ${t.dampak}). ${t.deskripsi} ` +
            `Admin IT sedang menangani. Mohon tunggu informasi berikutnya.`,
            "Kendala Sistem");
    }

    IT.segarkan(siarkan ? "Tiket dibuat dan notifikasi terkirim ke semua modul."
                        : "Tiket dibuat (tidak diumumkan).");
};

IT.aksi.statusTiket = function (el) {

    const d = IT.data();
    const t = d.tiket.find(x => x.id === el.dataset.id);
    const ke = el.dataset.ke;
    if (!t || t.status === ke) return;

    t.status = ke;
    if (ke === "Selesai") t.selesai = new Date().toISOString();
    IT.catat(d, `Tiket ${t.id} diubah menjadi ${ke}`);
    IT.simpan(d);

    if (t.disiarkan) {
        if (ke === "Selesai") {
            IT.siarkan(IT.SEMUA, "Sistem Pulih: " + t.judul,
                `Kendala pada ${t.komponen} sudah teratasi. Sistem dapat digunakan kembali seperti biasa.`,
                "Informasi");
        } else {
            IT.siarkan(IT.SEMUA, "Update Kendala: " + t.judul,
                `Kendala pada ${t.komponen} sedang ditangani oleh Admin IT.`,
                "Kendala Sistem");
        }
    }
    IT.segarkan("Status tiket diperbarui.");
};

IT.aksi.laporOwner = function () {
    IT.kirimLaporanKinerja(false);
    IT.segarkan("Laporan kinerja berhasil dikirim ke Owner.");
};

/* ---------- 8. HALAMAN: INTEGRASI ---------- */

IT.halaman["Integrasi"] = function () {

    const d = IT.data();

    return `
        <section class="dashboard-panel">
            <h3>Layanan Terintegrasi</h3>
            <div class="it-ringkas-grid">
                ${d.integrasi.map((x, i) => `
                    <article class="it-ringkas">
                        <small>${esc(x.ket)}</small>
                        <strong>${esc(x.nama)}</strong>
                        <span class="it-label ${x.aktif ? "rendah" : "kritis"}">${x.aktif ? "Terhubung" : "Terputus"}</span>
                        <small>Dicek: ${IT.waktu(x.cek)}</small>
                        <div class="it-aksi">
                            <button class="it-kecil" data-aksi="toggleIntegrasi" data-i="${i}">${x.aktif ? "Putuskan" : "Hubungkan"}</button>
                            <button class="it-kecil hijau" data-aksi="cekIntegrasi" data-i="${i}">Tandai sudah dicek</button>
                        </div>
                    </article>`).join("")}
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Hasil Pemantauan Komponen (%)</h3>
            <p>Masukkan hasil pemantauan terbaru. Angka ini muncul di Beranda dan laporan ke Owner.</p>
            <form data-form="pantau" class="it-grid">
                ${d.komponen.map((x, i) => `
                    <label>${esc(x.nama)}
                        <input type="number" min="0" max="100" step="0.1" name="k${i}" value="${x.persen}" required>
                    </label>`).join("")}
                <button type="submit" class="it-tombol">Simpan Pemantauan</button>
            </form>
        </section>
    `;
};

IT.aksi.toggleIntegrasi = function (el) {
    const d = IT.data();
    const x = d.integrasi[Number(el.dataset.i)];
    x.aktif = !x.aktif;
    x.cek = new Date().toISOString();
    IT.catat(d, `Integrasi ${x.nama} ${x.aktif ? "dihubungkan" : "diputuskan"}`);
    IT.simpan(d);
    IT.segarkan(x.aktif ? "Integrasi dihubungkan."
        : "Integrasi diputuskan. Jika berdampak ke pengguna, laporkan lewat Tiket bantuan.");
};

IT.aksi.cekIntegrasi = function (el) {
    const d = IT.data();
    const x = d.integrasi[Number(el.dataset.i)];
    x.cek = new Date().toISOString();
    IT.catat(d, `Integrasi ${x.nama} dicek`);
    IT.simpan(d);
    IT.segarkan("Waktu pengecekan dicatat.");
};

IT.form.pantau = function (f) {
    const d = IT.data();
    d.komponen.forEach((x, i) => {
        const n = parseFloat(f.elements["k" + i].value);
        x.persen = Math.max(0, Math.min(100, isNaN(n) ? x.persen : n));
    });
    IT.catat(d, "Hasil pemantauan komponen diperbarui");
    IT.simpan(d);

    const buruk = d.komponen.filter(x => x.persen < 90).map(x => x.nama);
    IT.segarkan(buruk.length
        ? "Tersimpan. Di bawah 90%: " + buruk.join(", ") + ". Disarankan buat tiket di Tiket bantuan."
        : "Pemantauan tersimpan.");
};

/* ---------- 9. HALAMAN: LOG AKTIVITAS ---------- */

IT.halaman["Log aktivitas"] = function () {
    const d = IT.data();
    return `
        <section class="dashboard-panel">
            <h3>Log Aktivitas Admin IT (${d.log.length})</h3>
            ${d.log.map(l => `
                <div class="it-log"><small>${IT.waktu(l.waktu)}</small><span>${esc(l.aksi)}</span></div>
            `).join("") || "<p>Belum ada aktivitas.</p>"}
        </section>`;
};

})();