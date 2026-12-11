/* =====================================================
   NUMPANG ID - MODUL STAFF ADMINISTRASI (INTI)
===================================================== */

(function () {

if (ROLE !== "administrasi") return;

const esc = escapeHTML;

const AD = window.AD = {
    halaman: {}, aksi: {}, form: {}, ubah: {},
    aktif: "Beranda", pesan: "",
    tabBooking: "Perlu tindakan",
    filterBayar: "Belum lunas"
};

/* =====================================================
   1. DATA DAN BANTUAN
===================================================== */

const K = {
    booking: "numpangBooking", berkas: "numpangBerkas", armada: "numpangArmada",
    sopir: "numpangSopir", jadwal: "numpangJadwal", request: "numpangBookingRequest",
    mou: "numpangMou", master: "numpangMaster", tarif: "numpangTarif",
    keuangan: "numpangKeuangan", tiket: "numpangTiketMasuk", notif: "numpangNotifikasi"
};

const baca = (key, awal) => {
    try {
        const v = JSON.parse(localStorage.getItem(key));
        return v === null || v === undefined ? awal : v;
    } catch (err) { return awal; }
};
const tulis = (key, nilai) => localStorage.setItem(key, JSON.stringify(nilai));

const NAMA_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const waktu = iso => iso ? new Date(iso).toLocaleString("id-ID") : "-";
const rupiah = n => "Rp" + Number(n || 0).toLocaleString("id-ID");
const angka = n => Number(n || 0).toLocaleString("id-ID");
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
const tumpang = (a, b) => a.mulai <= b.selesai && a.selesai >= b.mulai;

const KELAS_STATUS = {
    Tersedia: "aktif", Disewa: "sedang", Servis: "tinggi", Rusak: "kritis", Terjual: "rendah",
    Menunggu: "sedang", Disetujui: "aktif", Ditolak: "kritis", Dibatalkan: "rendah",
    "Menunggu persetujuan": "sedang", Terkirim: "aktif", Selesai: "aktif", Dikirim: "sedang",
    Lengkap: "aktif", Kurang: "kritis", "Belum diperiksa": "sedang",
    Bersedia: "aktif", "Tidak bersedia": "kritis", "Belum ditanya": "sedang", "Menunggu jawaban": "tinggi",
    "Konfirmasi sopir": "sedang", "Periksa berkas": "sedang", "Siap disetujui": "aktif",
    Lunas: "aktif", DP: "tinggi", "Belum bayar": "kritis", Terlambat: "kritis",
    "Lepas kunci": "rendah", "Dengan supir": "sedang", Aktif: "aktif", Nonaktif: "rendah",
    Mendesak: "kritis", Penting: "sedang", Biasa: "rendah", Diproses: "aktif",
    Diajukan: "sedang", Diterima: "aktif", Dibayar: "aktif"
};
const label = s => `<span class="it-label ${KELAS_STATUS[s] || "rendah"}">${esc(s)}</span>`;

const buatId = (awalan, daftar) =>
    awalan + "-" + String((daftar || []).length + 1).padStart(3, "0") + "-" + Date.now().toString(36).slice(-3);

const MASTER_AWAL = {
    "Kategori mobil": ["City car", "MPV", "SUV", "Minibus"],
    "Lokasi pengambilan": ["Kantor pusat", "Bandara", "Stasiun"],
    "Metode pembayaran": ["QRIS", "Transfer bank", "Tunai"],
    "Kategori pengeluaran": ["Servis", "BBM", "Gaji", "Operasional"]
};
const master = nama => (baca(K.master, MASTER_AWAL)[nama] || MASTER_AWAL[nama] || []);

/* ---------- Notifikasi ---------- */
function kirim(penerima, judul, pesan, kategori) {
    const semua = ambilNotifikasi();
    penerima.forEach(role => {
        semua.push({
            id: Date.now() + "-" + role + "-" + Math.random().toString(36).slice(2, 7),
            pengirim: user.nama, penerima: role, judul, pesan,
            kategori: kategori || "Informasi", waktu: new Date().toISOString(), dibaca: false
        });
    });
    simpanNotifikasi(semua);
    tampilkanNotifikasi();
}

/* ---------- Armada dan sopir ---------- */
const armada = () => baca(K.armada, []);
const sopirList = () => baca(K.sopir, []);
const cariArmada = id => armada().find(a => a.id === id);
const cariSopir = id => sopirList().find(s => s.id === id);
const namaArmada = id => { const a = cariArmada(id); return a ? `${a.nama} (${a.plat})` : String(id || "-"); };

/* ---------- Booking ---------- */
const bookingRaw = () => baca(K.booking, []);

/* Lengkapi data lama / dari seed agar semua field alur tersedia */
function norm(b) {
    const x = Object.assign({}, b);
    const supir = x.layanan === "Dengan supir";
    if (x.berkasStatus === undefined) x.berkasStatus = x.status === "Disetujui" ? "Lengkap" : "Belum diperiksa";
    if (x.sopirStatus === undefined) x.sopirStatus = !supir ? "-" : (x.status === "Disetujui" ? "Bersedia" : "Belum ditanya");
    if (x.sopirId === undefined) x.sopirId = null;
    if (x.sopirNama === undefined) x.sopirNama = null;
    if (!x.riwayat) x.riwayat = [];
    if (!x.pembayaran) x.pembayaran = [];
    x.dibayar = Number(x.dibayar || 0);
    x.total = Number(x.total || 0);
    return x;
}
const bookingList = () => bookingRaw().map(norm);
const cariBooking = id => bookingList().find(b => b.id === id);

function catatRiwayat(b, teks) {
    b.riwayat.push({ waktu: new Date().toISOString(), teks, oleh: user.nama });
    if (b.riwayat.length > 60) b.riwayat = b.riwayat.slice(-60);
}

/* Ubah satu booking lalu simpan; kembalikan booking terbaru */
function ubahBooking(id, fn) {
    const daftar = bookingRaw();
    const i = daftar.findIndex(x => x.id === id);
    if (i < 0) return null;
    const b = norm(daftar[i]);
    fn(b);
    daftar[i] = b;
    tulis(K.booking, daftar);
    return b;
}

/* Tahap alur untuk booking yang masih menunggu */
function tahap(b) {
    if (b.status === "Ditolak") return "Ditolak";
    if (b.status === "Dibatalkan") return "Dibatalkan";
    if (b.status === "Disetujui") return "Disetujui";
    if (b.layanan === "Dengan supir" && b.sopirStatus !== "Bersedia") return "Konfirmasi sopir";
    if (b.berkasStatus !== "Lengkap") return "Periksa berkas";
    return "Siap disetujui";
}

const aktifBooking = (abaikan) => bookingList().filter(b =>
    (b.status === "Disetujui" || b.status === "Menunggu") && b.id !== abaikan);

/* Armada yang bebas pada rentang tanggal */
function armadaBebas(mulai, selesai, abaikan) {
    const pakai = aktifBooking(abaikan).filter(b => tumpang(b, { mulai, selesai }));
    return armada().filter(a => a.status !== "Rusak" && a.status !== "Terjual" && a.status !== "Nonaktif" &&
        !(a.status === "Servis" && mulai <= tambahHari(3)) &&
        !pakai.some(b => b.armadaId === a.id));
}
function sopirBebas(mulai, selesai, abaikan) {
    const pakai = aktifBooking(abaikan).filter(b => tumpang(b, { mulai, selesai }));
    return sopirList().filter(s => s.aktif !== false && !pakai.some(b => b.sopirId === s.id));
}

const sisaBayar = b => Math.max(0, b.total - b.dibayar);
const statusBayar = b => b.dibayar >= b.total ? "Lunas" : b.dibayar > 0 ? "DP" : "Belum bayar";
const batasBayar = b => b.batasBayar || tambahHari(-1, b.mulai);

/* ---------- WhatsApp ---------- */
function nomorWA(n) {
    let d = String(n || "").replace(/\D/g, "");
    if (d.indexOf("0") === 0) d = "62" + d.slice(1);
    return d;
}
const linkWA = (nomor, teks) => "https://wa.me/" + nomorWA(nomor) + "?text=" + encodeURIComponent(teks);
function bukaChat(nomor, teks) {
    if (!nomorWA(nomor)) { AD.segarkan("Nomor WhatsApp belum tersedia."); return false; }
    window.open(linkWA(nomor, teks), "_blank", "noopener");
    return true;
}

const TTD = "\n\nTerima kasih,\nAdmin Numpang ID";
const periode = b => `${tanggal(b.mulai)} - ${tanggal(b.selesai)} (${durasi(b)} hari)`;

const PESAN = {
    sopirMinta: (b, s) =>
        `Halo ${s.nama}, kami dari Admin Numpang ID. Ada pesanan dengan supir:\n` +
        `- Kode: ${b.id}\n- Unit: ${namaArmada(b.armadaId)}\n- Tanggal: ${periode(b)}\n- Pelanggan: ${b.pelanggan}\n\n` +
        `Apakah Bapak/Mas bersedia mengantar pada tanggal tersebut? Mohon balas BERSEDIA atau TIDAK BERSEDIA.` + TTD,
    pelangganPengganti: (b, lama, baru, lain) =>
        `Halo kak ${b.pelanggan}, mohon maaf, supir pilihan kakak (${lama || "-"}) belum bisa pada ${periode(b)}.\n\n` +
        `Sebagai gantinya kami tawarkan ${baru.nama} (${baru.pengalaman || "berpengalaman"}, rating ${baru.rating || "-"}).` +
        (lain.length ? `\nPilihan lain yang tersedia: ${lain.map(s => s.nama).join(", ")}.` : "") +
        `\n\nApakah kakak setuju? Kode pesanan: ${b.id}.` + TTD,
    berkasKurang: (b, daftar, catatan) =>
        `Halo kak ${b.pelanggan}, terima kasih sudah memesan di Numpang ID (kode ${b.id}).\n` +
        `Setelah kami periksa, berkas berikut perlu dilengkapi atau diperbaiki:\n` +
        daftar.map(x => "- " + x).join("\n") + (catatan ? "\nCatatan: " + catatan : "") +
        `\n\nMohon kirim ulang lewat chat ini. Pesanan diproses setelah berkas lengkap.` + TTD,
    acc: (b, lokasi, jam) =>
        `Halo kak ${b.pelanggan}, pesanan ${b.id} sudah DISETUJUI.\n\n` +
        `- Unit: ${namaArmada(b.armadaId)}\n- Tanggal: ${periode(b)}\n- Layanan: ${b.layanan}` +
        (b.sopirNama ? `\n- Supir: ${b.sopirNama}` : "") +
        `\n- Titik serah terima: ${lokasi}, pukul ${jam}\n- Total: ${rupiah(b.total)} (dibayar ${rupiah(b.dibayar)}, sisa ${rupiah(sisaBayar(b))})\n- Batas pelunasan: ${tanggal(batasBayar(b))}\n\n` +
        (b.layanan === "Lepas kunci" ? "Mohon bawa KTP dan SIM A asli saat serah terima.\n\n" : "") +
        `Mohon konfirmasi bila ada perubahan.` + TTD,
    tolak: (b, alasan) =>
        `Halo kak ${b.pelanggan}, mohon maaf, pesanan ${b.id} (${namaArmada(b.armadaId)}, ${periode(b)}) belum bisa kami proses.` +
        (alasan ? `\nAlasan: ${alasan}.` : "") + `\n\nKami siap membantu mencarikan unit atau tanggal lain.` + TTD,
    bayar: (b) =>
        `Halo kak ${b.pelanggan}, pengingat pembayaran pesanan ${b.id}.\n` +
        `Total ${rupiah(b.total)}, sudah dibayar ${rupiah(b.dibayar)}, sisa ${rupiah(sisaBayar(b))}.\n` +
        `Mohon dilunasi paling lambat ${tanggal(batasBayar(b))}. Bukti transfer bisa dikirim ke chat ini.` + TTD,
    pengingat: (b) =>
        `Halo kak ${b.pelanggan}, pengingat jadwal sewa ${namaArmada(b.armadaId)} (${b.id}) mulai ${tanggal(b.mulai)}` +
        (b.lokasi ? `, titik serah terima ${b.lokasi} pukul ${b.jam || "08:00"}` : "") + `.\n` +
        (b.layanan === "Lepas kunci" ? "Mohon bawa KTP dan SIM A asli." : "") + TTD,
    batal: (b, jumlah) =>
        `Halo kak ${b.pelanggan}, pesanan ${b.id} telah dibatalkan.` +
        (jumlah > 0 ? `\nRefund sebesar ${rupiah(jumlah)} akan diproses tim Keuangan.` : "\nTidak ada dana yang dikembalikan sesuai ketentuan pembatalan.") + TTD
};

/* ---------- Foto ---------- */
function kompres(file) {
    return new Promise((resolve, reject) => {
        const rd = new FileReader();
        rd.onerror = () => reject(new Error("baca"));
        rd.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error("gambar"));
            img.onload = () => {
                const skala = Math.min(1, 900 / Math.max(img.width, img.height));
                const c = document.createElement("canvas");
                c.width = Math.round(img.width * skala);
                c.height = Math.round(img.height * skala);
                c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                resolve(c.toDataURL("image/jpeg", 0.65));
            };
            img.src = rd.result;
        };
        rd.readAsDataURL(file);
    });
}

function idBookingBaru() {
    const maks = bookingRaw().reduce((m, b) => {
        const n = parseInt(String(b.id).replace(/\D/g, ""), 10);
        return n > m ? n : m;
    }, 0);
    return "BK-" + String(maks + 1).padStart(3, "0");
}

/* =====================================================
   2. DATA CONTOH AWAL (hanya jika belum ada)
===================================================== */

function harian(a) {
    if (a && a.hargaHarian !== null && a.hargaHarian !== undefined && Number(a.hargaHarian) > 0) {
        return Number(a.hargaHarian);
    }
    const t = baca(K.tarif, [
        { jenis: "City car (Brio/Agya)", harian: 300000 },
        { jenis: "MPV (Avanza/Xenia)", harian: 400000 },
        { jenis: "SUV (Fortuner/Pajero)", harian: 900000 }
    ]);
    const c = t.find(x => String(x.jenis).toLowerCase().indexOf(String((a && a.jenis) || "").toLowerCase()) === 0);
    return c ? Number(c.harian) || 0 : (a && a.jenis === "Minibus" ? 700000 : 400000);
}

function tarifSupir(a) {
    if (a && a.hargaSupir !== null && a.hargaSupir !== undefined && Number(a.hargaSupir) > 0) {
        return Number(a.hargaSupir);
    }
    const t = baca(K.tarif, []);
    const c = t.find(x => String(x.jenis).toLowerCase().indexOf(String((a && a.jenis) || "").toLowerCase()) === 0);
    return c && Number(c.supir) ? Number(c.supir) : 150000;
}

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

    if (localStorage.getItem(K.sopir) === null) {
        tulis(K.sopir, [
            { id: "drv1", nama: "Pak Hendra Wijaya", telepon: "6281211112222", pengalaman: "8 Tahun Pengalaman", rating: "4.9", keahlian: "Rute Dalam & Luar Kota, Ramah Keluarga", aktif: true },
            { id: "drv2", nama: "Mas Dimas Pratama", telepon: "6281233334444", pengalaman: "5 Tahun Pengalaman", rating: "4.8", keahlian: "Wisata Kuliner, Wisata Alam & City Tour", aktif: true },
            { id: "drv3", nama: "Pak Bambang Sutrisno", telepon: "6281255556666", pengalaman: "12 Tahun Pengalaman", rating: "5.0", keahlian: "Perjalanan Dinas VIP & Luar Kota", aktif: true }
        ]);
    }

    ["jadwal", "request", "tiket"].forEach(k => { if (localStorage.getItem(K[k]) === null) tulis(K[k], []); });
    if (localStorage.getItem(K.berkas) === null) tulis(K.berkas, {});

    if (localStorage.getItem(K.booking) === null) seedBooking();
}

/* Riwayat booking 11 bulan + beberapa booking baru untuk dicoba alurnya.
   Rumus sama dengan modul Owner agar statistik konsisten. */
function seedBooking() {

    let sd = 20260;
    const acak = () => { sd = (sd * 1664525 + 1013904223) % 4294967296; return sd / 4294967296; };
    const bobot = [0.8, 0.7, 0.9, 1.1, 1.0, 1.2, 1.5, 1.0, 0.8, 0.8, 0.9, 1.6];
    const nama = ["Budi Santoso", "Sari Wulandari", "PT Maju Jaya", "Rombongan PKK", "Andi Pratama", "Dewi Lestari",
        "CV Karya Mandiri", "Rina Kusuma", "Hendra Wijaya", "Yuni Astuti", "Bimo Saputra", "Lia Permata",
        "Agus Salim", "Nanda Putri", "Tour Semarang Trip", "Dedi Kurniawan"];
    const hasil = [];
    const akhir = tambahHari(30);
    const sekarang = hariIni();
    let no = 0;

    armada().forEach(a => {
        let kursor = tambahHari(Math.floor(acak() * 6), tambahHari(-330));
        while (kursor <= akhir) {
            const w = bobot[new Date(kursor + "T00:00:00").getMonth()];
            const lama = 1 + Math.floor(acak() * 4);
            const selesai = tambahHari(lama - 1, kursor);
            const lampau = selesai < sekarang;
            const r = acak();
            const status = lampau ? (r < 0.9 ? "Disetujui" : "Ditolak") : (r < 0.7 ? "Disetujui" : "Menunggu");
            const supir = acak() < 0.35;
            const total = Math.round(harian(a) * lama * (supir ? 1.25 : 1));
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

    // Booking baru untuk mencoba alur (data contoh)
    const sopir = sopirList();
    const berkas = baca(K.berkas, {});
    const demo = [
        { p: "Ratna Dewi", mulai: 5, lama: 3, supir: true, sopirStatus: "Belum ditanya", berkas: "Belum diperiksa" },
        { p: "PT Sinar Abadi", mulai: 9, lama: 3, supir: true, sopirStatus: "Tidak bersedia", berkas: "Belum diperiksa" },
        { p: "Fajar Nugroho", mulai: 3, lama: 2, supir: false, berkas: "Belum diperiksa" },
        { p: "Maya Anggraini", mulai: 12, lama: 3, supir: false, berkas: "Kurang", catatan: "SIM A buram, mohon kirim ulang." },
        { p: "Wahyu Hidayat", mulai: 15, lama: 2, supir: true, sopirStatus: "Bersedia", berkas: "Lengkap" }
    ];

    demo.forEach(d => {
        // Cari tanggal terdekat yang armada (dan sopir) masih kosong
        let a = null, s = null, mulai = "", selesai = "";
        for (let off = d.mulai; off <= d.mulai + 40 && !a; off++) {
            mulai = tambahHari(off);
            selesai = tambahHari(d.lama - 1, mulai);
            const kandidat = armadaBebas(mulai, selesai)[0];
            const sp = d.supir ? sopirBebas(mulai, selesai)[0] : null;
            if (kandidat && (!d.supir || sp)) { a = kandidat; s = sp; }
        }
        if (!a) return;
        const id = idBookingBaru();
        const total = Math.round(harian(a) * d.lama * (d.supir ? 1.25 : 1));
        const daftar = bookingRaw();
        daftar.push({
            id, pelanggan: d.p, kontak: "08" + String(1100000000 + daftar.length * 7919).slice(0, 10),
            armadaId: a.id, mulai, selesai, tanggalMasuk: hariIni(),
            layanan: d.supir ? "Dengan supir" : "Lepas kunci",
            sopirId: s ? s.id : null, sopirNama: s ? s.nama : null,
            sopirStatus: d.supir ? d.sopirStatus : "-", berkasStatus: d.berkas, catatanBerkas: d.catatan || "",
            simSetuju: !d.supir, mouSetuju: !d.supir,
            total, dibayar: 0, status: "Menunggu", sumber: "Website",
            riwayat: [{ waktu: new Date().toISOString(), teks: "Data contoh: booking dari website." }]
        });
        tulis(K.booking, daftar);
        berkas[id] = [
            { jenis: "KTP", nama: "ktp-contoh.jpg", data: null },
            ...(d.supir ? [] : [{ jenis: "SIM A", nama: "sim-contoh.jpg", data: null }])
        ];
    });
    tulis(K.berkas, berkas);
}

/* =====================================================
   3. ROUTER DAN EVENT
===================================================== */

AD.u = {
    esc, baca, tulis, K, waktu, rupiah, angka, tanggal, hariIni, tambahHari, selisihHari, durasi, isoTgl,
    NAMA_BULAN, NAMA_HARI, label, kirim, buatId, master, armada, sopirList, cariArmada, cariSopir, namaArmada,
    harian, tarifSupir, bookingRaw, bookingList, cariBooking, norm, ubahBooking, catatRiwayat, tahap, aktifBooking, armadaBebas, sopirBebas,
    sisaBayar, statusBayar, batasBayar, PESAN, bukaChat, linkWA, nomorWA, kompres, idBookingBaru, periode, tumpang, MASTER_AWAL
};

const bukaHalamanLama = window.bukaHalaman;
const konten = document.getElementById("konten");

window.bukaHalaman = function (nama) {

    const fn = AD.halaman[nama];
    if (!fn) return bukaHalamanLama(nama);

    const sama = AD.aktif === nama;
    const y = window.scrollY || 0;
    const k = konten.scrollTop || 0;

    AD.aktif = nama;
    document.getElementById("judul").textContent = nama;
    konten.innerHTML = `<p id="adPesan" class="it-status"></p>` + fn();

    if (AD.pesan) {
        const p = document.getElementById("adPesan");
        p.textContent = AD.pesan;
        AD.pesan = "";
        if (!sama && p.scrollIntoView) p.scrollIntoView({ block: "nearest" });
    }

    document.querySelectorAll(".role-menu a").forEach(a => {
        a.classList.toggle("aktif", a.textContent.trim() === nama);
    });

    if (sama) { window.scrollTo(0, y); konten.scrollTop = k; }
    if (nama === "Beranda") aktifkanFormLaporan();
};

AD.segarkan = function (pesan) {
    if (pesan) AD.pesan = pesan;
    window.bukaHalaman(AD.aktif);
};

konten.addEventListener("click", ev => {
    const el = ev.target.closest("[data-aksi]");
    if (el && AD.aksi[el.dataset.aksi]) AD.aksi[el.dataset.aksi](el);
});
konten.addEventListener("submit", ev => {
    const f = ev.target.closest("form[data-form]");
    if (!f) return;
    ev.preventDefault();
    if (AD.form[f.dataset.form]) AD.form[f.dataset.form](f);
});
konten.addEventListener("change", ev => {
    const el = ev.target.closest("[data-ubah]");
    if (el && AD.ubah[el.dataset.ubah]) AD.ubah[el.dataset.ubah](el);
});

AD.aksi.buka = el => {
    if (el.dataset.tab) AD.tabBooking = el.dataset.tab;
    window.bukaHalaman(el.dataset.h);
};

const seenNotifAdm = new Set();
const HALAMAN_SYNC_ADM = new Set([
    "Beranda", "Booking", "Booking manual", "Pantau pelunasan",
    "Jadwal", "Kontrak dan surat jalan", "Pembatalan dan refund", "Armada", "Tiket bantuan"
]);

function tanganiSyncAdm() {
    if (!HALAMAN_SYNC_ADM.has(AD.aktif)) return;
    const ae = document.activeElement;
    if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && konten.contains(ae)) return;

    const notifs = typeof ambilNotifikasi === "function" ? ambilNotifikasi() : baca("numpangNotifikasi", []);
    const baru = notifs.find(n => n.penerima === "administrasi" && !n.dibaca && !seenNotifAdm.has(n.id));
    let msg = "";
    if (baru) {
        seenNotifAdm.add(baru.id);
        msg = `🔔 ${baru.judul}: ${baru.pesan}`;
    }
    AD.segarkan(msg);
}

AD.aksi.sinkronServerAdm = async () => {
    if (typeof window.NumpangFlushSync === "function") {
        await window.NumpangFlushSync();
    }
    if (typeof window.NumpangSyncNow === "function") {
        await window.NumpangSyncNow();
    }
    AD.segarkan("Data Administrasi telah disinkronkan dengan server MySQL.");
};

// Booking baru & pembayaran QRIS dari website masuk lewat tab lain / polling MySQL
window.addEventListener("storage", ev => {
    if (!ev.key || ev.key.indexOf("numpang") !== 0) return;
    tanganiSyncAdm();
});
window.addEventListener("numpang:synced", tanganiSyncAdm);

/* =====================================================
   4. BERANDA
===================================================== */

AD.halaman["Beranda"] = function () {

    const sekarang = hariIni();
    const semua = bookingList();
    const menunggu = semua.filter(b => b.status === "Menunggu" && b.selesai >= sekarang);
    const hitungTahap = t => menunggu.filter(b => tahap(b) === t).length;
    const belumLunas = semua.filter(b => b.status === "Disetujui" && b.selesai >= sekarang && sisaBayar(b) > 0);
    const baruHariIni = semua.filter(b => b.tanggalMasuk === sekarang && b.status === "Menunggu").length;
    const request = baca(K.request, []).filter(r => r.status === "Dikirim").length;

    const agenda = [];
    semua.filter(b => b.status === "Disetujui").forEach(b => {
        if (b.mulai === sekarang) agenda.push({ jenis: "Serah terima", b });
        if (b.selesai === sekarang) agenda.push({ jenis: "Pengembalian", b });
    });

    const kartu = [
        ["Booking baru hari ini", baruHariIni, "Dari website dan manual"],
        ["Menunggu konfirmasi", menunggu.length, `${hitungTahap("Konfirmasi sopir")} sopir · ${hitungTahap("Periksa berkas")} berkas`],
        ["Belum lunas", belumLunas.length, rupiah(belumLunas.reduce((t, b) => t + sisaBayar(b), 0))],
        ["Siap disetujui", hitungTahap("Siap disetujui"), "Sopir dan berkas sudah beres"]
    ];

    const baris = (nama, jumlah, tab, h) => `
        <div class="it-tiket-mini">
            <span>${nama}</span>
            <span>${label(jumlah + " booking")}
                <button class="it-kecil" data-aksi="buka" data-h="${h || "Booking"}" ${tab ? `data-tab="${tab}"` : ""}>Buka</button></span>
        </div>`;

    return `
        <h2>Selamat datang, ${esc(user.nama)}!</h2>
        <p>Ringkasan aktivitas Staff Administrasi.</p>

        <div class="dashboard-cards">
            ${kartu.map(x => `
                <article class="dashboard-card">
                    <small>${esc(x[0])}</small><strong>${esc(x[1])}</strong><small>${esc(x[2])}</small>
                </article>`).join("")}
        </div>

        <section class="dashboard-panel">
            <h3>Perlu tindakan</h3>
            ${baris("Konfirmasi sopir", hitungTahap("Konfirmasi sopir"), "Konfirmasi sopir")}
            ${baris("Periksa berkas", hitungTahap("Periksa berkas"), "Periksa berkas")}
            ${baris("Siap disetujui (ACC)", hitungTahap("Siap disetujui"), "Siap disetujui")}
            <div class="it-tiket-mini">
                <span>Request booking dari Owner</span>
                <span>${label(request + " request")}
                    <button class="it-kecil" data-aksi="buka" data-h="Booking manual">Buka</button></span>
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Agenda hari ini (${agenda.length})</h3>
            ${agenda.map(x => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(x.jenis)}</strong> · ${esc(namaArmada(x.b.armadaId))}<br>
                        <small>${esc(x.b.pelanggan)}${x.b.lokasi ? " · " + esc(x.b.lokasi) + " " + esc(x.b.jam || "") : ""}</small></span>
                    ${label(x.b.layanan)}
                </div>`).join("") || "<p>Tidak ada serah terima atau pengembalian hari ini.</p>"}
        </section>

        ${formLaporan()}`;
};

/* =====================================================
   5. BOOKING (alur sopir -> berkas -> ACC)
===================================================== */

const TAB_BOOKING = ["Perlu tindakan", "Konfirmasi sopir", "Periksa berkas", "Siap disetujui", "Disetujui", "Ditolak / batal"];

function daftarTab(tab) {
    const sekarang = hariIni();
    const semua = bookingList();
    const pending = semua.filter(b => b.status === "Menunggu");
    const urut = (a, b) => String(a.mulai).localeCompare(b.mulai);

    switch (tab) {
        case "Perlu tindakan": return pending.sort(urut);
        case "Konfirmasi sopir":
        case "Periksa berkas":
        case "Siap disetujui": return pending.filter(b => tahap(b) === tab).sort(urut);
        case "Disetujui": return semua.filter(b => b.status === "Disetujui" && b.selesai >= sekarang).sort(urut);
        default: return semua.filter(b => b.status === "Ditolak" || b.status === "Dibatalkan")
            .filter(b => b.mulai >= tambahHari(-60)).sort((a, b) => urut(b, a));
    }
}

AD.halaman["Booking"] = function () {

    const tab = AD.tabBooking;
    const daftar = daftarTab(tab);

    return `
        <section class="dashboard-panel">
            <h3>Booking dari Website dan Manual</h3>
            <p>Urutan kerja: konfirmasi sopir (bila dengan supir), periksa berkas, lalu ACC. Chat WhatsApp terbuka otomatis dengan pesan siap kirim.</p>
            <div class="it-aksi">
                ${TAB_BOOKING.map(t => `
                    <button type="button" class="it-tombol ${t === tab ? "" : "sekunder"}" data-aksi="tabBooking" data-tab="${t}">
                        ${t} (${daftarTab(t).length})</button>`).join("")}
                <button type="button" class="it-kecil hijau" data-aksi="sinkronServerAdm">Sinkronkan Server</button>
            </div>
        </section>

        ${daftar.map(kartuBooking).join("") || `<section class="dashboard-panel"><p>Tidak ada booking pada tab ini.</p></section>`}`;
};

AD.aksi.tabBooking = el => { AD.tabBooking = el.dataset.tab; AD.segarkan(); };

function kekuranganACC(b) {
    const k = [];
    if (b.layanan === "Dengan supir") {
        if (!b.sopirId) k.push("tetapkan sopir");
        else if (b.sopirStatus !== "Bersedia") k.push("konfirmasi kesediaan sopir");
    }
    if (b.berkasStatus !== "Lengkap") k.push("berkas dinyatakan lengkap");
    if (b.selesai < hariIni()) k.push("tanggal sewa sudah lewat");
    return k;
}

function blokSopir(b) {

    const pending = b.status === "Menunggu";
    const s = cariSopir(b.sopirId);
    const bebas = sopirBebas(b.mulai, b.selesai, b.id).filter(x => x.id !== b.sopirId);
    let aksi = "";

    if (pending) {
        if (!b.sopirId) {
            aksi = `<p>Belum ada sopir untuk booking ini.</p>${formSopir(b, bebas, "Tetapkan sopir")}`;
        } else if (b.sopirStatus === "Belum ditanya" || b.sopirStatus === "Menunggu jawaban") {
            aksi = `
                <div class="it-aksi">
                    <button class="it-kecil" data-aksi="chatSopir" data-id="${esc(b.id)}">Chat sopir (WhatsApp)</button>
                    <button class="it-kecil hijau" data-aksi="sopirBersedia" data-id="${esc(b.id)}">Sopir bersedia</button>
                    <button class="it-kecil" style="background:#dc2626" data-aksi="sopirTidak" data-id="${esc(b.id)}">Sopir tidak bersedia</button>
                </div>`;
        } else if (b.sopirStatus === "Tidak bersedia") {
            const u = b.sopirUsulan ? cariSopir(b.sopirUsulan) : null;
            aksi = u ? `
                <div class="ow-sorot">Usulan pengganti: <strong>${esc(u.nama)}</strong>
                    <div class="it-aksi">
                        <button class="it-kecil" data-aksi="chatPelangganUsul" data-id="${esc(b.id)}">1. Chat pelanggan</button>
                        <button class="it-kecil" data-aksi="chatSopirUsul" data-id="${esc(b.id)}">2. Chat sopir pengganti</button>
                        <button class="it-kecil hijau" data-aksi="pakaiPengganti" data-id="${esc(b.id)}">3. Pelanggan setuju &amp; sopir bersedia</button>
                        <button class="it-kecil sekunder" data-aksi="batalUsulan" data-id="${esc(b.id)}">Batal</button>
                    </div></div>`
                : `<p>Pilih sopir pengganti yang tersedia pada ${esc(periode(b))}:</p>${formSopir(b, bebas, "Usulkan pengganti")}`;
        } else {
            aksi = `<button class="it-kecil sekunder" data-aksi="tanyaUlangSopir" data-id="${esc(b.id)}">Tanya ulang sopir</button>`;
        }
    }

    return `
        <div class="ad-blok">
            <h5>Sopir</h5>
            <p><strong>${esc(b.sopirNama || "Belum ditentukan")}</strong> ${label(b.sopirStatus)}
                ${s ? `<small>· ${esc(s.telepon || "")}</small>` : ""}</p>
            ${aksi}
        </div>`;
}

function formSopir(b, bebas, tombol) {
    if (!bebas.length) return `<p class="it-catatan">Tidak ada sopir lain yang tersedia pada tanggal ini. Tawarkan perubahan tanggal ke pelanggan atau ganti ke layanan lepas kunci.</p>`;
    return `
        <form data-form="usulSopir" data-id="${esc(b.id)}" class="it-baris-form">
            <select name="sopirId">${bebas.map(s => `<option value="${esc(s.id)}">${esc(s.nama)} (${esc(s.pengalaman || "")})</option>`).join("")}</select>
            <button type="submit" class="it-tombol" style="margin-top:0">${tombol}</button>
        </form>`;
}

const ITEM_CEK = {
    "Lepas kunci": [
        "KTP terbaca jelas dan masih berlaku", "Nama di KTP sesuai nama pemesan",
        "SIM A terbaca jelas", "SIM A masih berlaku", "Nama di SIM A sesuai KTP",
        "Pelanggan sudah menyetujui MoU lepas kunci"
    ],
    "Dengan supir": [
        "KTP terbaca jelas dan masih berlaku", "Nama di KTP sesuai nama pemesan", "Nomor WhatsApp aktif dan bisa dihubungi"
    ]
};

function blokBerkas(b) {

    const berkas = baca(K.berkas, {})[b.id] || [];
    const pending = b.status === "Menunggu";
    const thumbs = berkas.map((f, i) => `
        <figure class="ad-berkas">
            ${f.data ? `<img src="${esc(f.data)}" alt="${esc(f.jenis)}" data-aksi="bukaBerkas" data-id="${esc(b.id)}" data-i="${i}">`
                : `<div class="ad-kosong">Foto contoh<br>(tidak ada gambar)</div>`}
            <figcaption>${esc(f.jenis)}</figcaption>
        </figure>`).join("");

    let aksi = "";
    if (pending) {
        const item = ITEM_CEK[b.layanan] || ITEM_CEK["Lepas kunci"];
        aksi = `
            ${b.berkasStatus === "Lengkap" ? `
                <p>Berkas sudah dinyatakan lengkap dan sesuai.
                    <button class="it-kecil sekunder" data-aksi="periksaUlang" data-id="${esc(b.id)}">Periksa ulang</button></p>` : `
                <details ${b.berkasStatus === "Belum diperiksa" ? "open" : ""}>
                    <summary>Checklist pemeriksaan berkas</summary>
                    <form data-form="periksaBerkas" data-id="${esc(b.id)}" class="it-form">
                        ${item.map((t, i) => `
                            <label style="flex-direction:row;align-items:center;gap:8px">
                                <input type="checkbox" name="cek" data-teks="${esc(t)}"> ${esc(t)}
                            </label>`).join("")}
                        <label>Catatan untuk pelanggan (opsional) <input name="catatan"></label>
                        <button type="submit" class="it-tombol">Simpan hasil pemeriksaan</button>
                        <small>Jika ada yang tidak dicentang, berkas dinyatakan kurang dan chat WhatsApp ke pelanggan terbuka otomatis.</small>
                    </form>
                </details>`}
            ${b.berkasStatus === "Kurang" ? `<button class="it-kecil" data-aksi="chatBerkasKurang" data-id="${esc(b.id)}">Chat pelanggan: minta lengkapi</button>` : ""}`;
    }

    return `
        <div class="ad-blok">
            <h5>Berkas</h5>
            <p>${label(b.berkasStatus)} ${b.catatanBerkas ? `<small>${esc(b.catatanBerkas)}</small>` : ""}</p>
            <div class="ad-berkas-baris">${thumbs || "<small>Belum ada berkas diunggah. Minta pelanggan mengirim lewat WhatsApp.</small>"}</div>
            ${aksi}
        </div>`;
}

function blokKeputusan(b) {

    if (b.status === "Disetujui") {
        return `
            <div class="ad-blok">
                <h5>Persetujuan</h5>
                <p>Disetujui ${b.disetujuiAt ? waktu(b.disetujuiAt) : ""}${b.lokasi ? ` · serah terima ${esc(b.lokasi)} pukul ${esc(b.jam || "")}` : ""}</p>
                <div class="it-aksi">
                    <button class="it-kecil" data-aksi="chatPelanggan" data-id="${esc(b.id)}">Chat pelanggan</button>
                    <button class="it-kecil" data-aksi="buka" data-h="Kontrak dan surat jalan">Kontrak dan surat jalan</button>
                </div>
            </div>`;
    }
    if (b.status !== "Menunggu") {
        return `<div class="ad-blok"><h5>Keputusan</h5><p>${label(b.status)} ${b.alasan ? esc(b.alasan) : ""}</p></div>`;
    }

    const kurang = kekuranganACC(b);
    const lokasi = master("Lokasi pengambilan");

    return `
        <div class="ad-blok">
            <h5>Persetujuan</h5>
            ${kurang.length ? `<p class="it-catatan">Belum bisa ACC: ${esc(kurang.join(", "))}.</p>` : `
                <form data-form="acc" data-id="${esc(b.id)}" class="it-baris-form">
                    <select name="lokasi">${lokasi.map(l => `<option>${esc(l)}</option>`).join("")}</select>
                    <input type="time" name="jam" value="08:00">
                    <button type="submit" class="it-tombol hijau" style="margin-top:0">ACC Pemesanan</button>
                </form>`}
            <button class="it-kecil" style="background:#dc2626" data-aksi="tolak" data-id="${esc(b.id)}">Tolak pesanan</button>
        </div>`;
}

function kartuBooking(b) {

    const t = tahap(b);
    const supir = b.layanan === "Dengan supir";
    const lewat = b.status === "Menunggu" && b.selesai < hariIni();

    return `
        <article class="dashboard-panel ad-kartu">
            <div class="ad-kepala">
                <div>
                    <h3>${esc(b.id)} · ${esc(b.pelanggan)}</h3>
                    <small>${esc(namaArmada(b.armadaId))} · ${esc(periode(b))} · ${label(b.layanan)}</small><br>
                    <small>WA ${esc(b.kontak || "-")} · ${esc(b.sumber || "Website")} · masuk ${tanggal(b.tanggalMasuk)}</small>
                </div>
                <div class="ad-harga">
                    ${label(t)}<br><strong>${rupiah(b.total)}</strong><br><small>dibayar ${rupiah(b.dibayar)}</small>
                </div>
            </div>
            ${lewat ? '<p class="it-catatan" style="color:#dc2626">Tanggal sewa sudah lewat. Sebaiknya booking ini ditolak atau dijadwalkan ulang.</p>' : ""}
            <div class="ad-grid">
                ${supir ? blokSopir(b) : ""}
                ${blokBerkas(b)}
                ${blokKeputusan(b)}
            </div>
            ${b.riwayat.length ? `
                <details><summary>Riwayat (${b.riwayat.length})</summary>
                    ${b.riwayat.slice().reverse().slice(0, 12).map(r => `<small>${waktu(r.waktu)} · ${esc(r.teks)}</small><br>`).join("")}
                </details>` : ""}
        </article>`;
}

/* ---------- aksi sopir ---------- */

AD.aksi.chatSopir = function (el) {
    const b = cariBooking(el.dataset.id);
    const s = b && cariSopir(b.sopirId);
    if (!b || !s) return AD.segarkan("Data sopir tidak ditemukan.");
    if (!bukaChat(s.telepon, PESAN.sopirMinta(b, s))) return;
    ubahBooking(b.id, x => { x.sopirStatus = "Menunggu jawaban"; catatRiwayat(x, `Chat WhatsApp ke ${s.nama}: menanyakan kesediaan.`); });
    AD.segarkan("Chat ke sopir dibuka. Setelah sopir membalas, pilih Bersedia atau Tidak bersedia.");
};

AD.aksi.sopirBersedia = function (el) {
    const b = ubahBooking(el.dataset.id, x => { x.sopirStatus = "Bersedia"; x.sopirUsulan = null; catatRiwayat(x, `${x.sopirNama} menyatakan bersedia.`); });
    AD.segarkan(b ? `${b.sopirNama} bersedia. Lanjutkan periksa berkas.` : "Booking tidak ditemukan.");
};

AD.aksi.sopirTidak = function (el) {
    const b = ubahBooking(el.dataset.id, x => { x.sopirStatus = "Tidak bersedia"; catatRiwayat(x, `${x.sopirNama} menyatakan tidak bersedia.`); });
    AD.segarkan(b ? "Pilih sopir pengganti yang tersedia, lalu chat pelanggan dan sopir pengganti." : "Booking tidak ditemukan.");
};

AD.aksi.tanyaUlangSopir = el => {
    ubahBooking(el.dataset.id, x => { x.sopirStatus = "Belum ditanya"; catatRiwayat(x, "Kesediaan sopir ditanya ulang."); });
    AD.segarkan();
};

AD.form.usulSopir = function (f) {
    const id = f.dataset.id;
    const sopirId = f.elements.sopirId.value;
    const s = cariSopir(sopirId);
    const b = cariBooking(id);
    if (!b || !s) return AD.segarkan("Data tidak ditemukan.");
    if (!sopirBebas(b.mulai, b.selesai, b.id).some(x => x.id === sopirId)) return AD.segarkan("Sopir itu sudah terjadwal di tanggal tersebut.");

    ubahBooking(id, x => {
        if (!x.sopirId) {
            x.sopirId = s.id; x.sopirNama = s.nama; x.sopirStatus = "Belum ditanya";
            catatRiwayat(x, `Sopir ditetapkan: ${s.nama}.`);
        } else {
            x.sopirUsulan = s.id;
            catatRiwayat(x, `Mengusulkan pengganti: ${s.nama}.`);
        }
    });
    AD.segarkan(`${s.nama} dipilih.`);
};

AD.aksi.chatPelangganUsul = function (el) {
    const b = cariBooking(el.dataset.id);
    const baru = b && cariSopir(b.sopirUsulan);
    if (!b || !baru) return AD.segarkan("Usulan tidak ditemukan.");
    const lain = sopirBebas(b.mulai, b.selesai, b.id).filter(s => s.id !== baru.id && s.id !== b.sopirId);
    if (!bukaChat(b.kontak, PESAN.pelangganPengganti(b, b.sopirNama, baru, lain))) return;
    ubahBooking(b.id, x => catatRiwayat(x, `Chat pelanggan: menawarkan ${baru.nama} sebagai pengganti.`));
    AD.segarkan("Chat ke pelanggan dibuka.");
};

AD.aksi.chatSopirUsul = function (el) {
    const b = cariBooking(el.dataset.id);
    const baru = b && cariSopir(b.sopirUsulan);
    if (!b || !baru) return AD.segarkan("Usulan tidak ditemukan.");
    if (!bukaChat(baru.telepon, PESAN.sopirMinta(b, baru))) return;
    ubahBooking(b.id, x => catatRiwayat(x, `Chat WhatsApp ke ${baru.nama}: menanyakan kesediaan sebagai pengganti.`));
    AD.segarkan("Chat ke sopir pengganti dibuka.");
};

AD.aksi.pakaiPengganti = function (el) {
    const b0 = cariBooking(el.dataset.id);
    const baru = b0 && cariSopir(b0.sopirUsulan);
    if (!b0 || !baru) return AD.segarkan("Usulan tidak ditemukan.");
    if (!confirm(`Pelanggan setuju dan ${baru.nama} bersedia? Sopir booking ini akan diganti.`)) return;
    ubahBooking(b0.id, x => {
        catatRiwayat(x, `Sopir diganti dari ${x.sopirNama} ke ${baru.nama} (pelanggan setuju, sopir bersedia).`);
        x.sopirId = baru.id; x.sopirNama = baru.nama; x.sopirStatus = "Bersedia"; x.sopirUsulan = null;
    });
    AD.segarkan(`Sopir diganti menjadi ${baru.nama}.`);
};

AD.aksi.batalUsulan = el => { ubahBooking(el.dataset.id, x => { x.sopirUsulan = null; }); AD.segarkan(); };

/* ---------- aksi berkas ---------- */

AD.aksi.bukaBerkas = function (el) {
    const f = (baca(K.berkas, {})[el.dataset.id] || [])[Number(el.dataset.i)];
    if (!f || !f.data) return;
    fetch(f.data).then(r => r.blob()).then(blob => window.open(URL.createObjectURL(blob), "_blank"))
        .catch(() => window.open(f.data, "_blank"));
};

AD.form.periksaBerkas = function (f) {
    const id = f.dataset.id;
    const cek = [...f.querySelectorAll("input[name=cek]")];
    const kurang = cek.filter(c => !c.checked).map(c => c.dataset.teks);
    const catatan = f.elements.catatan.value.trim();
    const lengkap = kurang.length === 0;

    const b = ubahBooking(id, x => {
        x.berkasStatus = lengkap ? "Lengkap" : "Kurang";
        x.catatanBerkas = lengkap ? "" : (kurang.join("; ") + (catatan ? ". " + catatan : ""));
        catatRiwayat(x, lengkap ? "Berkas diperiksa: lengkap dan sesuai." : "Berkas diperiksa: kurang (" + kurang.join("; ") + ").");
    });
    if (!b) return AD.segarkan("Booking tidak ditemukan.");

    if (!lengkap) bukaChat(b.kontak, PESAN.berkasKurang(b, kurang, catatan));
    AD.segarkan(lengkap ? "Berkas lengkap dan sesuai." : "Berkas kurang. Chat ke pelanggan dibuka.");
};

AD.aksi.periksaUlang = el => {
    ubahBooking(el.dataset.id, x => { x.berkasStatus = "Belum diperiksa"; catatRiwayat(x, "Berkas diperiksa ulang."); });
    AD.segarkan();
};

AD.aksi.chatBerkasKurang = function (el) {
    const b = cariBooking(el.dataset.id);
    if (!b) return;
    const daftar = String(b.catatanBerkas || "Berkas perlu dilengkapi").split("; ");
    bukaChat(b.kontak, PESAN.berkasKurang(b, daftar, ""));
};

/* ---------- ACC, tolak, chat ---------- */

AD.form.acc = function (f) {

    const id = f.dataset.id;
    const lokasi = f.elements.lokasi.value;
    const jam = f.elements.jam.value || "08:00";
    const b0 = cariBooking(id);

    if (!b0 || b0.status !== "Menunggu") return AD.segarkan("Booking sudah diproses.");
    const kurang = kekuranganACC(b0);
    if (kurang.length) return AD.segarkan("Belum bisa ACC: " + kurang.join(", ") + ".");

    const a = cariArmada(b0.armadaId);
    if (!a || a.status === "Rusak" || a.status === "Terjual" || a.status === "Nonaktif") {
        return AD.segarkan("Armada tidak tersedia (rusak, terjual, atau tidak ditemukan).");
    }

    const bentrok = bookingList().find(x => x.id !== id && x.status === "Disetujui" && tumpang(x, b0) &&
        (x.armadaId === b0.armadaId || (b0.sopirId && x.sopirId === b0.sopirId)));
    if (bentrok) {
        return AD.segarkan(`Bentrok dengan booking ${bentrok.id} (${bentrok.pelanggan}, ${periode(bentrok)}). ` +
            "Ubah jadwal atau tolak pesanan ini.");
    }

    const b = ubahBooking(id, x => {
        x.status = "Disetujui"; x.disetujuiAt = new Date().toISOString(); x.disetujuiOleh = user.nama;
        x.lokasi = lokasi; x.jam = jam; x.batasBayar = tambahHari(-1, x.mulai);
        catatRiwayat(x, `ACC pesanan. Serah terima di ${lokasi} pukul ${jam}.`);
    });

    // Jadwal untuk Staff Lapangan
    const jadwal = baca(K.jadwal, []);
    jadwal.push({
        id: buatId("J", jadwal), bookingId: b.id, armadaId: b.armadaId, pelanggan: b.pelanggan,
        mulai: b.mulai, selesai: b.selesai, lokasi, jam, layanan: b.layanan, sopir: b.sopirNama || "-",
        status: "Terjadwal"
    });
    tulis(K.jadwal, jadwal);

    kirim(["lapangan"], "Jadwal Baru: " + namaArmada(b.armadaId),
        `${b.pelanggan} · ${periode(b)} · ${b.layanan}${b.sopirNama ? " (" + b.sopirNama + ")" : ""} · serah terima ${lokasi} ${jam}.`, "Tugas");

    bukaChat(b.kontak, PESAN.acc(b, lokasi, jam));
    AD.segarkan(`Pesanan ${b.id} disetujui. Jadwal masuk ke Staff Lapangan dan chat konfirmasi ke pelanggan dibuka.`);
};

AD.aksi.tolak = function (el) {
    const alasan = prompt("Alasan penolakan (akan dikirim ke pelanggan):");
    if (alasan === null) return;
    const b = ubahBooking(el.dataset.id, x => {
        x.status = "Ditolak"; x.alasan = alasan.trim();
        catatRiwayat(x, "Pesanan ditolak." + (alasan ? " Alasan: " + alasan.trim() : ""));
    });
    if (!b) return AD.segarkan("Booking tidak ditemukan.");
    bukaChat(b.kontak, PESAN.tolak(b, alasan.trim()));
    AD.segarkan("Pesanan ditolak. Chat ke pelanggan dibuka.");
};

AD.aksi.chatPelanggan = function (el) {
    const b = cariBooking(el.dataset.id);
    if (b) bukaChat(b.kontak, PESAN.pengingat(b));
};

/* =====================================================
   6. BOOKING MANUAL
===================================================== */

AD.halaman["Booking manual"] = function () {

    const mulai = hariIni();
    const selesai = tambahHari(1);
    const request = baca(K.request, []).filter(r => r.status === "Dikirim");
    const terbaru = bookingList().filter(b => b.sumber && b.sumber !== "Website").slice(-8).reverse();
    const bebas = armadaBebas(mulai, selesai);

    return `
        <section class="dashboard-panel">
            <h3>Request Booking dari Owner (${request.length})</h3>
            ${request.map(r => `
                <div class="it-tiket-mini">
                    <div><strong>${esc(r.pelanggan)}</strong> ${label(r.prioritas || "Biasa")}<br>
                        <small>${esc(namaArmada(r.armadaId))} · ${tanggal(r.mulai)} - ${tanggal(r.selesai)} · ${esc(r.layanan)}</small><br>
                        <small>WA ${esc(r.kontak)} · ${waktu(r.waktu)}${r.catatan ? " · " + esc(r.catatan) : ""}</small></div>
                    <div class="it-aksi">
                        <button class="it-kecil hijau" data-aksi="prosesRequest" data-id="${esc(r.id)}">Proses jadi booking</button>
                        <button class="it-kecil" style="background:#dc2626" data-aksi="tolakRequest" data-id="${esc(r.id)}">Tolak</button>
                    </div>
                </div>`).join("") || "<p>Tidak ada request dari Owner.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Buat Booking Manual</h3>
            <p>Untuk pesanan lewat WhatsApp, telepon, atau datang langsung. Pilihan armada dan sopir hanya menampilkan yang tersedia di tanggal tersebut.</p>
            <form data-form="manual" class="it-form">
                <div class="it-grid">
                    <label>Nama pelanggan <input name="pelanggan" required></label>
                    <label>No. WhatsApp <input name="kontak" required placeholder="08xxxxxxxxxx"></label>
                    <label>Mulai sewa <input type="date" name="mulai" min="${mulai}" value="${mulai}" required data-ubah="opsiManual"></label>
                    <label>Selesai sewa <input type="date" name="selesai" min="${mulai}" value="${selesai}" required data-ubah="opsiManual"></label>
                    <label>Layanan
                        <select name="layanan" data-ubah="opsiManual"><option>Lepas kunci</option><option>Dengan supir</option></select>
                    </label>
                    <label>Sumber
                        <select name="sumber"><option>Manual (WhatsApp)</option><option>Manual (Telepon)</option><option>Manual (Datang langsung)</option></select>
                    </label>
                    <label>Armada tersedia
                        <select name="armadaId" required>${opsiArmada(bebas)}</select>
                    </label>
                    <label id="manualSopir" style="display:none">Sopir tersedia
                        <select name="sopirId"></select>
                    </label>
                </div>
                <div class="it-grid">
                    <label>Foto KTP (opsional) <input type="file" name="ktp" accept="image/*"></label>
                    <label>Foto SIM A (opsional) <input type="file" name="sim" accept="image/*"></label>
                </div>
                <label>Catatan <textarea name="catatan"></textarea></label>
                <button type="submit" class="it-tombol">Simpan Booking</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Booking Manual Terbaru</h3>
            ${terbaru.map(b => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(b.id)} · ${esc(b.pelanggan)}</strong><br><small>${esc(namaArmada(b.armadaId))} · ${esc(periode(b))} · ${esc(b.sumber)}</small></span>
                    ${label(tahap(b))}
                </div>`).join("") || "<p>Belum ada booking manual.</p>"}
        </section>`;
};

function opsiArmada(daftar) {
    return daftar.length
        ? daftar.map(a => `<option value="${esc(a.id)}">${esc(a.nama)} - ${esc(a.plat)} (${rupiah(harian(a))}/hari)</option>`).join("")
        : '<option value="">Tidak ada unit tersedia</option>';
}

/* Muat ulang pilihan armada dan sopir saat tanggal / layanan berubah */
AD.ubah.opsiManual = function (el) {
    const f = el.closest("form");
    const mulai = f.elements.mulai.value;
    let selesai = f.elements.selesai.value;
    if (!mulai) return;
    if (selesai < mulai) { selesai = mulai; f.elements.selesai.value = mulai; }

    f.elements.armadaId.innerHTML = opsiArmada(armadaBebas(mulai, selesai));

    const supir = f.elements.layanan.value === "Dengan supir";
    const kotak = document.getElementById("manualSopir");
    if (kotak) kotak.style.display = supir ? "" : "none";
    if (supir) {
        const s = sopirBebas(mulai, selesai);
        f.elements.sopirId.innerHTML = s.length
            ? s.map(x => `<option value="${esc(x.id)}">${esc(x.nama)}</option>`).join("")
            : '<option value="">Tidak ada sopir tersedia</option>';
    }
};

function buatBooking(d) {
    const a = cariArmada(d.armadaId);
    const mulai = d.mulai, selesai = d.selesai;
    const lama = selisihHari(mulai, selesai) + 1;
    const s = d.sopirId ? cariSopir(d.sopirId) : null;
    const rateSupir = tarifSupir(a);
    const total = Math.round(harian(a) * lama) + (d.layanan === "Dengan supir" ? rateSupir * lama : 0);
    const id = idBookingBaru();
    const daftar = bookingRaw();

    daftar.push({
        id, pelanggan: d.pelanggan, kontak: d.kontak, armadaId: a.id, mulai, selesai,
        tanggalMasuk: hariIni(), layanan: d.layanan,
        sopirId: s ? s.id : null, sopirNama: s ? s.nama : null,
        sopirStatus: d.layanan === "Dengan supir" ? "Belum ditanya" : "-",
        berkasStatus: "Belum diperiksa", simSetuju: false, mouSetuju: false,
        total, dibayar: 0, status: "Menunggu", sumber: d.sumber, catatan: d.catatan || "",
        requestId: d.requestId || null,
        riwayat: [{ waktu: new Date().toISOString(), teks: `Booking dibuat oleh ${user.nama} (${d.sumber}).`, oleh: user.nama }]
    });
    tulis(K.booking, daftar);
    return id;
}

function validasiBooking(d, abaikan) {
    if (d.selesai < d.mulai) return "Tanggal selesai tidak boleh sebelum tanggal mulai.";
    if (d.mulai < hariIni()) return "Tanggal mulai tidak boleh sebelum hari ini.";
    const a = cariArmada(d.armadaId);
    if (!a) return "Pilih armada yang tersedia.";
    if (!armadaBebas(d.mulai, d.selesai, abaikan).some(x => x.id === a.id)) return `${a.nama} tidak tersedia pada tanggal tersebut.`;
    if (d.layanan === "Dengan supir" && d.sopirId && !sopirBebas(d.mulai, d.selesai, abaikan).some(s => s.id === d.sopirId)) {
        return "Sopir yang dipilih sudah terjadwal pada tanggal tersebut.";
    }
    return "";
}

AD.form.manual = async function (f) {

    const v = n => f.elements[n] ? f.elements[n].value.trim() : "";
    const d = {
        pelanggan: v("pelanggan"), kontak: v("kontak"), mulai: v("mulai"), selesai: v("selesai"),
        layanan: v("layanan"), sumber: v("sumber"), armadaId: v("armadaId"), sopirId: v("sopirId"), catatan: v("catatan")
    };

    const salah = validasiBooking(d);
    if (salah) return AD.segarkan(salah);

    const berkas = [];
    try {
        const ktp = f.elements.ktp && f.elements.ktp.files && f.elements.ktp.files[0];
        const sim = f.elements.sim && f.elements.sim.files && f.elements.sim.files[0];
        if (ktp) berkas.push({ jenis: "KTP", nama: ktp.name, data: await kompres(ktp) });
        if (sim) berkas.push({ jenis: "SIM A", nama: sim.name, data: await kompres(sim) });
    } catch (e) {
        return AD.segarkan("Foto tidak bisa dibaca. Gunakan file JPG atau PNG.");
    }

    const id = buatBooking(d);
    if (berkas.length) {
        const semua = baca(K.berkas, {});
        semua[id] = berkas;
        try { tulis(K.berkas, semua); } catch (e) { /* penyimpanan penuh: booking tetap tersimpan */ }
    }

    AD.tabBooking = "Perlu tindakan";
    window.bukaHalaman("Booking");
    AD.pesan = "";
    document.getElementById("adPesan").textContent = `Booking ${id} dibuat dan masuk ke daftar Perlu tindakan.`;
};

AD.aksi.prosesRequest = function (el) {
    const semua = baca(K.request, []);
    const r = semua.find(x => x.id === el.dataset.id);
    if (!r || r.status !== "Dikirim") return AD.segarkan("Request sudah diproses.");

    const d = { pelanggan: r.pelanggan, kontak: r.kontak, mulai: r.mulai, selesai: r.selesai, layanan: r.layanan,
        armadaId: r.armadaId, sopirId: "", sumber: "Request Owner", catatan: r.catatan, requestId: r.id };
    const salah = validasiBooking(d);
    if (salah) return AD.segarkan(salah + " Tolak request ini atau hubungi Owner untuk mengganti unit.");

    const id = buatBooking(d);
    r.status = "Diproses"; r.bookingId = id; r.diprosesAt = new Date().toISOString();
    tulis(K.request, semua);
    kirim(["owner"], "Request Booking Diproses: " + r.pelanggan, `Dibuat sebagai booking ${id} dan sedang dalam pemeriksaan.`, "Informasi");

    AD.tabBooking = "Perlu tindakan";
    window.bukaHalaman("Booking");
    document.getElementById("adPesan").textContent = `Request diproses menjadi booking ${id}.`;
};

AD.aksi.tolakRequest = function (el) {
    const alasan = prompt("Alasan menolak request (dikirim ke Owner):");
    if (alasan === null) return;
    const semua = baca(K.request, []);
    const r = semua.find(x => x.id === el.dataset.id);
    if (!r || r.status !== "Dikirim") return AD.segarkan("Request sudah diproses.");
    r.status = "Ditolak"; r.alasan = alasan.trim();
    tulis(K.request, semua);
    kirim(["owner"], "Request Booking Ditolak: " + r.pelanggan, alasan.trim() || "Tidak ada alasan tertulis.", "Informasi");
    AD.segarkan("Request ditolak dan Owner diberi tahu.");
};

/* =====================================================
   7. PANTAU PELUNASAN
===================================================== */

AD.halaman["Pantau pelunasan"] = function () {

    const sekarang = hariIni();
    const semua = bookingList().filter(b => b.status === "Disetujui");
    const belum = semua.filter(b => sisaBayar(b) > 0 && b.selesai >= tambahHari(-30)).sort((a, b) => a.mulai.localeCompare(b.mulai));
    const lunas = semua.filter(b => sisaBayar(b) === 0).sort((a, b) => b.mulai.localeCompare(a.mulai)).slice(0, 30);
    const f = AD.filterBayar;
    const daftar = f === "Lunas" ? lunas : f === "Semua" ? belum.concat(lunas) : belum;
    const terlambat = belum.filter(b => batasBayar(b) < sekarang);
    const metode = master("Metode pembayaran");

    return `
        <section class="dashboard-panel">
            <h3>Pantau Pelunasan</h3>
            <div class="ow-stat-grid">
                <article class="it-ringkas"><small>Belum lunas</small><strong>${belum.length}</strong><small>${rupiah(belum.reduce((t, b) => t + sisaBayar(b), 0))}</small></article>
                <article class="it-ringkas"><small>Lewat batas bayar</small><strong>${terlambat.length}</strong><small>Perlu diingatkan</small></article>
                <article class="it-ringkas"><small>Lunas (30 terakhir)</small><strong>${lunas.length}</strong><small>Sudah dilaporkan ke Keuangan</small></article>
            </div>
            <div class="it-aksi" style="justify-content:space-between;align-items:center">
                <label class="it-form">Tampilkan
                    <select data-ubah="filterBayar">
                        ${["Belum lunas", "Lunas", "Semua"].map(s => `<option ${s === f ? "selected" : ""}>${s}</option>`).join("")}
                    </select>
                </label>
                <button type="button" class="it-kecil hijau" data-aksi="sinkronServerAdm">Sinkronkan Server</button>
            </div>
        </section>

        ${daftar.map(b => {
            const st = statusBayar(b);
            const telat = st !== "Lunas" && batasBayar(b) < sekarang;
            return `
            <article class="dashboard-panel ad-kartu">
                <div class="ad-kepala">
                    <div>
                        <h3>${esc(b.id)} · ${esc(b.pelanggan)}</h3>
                        <small>${esc(namaArmada(b.armadaId))} · ${esc(periode(b))}</small><br>
                        <small>Batas bayar ${tanggal(batasBayar(b))} · WA ${esc(b.kontak || "-")}</small>
                    </div>
                    <div class="ad-harga">${label(telat ? "Terlambat" : st)}<br>
                        <small>Total ${rupiah(b.total)}</small><br><small>Dibayar ${rupiah(b.dibayar)}</small><br>
                        <strong>Sisa ${rupiah(sisaBayar(b))}</strong></div>
                </div>
                ${st !== "Lunas" ? `
                <form data-form="bayar" data-id="${esc(b.id)}" class="it-baris-form">
                    <input type="number" name="jumlah" min="1" max="${sisaBayar(b)}" value="${sisaBayar(b)}" required>
                    <select name="metode">${metode.map(m => `<option>${esc(m)}</option>`).join("")}</select>
                    <input name="catatan" placeholder="Catatan (opsional)">
                    <button type="submit" class="it-tombol" style="margin-top:0">Catat pembayaran</button>
                    <button type="button" class="it-kecil" data-aksi="ingatkanBayar" data-id="${esc(b.id)}">Ingatkan via WA</button>
                </form>` : ""}
                ${b.pembayaran.length ? `
                <details><summary>Riwayat pembayaran (${b.pembayaran.length})</summary>
                    ${b.pembayaran.map(p => `<small>${waktu(p.waktu)} · ${rupiah(p.jumlah)} · ${esc(p.metode)}${p.catatan ? " · " + esc(p.catatan) : ""}</small><br>`).join("")}
                </details>` : ""}
            </article>`;
        }).join("") || `<section class="dashboard-panel"><p>Tidak ada data.</p></section>`}`;
};

AD.ubah.filterBayar = el => { AD.filterBayar = el.value; AD.segarkan(); };

AD.form.bayar = function (f) {

    const id = f.dataset.id;
    const jumlah = Number(f.elements.jumlah.value);
    const b0 = cariBooking(id);
    if (!b0) return AD.segarkan("Booking tidak ditemukan.");
    if (!(jumlah > 0) || jumlah > sisaBayar(b0)) return AD.segarkan(`Jumlah harus antara Rp1 dan sisa ${rupiah(sisaBayar(b0))}.`);

    const metodePilih = f.elements.metode.value;
    const catatanPilih = f.elements.catatan.value.trim();

    const b = ubahBooking(id, x => {
        x.dibayar += jumlah;
        x.pembayaran.push({ id: Date.now(), waktu: new Date().toISOString(), jumlah, metode: metodePilih, catatan: catatanPilih, oleh: user.nama });
        catatRiwayat(x, `Pembayaran ${rupiah(jumlah)} via ${metodePilih}.`);
        if (x.dibayar >= x.total && !x.lunasAt) x.lunasAt = new Date().toISOString();
    });

    // Catat ke modul Keuangan (uangMasuk, QRIS bila metode QRIS, dan bookingLunas bila lunas)
    const keu = baca(K.keuangan, {});
    keu.uangMasuk = keu.uangMasuk || [];
    keu.qris = keu.qris || [];
    keu.jurnal = keu.jurnal || [];
    keu.bookingLunas = keu.bookingLunas || [];

    const umId = "UM-" + b.id + "-" + Date.now().toString(36).slice(-4);
    const lunasSekarang = b.dibayar >= b.total;
    keu.uangMasuk.unshift({
        id: umId,
        tanggal: hariIni(),
        kategori: lunasSekarang ? "Pelunasan booking" : "DP booking",
        keterangan: `Pembayaran ${b.id} (${b.pelanggan})${catatanPilih ? " - " + catatanPilih : ""}`,
        metode: metodePilih,
        jumlah,
        bookingId: b.id
    });

    const akunKas = String(metodePilih).toLowerCase().includes("tunai") ? "Kas" : "Bank / QRIS";
    const noJ = "JU-" + String(Math.floor(keu.jurnal.length / 2) + 1).padStart(4, "0");
    keu.jurnal.unshift(
        { tanggal: hariIni(), nomor: noJ, akun: "Pendapatan Sewa Kendaraan", keterangan: `Pembayaran ${b.id} (${b.pelanggan})`, debit: 0, kredit: jumlah },
        { tanggal: hariIni(), nomor: noJ, akun: akunKas, keterangan: `Pembayaran ${b.id} (${b.pelanggan})`, debit: jumlah, kredit: 0 }
    );

    if (String(metodePilih).toLowerCase().includes("qris")) {
        keu.qris.unshift({
            id: "QR-" + b.id + "-" + Date.now().toString(36).slice(-4),
            booking: b.id,
            pelanggan: b.pelanggan,
            nominal: jumlah,
            diterima: 0,
            status: "Belum diperiksa",
            tanggal: hariIni()
        });
    }

    if (lunasSekarang) {
        if (!keu.bookingLunas.some(x => x.id === b.id)) {
            keu.bookingLunas.unshift({
                id: b.id, pelanggan: b.pelanggan, kendaraan: namaArmada(b.armadaId),
                total: b.total, tanggal: hariIni(), status: "Lunas"
            });
            kirim(["keuangan"], "Booking Lunas: " + b.id,
                `${b.pelanggan} · ${namaArmada(b.armadaId)} · ${rupiah(b.total)} sudah lunas.`, "Informasi");
        }
        tulis(K.keuangan, keu);
        return AD.segarkan(`Pembayaran dicatat. Booking ${b.id} LUNAS dan dilaporkan ke Staff Keuangan.`);
    }
    tulis(K.keuangan, keu);
    AD.segarkan(`Pembayaran ${rupiah(jumlah)} dicatat ke Booking & Keuangan. Sisa ${rupiah(sisaBayar(b))}.`);
};

AD.aksi.ingatkanBayar = function (el) {
    const b = cariBooking(el.dataset.id);
    if (!b) return;
    if (bukaChat(b.kontak, PESAN.bayar(b))) ubahBooking(b.id, x => catatRiwayat(x, "Chat WhatsApp: pengingat pembayaran."));
};

/* =====================================================
   8. MULAI
===================================================== */

seed();
window.bukaHalaman("Beranda");

})();