/* =====================================================
   NUMPANG ID - MODUL OWNER: OPERASIONAL DAN PENGATURAN
   Halaman: Servis dan perawatan, Dokumen kendaraan,
   Log aktivitas, Data master, Tiket bantuan.
===================================================== */

(function () {

if (ROLE !== "owner" || !window.OW) return;

const {
    esc, baca, tulis, waktu, rupiah, angka, buatId, label, kirim, catat,
    K, armada, namaArmada, cariArmada, hariIni, tanggal, selisihHari
} = OW.u;

OW.filterDokumen = OW.filterDokumen || "Semua";
OW.filterLog = OW.filterLog || "Semua";

const TUJUAN = {
    adminit: "Admin IT", administrasi: "Staff Administrasi",
    lapangan: "Staff Lapangan", keuangan: "Staff Keuangan"
};

/* =====================================================
   1. SERVIS DAN PERAWATAN
===================================================== */

const perluServis = a => a.km - (a.kmServis || 0) >= 10000;

OW.halaman["Servis dan perawatan"] = function () {

    const servis = baca(K.servis, []).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
    const ar = armada();
    const bulanIni = hariIni().slice(0, 7);
    const biayaBulan = servis.filter(s => String(s.tanggal).slice(0, 7) === bulanIni)
        .reduce((t, s) => t + Number(s.estimasi || 0), 0);
    const proses = servis.filter(s => s.status === "Proses" || s.status === "Dijadwalkan").length;
    const butuh = ar.filter(perluServis);

    return `
        <section class="dashboard-panel">
            <h3>Servis dan Perawatan</h3>
            <div class="ow-stat-grid">
                <article class="it-ringkas"><small>Sedang diservis / dijadwalkan</small><strong>${proses}</strong><small>Pekerjaan aktif</small></article>
                <article class="it-ringkas"><small>Biaya bulan ini</small><strong>${rupiah(biayaBulan)}</strong><small>Estimasi</small></article>
                <article class="it-ringkas"><small>Unit perlu servis</small><strong>${butuh.length}</strong><small>Selisih KM ≥ 10.000</small></article>
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Unit yang Perlu Servis</h3>
            ${butuh.map(a => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(a.nama)} (${esc(a.plat)})</strong><br>
                        <small>${angka(a.km)} km · servis terakhir ${angka(a.kmServis || 0)} km</small></span>
                    <button class="it-kecil" data-aksi="mintaServis" data-id="${esc(a.id)}">Minta Lapangan menjadwalkan</button>
                </div>`).join("") || "<p>Semua unit masih dalam batas servis.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Riwayat Servis</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>ID</th><th>Armada</th><th>Jenis</th><th>Tanggal</th><th>Bengkel</th><th>Estimasi</th><th>Status</th></tr></thead>
                    <tbody>
                        ${servis.map(s => `
                            <tr><td>${esc(s.id)}</td><td>${esc(namaArmada(s.armadaId))}</td><td>${esc(s.jenis)}</td>
                                <td>${tanggal(s.tanggal)}</td><td>${esc(s.bengkel || "-")}</td>
                                <td>${rupiah(s.estimasi)}</td><td>${label(s.status)}</td></tr>`).join("") ||
                            '<tr><td colspan="7">Belum ada riwayat servis.</td></tr>'}
                    </tbody>
                </table>
            </div>
            <p class="it-catatan">Pekerjaan servis dicatat dan diperbarui oleh Staff Lapangan.</p>
        </section>

        <section class="dashboard-panel">
            <h3>Minta Servis ke Staff Lapangan</h3>
            <form data-form="mintaServis" class="it-form">
                <div class="it-grid">
                    <label>Armada
                        <select name="armadaId">${ar.map(a => `<option value="${esc(a.id)}">${esc(a.nama)} - ${esc(a.plat)}</option>`).join("")}</select>
                    </label>
                    <label>Batas waktu <input type="date" name="batas" min="${hariIni()}"></label>
                </div>
                <label>Keluhan / catatan <textarea name="catatan" required placeholder="Contoh: AC kurang dingin, ganti oli"></textarea></label>
                <button type="submit" class="it-tombol">Kirim Permintaan</button>
            </form>
        </section>`;
};

function kirimMintaServis(id, catatan, batas) {
    const a = cariArmada(id);
    if (!a) return OW.segarkan("Armada tidak ditemukan.");
    kirim(["lapangan"], "Permintaan Servis: " + a.nama,
        `Owner meminta servis untuk ${a.nama} (${a.plat}).${catatan ? " Catatan: " + catatan + "." : ""}${batas ? " Batas waktu " + tanggal(batas) + "." : ""}`, "Tugas");
    OW.segarkan("Permintaan servis terkirim ke Staff Lapangan.");
}

OW.aksi.mintaServis = el => kirimMintaServis(el.dataset.id, "Servis berkala sudah melewati batas kilometer", "");
OW.form.mintaServis = f => kirimMintaServis(f.elements.armadaId.value, f.elements.catatan.value.trim(), f.elements.batas.value);

/* =====================================================
   2. DOKUMEN KENDARAAN
===================================================== */

function statusDokumen(d) {
    const s = selisihHari(hariIni(), d.berlaku);
    if (s < 0) return { teks: "Kedaluwarsa", sisa: s };
    if (s <= 30) return { teks: "Segera habis", sisa: s };
    return { teks: "Aktif", sisa: s };
}

OW.halaman["Dokumen kendaraan"] = function () {

    const semua = baca(K.dokumen, []).map(d => ({ ...d, st: statusDokumen(d) }))
        .sort((a, b) => a.berlaku.localeCompare(b.berlaku));
    const daftar = OW.filterDokumen === "Semua" ? semua : semua.filter(d => d.st.teks === OW.filterDokumen);
    const hitung = t => semua.filter(d => d.st.teks === t).length;
    const bermasalah = semua.filter(d => d.st.teks !== "Aktif");

    return `
        <section class="dashboard-panel">
            <h3>Dokumen Kendaraan (${semua.length})</h3>
            <div class="ow-stat-grid">
                <article class="it-ringkas"><small>Aktif</small><strong>${hitung("Aktif")}</strong></article>
                <article class="it-ringkas"><small>Segera habis (≤ 30 hari)</small><strong>${hitung("Segera habis")}</strong></article>
                <article class="it-ringkas"><small>Kedaluwarsa</small><strong>${hitung("Kedaluwarsa")}</strong></article>
            </div>
            <div class="it-aksi">
                <label class="it-form">Tampilkan
                    <select data-ubah="filterDokumen">
                        ${["Semua", "Aktif", "Segera habis", "Kedaluwarsa"].map(s => `<option ${s === OW.filterDokumen ? "selected" : ""}>${s}</option>`).join("")}
                    </select>
                </label>
                <button class="it-tombol" data-aksi="ingatkanDokumen" ${bermasalah.length ? "" : "disabled"}>Ingatkan Lapangan (${bermasalah.length})</button>
            </div>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Armada</th><th>Jenis &amp; Polis</th><th>Nomor / Penanggung</th><th>Premi &amp; Keterangan</th><th>Berlaku sampai</th><th>Sisa</th><th>Status</th></tr></thead>
                    <tbody>
                        ${daftar.map(d => `
                            <tr><td>${esc(namaArmada(d.armadaId))}</td>
                                <td><strong>${esc(d.jenis)}</strong>${d.jenisPolis && d.jenisPolis !== "-" ? `<br><small>${esc(d.jenisPolis)}</small>` : ""}</td>
                                <td>${esc(d.nomor || "-")}${d.penanggung ? `<br><small>${esc(d.penanggung)}</small>` : ""}</td>
                                <td><small>${Number(d.premi || 0) ? OW.u.rupiah(d.premi) : ""}${d.keterangan ? (Number(d.premi || 0) ? " · " : "") + esc(d.keterangan) : "-"}</small></td>
                                <td>${tanggal(d.berlaku)}</td>
                                <td>${d.st.sisa < 0 ? "Lewat " + Math.abs(d.st.sisa) + " hari" : d.st.sisa + " hari"}</td>
                                <td>${label(d.st.teks)}</td></tr>`).join("") ||
                            '<tr><td colspan="7">Tidak ada dokumen.</td></tr>'}
                    </tbody>
                </table>
            </div>
            <p class="it-catatan">Dokumen &amp; polis asuransi diperbarui oleh Staff Lapangan dan pembayarannya dicatat oleh Staff Keuangan. Owner memantau dan mengirim pengingat.</p>
        </section>`;
};

OW.ubah.filterDokumen = el => { OW.filterDokumen = el.value; OW.segarkan(); };

OW.aksi.ingatkanDokumen = function () {
    const bermasalah = baca(K.dokumen, []).filter(d => statusDokumen(d).teks !== "Aktif");
    if (!bermasalah.length) return OW.segarkan("Tidak ada dokumen yang perlu diingatkan.");
    const ringkas = bermasalah.map(d => `${d.jenis} ${namaArmada(d.armadaId)} (${statusDokumen(d).teks.toLowerCase()}, ${tanggal(d.berlaku)})`).join("; ");
    kirim(["lapangan", "keuangan"], `Pengingat Dokumen Kendaraan (${bermasalah.length})`,
        "Mohon segera proses perpanjangan & pembayaran: " + ringkas + ".", "Tugas");
    OW.segarkan("Pengingat terkirim ke Staff Lapangan dan Staff Keuangan.");
};

/* =====================================================
   3. LOG AKTIVITAS
===================================================== */

function kumpulLog() {
    const hasil = [];

    baca(K.log, []).forEach(l => hasil.push({ waktu: l.waktu, sumber: "Owner", teks: l.aksi }));

    const it = baca(K.sistemIT, {});
    (it.log || []).forEach(l => hasil.push({ waktu: l.waktu, sumber: "Admin IT", teks: l.aksi }));

    baca("numpangNotifikasi", []).forEach(n => hasil.push({
        waktu: n.waktu, sumber: "Notifikasi",
        teks: `${n.pengirim} → ${n.penerima}: ${n.judul}`
    }));

    return hasil.filter(x => x.waktu).sort((a, b) => new Date(b.waktu) - new Date(a.waktu));
}

OW.halaman["Log aktivitas"] = function () {

    const semua = kumpulLog();
    const daftar = OW.filterLog === "Semua" ? semua : semua.filter(x => x.sumber === OW.filterLog);

    return `
        <section class="dashboard-panel">
            <h3>Log Aktivitas (${daftar.length})</h3>
            <label class="it-form">Sumber
                <select data-ubah="filterLog">
                    ${["Semua", "Owner", "Admin IT", "Notifikasi"].map(s => `<option ${s === OW.filterLog ? "selected" : ""}>${s}</option>`).join("")}
                </select>
            </label>
            ${daftar.slice(0, 100).map(l => `
                <div class="it-log"><small>${waktu(l.waktu)} · ${esc(l.sumber)}</small><span>${esc(l.teks)}</span></div>`).join("") ||
                "<p>Belum ada aktivitas.</p>"}
            ${daftar.length > 100 ? '<p class="it-catatan">Menampilkan 100 aktivitas terbaru.</p>' : ""}
        </section>`;
};

OW.ubah.filterLog = el => { OW.filterLog = el.value; OW.segarkan(); };

/* =====================================================
   4. DATA MASTER
===================================================== */

const MASTER_AWAL = {
    "Kategori mobil": ["City car", "MPV", "SUV", "Minibus"],
    "Lokasi pengambilan": ["Kantor pusat", "Bandara", "Stasiun"],
    "Metode pembayaran": ["QRIS", "Transfer bank", "Tunai"],
    "Kategori pengeluaran": ["Servis", "BBM", "Gaji", "Operasional"]
};
const bacaMaster = () => baca(K.master, MASTER_AWAL);

OW.halaman["Data master"] = function () {

    const m = bacaMaster();
    const tarif = baca(K.tarif, [
        { jenis: "City car (Brio/Agya)", harian: 300000, supir: 200000, denda: 30000 },
        { jenis: "MPV (Avanza/Xenia)", harian: 400000, supir: 250000, denda: 40000 },
        { jenis: "SUV (Fortuner/Pajero)", harian: 900000, supir: 300000, denda: 90000 }
    ]);

    return `
        <section class="dashboard-panel">
            <h3>Data Master</h3>
            <p>Daftar pilihan yang dipakai di seluruh formulir. Perubahan langsung berlaku untuk semua modul.</p>
            ${Object.keys(m).map(kat => `
                <h4 class="it-sub">${esc(kat)}</h4>
                <div class="it-chips">
                    ${m[kat].map((x, i) => `
                        <span class="it-chip">${esc(x)}
                            <button title="Hapus" data-aksi="hapusMaster" data-kat="${esc(kat)}" data-i="${i}">&times;</button></span>`).join("") || "<small>Kosong</small>"}
                </div>
                <form data-form="tambahMaster" class="it-baris-form">
                    <input type="hidden" name="kat" value="${esc(kat)}">
                    <input name="nilai" required placeholder="Tambah ${esc(kat.toLowerCase())}">
                    <button type="submit" class="it-tombol" style="margin-top:0">Tambah</button>
                </form>`).join("")}
        </section>

        <section class="dashboard-panel">
            <h3>Tarif Sewa (hanya lihat)</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Jenis</th><th>Harian</th><th>Tambahan supir</th><th>Denda / hari</th></tr></thead>
                    <tbody>
                        ${tarif.map(t => `<tr><td>${esc(t.jenis)}</td><td>${rupiah(t.harian)}</td><td>${rupiah(t.supir)}</td><td>${rupiah(t.denda)}</td></tr>`).join("")}
                    </tbody>
                </table>
            </div>
            <p class="it-catatan">Tarif dasar kategori diubah oleh Admin IT. Harga khusus per unit mobil dapat diajukan Staff Administrasi untuk diverifikasi Owner di menu Armada / Persetujuan.</p>
        </section>`;
};

OW.form.tambahMaster = function (f) {
    const kat = f.elements.kat.value;
    const nilai = f.elements.nilai.value.trim();
    const m = bacaMaster();
    if (!m[kat]) return;
    if (m[kat].some(x => x.toLowerCase() === nilai.toLowerCase())) return OW.segarkan(`"${nilai}" sudah ada di ${kat}.`);
    m[kat].push(nilai);
    tulis(K.master, m);
    catat(`Data master ${kat}: menambah "${nilai}"`);
    OW.segarkan(`"${nilai}" ditambahkan ke ${kat}.`);
};

OW.aksi.hapusMaster = function (el) {
    const kat = el.dataset.kat;
    const m = bacaMaster();
    const nilai = m[kat] && m[kat][Number(el.dataset.i)];
    if (!nilai) return;
    if (m[kat].length <= 1) return OW.segarkan(`${kat} minimal harus punya satu pilihan.`);
    if (!confirm(`Hapus "${nilai}" dari ${kat}?`)) return;
    m[kat].splice(Number(el.dataset.i), 1);
    tulis(K.master, m);
    catat(`Data master ${kat}: menghapus "${nilai}"`);
    OW.segarkan(`"${nilai}" dihapus dari ${kat}.`);
};

/* =====================================================
   5. TIKET BANTUAN
===================================================== */

const JENIS_TIKET = {
    "Kendala sistem": { notif: "Kendala Sistem", tujuan: ["adminit"] },
    "Tugas / instruksi": { notif: "Tugas", tujuan: ["administrasi"] },
    "Informasi": { notif: "Informasi", tujuan: ["administrasi", "lapangan", "keuangan"] }
};

OW.halaman["Tiket bantuan"] = function () {

    const semua = baca(K.tiket, []);
    const masuk = semua.filter(t => (t.tujuan || []).includes("owner"));
    const keluar = semua.filter(t => t.dari === "owner");

    const baris = (t, dariSaya) => `
        <div class="it-tiket-mini">
            <div><strong>${esc(t.judul)}</strong> ${label(t.prioritas || "Biasa")}<br>
                <small>${dariSaya ? "Ke " + (t.tujuan || []).map(r => TUJUAN[r] || r).join(", ") : "Dari " + esc(t.pelapor || t.dari)} · ${esc(t.kategori)} · ${waktu(t.waktu)}</small><br>
                <small>${esc(t.deskripsi)}</small></div>
            <div class="it-aksi">${label(t.status)}
                ${!dariSaya && t.status === "Menunggu persetujuan" ? `
                    <button class="it-kecil hijau" data-aksi="putusTiket" data-id="${esc(t.id)}" data-hasil="Disetujui">Setujui</button>
                    <button class="it-kecil" style="background:#dc2626" data-aksi="putusTiket" data-id="${esc(t.id)}" data-hasil="Ditolak">Tolak</button>` : ""}</div>
        </div>`;

    return `
        <section class="dashboard-panel">
            <h3>Kirim Tiket / Laporan</h3>
            <form data-form="tiketOwner" class="it-form">
                <div class="it-grid">
                    <label>Jenis
                        <select name="kategori" data-ubah="jenisTiket">
                            ${Object.keys(JENIS_TIKET).map(j => `<option>${j}</option>`).join("")}
                        </select>
                    </label>
                    <label>Prioritas
                        <select name="prioritas"><option>Biasa</option><option>Penting</option><option>Mendesak</option></select>
                    </label>
                </div>
                <div>
                    <small>Tujuan</small>
                    <div class="it-aksi-sel">
                        ${Object.keys(TUJUAN).map(r => `
                            <label style="flex-direction:row;align-items:center;gap:6px">
                                <input type="checkbox" name="tujuan" value="${r}" ${JENIS_TIKET["Kendala sistem"].tujuan.includes(r) ? "checked" : ""}> ${TUJUAN[r]}
                            </label>`).join("")}
                    </div>
                </div>
                <label>Judul <input name="judul" required></label>
                <label>Deskripsi <textarea name="deskripsi" required></textarea></label>
                <button type="submit" class="it-tombol">Kirim</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Masuk ke Owner (${masuk.length})</h3>
            ${masuk.map(t => baris(t, false)).join("") || "<p>Belum ada tiket masuk.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Terkirim dari Owner (${keluar.length})</h3>
            ${keluar.map(t => baris(t, true)).join("") || "<p>Belum ada tiket terkirim.</p>"}
        </section>`;
};

OW.ubah.jenisTiket = function (el) {
    const tujuan = JENIS_TIKET[el.value].tujuan;
    el.closest("form").querySelectorAll("input[name=tujuan]").forEach(cb => { cb.checked = tujuan.includes(cb.value); });
};

OW.form.tiketOwner = function (f) {

    const v = n => f.elements[n].value.trim();
    const tujuan = [...f.querySelectorAll("input[name=tujuan]:checked")].map(c => c.value);

    if (!tujuan.length) {
        const p = document.getElementById("owPesan");
        p.textContent = "Pilih minimal satu tujuan.";
        p.scrollIntoView({ block: "nearest" });
        return;
    }

    const jenis = JENIS_TIKET[v("kategori")];
    const semua = baca(K.tiket, []);
    const t = {
        id: buatId("TM", semua), dari: "owner", pelapor: user.nama, judul: v("judul"),
        kategori: v("kategori"), deskripsi: v("deskripsi"), tujuan, prioritas: v("prioritas"),
        status: "Terkirim", waktu: new Date().toISOString()
    };
    semua.unshift(t);
    tulis(K.tiket, semua);

    const awalan = t.prioritas === "Mendesak" ? "[MENDESAK] " : t.prioritas === "Penting" ? "[PENTING] " : "";
    kirim(tujuan, awalan + t.kategori + ": " + t.judul, `${t.deskripsi} (Prioritas ${t.prioritas})`, jenis.notif);

    OW.segarkan("Tiket terkirim ke " + tujuan.map(r => TUJUAN[r]).join(", ") + ".");
};

if (["Servis dan perawatan", "Dokumen kendaraan", "Log aktivitas", "Data master", "Tiket bantuan"].includes(OW.aktif)) OW.segarkan();

})();