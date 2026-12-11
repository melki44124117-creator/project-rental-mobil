/* =====================================================
   NUMPANG ID - MODUL OWNER
===================================================== */

(function () {

if (ROLE !== "owner") return;

const esc = escapeHTML;

const OW = window.OW = {
    halaman: {}, aksi: {}, form: {}, ubah: {},
    aktif: "Beranda", pesan: "",
    tabArmada: "Daftar",      // Daftar | Tambah | Persetujuan | MoU
    filterArmada: "Semua",
    editMou: "",              // id MoU yang sedang diedit
    tabBooking: "Kalender",   // Kalender | Daftar | Statistik | Request
    bulan: null,              // { y, m } bulan di kalender booking
    hari: "",                 // tanggal terpilih di kalender
    filterBookingArmada: "Semua",
    filterBookingStatus: "Semua",
    periodeOkupansi: 30
};

/* =====================================================
   1. DATA DAN BANTUAN
===================================================== */

// Key armada, tiket, dan keuangan sama dengan modul lain
const K = {
    armada: "numpangArmada",
    pengajuan: "numpangArmadaPengajuan",
    mou: "numpangMou",
    tiket: "numpangTiketMasuk",
    keuangan: "numpangKeuangan",
    booking: "numpangBooking",
    request: "numpangBookingRequest",
    servis: "numpangServis",
    dokumen: "numpangDokumen",
    jadwal: "numpangJadwal",
    log: "numpangLogAktivitas",
    master: "numpangMaster",
    tarif: "numpangTarif",
    sistemIT: "numpangSistemIT"
};

const baca = (key, awal) => {
    try {
        const v = JSON.parse(localStorage.getItem(key));
        return v === null || v === undefined ? awal : v;
    } catch (err) { return awal; }
};
const tulis = (key, nilai) => localStorage.setItem(key, JSON.stringify(nilai));

const waktu = iso => iso ? new Date(iso).toLocaleString("id-ID") : "-";
const rupiah = n => "Rp" + Number(n || 0).toLocaleString("id-ID");
const angka = n => Number(n || 0).toLocaleString("id-ID");
const buatId = (awalan, daftar) =>
    awalan + "-" + String(daftar.length + 1).padStart(3, "0") + "-" + Date.now().toString(36).slice(-3);
const normalPlat = p => String(p || "").replace(/\s/g, "").toUpperCase();

const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const isoTgl = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function tambahHari(n, dasar) {
    const d = dasar ? new Date(dasar + "T00:00:00") : new Date();
    d.setDate(d.getDate() + n);
    return isoTgl(d);
}
const hariIni = () => tambahHari(0);
const tanggal = s => s ? new Date(String(s).slice(0, 10) + "T00:00:00").toLocaleDateString("id-ID") : "-";
const selisihHari = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
const durasi = b => selisihHari(b.mulai, b.selesai) + 1;
const hariTumpang = (b, awal, akhir) => {
    const a = b.mulai > awal ? b.mulai : awal;
    const z = b.selesai < akhir ? b.selesai : akhir;
    return a > z ? 0 : selisihHari(a, z) + 1;
};

/* Catatan aktivitas Owner (dibaca halaman Log aktivitas) */
function catat(aksi) {
    const log = baca(K.log, []);
    log.unshift({ waktu: new Date().toISOString(), role: ROLE, pelaku: user.nama, aksi });
    tulis(K.log, log.slice(0, 300));
}

/* Tarif harian per armada (prioritas harga khusus per unit, lalu tarif Admin IT) */
function harianArmada(a) {
    if (a && a.hargaHarian !== null && a.hargaHarian !== undefined && Number(a.hargaHarian) > 0) {
        return Number(a.hargaHarian);
    }
    const t = baca(K.tarif, [
        { jenis: "City car (Brio/Agya)", harian: 300000 },
        { jenis: "MPV (Avanza/Xenia)", harian: 400000 },
        { jenis: "SUV (Fortuner/Pajero)", harian: 900000 }
    ]);
    const cocok = t.find(x => String(x.jenis).toLowerCase().indexOf(String((a && a.jenis) || "").toLowerCase()) === 0);
    if (cocok) return Number(cocok.harian) || 0;
    return a && a.jenis === "Minibus" ? 700000 : 400000;
}

function supirArmada(a) {
    if (a && a.hargaSupir !== null && a.hargaSupir !== undefined && a.hargaSupir !== "" && Number(a.hargaSupir) >= 0) {
        return Number(a.hargaSupir);
    }
    const t = baca(K.tarif, []);
    const cocok = t.find(x => String(x.jenis).toLowerCase().indexOf(String((a && a.jenis) || "").toLowerCase()) === 0);
    return cocok && Number(cocok.supir) ? Number(cocok.supir) : 150000;
}

const KELAS_STATUS = {
    Tersedia: "aktif", Disewa: "sedang", Servis: "tinggi", Rusak: "kritis",
    Menunggu: "sedang", Disetujui: "aktif", Ditolak: "kritis",
    "Menunggu persetujuan": "sedang",
    Aktif: "aktif", Nonaktif: "rendah",
    "Lepas kunci": "rendah", "Dengan supir": "sedang",
    Dikirim: "sedang", Dibatalkan: "rendah", Terkirim: "aktif",
    Dijadwalkan: "sedang", Proses: "tinggi", Selesai: "aktif", Terbuka: "sedang",
    "Sudah dibayar": "aktif", Kedaluwarsa: "kritis", "Segera habis": "sedang",
    Mendesak: "kritis", Penting: "sedang", Biasa: "rendah"
};
const label = s => `<span class="it-label ${KELAS_STATUS[s] || "rendah"}">${esc(s)}</span>`;

const opsiJenis = () => {
    const m = baca("numpangMaster", null);
    const daftar = (m && m["Kategori mobil"]) || ["City car", "MPV", "SUV", "Minibus"];
    return daftar.map(x => `<option>${esc(x)}</option>`).join("");
};

/* Data contoh awal (hanya dibuat jika belum ada) */
function seed() {

    if (localStorage.getItem(K.armada) === null) {
        tulis(K.armada, [
            { id: "A1", plat: "H 1234 AB", nama: "Toyota Avanza", jenis: "MPV", tahun: 2022, km: 45200, kmServis: 40000, status: "Disewa" },
            { id: "A2", plat: "H 2345 CD", nama: "Daihatsu Xenia", jenis: "MPV", tahun: 2021, km: 61800, kmServis: 50000, status: "Tersedia" },
            { id: "A3", plat: "H 3456 EF", nama: "Honda Brio", jenis: "City car", tahun: 2023, km: 18900, kmServis: 15000, status: "Tersedia" },
            { id: "A4", plat: "H 4567 GH", nama: "Toyota Fortuner", jenis: "SUV", tahun: 2022, km: 38400, kmServis: 30000, status: "Tersedia" },
            { id: "A5", plat: "H 5678 IJ", nama: "Suzuki Ertiga", jenis: "MPV", tahun: 2020, km: 87300, kmServis: 80000, status: "Servis" },
            { id: "A6", plat: "H 6789 KL", nama: "Toyota Hiace", jenis: "Minibus", tahun: 2021, km: 72100, kmServis: 70000, status: "Tersedia" }
        ]);
    }

    if (localStorage.getItem(K.mou) === null) {
        tulis(K.mou, [
            {
                id: "MOU-001", jenis: "Peraturan peminjaman", judul: "Syarat Lepas Kunci",
                untuk: "Semua", versi: 1, status: "Aktif", dibuat: new Date().toISOString(),
                pasal: [
                    "Penyewa wajib menunjukkan SIM A asli yang masih berlaku saat serah terima unit.",
                    "Penyewa wajib membawa KTP asli sebagai jaminan identitas.",
                    "Unit dikembalikan dalam kondisi bersih dengan bahan bakar sesuai saat diterima."
                ]
            },
            {
                id: "MOU-002", jenis: "MoU", judul: "MoU Digital Lepas Kunci",
                untuk: "Semua", versi: 1, status: "Aktif", dibuat: new Date().toISOString(),
                pasal: [
                    "Jika terjadi kerusakan dan mobil harus masuk bengkel, penyewa wajib tetap membayar biaya sewa harian selama masa perbaikan di bengkel.",
                    "Biaya perbaikan bengkel tidak dibebankan kepada penyewa karena ditanggung asuransi."
                ]
            }
        ]);
    }

    if (localStorage.getItem(K.pengajuan) === null) {
        tulis(K.pengajuan, [
            {
                id: "PA-001", plat: "H 7788 MN", nama: "Mitsubishi Xpander", jenis: "MPV",
                tahun: 2023, km: 12000, pemilik: "Mitra: Bapak Hendra", mouIds: ["MOU-002"],
                catatan: "Data contoh: unit titipan mitra.", pengaju: "Staff Administrasi",
                status: "Menunggu", waktu: new Date().toISOString()
            }
        ]);
    }

    if (localStorage.getItem(K.tiket) === null) tulis(K.tiket, []);
    if (localStorage.getItem(K.request) === null) tulis(K.request, []);

    if (localStorage.getItem(K.servis) === null) {
        tulis(K.servis, [
            { id: "S1", armadaId: "A5", jenis: "Servis berkala", tanggal: tambahHari(-1), bengkel: "Bengkel Jaya Motor", estimasi: 1200000, status: "Proses" }
        ]);
    }

    if (localStorage.getItem(K.dokumen) === null) {
        tulis(K.dokumen, [
            { id: "D1", armadaId: "A1", jenis: "STNK", nomor: "STNK-001", berlaku: tambahHari(200) },
            { id: "D2", armadaId: "A1", jenis: "Pajak", nomor: "PJK-001", berlaku: tambahHari(120) },
            { id: "D3", armadaId: "A2", jenis: "Pajak", nomor: "PJK-002", berlaku: tambahHari(12) },
            { id: "D4", armadaId: "A5", jenis: "KIR", nomor: "KIR-005", berlaku: tambahHari(-5) },
            { id: "D5", armadaId: "A4", jenis: "Asuransi", nomor: "ASR-004", berlaku: tambahHari(25) },
            { id: "D6", armadaId: "A3", jenis: "STNK", nomor: "STNK-003", berlaku: tambahHari(400) }
        ]);
    }

    seedBooking();
}

/* Data contoh booking 11 bulan ke belakang sampai 30 hari ke depan.
   Pola dibuat musiman agar statistik "bulan ter-ramai" bermakna. */
function seedBooking() {

    if (localStorage.getItem(K.booking) !== null) return;

    let seedAcak = 20260;
    const acak = () => {
        seedAcak = (seedAcak * 1664525 + 1013904223) % 4294967296;
        return seedAcak / 4294967296;
    };
    const bobot = [0.8, 0.7, 0.9, 1.1, 1.0, 1.2, 1.5, 1.0, 0.8, 0.8, 0.9, 1.6];
    const nama = ["Budi Santoso", "Sari Wulandari", "PT Maju Jaya", "Rombongan PKK", "Andi Pratama", "Dewi Lestari",
        "CV Karya Mandiri", "Rina Kusuma", "Hendra Wijaya", "Yuni Astuti", "Bimo Saputra", "Lia Permata",
        "Agus Salim", "Nanda Putri", "Tour Semarang Trip", "Dedi Kurniawan"];
    const ar = armada().length ? armada() : [];
    const hasil = [];
    const awal = tambahHari(-330);
    const akhir = tambahHari(30);
    const sekarang = hariIni();
    let no = 0;

    ar.forEach(a => {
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
            hasil.push({
                id: "BK-" + String(no).padStart(3, "0"),
                pelanggan: nama[Math.floor(acak() * nama.length)],
                kontak: "08" + String(1000000000 + Math.floor(acak() * 899999999)).slice(0, 10),
                armadaId: a.id, mulai: kursor, selesai,
                tanggalMasuk: tambahHari(-(1 + Math.floor(acak() * 9)), kursor),
                layanan: supir ? "Dengan supir" : "Lepas kunci",
                total, dibayar: status === "Disetujui" ? (lampau ? total : Math.round(total / 2)) : 0,
                status, sumber: "Website"
            });
            kursor = tambahHari(lama + Math.round(acak() * 9 / w), kursor);
        }
    });

    tulis(K.booking, hasil);
}

const armada = () => baca(K.armada, []);
const pengajuan = () => baca(K.pengajuan, []);
const daftarMou = () => baca(K.mou, []);

/* Notifikasi ke banyak role */
function kirim(penerima, judul, pesan, kategori) {
    const semua = ambilNotifikasi();
    penerima.forEach(role => {
        semua.push({
            id: Date.now() + "-" + role + "-" + Math.random().toString(36).slice(2, 7),
            pengirim: user.nama, penerima: role,
            judul: judul, pesan: pesan, kategori: kategori || "Informasi",
            waktu: new Date().toISOString(), dibaca: false
        });
    });
    simpanNotifikasi(semua);
    tampilkanNotifikasi();
    catat(`Mengirim notifikasi "${judul}" ke ${penerima.join(", ")}`);
}

/* Data booking */
const bookingList = () => baca(K.booking, []);
const bookingSah = () => bookingList().filter(b => b.status === "Disetujui");
const cariArmada = id => armada().find(a => a.id === id);
const namaArmada = id => { const a = cariArmada(id); return a ? `${a.nama} (${a.plat})` : "-"; };

/* MoU / peraturan yang berlaku untuk satu armada */
function mouArmada(a, semuaMou) {
    const ids = a.mouIds || [];
    return (semuaMou || daftarMou()).filter(m =>
        m.status === "Aktif" &&
        (m.untuk === "Semua" || m.untuk === a.id || ids.includes(m.id)));
}

/* Jumlah item yang menunggu keputusan Owner */
function hitungMenunggu() {
    const payroll = (baca(K.keuangan, {}).payroll || [])
        .filter(x => x.status === "Menunggu persetujuan").length;
    const armadaBaru = pengajuan().filter(x => x.status === "Menunggu").length;
    const tiket = baca(K.tiket, [])
        .filter(x => x.status === "Menunggu persetujuan" && (x.tujuan || []).includes("owner")).length;
    return { payroll, armadaBaru, tiket, total: payroll + armadaBaru + tiket };
}

/* Bantuan yang dipakai file owner-booking.js, owner-bisnis.js, owner-operasional.js */
OW.u = {
    esc, baca, tulis, waktu, rupiah, angka, buatId, label, kirim, catat, opsiJenis,
    K, armada, pengajuan, daftarMou, hitungMenunggu, bookingList, bookingSah, cariArmada, namaArmada,
    hariIni, tambahHari, tanggal, selisihHari, durasi, hariTumpang, isoTgl, harianArmada,
    NAMA_BULAN, NAMA_HARI, normalPlat, KELAS_STATUS
};

/* =====================================================
   2. ROUTER DAN EVENT
===================================================== */

const bukaHalamanLama = window.bukaHalaman;

window.bukaHalaman = function (nama) {

    const fn = OW.halaman[nama];
    if (!fn) return bukaHalamanLama(nama);

    OW.aktif = nama;
    document.getElementById("judul").textContent = nama;
    document.getElementById("konten").innerHTML =
        `<p id="owPesan" class="it-status"></p>` + fn();

    if (OW.pesan) {
        const p = document.getElementById("owPesan");
        p.textContent = OW.pesan;
        p.scrollIntoView({ block: "nearest" });
        OW.pesan = "";
    }

    document.querySelectorAll(".role-menu a").forEach(a => {
        a.classList.toggle("aktif", a.textContent.trim() === nama);
    });

    if (nama === "Beranda") aktifkanFormLaporan();
};

OW.segarkan = function (pesan) {
    if (pesan) OW.pesan = pesan;
    window.bukaHalaman(OW.aktif);
};

const konten = document.getElementById("konten");

konten.addEventListener("click", ev => {
    const el = ev.target.closest("[data-aksi]");
    if (el && OW.aksi[el.dataset.aksi]) OW.aksi[el.dataset.aksi](el);
});
konten.addEventListener("submit", ev => {
    const f = ev.target.closest("form[data-form]");
    if (!f) return;
    ev.preventDefault();
    if (OW.form[f.dataset.form]) OW.form[f.dataset.form](f);
});
konten.addEventListener("change", ev => {
    const el = ev.target.closest("[data-ubah]");
    if (el && OW.ubah[el.dataset.ubah]) OW.ubah[el.dataset.ubah](el);
});

OW.aksi.buka = el => {
    if (el.dataset.tab) OW.tabArmada = el.dataset.tab;
    window.bukaHalaman(el.dataset.h);
};

// Notifikasi & pengajuan verifikasi yang masuk dari tab lain / server MySQL
const HALAMAN_SYNC_OWNER = new Set([
    "Beranda", "Tren bisnis", "Okupansi armada", "Armada", "Booking",
    "Jadwal", "Persetujuan", "Payroll", "Servis dan perawatan", "Dokumen kendaraan", "Tiket bantuan", "Laporan"
]);
const seenNotifOwner = new Set();
let sedangPutusArmada = false;

function tanganiSyncOwner() {
    if (sedangPutusArmada || !HALAMAN_SYNC_OWNER.has(OW.aktif)) return;
    const ae = document.activeElement;
    if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && konten.contains(ae)) return;

    const notifs = typeof ambilNotifikasi === "function" ? ambilNotifikasi() : baca("numpangNotifikasi", []);
    const baru = notifs.find(n => n.penerima === "owner" && !n.dibaca && !seenNotifOwner.has(n.id));
    if (baru) {
        seenNotifOwner.add(baru.id);
        OW.pesan = `🔔 ${baru.judul}: ${baru.pesan}`;
    }
    OW.segarkan();
}

OW.aksi.sinkronServerOwner = async () => {
    if (typeof window.NumpangFlushSync === "function") await window.NumpangFlushSync();
    if (typeof window.NumpangSyncNow === "function") await window.NumpangSyncNow();
    OW.segarkan("Data Owner telah disinkronkan dengan database MySQL.");
};

window.addEventListener("storage", ev => {
    if (ev.key && ev.key.indexOf("numpang") === 0) tanganiSyncOwner();
});
window.addEventListener("numpang:synced", tanganiSyncOwner);

/* =====================================================
   3. BERANDA
===================================================== */

OW.halaman["Beranda"] = function () {

    const ar = armada();
    const m = hitungMenunggu();
    const mouAktif = daftarMou().filter(x => x.status === "Aktif").length;
    const hitung = s => ar.filter(a => a.status === s).length;

    const sekarang = hariIni();
    const sah = bookingSah();
    const berjalan = sah.filter(b => b.mulai <= sekarang && sekarang <= b.selesai).length;
    const bulanIni = sekarang.slice(0, 7);
    const pendapatan = sah.filter(b => b.mulai.slice(0, 7) === bulanIni).reduce((t, b) => t + b.total, 0);
    const mendatang = sah.filter(b => b.mulai >= sekarang).sort((a, b) => a.mulai.localeCompare(b.mulai)).slice(0, 5);

    const kartu = [
        ["Total armada", ar.length, `${hitung("Tersedia")} tersedia · ${hitung("Disewa")} disewa · ${hitung("Servis")} servis`],
        ["Booking berjalan hari ini", berjalan, "Unit sedang dipakai penyewa"],
        ["Pendapatan bulan ini", rupiah(pendapatan), "Dari booking disetujui"],
        ["Menunggu persetujuan", m.total, `${mouAktif} MoU / peraturan aktif`]
    ];

    return `
        <h2>Selamat datang, ${esc(user.nama)}!</h2>
        <p>Ringkasan aktivitas modul Owner.</p>

        <div class="dashboard-cards">
            ${kartu.map(x => `
                <article class="dashboard-card">
                    <small>${esc(x[0])}</small>
                    <strong>${esc(x[1])}</strong>
                    <small>${esc(x[2])}</small>
                </article>`).join("")}
        </div>

        <section class="dashboard-panel">
            <h3>Perlu tindakan Anda</h3>
            ${m.total === 0 ? "<p>Tidak ada yang menunggu persetujuan.</p>" : `
                <div class="it-tiket-mini">
                    <span>Pengajuan armada &amp; ubah harga</span>
                    <span>${label(m.armadaBaru + " menunggu")}
                        <button type="button" class="it-kecil" data-aksi="buka" data-h="Armada" data-tab="Persetujuan">Tinjau</button></span>
                </div>
                <div class="it-tiket-mini">
                    <span>Payroll</span>
                    <span>${label(m.payroll + " menunggu")}
                        <button class="it-kecil" data-aksi="buka" data-h="Persetujuan">Tinjau</button></span>
                </div>
                <div class="it-tiket-mini">
                    <span>Permintaan dari staff</span>
                    <span>${label(m.tiket + " menunggu")}
                        <button class="it-kecil" data-aksi="buka" data-h="Persetujuan">Tinjau</button></span>
                </div>`}
        </section>

        <section class="dashboard-panel">
            <h3>Booking terdekat</h3>
            ${mendatang.map(b => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(b.pelanggan)}</strong><br>
                        <small>${esc(namaArmada(b.armadaId))} · ${tanggal(b.mulai)} - ${tanggal(b.selesai)}</small></span>
                    <span>${label(b.layanan)}</span>
                </div>`).join("") || "<p>Belum ada booking mendatang.</p>"}
            <button class="it-kecil" data-aksi="buka" data-h="Booking">Lihat kalender booking</button>
        </section>

        ${formLaporan()}`;
};

/* =====================================================
   4. ARMADA (4 TAB)
===================================================== */

const TAB_ARMADA = [
    ["Daftar", "Daftar armada"],
    ["Tambah", "Tambah armada"],
    ["Persetujuan", "Persetujuan armada"],
    ["MoU", "MoU dan peraturan"]
];

OW.halaman["Armada"] = function () {

    const menunggu = pengajuan().filter(x => x.status === "Menunggu").length;

    const tab = `
        <div class="it-aksi" style="justify-content:space-between;align-items:center;flex-wrap:wrap">
            <div class="it-aksi">
                ${TAB_ARMADA.map(([kode, teks]) => `
                    <button type="button" class="it-tombol ${kode === OW.tabArmada ? "" : "sekunder"}"
                        data-aksi="tabArmada" data-tab="${kode}">
                        ${teks}${kode === "Persetujuan" && menunggu ? ` (${menunggu})` : ""}
                    </button>`).join("")}
            </div>
            <button type="button" class="it-kecil" data-aksi="sinkronServerOwner">Sinkronkan Server</button>
        </div>`;

    const isi = {
        Daftar: tabDaftar, Tambah: tabTambah,
        Persetujuan: tabPersetujuan, MoU: tabMou
    }[OW.tabArmada] || tabDaftar;

    return tab + isi();
};

OW.aksi.tabArmada = function (el) {
    OW.tabArmada = el.dataset.tab;
    OW.editMou = "";
    OW.segarkan();
};

/* ---------- 4a. Daftar armada ---------- */

function tabDaftar() {

    const semua = armada();
    const semuaMou = daftarMou();
    const doks = baca(K.dokumen, []);
    const asets = (baca(K.keuangan, {}).aset) || [];
    const daftar = OW.filterArmada === "Semua" ? semua : semua.filter(a => a.status === OW.filterArmada);

    return `
        <section class="dashboard-panel">
            <h3>Daftar Armada (${semua.length} unit)</h3>
            <label class="it-form">Tampilkan status
                <select data-ubah="filterArmada">
                    ${["Semua", "Tersedia", "Disewa", "Servis", "Rusak", "Terjual"].map(s =>
                        `<option ${s === OW.filterArmada ? "selected" : ""}>${s}</option>`).join("")}
                </select>
            </label>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Plat</th><th>Kendaraan</th><th>Jenis &amp; Tarif</th><th>Tahun &amp; Siklus</th><th>KM</th><th>Asuransi &amp; Pajak</th><th>Pemilik</th><th>Status</th><th>MoU / peraturan</th></tr></thead>
                    <tbody>
                        ${daftar.map(a => {
                            const mou = mouArmada(a, semuaMou);
                            const asr = doks.find(d => d.armadaId === a.id && d.jenis === "Asuransi");
                            const pjk = doks.find(d => d.armadaId === a.id && d.jenis === "Pajak");
                            const aset = asets.find(x => x.armadaId === a.id || normalPlat(x.plat) === normalPlat(a.plat));
                            const umur = aset && aset.tanggalPerolehan
                                ? Math.max(0, Number(((new Date() - new Date(aset.tanggalPerolehan + "T00:00:00")) / (365 * 86400000)).toFixed(1)))
                                : (a.tahun ? Math.max(0, new Date().getFullYear() - Number(a.tahun)) : null);
                            const target = Number((aset && aset.umurEkonomisTahun) || 5);
                            const siklusKet = a.status === "Terjual"
                                ? "Sudah dijual"
                                : umur !== null ? `${umur} / ${target} thn${umur >= target ? " (Siap ganti)" : ""}` : `Target ${target} thn`;
                            return `
                            <tr>
                                <td><strong>${esc(a.plat)}</strong></td>
                                <td>${esc(a.nama)}</td>
                                <td>${esc(a.jenis)}<br><small><strong>${rupiah(harianArmada(a))}</strong>/hr · Supir ${rupiah(supirArmada(a))}</small></td>
                                <td>${a.tahun || "-"}<br><small>${esc(siklusKet)}</small></td>
                                <td>${angka(a.km)}</td>
                                <td><small>${asr ? `<strong>${esc(asr.jenisPolis || "Asuransi")}</strong> (${esc(asr.penanggung || "-")})<br>s.d. ${OW.u.tanggal(asr.berlaku)}${asr.keterangan ? " · " + esc(asr.keterangan) : ""}` : "Asuransi belum tercatat"}${pjk ? `<br>Pajak: s.d. ${OW.u.tanggal(pjk.berlaku)}` : ""}</small></td>
                                <td>${esc(a.pemilik || "Numpang ID")}</td>
                                <td>${label(a.status)}</td>
                                <td>${mou.length
                                    ? `<div class="it-chips">${mou.map(m => `<span class="it-chip">${esc(m.judul)}</span>`).join("")}</div>`
                                    : "-"}</td>
                            </tr>`;
                        }).join("") || '<tr><td colspan="9">Tidak ada unit.</td></tr>'}
                    </tbody>
                </table>
            </div>
            <p class="it-catatan">Unit lain juga masuk otomatis dari Pemeriksaan armada baru (Staff Lapangan) bila hasilnya Layak. Status Terjual otomatis diset saat aset dijual di Staff Keuangan.</p>
        </section>`;
}

OW.ubah.filterArmada = function (el) {
    OW.filterArmada = el.value;
    OW.segarkan();
};

/* ---------- 4b. Tambah armada ---------- */

function tabTambah() {

    const mou = daftarMou().filter(m => m.status === "Aktif");

    return `
        <section class="dashboard-panel">
            <h3>Tambah Armada</h3>
            <p>Pilih langsung aktifkan, atau simpan sebagai pengajuan untuk diputuskan di tab Persetujuan armada.</p>
            <form data-form="tambahArmada" class="it-form">
                <div class="it-grid">
                    <label>Plat nomor <input name="plat" required placeholder="H 1111 XY"></label>
                    <label>Nama kendaraan <input name="nama" required placeholder="Toyota Innova"></label>
                    <label>Jenis <select name="jenis">${opsiJenis()}</select></label>
                    <label>Tahun <input type="number" name="tahun" min="1990" max="2100" required></label>
                    <label>Kilometer saat ini <input type="number" name="km" min="0" required></label>
                    <label>Harga Sewa / Hari (Rp) <input type="number" name="hargaHarian" min="1" value="400000" required></label>
                    <label>Tarif Supir / Hari (Rp) <input type="number" name="hargaSupir" min="0" value="150000"></label>
                    <label>Pemilik
                        <select name="pemilik">
                            <option>Numpang ID</option>
                            <option>Mitra</option>
                        </select>
                    </label>
                    <label>Nama mitra (jika pemilik Mitra) <input name="namaMitra" placeholder="Opsional"></label>
                    <label>Cara penambahan
                        <select name="cara">
                            <option value="langsung">Langsung aktif</option>
                            <option value="ajukan">Simpan sebagai pengajuan</option>
                        </select>
                    </label>
                </div>

                <h4 class="it-sub">Lampirkan MoU / peraturan</h4>
                ${mou.length ? mou.map(m => `
                    <label style="flex-direction:row;align-items:center;gap:8px">
                        <input type="checkbox" name="mouIds" value="${esc(m.id)}"
                            ${m.untuk === "Semua" ? "checked disabled" : ""}>
                        <span>${esc(m.judul)} <small>(${esc(m.jenis)}${m.untuk === "Semua" ? ", berlaku untuk semua armada" : ""})</small></span>
                    </label>`).join("") : "<p>Belum ada MoU aktif. Buat di tab MoU dan peraturan.</p>"}

                <label>Catatan <textarea name="catatan"></textarea></label>
                <button type="submit" class="it-tombol">Simpan Armada</button>
            </form>
        </section>`;
}

OW.form.tambahArmada = async function (f) {

    const v = n => f.elements[n].value.trim();
    const plat = v("plat").toUpperCase();
    const mouIds = [...f.querySelectorAll("input[name=mouIds]:checked:not(:disabled)")].map(c => c.value);
    const pemilik = v("pemilik") === "Mitra" && v("namaMitra") ? "Mitra: " + v("namaMitra") : v("pemilik");

    const ada = armada().some(a => normalPlat(a.plat) === normalPlat(plat)) ||
        pengajuan().some(p => p.status === "Menunggu" && normalPlat(p.plat) === normalPlat(plat));
    if (ada) return OW.segarkan("Plat nomor sudah terdaftar atau sedang diajukan.");

    const hargaHarian = f.elements.hargaHarian ? Math.max(1, Math.round(Number(f.elements.hargaHarian.value || 0))) : null;
    const hargaSupir = f.elements.hargaSupir && Number(f.elements.hargaSupir.value || 0) > 0 ? Math.round(Number(f.elements.hargaSupir.value)) : null;

    const dasar = {
        plat, nama: v("nama"), jenis: v("jenis"), tahun: Number(v("tahun")),
        km: Number(v("km")), pemilik, mouIds, hargaHarian, hargaSupir
    };

    if (v("cara") === "ajukan") {
        const daftar = pengajuan();
        daftar.unshift({
            id: buatId("PA", daftar), tipe: "tambah", ...dasar, catatan: v("catatan"),
            pengaju: user.nama, status: "Menunggu", waktu: new Date().toISOString()
        });
        tulis(K.pengajuan, daftar);
        if (typeof window.NumpangFlushSync === "function") await window.NumpangFlushSync();
        OW.tabArmada = "Persetujuan";
        return OW.segarkan("Pengajuan disimpan. Silakan putuskan di tab Persetujuan armada.");
    }

    const ar = armada();
    ar.push({ id: "A" + Date.now().toString(36).toUpperCase(), ...dasar, kmServis: dasar.km, status: "Tersedia" });
    tulis(K.armada, ar);

    kirim(["lapangan", "administrasi"], "Armada Baru Ditambahkan Owner: " + dasar.nama,
        `${dasar.nama} (${plat}, ${rupiah(harianArmada(dasar))}/hr) ditambahkan Owner dengan status Tersedia. Staff Lapangan mohon cek kondisi fisik unit.`, "Informasi");

    if (typeof window.NumpangFlushSync === "function") await window.NumpangFlushSync();
    OW.tabArmada = "Daftar";
    OW.segarkan("Armada ditambahkan dan langsung berstatus Tersedia.");
};

/* ---------- 4c. Persetujuan armada & verifikasi perubahan harga ---------- */

function detailPengajuanOwner(p, semuaAr, semuaMou) {
    const namaMou = ids => (ids || []).map(id => (semuaMou.find(m => m.id === id) || {}).judul).filter(Boolean);
    const tipe = p.tipe || "tambah";
    if (tipe === "ubah_harga") {
        const cur = semuaAr.find(a => a.id === p.armadaId || normalPlat(a.plat) === normalPlat(p.plat));
        const hLama = cur ? harianArmada(cur) : 0;
        const sLama = cur ? supirArmada(cur) : 150000;
        return `
            <span class="it-label sedang">Verifikasi Ubah Harga</span> <strong>${esc(p.nama)} (${esc(p.plat)})</strong><br>
            <small>Harga sewa: <strong>${rupiah(hLama)}</strong> → <strong style="color:#15803d">${rupiah(p.hargaHarian || hLama)}/hari</strong> ·
            Supir: ${rupiah(sLama)} → <strong>${rupiah(p.hargaSupir || sLama)}/hari</strong>${p.statusBaru ? ` · Status → <strong>${esc(p.statusBaru)}</strong>` : ""}</small><br>
            <small>Diajukan ${esc(p.pengaju)} · ${waktu(p.waktu)}</small>
            ${p.catatan ? `<br><small>Catatan: ${esc(p.catatan)}</small>` : ""}`;
    }
    if (tipe === "hapus") {
        return `
            <span class="it-label kritis">Verifikasi Hapus Unit</span> <strong>${esc(p.nama)} (${esc(p.plat)})</strong><br>
            <small>Diajukan ${esc(p.pengaju)} · ${waktu(p.waktu)}</small>
            ${p.catatan ? `<br><small>Catatan: ${esc(p.catatan)}</small>` : ""}`;
    }
    return `
        <span class="it-label aktif">Mobil Baru</span> <strong>${esc(p.nama)} (${esc(p.plat)})</strong><br>
        <small>${esc(p.jenis)} · ${esc(p.tahun)} · ${angka(p.km)} km · ${esc(p.pemilik)}${p.hargaHarian ? ` · Harga <strong style="color:#15803d">${rupiah(p.hargaHarian)}/hari</strong>` : ""}${p.hargaSupir ? ` · Supir ${rupiah(p.hargaSupir)}/hari` : ""}</small><br>
        <small>Diajukan ${esc(p.pengaju)} · ${waktu(p.waktu)}</small>
        ${p.mouIds && p.mouIds.length ? `<br><small>MoU terlampir: ${namaMou(p.mouIds).map(esc).join(", ") || "-"}</small>` : ""}
        ${p.catatan ? `<br><small>Catatan: ${esc(p.catatan)}</small>` : ""}`;
}

function tabPersetujuan() {

    const semua = pengajuan();
    const semuaAr = armada();
    const menunggu = semua.filter(x => x.status === "Menunggu");
    const riwayat = semua.filter(x => x.status !== "Menunggu").slice(0, 12);
    const semuaMou = daftarMou();

    return `
        <section class="dashboard-panel">
            <h3>Menunggu Persetujuan Owner (${menunggu.length})</h3>
            ${menunggu.map(p => `
                <div class="it-tiket-mini">
                    <div>${detailPengajuanOwner(p, semuaAr, semuaMou)}</div>
                    <div class="it-aksi">
                        <button type="button" class="it-kecil hijau" data-aksi="setujuiArmada" data-id="${esc(p.id)}">Setujui &amp; Sinkronkan</button>
                        <button type="button" class="it-kecil" style="background:#dc2626" data-aksi="tolakArmada" data-id="${esc(p.id)}">Tolak</button>
                    </div>
                </div>`).join("") || "<p>Tidak ada pengajuan armada atau perubahan harga.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Riwayat Keputusan</h3>
            ${riwayat.map(p => `
                <div class="it-tiket-mini">
                    <div><strong>[${esc(p.tipe === "ubah_harga" ? "Ubah Harga" : p.tipe === "hapus" ? "Hapus Unit" : "Mobil Baru")}] ${esc(p.nama)} (${esc(p.plat)})</strong><br>
                        <small>${waktu(p.diputus)}${p.hargaHarian ? " · " + rupiah(p.hargaHarian) + "/hr" : ""}${p.alasan ? " · Alasan: " + esc(p.alasan) : ""}</small></div>
                    ${label(p.status)}
                </div>`).join("") || "<p>Belum ada keputusan.</p>"}
        </section>`;
}

async function putuskanArmada(id, setuju, alasan) {
    if (sedangPutusArmada) return;
    sedangPutusArmada = true;
    try {
        const daftar = pengajuan();
        const p = daftar.find(x => x.id === id);
        if (!p || p.status !== "Menunggu") return OW.segarkan("Pengajuan tidak ditemukan atau sudah diputuskan.");

        const tipe = p.tipe || "tambah";
        let pesanHasil = "";

        if (setuju) {
            const ar = armada();
            if (tipe === "ubah_harga") {
                const idx = ar.findIndex(a => (p.armadaId && a.id === p.armadaId) || normalPlat(a.plat) === normalPlat(p.plat));
                if (idx < 0) return OW.segarkan("Unit armada target tidak ditemukan di daftar.");
                if (p.hargaHarian && Number(p.hargaHarian) > 0) ar[idx].hargaHarian = Math.round(Number(p.hargaHarian));
                if (p.hargaSupir !== null && p.hargaSupir !== undefined && p.hargaSupir !== "" && Number(p.hargaSupir) >= 0) {
                    ar[idx].hargaSupir = Math.round(Number(p.hargaSupir));
                }
                if (p.statusBaru) ar[idx].status = p.statusBaru;
                tulis(K.armada, ar);
                const hargaJadi = harianArmada(ar[idx]);
                pesanHasil = `Perubahan harga ${p.nama} (${rupiah(hargaJadi)}/hari) disetujui & disinkronkan ke MySQL dan web booking.`;
                catat(`Menyetujui ubah harga ${p.nama} (${p.plat}) menjadi ${rupiah(hargaJadi)}/hr`);
            } else if (tipe === "hapus") {
                const baru = ar.filter(a => !(p.armadaId && a.id === p.armadaId) && normalPlat(a.plat) !== normalPlat(p.plat));
                tulis(K.armada, baru);
                pesanHasil = `Penghapusan unit ${p.nama} (${p.plat}) disetujui & tersinkron ke MySQL.`;
                catat(`Menyetujui penghapusan armada ${p.nama} (${p.plat})`);
            } else {
                if (ar.some(a => normalPlat(a.plat) === normalPlat(p.plat))) {
                    return OW.segarkan("Plat nomor sudah ada di daftar Armada.");
                }
                ar.push({
                    id: "A" + Date.now().toString(36).toUpperCase(),
                    plat: p.plat, nama: p.nama, jenis: p.jenis, tahun: p.tahun,
                    km: p.km, kmServis: p.km, status: "Tersedia",
                    pemilik: p.pemilik, mouIds: p.mouIds || [],
                    hargaHarian: p.hargaHarian && Number(p.hargaHarian) > 0 ? Math.round(Number(p.hargaHarian)) : null,
                    hargaSupir: p.hargaSupir !== null && p.hargaSupir !== undefined && p.hargaSupir !== "" && Number(p.hargaSupir) >= 0 ? Math.round(Number(p.hargaSupir)) : null
                });
                tulis(K.armada, ar);
                pesanHasil = `Mobil baru ${p.nama} (${p.plat}) disetujui & tersinkron ke MySQL dan web booking.`;
                catat(`Menyetujui penambahan armada ${p.nama} (${p.plat})`);
            }
        } else {
            pesanHasil = `Pengajuan (${p.nama}) ditolak.`;
            catat(`Menolak pengajuan ${tipe} untuk ${p.nama} (${p.plat})${alasan ? ": " + alasan : ""}`);
        }

        p.status = setuju ? "Disetujui" : "Ditolak";
        p.alasan = alasan || "";
        p.diputus = new Date().toISOString();
        tulis(K.pengajuan, daftar);

        const judulNotif = setuju
            ? (tipe === "ubah_harga" ? `Harga Disetujui Owner: ${p.nama}` : tipe === "hapus" ? `Hapus Unit Disetujui Owner: ${p.nama}` : `Armada Baru Disetujui Owner: ${p.nama}`)
            : `Pengajuan Ditolak Owner: ${p.nama}`;
        const isiNotif = setuju
            ? (tipe === "ubah_harga"
                ? `Perubahan harga ${p.nama} (${p.plat}) menjadi ${rupiah(p.hargaHarian || 0)}/hari disetujui Owner dan sudah aktif di web booking.`
                : tipe === "hapus"
                    ? `Penghapusan unit ${p.nama} (${p.plat}) telah disetujui Owner.`
                    : `${p.nama} (${p.plat})${p.hargaHarian ? `, ${rupiah(p.hargaHarian)}/hari` : ""} disetujui Owner dan tampil di web booking.`)
            : `Pengajuan ${p.nama} (${p.plat}) ditolak Owner.${alasan ? " Alasan: " + alasan : ""}`;

        kirim(["administrasi", "lapangan", "keuangan"], judulNotif, isiNotif, "Informasi");

        const syncRes = typeof window.NumpangFlushSync === "function" ? await window.NumpangFlushSync() : { ok: true };
        if (syncRes && !syncRes.ok) {
            return OW.segarkan(`Gagal menyinkronkan ke MySQL (${syncRes.error}). Pastikan server Node.js sudah direstart & MySQL aktif.`);
        }
        OW.segarkan(pesanHasil);
    } finally {
        sedangPutusArmada = false;
    }
}

OW.aksi.setujuiArmada = el => putuskanArmada(el.dataset.id, true);
OW.aksi.tolakArmada = el => {
    const alasan = prompt("Alasan penolakan (opsional):");
    if (alasan === null) return;
    putuskanArmada(el.dataset.id, false, alasan.trim());
};

/* ---------- 4d. MoU dan peraturan peminjaman ---------- */

function tabMou() {

    const semua = daftarMou();
    const ar = armada();
    const edit = semua.find(m => m.id === OW.editMou);

    return `
        <section class="dashboard-panel">
            <h3>${edit ? "Ubah" : "Buat"} MoU / Peraturan Peminjaman</h3>
            <form data-form="mou" class="it-form">
                <input type="hidden" name="id" value="${edit ? esc(edit.id) : ""}">
                <div class="it-grid">
                    <label>Jenis
                        <select name="jenis">
                            ${["MoU", "Peraturan peminjaman"].map(j =>
                                `<option ${edit && edit.jenis === j ? "selected" : ""}>${j}</option>`).join("")}
                        </select>
                    </label>
                    <label>Judul <input name="judul" required value="${edit ? esc(edit.judul) : ""}" placeholder="Contoh: Aturan keterlambatan"></label>
                    <label>Berlaku untuk
                        <select name="untuk">
                            <option value="Semua" ${edit && edit.untuk === "Semua" ? "selected" : ""}>Semua armada</option>
                            ${ar.map(a => `<option value="${esc(a.id)}" ${edit && edit.untuk === a.id ? "selected" : ""}>${esc(a.nama)} - ${esc(a.plat)}</option>`).join("")}
                        </select>
                    </label>
                </div>
                <label>Isi pasal / aturan (satu pasal per baris)
                    <textarea name="pasal" rows="6" required>${edit ? esc(edit.pasal.join("\n")) : ""}</textarea>
                </label>
                <div class="it-aksi">
                    <button type="submit" class="it-tombol">${edit ? "Simpan Perubahan" : "Tambah"}</button>
                    ${edit ? '<button type="button" class="it-tombol sekunder" data-aksi="batalMou">Batal</button>' : ""}
                </div>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Daftar MoU dan Peraturan (${semua.length})</h3>
            ${semua.map(m => `
                <div class="it-tiket-mini" style="align-items:flex-start">
                    <div style="flex:1;min-width:240px">
                        <strong>${esc(m.judul)}</strong> <small>(${esc(m.jenis)} · v${m.versi})</small><br>
                        <small>Berlaku untuk: ${m.untuk === "Semua" ? "Semua armada"
                            : esc((ar.find(a => a.id === m.untuk) || { nama: "Armada tidak ditemukan" }).nama)}</small>
                        <ol style="margin:6px 0 0 18px;font-size:13px">
                            ${m.pasal.map(p => `<li>${esc(p)}</li>`).join("")}
                        </ol>
                    </div>
                    <div class="it-aksi">
                        ${label(m.status)}
                        <button class="it-kecil" data-aksi="editMou" data-id="${esc(m.id)}">Ubah</button>
                        <button class="it-kecil" data-aksi="toggleMou" data-id="${esc(m.id)}">${m.status === "Aktif" ? "Nonaktifkan" : "Aktifkan"}</button>
                        <button class="it-kecil" style="background:#dc2626" data-aksi="hapusMou" data-id="${esc(m.id)}">Hapus</button>
                    </div>
                </div>`).join("") || "<p>Belum ada MoU atau peraturan.</p>"}
            <p class="it-catatan">Hanya MoU / peraturan berstatus Aktif yang berlaku untuk penyewa. Perubahan isi menaikkan nomor versi.</p>
        </section>`;
}

OW.form.mou = function (f) {

    const v = n => f.elements[n].value.trim();
    const pasal = v("pasal").split("\n").map(x => x.trim()).filter(Boolean);
    if (!pasal.length) return OW.segarkan("Isi minimal satu pasal.");

    const semua = daftarMou();
    const id = v("id");

    if (id) {
        const m = semua.find(x => x.id === id);
        if (!m) return OW.segarkan("MoU tidak ditemukan.");
        const berubah = m.pasal.join("\n") !== pasal.join("\n");
        Object.assign(m, { jenis: v("jenis"), judul: v("judul"), untuk: v("untuk"), pasal });
        if (berubah) m.versi = (m.versi || 1) + 1;
        m.diubah = new Date().toISOString();
        OW.editMou = "";
    } else {
        semua.unshift({
            id: buatId("MOU", semua), jenis: v("jenis"), judul: v("judul"), untuk: v("untuk"),
            pasal, versi: 1, status: "Aktif", dibuat: new Date().toISOString()
        });
    }

    tulis(K.mou, semua);

    kirim(["administrasi", "lapangan"], (id ? "MoU / Peraturan Diperbarui: " : "MoU / Peraturan Baru: ") + v("judul"),
        `Owner ${id ? "memperbarui" : "menambahkan"} ${v("jenis")} "${v("judul")}". Mohon dipahami dan diterapkan saat serah terima unit.`, "Informasi");

    OW.segarkan(id ? "Perubahan disimpan." : "MoU / peraturan ditambahkan dan langsung aktif.");
};

OW.aksi.editMou = el => { OW.editMou = el.dataset.id; OW.segarkan(); window.scrollTo(0, 0); };
OW.aksi.batalMou = () => { OW.editMou = ""; OW.segarkan(); };

OW.aksi.toggleMou = el => {
    const semua = daftarMou();
    const m = semua.find(x => x.id === el.dataset.id);
    if (!m) return;
    m.status = m.status === "Aktif" ? "Nonaktif" : "Aktif";
    tulis(K.mou, semua);
    OW.segarkan(`"${m.judul}" sekarang ${m.status}.`);
};

OW.aksi.hapusMou = el => {
    const semua = daftarMou();
    const m = semua.find(x => x.id === el.dataset.id);
    if (!m || !confirm(`Hapus "${m.judul}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    tulis(K.mou, semua.filter(x => x.id !== m.id));
    OW.segarkan("MoU / peraturan dihapus.");
};

/* =====================================================
   5. PERSETUJUAN (PAYROLL DAN PERMINTAAN STAFF)
===================================================== */

OW.halaman["Persetujuan"] = function () {

    const keu = baca(K.keuangan, {});
    const payroll = (keu.payroll || []).filter(x => x.status === "Menunggu persetujuan");
    const tiket = baca(K.tiket, []).filter(x =>
        x.status === "Menunggu persetujuan" && (x.tujuan || []).includes("owner"));
    const armadaBaru = pengajuan().filter(x => x.status === "Menunggu");
    const semuaAr = armada();
    const semuaMou = daftarMou();

    return `
        <section class="dashboard-panel">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <h3>Verifikasi Pengajuan Armada &amp; Perubahan Harga (${armadaBaru.length})</h3>
                <button type="button" class="it-kecil" data-aksi="sinkronServerOwner">Sinkronkan Server</button>
            </div>
            ${armadaBaru.map(p => `
                <div class="it-tiket-mini">
                    <div>${detailPengajuanOwner(p, semuaAr, semuaMou)}</div>
                    <span class="it-aksi">
                        <button type="button" class="it-kecil hijau" data-aksi="setujuiArmada" data-id="${esc(p.id)}">Setujui</button>
                        <button type="button" class="it-kecil" style="background:#dc2626" data-aksi="tolakArmada" data-id="${esc(p.id)}">Tolak</button>
                        <button type="button" class="it-kecil" data-aksi="buka" data-h="Armada" data-tab="Persetujuan">Detail</button>
                    </span>
                </div>`).join("") || "<p>Tidak ada pengajuan armada atau perubahan harga.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Payroll (${payroll.length})</h3>
            ${payroll.map(x => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(x.nama || "-")}</strong> · ${esc(x.jabatan || "-")}<br>
                        <small>Periode ${esc(x.periode || "-")} · ${rupiah(x.gaji)}</small></span>
                    <span class="it-aksi">
                        <button class="it-kecil hijau" data-aksi="putusPayroll" data-id="${esc(x.id)}" data-hasil="Disetujui">Setujui</button>
                        <button class="it-kecil" style="background:#dc2626" data-aksi="putusPayroll" data-id="${esc(x.id)}" data-hasil="Ditolak">Tolak</button>
                    </span>
                </div>`).join("") || "<p>Tidak ada pengajuan payroll.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Permintaan dari Staff (${tiket.length})</h3>
            ${tiket.map(t => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(t.judul)}</strong><br>
                        <small>${esc(t.pelapor || t.dari)} · ${waktu(t.waktu)}</small><br>
                        <small>${esc(t.deskripsi)}</small></span>
                    <span class="it-aksi">
                        <button class="it-kecil hijau" data-aksi="putusTiket" data-id="${esc(t.id)}" data-hasil="Disetujui">Setujui</button>
                        <button class="it-kecil" style="background:#dc2626" data-aksi="putusTiket" data-id="${esc(t.id)}" data-hasil="Ditolak">Tolak</button>
                    </span>
                </div>`).join("") || "<p>Tidak ada permintaan.</p>"}
        </section>`;
};

OW.aksi.putusPayroll = async function (el) {
    const keu = baca(K.keuangan, {});
    const x = (keu.payroll || []).find(p => p.id === el.dataset.id);
    if (!x || x.status !== "Menunggu persetujuan") return OW.segarkan("Pengajuan tidak ditemukan atau sudah diputuskan.");

    x.status = el.dataset.hasil;
    x.diputus = new Date().toISOString();
    tulis(K.keuangan, keu);

    kirim(["keuangan"], `Payroll ${x.status}: ${x.nama || x.id}`,
        `Owner ${x.status.toLowerCase()} pengajuan payroll ${x.nama || ""} periode ${x.periode || "-"}.`, "Informasi");
    if (typeof window.NumpangFlushSync === "function") await window.NumpangFlushSync();
    OW.segarkan(`Payroll ${x.status.toLowerCase()}.`);
};

OW.aksi.putusTiket = async function (el) {
    const semua = baca(K.tiket, []);
    const t = semua.find(x => x.id === el.dataset.id);
    if (!t || t.status !== "Menunggu persetujuan") return OW.segarkan("Permintaan tidak ditemukan atau sudah diputuskan.");

    t.status = el.dataset.hasil;
    t.diputus = new Date().toISOString();
    tulis(K.tiket, semua);

    if (t.dari) {
        kirim([t.dari], `Permintaan ${t.status}: ${t.judul}`,
            `Owner ${t.status.toLowerCase()} permintaan Anda.`, "Informasi");
    }
    if (typeof window.NumpangFlushSync === "function") await window.NumpangFlushSync();
    OW.segarkan(`Permintaan ${t.status.toLowerCase()}.`);
};

/* =====================================================
   6. MULAI
===================================================== */

seed();
window.bukaHalaman("Beranda");

})();