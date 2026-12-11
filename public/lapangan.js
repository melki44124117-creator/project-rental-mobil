/* =====================================================
   NUMPANG ID - MODUL STAFF LAPANGAN
   Halaman: Beranda, Jadwal, Cek keluar, Cek kembali,
   Pemeriksaan armada baru, Armada, Servis dan perawatan,
   Dokumen kendaraan, Laporan kerusakan, Tiket bantuan.

   Butuh dari modul.js: ROLE, user, escapeHTML,
   ambilNotifikasi, simpanNotifikasi, tampilkanNotifikasi
===================================================== */

(function () {

if (ROLE !== "lapangan") return;

const esc = escapeHTML;

const LP = window.LP = {
    halaman: {}, aksi: {}, form: {}, ubah: {},
    aktif: "Beranda", pesan: "",
    pilih: "",                 // jadwal yang dipilih dari halaman Jadwal
    filterArmada: "Semua",
    tabJadwal: "Hari ini"
};

/* =====================================================
   1. DATA DAN BANTUAN
===================================================== */

// Key ini sengaja dibuat umum agar modul Owner / Administrasi
// bisa membaca data yang sama.
const K = {
    armada: "numpangArmada",
    jadwal: "numpangJadwal",
    cek: "numpangCekKendaraan",
    servis: "numpangServis",
    dokumen: "numpangDokumen",
    rusak: "numpangKerusakan",
    periksa: "numpangPemeriksaan",
    tiket: "numpangTiketMasuk"
};

const baca = (key, awal) => {
    try {
        const v = JSON.parse(localStorage.getItem(key));
        return v === null || v === undefined ? awal : v;
    } catch (err) { return awal; }
};
const tulis = (key, nilai) => localStorage.setItem(key, JSON.stringify(nilai));

function hariIni() { return tambahHari(0); }

function tambahHari(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
}

// Selisih hari dari hari ini (negatif = sudah lewat)
const selisihHari = s =>
    Math.round((new Date(s + "T00:00:00") - new Date(hariIni() + "T00:00:00")) / 86400000);

const waktu = iso => iso ? new Date(iso).toLocaleString("id-ID") : "-";
const tanggal = s => s ? new Date(s + "T00:00:00").toLocaleDateString("id-ID") : "-";
const rupiah = n => "Rp" + Number(n || 0).toLocaleString("id-ID");
const angka = n => Number(n || 0).toLocaleString("id-ID");
const buatId = (awalan, daftar) => awalan + "-" + String(daftar.length + 1).padStart(3, "0") + "-" + Date.now().toString(36).slice(-3);

// Data contoh awal (hanya dibuat jika belum ada)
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

    if (localStorage.getItem(K.jadwal) === null) {
        tulis(K.jadwal, [
            { id: "J1", armadaId: "A1", pelanggan: "Budi Santoso", mulai: tambahHari(-1), selesai: tambahHari(2), lokasi: "Kantor pusat", status: "Berjalan", kmKeluar: 45100 },
            { id: "J2", armadaId: "A3", pelanggan: "Sari Wulandari", mulai: tambahHari(0), selesai: tambahHari(2), lokasi: "Bandara", status: "Terjadwal" },
            { id: "J3", armadaId: "A4", pelanggan: "PT Maju Jaya", mulai: tambahHari(0), selesai: tambahHari(1), lokasi: "Kantor pusat", status: "Terjadwal" },
            { id: "J4", armadaId: "A6", pelanggan: "Rombongan Wisata PKK", mulai: tambahHari(2), selesai: tambahHari(3), lokasi: "Stasiun", status: "Terjadwal" },
            { id: "J5", armadaId: "A2", pelanggan: "Andi Pratama", mulai: tambahHari(4), selesai: tambahHari(6), lokasi: "Kantor pusat", status: "Terjadwal" }
        ]);
    }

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

    [K.cek, K.rusak, K.periksa, K.tiket].forEach(k => {
        if (localStorage.getItem(k) === null) tulis(k, []);
    });
}

const armada = () => baca(K.armada, []);
const jadwal = () => baca(K.jadwal, []);
const cariArmada = id => armada().find(a => a.id === id);
const namaArmada = id => { const a = cariArmada(id); return a ? `${a.nama} (${a.plat})` : "-"; };

const KELAS_STATUS = {
    Tersedia: "aktif", Disewa: "sedang", Servis: "tinggi", Rusak: "kritis", Terjual: "rendah", Nonaktif: "rendah",
    Terjadwal: "sedang", Berjalan: "tinggi", Selesai: "aktif",
    Dijadwalkan: "sedang", Proses: "tinggi",
    Dilaporkan: "kritis", Ditangani: "tinggi",
    Terbuka: "sedang",
    Ringan: "rendah", Sedang: "sedang", Berat: "kritis",
    Layak: "aktif", "Tidak layak": "kritis"
};
const label = s => `<span class="it-label ${KELAS_STATUS[s] || "rendah"}">${esc(s)}</span>`;

const opsiArmada = (saring, pilih) => armada().filter(saring || (() => true)).map(a =>
    `<option value="${a.id}" ${a.id === pilih ? "selected" : ""}>${esc(a.nama)} - ${esc(a.plat)}</option>`).join("");

const opsiJenis = () => {
    const m = baca("numpangMaster", null);
    const daftar = (m && m["Kategori mobil"]) || ["City car", "MPV", "SUV", "Minibus"];
    return daftar.map(x => `<option>${esc(x)}</option>`).join("");
};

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
}

/* Status dokumen */
function statusDokumen(d) {
    const s = selisihHari(d.berlaku);
    if (s < 0) return { teks: "Kedaluwarsa", kelas: "kritis", sisa: s };
    if (s <= 30) return { teks: "Segera habis", kelas: "sedang", sisa: s };
    return { teks: "Aktif", kelas: "aktif", sisa: s };
}

const perluServis = a => a.km - (a.kmServis || 0) >= 10000;

/* =====================================================
   2. ROUTER DAN EVENT
===================================================== */

const bukaHalamanLama = window.bukaHalaman;

window.bukaHalaman = function (nama) {

    const fn = LP.halaman[nama];
    if (!fn) return bukaHalamanLama(nama);

    LP.aktif = nama;
    document.getElementById("judul").textContent = nama;
    document.getElementById("konten").innerHTML =
        `<p id="lpPesan" class="it-status"></p>` + fn();

    if (LP.pesan) {
        const p = document.getElementById("lpPesan");
        p.textContent = LP.pesan;
        p.scrollIntoView({ block: "nearest" });
        LP.pesan = "";
    }
    LP.pilih = "";

    document.querySelectorAll(".role-menu a").forEach(a => {
        a.classList.toggle("aktif", a.textContent.trim() === nama);
    });
};

LP.segarkan = function (pesan) {
    if (pesan) LP.pesan = pesan;
    window.bukaHalaman(LP.aktif);
};

const konten = document.getElementById("konten");

konten.addEventListener("click", ev => {
    const el = ev.target.closest("[data-aksi]");
    if (el && LP.aksi[el.dataset.aksi]) LP.aksi[el.dataset.aksi](el);
});
konten.addEventListener("submit", ev => {
    const f = ev.target.closest("form[data-form]");
    if (!f) return;
    ev.preventDefault();
    if (LP.form[f.dataset.form]) LP.form[f.dataset.form](f);
});
konten.addEventListener("change", ev => {
    const el = ev.target.closest("[data-ubah]");
    if (el && LP.ubah[el.dataset.ubah]) LP.ubah[el.dataset.ubah](el);
});

LP.aksi.buka = el => window.bukaHalaman(el.dataset.h);

// Pindah ke Cek keluar / Cek kembali dengan jadwal sudah terpilih
LP.aksi.mulaiCek = function (el) {
    const h = el.dataset.h;
    LP.aktif = h;
    LP.pilih = el.dataset.id;
    const pilih = LP.pilih;
    window.bukaHalaman(h);
    const sel = document.querySelector("select[name=jadwal]");
    if (sel) { sel.value = pilih; sel.dispatchEvent(new Event("change", { bubbles: true })); }
};

/* =====================================================
   3. BERANDA (RINGKASAN)
===================================================== */

function jadwalHariIni() {
    const h = hariIni();
    return jadwal().filter(j => j.mulai === h || j.selesai === h || j.status === "Berjalan");
}

LP.halaman["Beranda"] = function () {

    const ar = armada();
    const jd = jadwal();
    const rusak = baca(K.rusak, []).filter(r => r.status !== "Selesai");
    const dok = baca(K.dokumen, []).map(d => ({ d, s: statusDokumen(d) })).filter(x => x.s.sisa <= 30);
    const servisPerlu = ar.filter(perluServis);
    const hariIniList = jadwalHariIni();
    const menungguKeluar = jd.filter(j => j.status === "Terjadwal" && j.mulai <= hariIni()).length;
    const berjalan = jd.filter(j => j.status === "Berjalan").length;

    const sis = baca("numpangSistemIT", {});
    const maintenance = sis.konfig && sis.konfig.maintenance;

    const kartu = (j, n, k) => `
        <article class="dashboard-card"><small>${j}</small><strong>${n}</strong><small>${k}</small></article>`;

    const hitung = s => ar.filter(a => a.status === s).length;
    const bar = (nama, n, kelas) => `
        <div class="it-baris">
            <div class="it-baris-atas"><span>${nama}</span><strong>${n} unit</strong></div>
            <div class="it-bar"><div class="it-bar-isi ${kelas}" style="width:${ar.length ? (n / ar.length) * 100 : 0}%"></div></div>
        </div>`;

    return `
        <h2>Selamat datang, ${esc(user.nama)}!</h2>
        <p>Ringkasan pekerjaan lapangan hari ini, ${tanggal(hariIni())}.</p>

        ${maintenance ? `<div class="lp-peringatan merah">⚠️ ${esc(sis.konfig.pesanMaintenance)}</div>` : ""}

        <div class="dashboard-cards">
            ${kartu("Jadwal hari ini", hariIniList.length, "Berangkat, kembali, atau berjalan")}
            ${kartu("Menunggu cek keluar", menungguKeluar, "Sudah waktunya diambil")}
            ${kartu("Menunggu cek kembali", berjalan, "Unit sedang disewa")}
            ${kartu("Kerusakan terbuka", rusak.length, "Belum selesai ditangani")}
        </div>

        <section class="dashboard-panel">
            <h3>Perlu Perhatian</h3>
            ${dok.map(x => `<div class="lp-peringatan ${x.s.kelas === "kritis" ? "merah" : "kuning"}">
                📄 ${esc(x.d.jenis)} ${esc(namaArmada(x.d.armadaId))}:
                ${x.s.sisa < 0 ? "kedaluwarsa " + Math.abs(x.s.sisa) + " hari lalu" : "habis dalam " + x.s.sisa + " hari"}
            </div>`).join("")}
            ${servisPerlu.map(a => `<div class="lp-peringatan kuning">🔧 ${esc(a.nama)} (${esc(a.plat)}) sudah ${angka(a.km - a.kmServis)} km sejak servis terakhir</div>`).join("")}
            ${!dok.length && !servisPerlu.length ? "<p>Tidak ada peringatan. Semua aman.</p>" : ""}
        </section>

        <section class="dashboard-panel">
            <h3>Status Armada (${ar.length} unit)</h3>
            ${bar("Tersedia", hitung("Tersedia"), "normal")}
            ${bar("Disewa", hitung("Disewa"), "terganggu")}
            ${bar("Servis", hitung("Servis"), "terganggu")}
            ${bar("Rusak", hitung("Rusak"), "gangguan")}
        </section>

        <section class="dashboard-panel">
            <h3>Jadwal Hari Ini</h3>
            ${hariIniList.map(j => `
                <div class="it-tiket-mini">
                    <div><strong>${esc(namaArmada(j.armadaId))}</strong><br><small>${esc(j.pelanggan)} · ${tanggal(j.mulai)} - ${tanggal(j.selesai)}</small></div>
                    ${label(j.status)}
                </div>`).join("") || "<p>Tidak ada jadwal hari ini.</p>"}
            <button type="button" class="it-link" data-aksi="buka" data-h="Jadwal">Lihat semua jadwal →</button>
        </section>
    `;
};

/* =====================================================
   4. JADWAL
===================================================== */

LP.halaman["Jadwal"] = function () {

    const h = hariIni();
    let daftar = jadwal();

    if (LP.tabJadwal === "Hari ini") daftar = jadwalHariIni();
    if (LP.tabJadwal === "Mendatang") daftar = daftar.filter(j => j.mulai > h);
    daftar = daftar.slice().sort((a, b) => a.mulai.localeCompare(b.mulai));

    const tab = nama => `<button type="button" class="it-tombol ${LP.tabJadwal === nama ? "" : "sekunder"}" data-aksi="tabJadwal" data-v="${nama}">${nama}</button>`;

    return `
        <section class="dashboard-panel">
            <h3>Jadwal Sewa</h3>
            <p>Jadwal dibuat oleh Staff Administrasi. Lapangan menyiapkan unit, cek keluar, dan cek kembali.</p>
            <div class="it-aksi">${tab("Hari ini")}${tab("Mendatang")}${tab("Semua")}</div>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Unit</th><th>Pelanggan</th><th>Mulai</th><th>Selesai</th><th>Lokasi</th><th>Status</th><th>Aksi</th></tr></thead>
                    <tbody>
                        ${daftar.map(j => `
                            <tr>
                                <td>${esc(namaArmada(j.armadaId))}</td>
                                <td>${esc(j.pelanggan)}</td>
                                <td>${tanggal(j.mulai)}</td>
                                <td>${tanggal(j.selesai)}</td>
                                <td>${esc(j.lokasi)}</td>
                                <td>${label(j.status)}</td>
                                <td>
                                    ${j.status === "Terjadwal" && j.mulai <= h ? `<button class="it-kecil hijau" data-aksi="mulaiCek" data-h="Cek keluar" data-id="${j.id}">Cek keluar</button>` : ""}
                                    ${j.status === "Berjalan" ? `<button class="it-kecil" data-aksi="mulaiCek" data-h="Cek kembali" data-id="${j.id}">Cek kembali</button>` : ""}
                                </td>
                            </tr>`).join("") || '<tr><td colspan="7">Tidak ada jadwal.</td></tr>'}
                    </tbody>
                </table>
            </div>
        </section>`;
};

LP.aksi.tabJadwal = function (el) {
    LP.tabJadwal = el.dataset.v;
    LP.segarkan();
};

/* =====================================================
   5. CEK KELUAR DAN CEK KEMBALI
===================================================== */

const CHECKLIST = [
    ["bodi", "Bodi tanpa baret atau penyok baru"],
    ["ban", "Kondisi ban dan tekanan angin"],
    ["lampu", "Lampu dan sein berfungsi"],
    ["rem", "Rem dan kopling normal"],
    ["ac", "AC dingin"],
    ["interior", "Interior bersih"],
    ["stnk", "STNK dan dokumen ada"],
    ["perlengkapan", "Dongkrak, segitiga, P3K lengkap"]
];

const checklistHTML = (daftar) => `
    <div class="lp-cek-grid">
        ${(daftar || CHECKLIST).map(c => `
            <label class="it-cek"><input type="checkbox" name="c_${c[0]}" checked> ${c[1]}</label>`).join("")}
    </div>
    <small>Hilangkan centang pada bagian yang bermasalah.</small>`;

const bacaChecklist = (f, daftar) =>
    (daftar || CHECKLIST).map(c => ({ kode: c[0], teks: c[1], baik: f.elements["c_" + c[0]].checked }));

const opsiBBM = () => ["Penuh", "3/4", "1/2", "1/4", "Hampir kosong"].map(x => `<option>${x}</option>`).join("");

LP.halaman["Cek keluar"] = function () {

    const antri = jadwal().filter(j => j.status === "Terjadwal");
    const riwayat = baca(K.cek, []).filter(c => c.tipe === "keluar").slice(0, 8);

    return `
        <section class="dashboard-panel">
            <h3>Form Cek Keluar</h3>
            ${antri.length ? `
            <form data-form="cekKeluar" class="it-form">
                <label>Jadwal sewa
                    <select name="jadwal" data-ubah="isiKm" required>
                        ${antri.map(j => `<option value="${j.id}">${esc(namaArmada(j.armadaId))} - ${esc(j.pelanggan)} (${tanggal(j.mulai)})</option>`).join("")}
                    </select>
                </label>
                <label>Kilometer saat keluar <input type="number" name="km" min="0" required value="${antri[0] ? (cariArmada(antri[0].armadaId) || {}).km : ""}"></label>
                <label>Level BBM <select name="bbm">${opsiBBM()}</select></label>
                ${checklistHTML()}
                <label>Catatan kondisi <textarea name="catatan" placeholder="Contoh: baret kecil di bumper kiri belakang"></textarea></label>
                <button type="submit" class="it-tombol">Simpan Cek Keluar</button>
            </form>` : "<p>Tidak ada jadwal yang menunggu cek keluar.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Riwayat Cek Keluar</h3>
            ${riwayat.map(c => `
                <div class="it-tiket-mini">
                    <div><strong>${esc(namaArmada(c.armadaId))}</strong><br>
                    <small>${waktu(c.waktu)} · KM ${angka(c.km)} · BBM ${esc(c.bbm)} · ${esc(c.petugas)}</small></div>
                    ${c.masalah.length ? `<span class="it-label sedang">${c.masalah.length} catatan</span>` : label("Selesai")}
                </div>`).join("") || "<p>Belum ada riwayat.</p>"}
        </section>`;
};

// Isi otomatis KM saat jadwal diganti
LP.ubah.isiKm = function (el) {
    const j = jadwal().find(x => x.id === el.value);
    const a = j && cariArmada(j.armadaId);
    const km = el.form.elements.km;
    if (a && km) km.value = (j.status === "Berjalan" ? j.kmKeluar : a.km) ?? a.km;
};

LP.form.cekKeluar = function (f) {

    const daftarJ = jadwal();
    const j = daftarJ.find(x => x.id === f.elements.jadwal.value);
    const ar = armada();
    const a = j && ar.find(x => x.id === j.armadaId);
    if (!j || !a) return;

    const km = Number(f.elements.km.value);
    if (km < a.km) return LP.segarkan(`KM tidak boleh lebih kecil dari KM terakhir unit (${angka(a.km)}).`);
    if (a.status !== "Tersedia") return LP.segarkan(`Unit berstatus ${a.status}, belum bisa keluar.`);

    const cek = bacaChecklist(f);
    const masalah = cek.filter(c => !c.baik).map(c => c.teks);

    const rec = baca(K.cek, []);
    rec.unshift({
        id: buatId("CK", rec), tipe: "keluar", jadwalId: j.id, armadaId: a.id,
        waktu: new Date().toISOString(), km: km, bbm: f.elements.bbm.value,
        masalah: masalah, catatan: f.elements.catatan.value.trim(), petugas: user.nama
    });
    tulis(K.cek, rec);

    a.km = km; a.status = "Disewa";
    tulis(K.armada, ar);
    j.status = "Berjalan"; j.kmKeluar = km;
    tulis(K.jadwal, daftarJ);

    kirim(["administrasi"], `Unit Keluar: ${a.nama}`,
        `${a.nama} (${a.plat}) keluar untuk ${j.pelanggan}. KM ${angka(km)}, BBM ${f.elements.bbm.value}.` +
        (masalah.length ? ` Catatan kondisi: ${masalah.join("; ")}.` : ""), "Informasi");

    LP.segarkan("Cek keluar tersimpan dan Administrasi diberi tahu.");
};

LP.halaman["Cek kembali"] = function () {

    const berjalan = jadwal().filter(j => j.status === "Berjalan");
    const riwayat = baca(K.cek, []).filter(c => c.tipe === "kembali").slice(0, 8);
    const awal = berjalan[0];

    return `
        <section class="dashboard-panel">
            <h3>Form Cek Kembali</h3>
            ${berjalan.length ? `
            <form data-form="cekKembali" class="it-form">
                <label>Jadwal sewa
                    <select name="jadwal" data-ubah="isiKm" required>
                        ${berjalan.map(j => `<option value="${j.id}">${esc(namaArmada(j.armadaId))} - ${esc(j.pelanggan)} (sampai ${tanggal(j.selesai)})</option>`).join("")}
                    </select>
                </label>
                <label>Kilometer saat kembali <input type="number" name="km" min="0" required value="${awal ? awal.kmKeluar : ""}"></label>
                <label>Level BBM <select name="bbm">${opsiBBM()}</select></label>
                ${checklistHTML()}
                <label>Kondisi unit
                    <select name="kondisi"><option>Baik</option><option>Ada kerusakan baru</option></select>
                </label>
                <label>Tingkat kerusakan (jika ada)
                    <select name="tingkat"><option>Ringan</option><option selected>Sedang</option><option>Berat</option></select>
                </label>
                <label>Deskripsi kerusakan / catatan <textarea name="catatan"></textarea></label>
                <button type="submit" class="it-tombol">Simpan Cek Kembali</button>
            </form>` : "<p>Tidak ada unit yang sedang disewa.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Riwayat Cek Kembali</h3>
            ${riwayat.map(c => `
                <div class="it-tiket-mini">
                    <div><strong>${esc(namaArmada(c.armadaId))}</strong><br>
                    <small>${waktu(c.waktu)} · KM ${angka(c.km)} (${angka(c.jarak)} km) · BBM ${esc(c.bbm)}${c.terlambat ? " · Terlambat " + c.terlambat + " hari" : ""}</small></div>
                    ${c.kerusakan ? label("Dilaporkan") : label("Selesai")}
                </div>`).join("") || "<p>Belum ada riwayat.</p>"}
        </section>`;
};

LP.form.cekKembali = function (f) {

    const daftarJ = jadwal();
    const j = daftarJ.find(x => x.id === f.elements.jadwal.value);
    const ar = armada();
    const a = j && ar.find(x => x.id === j.armadaId);
    if (!j || !a) return;

    const km = Number(f.elements.km.value);
    if (km < (j.kmKeluar || 0)) return LP.segarkan(`KM kembali tidak boleh lebih kecil dari KM keluar (${angka(j.kmKeluar)}).`);

    const rusak = f.elements.kondisi.value !== "Baik";
    const catatan = f.elements.catatan.value.trim();
    if (rusak && !catatan) return LP.segarkan("Isi deskripsi kerusakan.");

    const masalah = bacaChecklist(f).filter(c => !c.baik).map(c => c.teks);
    const terlambat = Math.max(0, -selisihHari(j.selesai));
    const jarak = km - (j.kmKeluar || km);

    const rec = baca(K.cek, []);
    rec.unshift({
        id: buatId("CK", rec), tipe: "kembali", jadwalId: j.id, armadaId: a.id,
        waktu: new Date().toISOString(), km: km, jarak: jarak, bbm: f.elements.bbm.value,
        masalah: masalah, catatan: catatan, kerusakan: rusak, terlambat: terlambat, petugas: user.nama
    });
    tulis(K.cek, rec);

    a.km = km;
    a.status = rusak && f.elements.tingkat.value === "Berat" ? "Rusak" : "Tersedia";
    tulis(K.armada, ar);
    j.status = "Selesai"; j.kmKembali = km;
    tulis(K.jadwal, daftarJ);

    if (rusak) {
        const lap = baca(K.rusak, []);
        lap.unshift({
            id: buatId("KR", lap), armadaId: a.id, tingkat: f.elements.tingkat.value,
            deskripsi: catatan, status: "Dilaporkan", waktu: new Date().toISOString(),
            pelapor: user.nama, sumber: "Cek kembali"
        });
        tulis(K.rusak, lap);
        kirim(f.elements.tingkat.value === "Berat" ? ["administrasi", "owner"] : ["administrasi"],
            `Kerusakan Baru: ${a.nama}`,
            `${a.nama} (${a.plat}) kembali dengan kerusakan ${f.elements.tingkat.value.toLowerCase()}: ${catatan}`, "Laporan");
    }

    kirim(["administrasi"], `Unit Kembali: ${a.nama}`,
        `${a.nama} (${a.plat}) dari ${j.pelanggan} sudah kembali. KM ${angka(km)} (${angka(jarak)} km), BBM ${f.elements.bbm.value}.` +
        (masalah.length ? ` Catatan: ${masalah.join("; ")}.` : ""), "Informasi");

    if (terlambat > 0) {
        kirim(["administrasi", "keuangan"], `Keterlambatan: ${j.pelanggan}`,
            `${a.nama} (${a.plat}) terlambat ${terlambat} hari dari jadwal ${tanggal(j.selesai)}. Mohon cek denda keterlambatan.`, "Tugas");
    }

    LP.segarkan("Cek kembali tersimpan dan notifikasi terkirim." + (terlambat ? ` Terlambat ${terlambat} hari.` : ""));
};

/* =====================================================
   6. PEMERIKSAAN ARMADA BARU
===================================================== */

const CHECK_BARU = [
    ["mesin", "Mesin dan oli normal"],
    ["ban", "Ban dan velg baik"],
    ["rem", "Rem dan kopling normal"],
    ["lampu", "Lampu dan kelistrikan normal"],
    ["ac", "AC dingin"],
    ["interior", "Interior dan jok baik"],
    ["bodi", "Bodi dan cat baik"],
    ["perlengkapan", "Dongkrak, segitiga, P3K lengkap"]
];

LP.halaman["Pemeriksaan armada baru"] = function () {

    const riwayat = baca(K.periksa, []).slice(0, 8);

    return `
        <section class="dashboard-panel">
            <h3>Pemeriksaan Armada Baru</h3>
            <p>Jika hasil Layak, unit otomatis masuk daftar Armada dengan status Tersedia.</p>
            <form data-form="periksa" class="it-form">
                <div class="it-grid">
                    <label>Plat nomor <input name="plat" required placeholder="H 1111 XY"></label>
                    <label>Nama kendaraan <input name="nama" required placeholder="Toyota Innova"></label>
                    <label>Jenis <select name="jenis">${opsiJenis()}</select></label>
                    <label>Tahun <input type="number" name="tahun" min="1990" max="2100" required></label>
                    <label>Kilometer awal <input type="number" name="km" min="0" required></label>
                    <label>STNK berlaku sampai <input type="date" name="stnk"></label>
                    <label>Pajak berlaku sampai <input type="date" name="pajak"></label>
                    <label>Asuransi berlaku sampai <input type="date" name="asuransi"></label>
                    <label>Jenis polis asuransi
                        <select name="jenisPolis">
                            <option>All Risk</option>
                            <option>TLO</option>
                            <option>Kombinasi</option>
                            <option value="-">Belum ada asuransi</option>
                        </select>
                    </label>
                    <label>Nama perusahaan asuransi <input name="penanggung" placeholder="Contoh: Garda Oto / ACA"></label>
                    <label>Keterangan asuransi <input name="ketAsuransi" placeholder="Contoh: Cover banjir, bengkel rekanan"></label>
                </div>
                ${checklistHTML(CHECK_BARU)}
                <label>Catatan pemeriksaan <textarea name="catatan"></textarea></label>
                <label>Hasil pemeriksaan
                    <select name="hasil"><option>Layak</option><option>Tidak layak</option></select>
                </label>
                <button type="submit" class="it-tombol">Simpan Hasil Pemeriksaan</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Riwayat Pemeriksaan</h3>
            ${riwayat.map(p => `
                <div class="it-tiket-mini">
                    <div><strong>${esc(p.nama)} (${esc(p.plat)})</strong><br><small>${waktu(p.waktu)} · ${esc(p.petugas)}${p.masalah.length ? " · Catatan: " + esc(p.masalah.join("; ")) : ""}</small></div>
                    ${label(p.hasil)}
                </div>`).join("") || "<p>Belum ada pemeriksaan.</p>"}
        </section>`;
};

LP.form.periksa = function (f) {

    const v = n => f.elements[n].value.trim();
    const ar = armada();
    const plat = v("plat").toUpperCase();
    const hasil = v("hasil");

    if (hasil === "Layak" && ar.some(a => a.plat.replace(/\s/g, "") === plat.replace(/\s/g, ""))) {
        return LP.segarkan("Plat nomor sudah terdaftar di Armada.");
    }

    const masalah = bacaChecklist(f, CHECK_BARU).filter(c => !c.baik).map(c => c.teks);
    if (hasil === "Layak" && masalah.length) {
        return LP.segarkan("Ada bagian yang tidak baik. Ubah hasil menjadi Tidak layak, atau perbaiki lebih dulu.");
    }

    const rec = baca(K.periksa, []);
    rec.unshift({
        id: buatId("PR", rec), plat, nama: v("nama"), jenis: v("jenis"), tahun: Number(v("tahun")),
        km: Number(v("km")), hasil, masalah, catatan: v("catatan"),
        waktu: new Date().toISOString(), petugas: user.nama
    });
    tulis(K.periksa, rec);

    if (hasil === "Layak") {
        const id = "A" + Date.now().toString(36).toUpperCase();
        ar.push({ id, plat, nama: v("nama"), jenis: v("jenis"), tahun: Number(v("tahun")), km: Number(v("km")), kmServis: Number(v("km")), status: "Tersedia" });
        tulis(K.armada, ar);

        const dok = baca(K.dokumen, []);
        if (v("stnk")) dok.push({ id: buatId("D", dok), armadaId: id, jenis: "STNK", nomor: "-", berlaku: v("stnk"), penanggung: "Samsat", jenisPolis: "-", risikoSendiri: 0, premi: 0, keterangan: "STNK unit baru" });
        if (v("pajak")) dok.push({ id: buatId("D", dok) + "p", armadaId: id, jenis: "Pajak", nomor: "-", berlaku: v("pajak"), penanggung: "Samsat", jenisPolis: "-", risikoSendiri: 0, premi: 0, keterangan: "Pajak tahunan unit baru" });
        if (v("asuransi")) dok.push({
            id: buatId("D", dok) + "a", armadaId: id, jenis: "Asuransi", nomor: "-", berlaku: v("asuransi"),
            penanggung: v("penanggung") || "-", jenisPolis: v("jenisPolis") || "All Risk",
            risikoSendiri: 0, premi: 0, keterangan: v("ketAsuransi") || ""
        });
        tulis(K.dokumen, dok);

        kirim(["administrasi", "owner"], "Armada Baru Siap: " + v("nama"),
            `${v("nama")} (${plat}) lulus pemeriksaan dan sudah masuk daftar armada berstatus Tersedia.`, "Informasi");
        LP.segarkan("Armada lulus pemeriksaan dan ditambahkan ke daftar Armada.");
    } else {
        kirim(["administrasi"], "Armada Baru Tidak Layak: " + v("nama"),
            `${v("nama")} (${plat}) belum layak operasi. ${masalah.length ? "Masalah: " + masalah.join("; ") + "." : ""} ${v("catatan")}`, "Laporan");
        LP.segarkan("Hasil Tidak layak disimpan dan Administrasi diberi tahu.");
    }
};

/* =====================================================
   7. ARMADA
===================================================== */

function hargaSewaLP(a) {
    if (a && a.hargaHarian !== null && a.hargaHarian !== undefined && Number(a.hargaHarian) > 0) {
        return Number(a.hargaHarian);
    }
    const t = baca("numpangTarif", []);
    const c = t.find(x => String(x.jenis || "").toLowerCase().indexOf(String((a && a.jenis) || "").toLowerCase()) === 0);
    return c ? Number(c.harian) || 0 : (a && a.jenis === "Minibus" ? 700000 : 400000);
}

LP.halaman["Armada"] = function () {

    const semua = armada();
    const doks = baca(K.dokumen, []);
    const daftar = LP.filterArmada === "Semua" ? semua : semua.filter(a => a.status === LP.filterArmada);

    return `
        <section class="dashboard-panel">
            <h3>Daftar Armada (${semua.length} unit)</h3>
            <label class="it-form">Tampilkan status
                <select data-ubah="filterArmada">
                    ${["Semua", "Tersedia", "Disewa", "Servis", "Rusak", "Terjual"].map(s => `<option ${s === LP.filterArmada ? "selected" : ""}>${s}</option>`).join("")}
                </select>
            </label>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Plat</th><th>Kendaraan</th><th>Jenis &amp; Tarif</th><th>Tahun</th><th>KM</th><th>Asuransi</th><th>Status</th><th>Servis</th></tr></thead>
                    <tbody>
                        ${daftar.map(a => {
                            const asr = doks.find(d => d.armadaId === a.id && d.jenis === "Asuransi");
                            const asrTeks = asr ? `${asr.jenisPolis || "Asuransi"} (${asr.penanggung || "-"}) · s.d. ${tanggal(asr.berlaku)}${asr.keterangan ? " — " + asr.keterangan : ""}` : "Belum tercatat";
                            return `
                            <tr>
                                <td><strong>${esc(a.plat)}</strong></td>
                                <td>${esc(a.nama)}</td>
                                <td>${esc(a.jenis)}<br><small>${rupiah(hargaSewaLP(a))}/hr</small></td>
                                <td>${a.tahun}</td>
                                <td>${angka(a.km)}</td>
                                <td><small>${esc(asrTeks)}</small></td>
                                <td>${label(a.status)}</td>
                                <td>${a.status === "Terjual" ? "Nonaktif" : perluServis(a) ? '<span class="it-label sedang">Perlu servis</span>' : "Baik"}</td>
                            </tr>`;
                        }).join("") || '<tr><td colspan="8">Tidak ada unit.</td></tr>'}
                    </tbody>
                </table>
            </div>
            <p class="it-catatan">Unit baru ditambahkan lewat menu Pemeriksaan armada baru.</p>
        </section>`;
};

LP.ubah.filterArmada = function (el) {
    LP.filterArmada = el.value;
    LP.segarkan();
};

/* =====================================================
   8. SERVIS DAN PERAWATAN
===================================================== */

LP.halaman["Servis dan perawatan"] = function () {

    const daftar = baca(K.servis, []);

    return `
        <section class="dashboard-panel">
            <h3>Jadwalkan Servis</h3>
            <form data-form="servis" class="it-grid">
                <label>Unit <select name="armada">${opsiArmada(a => a.status !== "Disewa" && a.status !== "Terjual" && a.status !== "Nonaktif")}</select></label>
                <label>Jenis servis
                    <select name="jenis"><option>Servis berkala</option><option>Ganti oli</option><option>Ban</option><option>Rem</option><option>Aki</option><option>Lainnya</option></select>
                </label>
                <label>Tanggal <input type="date" name="tanggal" value="${hariIni()}" required></label>
                <label>Bengkel <input name="bengkel" required></label>
                <label>Estimasi biaya (Rp) <input type="number" name="estimasi" min="0" required></label>
                <button type="submit" class="it-tombol">Simpan Jadwal Servis</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Daftar Servis (${daftar.length})</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Unit</th><th>Jenis</th><th>Tanggal</th><th>Bengkel</th><th>Biaya</th><th>Status</th><th>Aksi</th></tr></thead>
                    <tbody>
                        ${daftar.map(s => `
                            <tr>
                                <td>${esc(namaArmada(s.armadaId))}</td>
                                <td>${esc(s.jenis)}</td>
                                <td>${tanggal(s.tanggal)}</td>
                                <td>${esc(s.bengkel)}</td>
                                <td>${rupiah(s.biayaAkhir ?? s.estimasi)}</td>
                                <td>${label(s.status)}</td>
                                <td class="it-aksi-sel">
                                    ${s.status === "Dijadwalkan" ? `<button class="it-kecil" data-aksi="mulaiServis" data-id="${s.id}">Mulai servis</button>` : ""}
                                    ${s.status === "Proses" ? `<button class="it-kecil hijau" data-aksi="selesaiServis" data-id="${s.id}">Selesai</button>` : ""}
                                </td>
                            </tr>`).join("") || '<tr><td colspan="7">Belum ada data servis.</td></tr>'}
                    </tbody>
                </table>
            </div>
        </section>`;
};

LP.form.servis = function (f) {
    const v = n => f.elements[n].value.trim();
    const daftar = baca(K.servis, []);
    daftar.unshift({
        id: buatId("S", daftar), armadaId: v("armada"), jenis: v("jenis"), tanggal: v("tanggal"),
        bengkel: v("bengkel"), estimasi: Number(v("estimasi")), status: "Dijadwalkan"
    });
    tulis(K.servis, daftar);
    LP.segarkan("Jadwal servis disimpan.");
};

LP.aksi.mulaiServis = function (el) {
    const daftar = baca(K.servis, []);
    const s = daftar.find(x => x.id === el.dataset.id);
    const ar = armada();
    const a = ar.find(x => x.id === s.armadaId);
    if (a.status === "Disewa") return LP.segarkan("Unit sedang disewa, belum bisa diservis.");

    s.status = "Proses";
    a.status = "Servis";
    tulis(K.servis, daftar);
    tulis(K.armada, ar);
    kirim(["administrasi"], "Unit Masuk Servis: " + a.nama,
        `${a.nama} (${a.plat}) masuk servis (${s.jenis}) di ${s.bengkel}. Jangan dijadwalkan sampai selesai.`, "Informasi");
    LP.segarkan("Servis dimulai, unit berstatus Servis.");
};

LP.aksi.selesaiServis = function (el) {
    const daftar = baca(K.servis, []);
    const s = daftar.find(x => x.id === el.dataset.id);
    const biaya = prompt("Biaya servis akhir (Rp):", s.estimasi);
    if (biaya === null) return;
    const nilai = Number(biaya);
    if (isNaN(nilai) || nilai < 0) return LP.segarkan("Biaya tidak valid.");

    const ar = armada();
    const a = ar.find(x => x.id === s.armadaId);
    s.status = "Selesai"; s.biayaAkhir = nilai; s.selesai = hariIni();
    a.kmServis = a.km;
    if (a.status === "Servis") a.status = "Tersedia";
    tulis(K.servis, daftar);
    tulis(K.armada, ar);

    kirim(["administrasi"], "Servis Selesai: " + a.nama, `${a.nama} (${a.plat}) selesai servis dan siap disewa kembali.`, "Informasi");
    kirim(["keuangan"], "Biaya Servis: " + a.nama, `Servis ${s.jenis} ${a.nama} (${a.plat}) di ${s.bengkel} sebesar ${rupiah(nilai)}. Mohon dicatat sebagai uang keluar.`, "Tugas");
    LP.segarkan("Servis selesai. Administrasi dan Keuangan diberi tahu.");
};

/* =====================================================
   9. DOKUMEN KENDARAAN
===================================================== */

LP.halaman["Dokumen kendaraan"] = function () {

    const daftar = baca(K.dokumen, []).map(d => ({ d, s: statusDokumen(d) }))
        .sort((a, b) => a.s.sisa - b.s.sisa);

    return `
        <section class="dashboard-panel">
            <h3>Tambah Dokumen &amp; Polis Asuransi</h3>
            <form data-form="dokumen" class="it-grid">
                <label>Unit <select name="armada">${opsiArmada(a => a.status !== "Terjual" && a.status !== "Nonaktif")}</select></label>
                <label>Jenis dokumen
                    <select name="jenis"><option>STNK</option><option>Pajak</option><option>KIR</option><option>Asuransi</option><option>Lainnya</option></select>
                </label>
                <label>Nomor dokumen / polis <input name="nomor" required></label>
                <label>Berlaku sampai <input type="date" name="berlaku" required></label>
                <label>Penanggung / Instansi (Asuransi / Samsat) <input name="penanggung" placeholder="Contoh: Garda Oto / Samsat"></label>
                <label>Jenis Polis (khusus Asuransi)
                    <select name="jenisPolis">
                        <option value="-">- (Bukan asuransi)</option>
                        <option>All Risk</option>
                        <option>TLO</option>
                        <option>Kombinasi</option>
                    </select>
                </label>
                <label>Biaya / Premi perpanjangan (Rp) <input type="number" name="premi" min="0" value="0"></label>
                <label>Risiko sendiri / Own Risk klaim (Rp) <input type="number" name="risikoSendiri" min="0" value="0"></label>
                <label style="grid-column:1 / -1">Keterangan mobil / cakupan polis <input name="keterangan" placeholder="Contoh: All Risk + perluasan banjir, bengkel rekanan resmi"></label>
                <button type="submit" class="it-tombol">Simpan Dokumen</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Daftar Dokumen &amp; Keterangan Asuransi (diurutkan dari yang paling mendesak)</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Unit</th><th>Dokumen &amp; Polis</th><th>Nomor / Penanggung</th><th>Premi &amp; Keterangan</th><th>Berlaku sampai</th><th>Sisa</th><th>Status</th><th>Aksi</th></tr></thead>
                    <tbody>
                        ${daftar.map(x => `
                            <tr>
                                <td>${esc(namaArmada(x.d.armadaId))}</td>
                                <td><strong>${esc(x.d.jenis)}</strong>${x.d.jenisPolis && x.d.jenisPolis !== "-" ? `<br><small>${esc(x.d.jenisPolis)}</small>` : ""}</td>
                                <td>${esc(x.d.nomor || "-")}${x.d.penanggung ? `<br><small>${esc(x.d.penanggung)}</small>` : ""}</td>
                                <td><small>${Number(x.d.premi || 0) ? "Biaya/Premi " + rupiah(x.d.premi) : ""}${Number(x.d.risikoSendiri || 0) ? " · OR " + rupiah(x.d.risikoSendiri) : ""}${x.d.keterangan ? (Number(x.d.premi || 0) || Number(x.d.risikoSendiri || 0) ? "<br>" : "") + esc(x.d.keterangan) : "-"}</small></td>
                                <td>${tanggal(x.d.berlaku)}</td>
                                <td>${x.s.sisa < 0 ? Math.abs(x.s.sisa) + " hari lewat" : x.s.sisa + " hari"}</td>
                                <td><span class="it-label ${x.s.kelas}">${x.s.teks}</span></td>
                                <td class="it-aksi-sel">
                                    <button class="it-kecil hijau" data-aksi="perpanjang" data-id="${x.d.id}">Perpanjang</button>
                                    <button class="it-kecil merah" data-aksi="hapusDokumen" data-id="${x.d.id}">Hapus</button>
                                </td>
                            </tr>`).join("") || '<tr><td colspan="8">Belum ada dokumen.</td></tr>'}
                    </tbody>
                </table>
            </div>
        </section>`;
};

LP.form.dokumen = function (f) {
    const v = n => f.elements[n].value.trim();
    const daftar = baca(K.dokumen, []);
    daftar.push({
        id: buatId("D", daftar),
        armadaId: v("armada"),
        jenis: v("jenis"),
        nomor: v("nomor"),
        berlaku: v("berlaku"),
        penanggung: v("penanggung"),
        jenisPolis: v("jenisPolis"),
        premi: Number(v("premi") || 0),
        risikoSendiri: Number(v("risikoSendiri") || 0),
        keterangan: v("keterangan")
    });
    tulis(K.dokumen, daftar);
    LP.segarkan("Dokumen dan keterangan asuransi disimpan.");
};

LP.aksi.perpanjang = function (el) {
    const daftar = baca(K.dokumen, []);
    const d = daftar.find(x => x.id === el.dataset.id);
    const baru = prompt("Berlaku sampai tanggal baru (format YYYY-MM-DD):", d.berlaku);
    if (!baru) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(baru) || isNaN(new Date(baru))) return LP.segarkan("Format tanggal salah. Gunakan YYYY-MM-DD.");
    if (baru <= d.berlaku) return LP.segarkan("Tanggal baru harus setelah tanggal berlaku saat ini.");

    const biayaStr = prompt("Estimasi / biaya perpanjangan (Rp, opsional untuk Keuangan):", d.premi || 0);
    if (biayaStr !== null && biayaStr !== "") d.premi = Math.max(0, Number(biayaStr) || 0);

    d.berlaku = baru;
    tulis(K.dokumen, daftar);
    kirim(["owner", "administrasi", "keuangan"], `${d.jenis} Diperpanjang: ${namaArmada(d.armadaId)}`,
        `${d.jenis} (${d.nomor || "-"}) diperpanjang sampai ${tanggal(baru)}${d.premi ? ` dengan biaya ${rupiah(d.premi)}` : ""}.`, "Informasi");
    LP.segarkan(`${d.jenis} diperpanjang sampai ${tanggal(baru)} dan Keuangan/Owner diberi tahu.`);
};

LP.aksi.hapusDokumen = function (el) {
    if (!confirm("Hapus dokumen ini?")) return;
    tulis(K.dokumen, baca(K.dokumen, []).filter(x => x.id !== el.dataset.id));
    LP.segarkan("Dokumen dihapus.");
};

// Pengingat otomatis (maksimal sekali sehari) ke Owner, Administrasi, dan Keuangan
function pengingatDokumen() {
    const key = "dokLP_" + hariIni();
    if (localStorage.getItem(key)) return;

    const perlu = baca(K.dokumen, []).map(d => ({ d, s: statusDokumen(d) })).filter(x => x.s.sisa <= 30);
    if (!perlu.length) return;

    const ringkas = perlu.map(x =>
        `${x.d.jenis} ${namaArmada(x.d.armadaId)} (${x.s.sisa < 0 ? "lewat " + Math.abs(x.s.sisa) + " hari" : x.s.sisa + " hari lagi"})`).join("; ");

    kirim(["owner", "administrasi", "keuangan"], "Dokumen Kendaraan Segera Habis",
        `${perlu.length} dokumen (Pajak/STNK/KIR/Asuransi) perlu diperpanjang: ${ringkas}.`, "Tugas");
    localStorage.setItem(key, "terkirim");
}

/* =====================================================
   10. LAPORAN KERUSAKAN
===================================================== */

LP.halaman["Laporan kerusakan"] = function () {

    const daftar = baca(K.rusak, []);

    return `
        <section class="dashboard-panel">
            <h3>Laporkan Kerusakan</h3>
            <form data-form="rusak" class="it-form">
                <label>Unit <select name="armada">${opsiArmada()}</select></label>
                <label>Tingkat kerusakan
                    <select name="tingkat"><option>Ringan</option><option selected>Sedang</option><option>Berat</option></select>
                </label>
                <label>Deskripsi <textarea name="deskripsi" required placeholder="Jelaskan bagian yang rusak dan penyebabnya"></textarea></label>
                <small>Tingkat Berat membuat unit berstatus Rusak dan Owner ikut diberi tahu.</small>
                <button type="submit" class="it-tombol">Kirim Laporan</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Daftar Laporan (${daftar.length})</h3>
            ${daftar.map(r => `
                <article class="it-tiket">
                    <div class="it-tiket-atas">
                        <strong>${esc(r.id)} · ${esc(namaArmada(r.armadaId))}</strong>
                        ${label(r.tingkat)}
                    </div>
                    <p>${esc(r.deskripsi)}</p>
                    <small>${waktu(r.waktu)} · ${esc(r.pelapor)}${r.sumber ? " · dari " + esc(r.sumber) : ""}</small>
                    <div class="it-aksi">
                        ${label(r.status)}
                        ${r.status === "Dilaporkan" ? `<button class="it-kecil" data-aksi="statusRusak" data-id="${r.id}" data-ke="Ditangani">Tandai ditangani</button>` : ""}
                        ${r.status !== "Selesai" ? `<button class="it-kecil hijau" data-aksi="statusRusak" data-id="${r.id}" data-ke="Selesai">Tandai selesai</button>` : ""}
                    </div>
                </article>`).join("") || "<p>Belum ada laporan kerusakan.</p>"}
        </section>`;
};

LP.form.rusak = function (f) {

    const a = cariArmada(f.elements.armada.value);
    const tingkat = f.elements.tingkat.value;
    const deskripsi = f.elements.deskripsi.value.trim();

    const daftar = baca(K.rusak, []);
    daftar.unshift({
        id: buatId("KR", daftar), armadaId: a.id, tingkat, deskripsi,
        status: "Dilaporkan", waktu: new Date().toISOString(), pelapor: user.nama
    });
    tulis(K.rusak, daftar);

    if (tingkat === "Berat" && a.status !== "Disewa") {
        const ar = armada();
        ar.find(x => x.id === a.id).status = "Rusak";
        tulis(K.armada, ar);
    }

    kirim(tingkat === "Berat" ? ["administrasi", "owner"] : ["administrasi"],
        `Laporan Kerusakan (${tingkat}): ${a.nama}`,
        `${a.nama} (${a.plat}): ${deskripsi}`, "Laporan");

    LP.segarkan("Laporan terkirim ke " + (tingkat === "Berat" ? "Administrasi dan Owner." : "Administrasi."));
};

LP.aksi.statusRusak = function (el) {
    const daftar = baca(K.rusak, []);
    const r = daftar.find(x => x.id === el.dataset.id);
    r.status = el.dataset.ke;
    tulis(K.rusak, daftar);

    if (r.status === "Selesai") {
        const masihBerat = daftar.some(x => x.armadaId === r.armadaId && x.id !== r.id && x.tingkat === "Berat" && x.status !== "Selesai");
        const ar = armada();
        const a = ar.find(x => x.id === r.armadaId);
        if (a && a.status === "Rusak" && !masihBerat) {
            a.status = "Tersedia";
            tulis(K.armada, ar);
            kirim(["administrasi"], "Unit Pulih: " + a.nama, `${a.nama} (${a.plat}) selesai diperbaiki dan siap disewa.`, "Informasi");
        }
    }
    LP.segarkan("Status laporan diperbarui.");
};

/* =====================================================
   11. TIKET BANTUAN / PELAPORAN (PILIH TUJUAN)
===================================================== */

const TUJUAN = {
    owner: "Owner",
    administrasi: "Staff Administrasi",
    keuangan: "Staff Keuangan",
    adminit: "Admin IT"
};

// Jenis laporan -> kategori notifikasi, tujuan bawaan, dan status awal
const JENIS_LAPORAN = {
    "Kendala sistem": { notif: "Kendala Sistem", tujuan: Object.keys(TUJUAN), status: "Terkirim" },
    "Laporan perubahan website sudah sesuai": { notif: "Laporan", tujuan: ["owner"], status: "Terkirim" },
    "Permintaan persetujuan": { notif: "Tugas", tujuan: ["owner"], status: "Menunggu persetujuan" },
    "Laporan umum / informasi": { notif: "Informasi", tujuan: ["administrasi"], status: "Terkirim" }
};

const KELAS_LAPORAN = { "Terkirim": "aktif", "Menunggu persetujuan": "sedang", "Disetujui": "aktif", "Ditolak": "kritis" };

// Mengatur centang tujuan (dipakai saat jenis laporan diganti)
function setTujuan(f, daftarRole) {
    f.querySelectorAll("input[name=tujuan]").forEach(cb => {
        cb.checked = daftarRole.includes(cb.value);
    });
    f.elements.tujuanSemua.checked =
        Object.keys(TUJUAN).every(r => daftarRole.includes(r));
}

LP.halaman["Tiket bantuan"] = function () {

    const daftar = baca(K.tiket, []).filter(t => t.dari === "lapangan");
    const sis = baca("numpangSistemIT", {});
    const maintenance = sis.konfig && sis.konfig.maintenance;

    const awal = JENIS_LAPORAN["Kendala sistem"];

    return `
        ${maintenance ? `<div class="lp-peringatan merah">⚠️ ${esc(sis.konfig.pesanMaintenance)}</div>` : ""}

        <section class="dashboard-panel">
            <h3>Buat Laporan</h3>
            <p>Pilih jenis laporan dan tujuannya. Notifikasi langsung masuk ke modul yang dipilih.</p>

            <form data-form="tiket" class="it-form">

                <label>Jenis laporan
                    <select name="kategori" data-ubah="jenisLaporan">
                        ${Object.keys(JENIS_LAPORAN).map(j => `<option>${j}</option>`).join("")}
                    </select>
                </label>

                <fieldset class="lp-tujuan">
                    <legend>Tujuan laporan</legend>
                    <label class="it-cek">
                        <input type="checkbox" name="tujuanSemua" data-ubah="tujuan" checked>
                        <strong>Semua modul</strong>
                    </label>
                    ${Object.entries(TUJUAN).map(([role, nama]) => `
                        <label class="it-cek">
                            <input type="checkbox" name="tujuan" value="${role}" data-ubah="tujuan"
                                   ${awal.tujuan.includes(role) ? "checked" : ""}> ${nama}
                        </label>`).join("")}
                </fieldset>

                <label>Prioritas
                    <select name="prioritas">
                        <option>Normal</option><option>Penting</option><option>Mendesak</option>
                    </select>
                </label>

                <label>Judul
                    <input name="judul" required placeholder="Contoh: Form cek keluar tidak bisa disimpan">
                </label>

                <label>Isi laporan
                    <textarea name="deskripsi" required placeholder="Jelaskan kendala, perubahan, atau hal yang perlu disetujui..."></textarea>
                </label>

                <button type="submit" class="it-tombol">Kirim Laporan</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Laporan Saya (${daftar.length})</h3>
            ${daftar.map(t => `
                <article class="it-tiket">
                    <div class="it-tiket-atas">
                        <strong>${esc(t.id)} · ${esc(t.judul)}</strong>
                        <span class="it-label ${KELAS_LAPORAN[t.status] || "rendah"}">${esc(t.status)}</span>
                    </div>
                    <p>${esc(t.deskripsi)}</p>
                    <small>
                        ${esc(t.kategori)} · Prioritas ${esc(t.prioritas || "Normal")} · ${waktu(t.waktu)}<br>
                        Tujuan: ${(t.tujuan || ["adminit"]).map(r => esc(TUJUAN[r] || r)).join(", ")}
                    </small>
                </article>`).join("") || "<p>Belum ada laporan.</p>"}
        </section>`;
};

// Ganti jenis laporan -> tujuan bawaan ikut menyesuaikan (masih bisa diubah)
LP.ubah.jenisLaporan = function (el) {
    setTujuan(el.form, JENIS_LAPORAN[el.value].tujuan);
};

// Centang "Semua modul" <-> centang tiap tujuan
LP.ubah.tujuan = function (el) {
    const f = el.form;
    const kotak = [...f.querySelectorAll("input[name=tujuan]")];

    if (el.name === "tujuanSemua") {
        kotak.forEach(cb => { cb.checked = el.checked; });
    } else {
        f.elements.tujuanSemua.checked = kotak.every(cb => cb.checked);
    }
};

LP.form.tiket = function (f) {

    const v = n => f.elements[n].value.trim();
    const tujuan = [...f.querySelectorAll("input[name=tujuan]:checked")].map(cb => cb.value);

    // Peringatan tanpa merender ulang agar isian tidak hilang
    if (!tujuan.length) {
        const p = document.getElementById("lpPesan");
        p.textContent = "Pilih minimal satu tujuan laporan.";
        p.scrollIntoView({ block: "nearest" });
        return;
    }

    const jenis = JENIS_LAPORAN[v("kategori")];
    const prioritas = v("prioritas");

    const semua = baca(K.tiket, []);
    const t = {
        id: buatId("TM", semua), dari: "lapangan", pelapor: user.nama,
        judul: v("judul"), kategori: v("kategori"), deskripsi: v("deskripsi"),
        tujuan: tujuan, prioritas: prioritas,
        status: jenis.status, waktu: new Date().toISOString()
    };
    semua.unshift(t);
    tulis(K.tiket, semua);

    const awalan = prioritas === "Mendesak" ? "[MENDESAK] " : prioritas === "Penting" ? "[PENTING] " : "";

    kirim(tujuan, awalan + t.kategori + ": " + t.judul,
        `${t.deskripsi} (Prioritas ${prioritas})`, jenis.notif);

    const namaTujuan = tujuan.length === Object.keys(TUJUAN).length
        ? "semua modul"
        : tujuan.map(r => TUJUAN[r]).join(", ");

    LP.segarkan("Laporan terkirim ke " + namaTujuan + ".");
};

/* =====================================================
   12. MULAI
===================================================== */

seed();
pengingatDokumen();
window.bukaHalaman("Beranda");

const seenNotifLp = new Set();
const HALAMAN_SYNC_LP = new Set([
    "Beranda", "Jadwal", "Cek keluar", "Cek kembali",
    "Pemeriksaan armada baru", "Armada", "Servis dan perawatan",
    "Dokumen kendaraan", "Laporan kerusakan", "Tiket bantuan"
]);

function tanganiSyncLp() {
    if (!HALAMAN_SYNC_LP.has(LP.aktif)) return;
    const ae = document.activeElement;
    if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && document.getElementById("konten").contains(ae)) return;

    const notifs = typeof ambilNotifikasi === "function" ? ambilNotifikasi() : baca("numpangNotifikasi", []);
    const baru = notifs.find(n => n.penerima === "lapangan" && !n.dibaca && !seenNotifLp.has(n.id));
    let msg = "";
    if (baru) {
        seenNotifLp.add(baru.id);
        msg = `🔔 ${baru.judul}: ${baru.pesan}`;
    }
    LP.segarkan(msg);
}

window.addEventListener("numpang:synced", tanganiSyncLp);
window.addEventListener("storage", ev => {
    if (ev.key && ev.key.indexOf("numpang") === 0) tanganiSyncLp();
});

})();