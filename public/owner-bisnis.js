/* =====================================================
   NUMPANG ID - MODUL OWNER: BISNIS DAN KEUANGAN
   Halaman: Tren bisnis, Payroll, Laporan, Ekspor CSV.
===================================================== */

(function () {

if (ROLE !== "owner" || !window.OW || !OW.u.chartBatang) return;

const {
    esc, baca, tulis, waktu, rupiah, angka, label, kirim, catat,
    K, armada, bookingList, bookingSah, namaArmada, daftarMou,
    hariIni, tambahHari, tanggal, durasi, hariTumpang, selisihHari,
    NAMA_BULAN
} = OW.u;

OW.periodeLaporan = OW.periodeLaporan || "bulan-ini";
OW.sepCSV = OW.sepCSV || ";";

const keuangan = () => baca(K.keuangan, {});
const juta = v => v >= 1000000 ? (v / 1000000).toFixed(1).replace(".", ",") + " jt" : v >= 1000 ? Math.round(v / 1000) + " rb" : String(v);
const persenUbah = (baru, lama) => lama ? Math.round((baru - lama) / lama * 100) : null;
const teksUbah = p => p === null ? "Belum ada pembanding" : (p >= 0 ? "Naik " : "Turun ") + Math.abs(p) + "% dari bulan lalu";

/* Pendapatan, jumlah booking, dan pengeluaran per bulan */
function dataBulanan() {
    const sah = bookingSah();
    const keu = keuangan();
    const keluar = keu.uangKeluar || [];
    const servis = baca(K.servis, []);

    return OW.u.duaBelasBulan().map(b => {
        const item = sah.filter(x => x.mulai.slice(0, 7) === b.key);
        const pengeluaran = keluar.length
            ? keluar.filter(x => String(x.tanggal || "").slice(0, 7) === b.key).reduce((t, x) => t + Number(x.jumlah || 0), 0)
            : servis.filter(x => String(x.tanggal || "").slice(0, 7) === b.key).reduce((t, x) => t + Number(x.estimasi || 0), 0);
        return { ...b, booking: item.length, pendapatan: item.reduce((t, x) => t + x.total, 0), pengeluaran };
    });
}

/* =====================================================
   1. TREN BISNIS
===================================================== */

OW.halaman["Tren bisnis"] = function () {

    const bln = dataBulanan();
    const ini = bln[11], lalu = bln[10];
    const sah = bookingSah();
    const total12 = bln.reduce((t, b) => t + b.pendapatan, 0);
    const booking12 = bln.reduce((t, b) => t + b.booking, 0);
    const piutang = bookingList().filter(b => b.status === "Disetujui" && b.mulai <= hariIni())
        .reduce((t, b) => t + Math.max(0, b.total - b.dibayar), 0);

    // Per jenis armada dan per pelanggan (12 bulan)
    const awal = bln[0].awal;
    const sah12 = sah.filter(b => b.mulai >= awal && b.mulai <= hariIni());
    const perJenis = {};
    sah12.forEach(b => {
        const a = armada().find(x => x.id === b.armadaId);
        const j = a ? a.jenis : "Lainnya";
        perJenis[j] = (perJenis[j] || 0) + b.total;
    });
    const perPelanggan = {};
    sah12.forEach(b => { perPelanggan[b.pelanggan] = (perPelanggan[b.pelanggan] || 0) + b.total; });

    const peringkatJenis = Object.entries(perJenis).map(([nama, nilai]) => ({ nama, nilai })).sort((a, b) => b.nilai - a.nilai);
    const topPelanggan = Object.entries(perPelanggan).map(([nama, nilai]) => ({ nama, nilai })).sort((a, b) => b.nilai - a.nilai).slice(0, 5);

    const kartu = [
        ["Pendapatan bulan ini", rupiah(ini.pendapatan), teksUbah(persenUbah(ini.pendapatan, lalu.pendapatan))],
        ["Booking bulan ini", angka(ini.booking), teksUbah(persenUbah(ini.booking, lalu.booking))],
        ["Pendapatan 12 bulan", rupiah(total12), `${angka(booking12)} booking`],
        ["Rata-rata nilai booking", rupiah(booking12 ? total12 / booking12 : 0), "Per booking disetujui"],
        ["Belum terbayar", rupiah(piutang), "Sisa pembayaran booking berjalan / selesai"]
    ];

    return `
        <section class="dashboard-panel">
            <h3>Tren Bisnis</h3>
            <div class="ow-stat-grid">
                ${kartu.map(k => `<article class="it-ringkas"><small>${esc(k[0])}</small><strong>${esc(k[1])}</strong><small>${esc(k[2])}</small></article>`).join("")}
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Pendapatan per bulan</h3>
            ${OW.u.chartBatang(bln.map(b => b.label), bln.map(b => b.pendapatan), { format: juta })}
        </section>

        <section class="dashboard-panel">
            <h3>Pendapatan dan pengeluaran</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Bulan</th><th>Booking</th><th>Pendapatan</th><th>Pengeluaran</th><th>Selisih</th></tr></thead>
                    <tbody>
                        ${bln.slice().reverse().map(b => `
                            <tr><td>${esc(b.nama)}</td><td>${b.booking}</td><td>${rupiah(b.pendapatan)}</td>
                                <td>${rupiah(b.pengeluaran)}</td>
                                <td style="color:${b.pendapatan - b.pengeluaran >= 0 ? "#16a34a" : "#dc2626"}">${rupiah(b.pendapatan - b.pengeluaran)}</td></tr>`).join("")}
                    </tbody>
                </table>
            </div>
            <p class="it-catatan">Pengeluaran diambil dari Uang keluar (Keuangan). Jika belum ada catatan, dipakai estimasi biaya servis.</p>
        </section>

        <div class="ow-dua">
            <section class="dashboard-panel">
                <h3>Pendapatan per jenis armada</h3>
                ${OW.u.barPeringkat(peringkatJenis, rupiah)}
            </section>
            <section class="dashboard-panel">
                <h3>Pelanggan terbesar (12 bulan)</h3>
                ${OW.u.barPeringkat(topPelanggan, rupiah)}
            </section>
        </div>`;
};

/* =====================================================
   2. PAYROLL
===================================================== */

OW.halaman["Payroll"] = function () {

    const daftar = keuangan().payroll || [];
    const hitung = s => daftar.filter(x => x.status === s).length;
    const total = s => daftar.filter(x => x.status === s).reduce((t, x) => t + Number(x.gaji || 0), 0);

    return `
        <section class="dashboard-panel">
            <h3>Payroll Karyawan</h3>
            <p>Pengajuan gaji dari Staff Keuangan. Pembayaran baru dilakukan setelah Anda menyetujui.</p>
            <div class="ow-stat-grid">
                <article class="it-ringkas"><small>Menunggu persetujuan</small><strong>${hitung("Menunggu persetujuan")}</strong><small>${rupiah(total("Menunggu persetujuan"))}</small></article>
                <article class="it-ringkas"><small>Disetujui</small><strong>${hitung("Disetujui")}</strong><small>${rupiah(total("Disetujui"))}</small></article>
                <article class="it-ringkas"><small>Sudah dibayar</small><strong>${hitung("Sudah dibayar")}</strong><small>${rupiah(total("Sudah dibayar"))}</small></article>
                <article class="it-ringkas"><small>Ditolak</small><strong>${hitung("Ditolak")}</strong><small>${rupiah(total("Ditolak"))}</small></article>
            </div>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>ID</th><th>Nama</th><th>Jabatan</th><th>Periode</th><th>Gaji</th><th>Status</th><th>Keputusan</th></tr></thead>
                    <tbody>
                        ${daftar.map(x => `
                            <tr>
                                <td>${esc(x.id || "-")}</td><td>${esc(x.nama || "-")}</td><td>${esc(x.jabatan || "-")}</td>
                                <td>${esc(x.periode || "-")}</td><td>${rupiah(x.gaji)}</td><td>${label(x.status || "-")}</td>
                                <td>${x.status === "Menunggu persetujuan" ? `
                                    <button class="it-kecil hijau" data-aksi="putusPayroll" data-id="${esc(x.id)}" data-hasil="Disetujui">Setujui</button>
                                    <button class="it-kecil" style="background:#dc2626" data-aksi="putusPayroll" data-id="${esc(x.id)}" data-hasil="Ditolak">Tolak</button>` : "-"}</td>
                            </tr>`).join("") || '<tr><td colspan="7">Belum ada pengajuan payroll dari Staff Keuangan.</td></tr>'}
                    </tbody>
                </table>
            </div>
        </section>`;
};

/* =====================================================
   3. LAPORAN
===================================================== */

function rentangLaporan() {
    const p = OW.periodeLaporan;
    const d = new Date();
    const y = d.getFullYear(), m = d.getMonth();
    const iso = OW.u.isoTgl;
    if (p === "bulan-lalu") return { nama: "Bulan lalu", awal: iso(new Date(y, m - 1, 1)), akhir: iso(new Date(y, m, 0)) };
    if (p === "3-bulan") return { nama: "3 bulan terakhir", awal: iso(new Date(y, m - 2, 1)), akhir: hariIni() };
    if (p === "12-bulan") return { nama: "12 bulan terakhir", awal: iso(new Date(y, m - 11, 1)), akhir: hariIni() };
    return { nama: "Bulan ini", awal: iso(new Date(y, m, 1)), akhir: hariIni() };
}

OW.halaman["Laporan"] = function () {

    const r = rentangLaporan();
    const semua = bookingList().filter(b => b.mulai >= r.awal && b.mulai <= r.akhir);
    const sah = semua.filter(b => b.status === "Disetujui");
    const pendapatan = sah.reduce((t, b) => t + b.total, 0);
    const dibayar = sah.reduce((t, b) => t + b.dibayar, 0);
    const hariPeriode = selisihHari(r.awal, r.akhir) + 1;
    const ar = armada();

    const hariTerpakai = bookingSah().reduce((t, b) => t + hariTumpang(b, r.awal, r.akhir), 0);
    const okupansi = ar.length ? Math.round(hariTerpakai / (hariPeriode * ar.length) * 100) : 0;

    const perArmada = ar.map(a => ({
        nama: `${a.nama} (${a.plat})`,
        nilai: sah.filter(b => b.armadaId === a.id).reduce((t, b) => t + b.total, 0),
        booking: sah.filter(b => b.armadaId === a.id).length
    })).sort((a, b) => b.nilai - a.nilai);

    const servis = baca(K.servis, []).filter(s => s.tanggal >= r.awal && s.tanggal <= r.akhir);
    const biayaServis = servis.reduce((t, s) => t + Number(s.estimasi || 0), 0);
    const dokumen = baca(K.dokumen, []);
    const kedaluwarsa = dokumen.filter(d => d.berlaku < hariIni()).length;
    const segera = dokumen.filter(d => d.berlaku >= hariIni() && selisihHari(hariIni(), d.berlaku) <= 30).length;
    const payroll = keuangan().payroll || [];
    const mingguan = baca("numpangNotifikasi", []).filter(n => n.penerima === "owner" && n.kategori === "Laporan Mingguan")
        .sort((a, b) => new Date(b.waktu) - new Date(a.waktu)).slice(0, 4);

    return `
        <section class="dashboard-panel">
            <h3>Laporan Bisnis · ${esc(r.nama)}</h3>
            <p>${tanggal(r.awal)} sampai ${tanggal(r.akhir)}</p>
            <div class="it-aksi">
                <label class="it-form">Periode
                    <select data-ubah="periodeLaporan">
                        ${[["bulan-ini", "Bulan ini"], ["bulan-lalu", "Bulan lalu"], ["3-bulan", "3 bulan terakhir"], ["12-bulan", "12 bulan terakhir"]]
                            .map(([k, t]) => `<option value="${k}" ${k === OW.periodeLaporan ? "selected" : ""}>${t}</option>`).join("")}
                    </select>
                </label>
                <button class="it-tombol" data-aksi="cetakLaporan">Cetak / Simpan PDF</button>
            </div>

            <div class="ow-stat-grid">
                <article class="it-ringkas"><small>Total booking masuk</small><strong>${semua.length}</strong><small>${sah.length} disetujui · ${semua.filter(b => b.status === "Menunggu").length} menunggu · ${semua.filter(b => b.status === "Ditolak").length} ditolak</small></article>
                <article class="it-ringkas"><small>Pendapatan</small><strong>${rupiah(pendapatan)}</strong><small>Sudah dibayar ${rupiah(dibayar)}</small></article>
                <article class="it-ringkas"><small>Sisa pembayaran</small><strong>${rupiah(pendapatan - dibayar)}</strong><small>Dari booking disetujui</small></article>
                <article class="it-ringkas"><small>Okupansi armada</small><strong>${okupansi}%</strong><small>${ar.length} unit</small></article>
                <article class="it-ringkas"><small>Biaya servis (estimasi)</small><strong>${rupiah(biayaServis)}</strong><small>${servis.length} pekerjaan</small></article>
                <article class="it-ringkas"><small>Dokumen kendaraan</small><strong>${kedaluwarsa} kedaluwarsa</strong><small>${segera} akan habis ≤ 30 hari</small></article>
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Pendapatan per armada</h3>
            ${OW.u.barPeringkat(perArmada, rupiah)}
        </section>

        <section class="dashboard-panel">
            <h3>Payroll</h3>
            <p>${payroll.filter(x => x.status === "Menunggu persetujuan").length} menunggu persetujuan ·
               ${payroll.filter(x => x.status === "Disetujui").length} disetujui ·
               ${payroll.filter(x => x.status === "Sudah dibayar").length} sudah dibayar</p>
        </section>

        <section class="dashboard-panel">
            <h3>Laporan Mingguan dari Sistem</h3>
            ${mingguan.map(n => `
                <div class="it-tiket-mini"><div><strong>${esc(n.judul)}</strong><br><small>${waktu(n.waktu)}</small><br><small>${esc(n.pesan).replace(/\s+/g, " ")}</small></div></div>`).join("") ||
                "<p>Laporan mingguan otomatis dibuat setiap hari Senin saat Owner membuka dashboard.</p>"}
        </section>`;
};

OW.ubah.periodeLaporan = el => { OW.periodeLaporan = el.value; OW.segarkan(); };
OW.aksi.cetakLaporan = () => { catat("Mencetak laporan bisnis"); window.print(); };

/* =====================================================
   4. EKSPOR CSV
===================================================== */

const DATASET = [
    ["booking", "Booking", "Seluruh data booking pelanggan", () => ({
        kolom: ["ID", "Pelanggan", "Kontak", "Armada", "Mulai", "Selesai", "Hari", "Layanan", "Total", "Dibayar", "Status", "Sumber"],
        baris: bookingList().map(b => [b.id, b.pelanggan, b.kontak, namaArmada(b.armadaId), b.mulai, b.selesai, durasi(b), b.layanan, b.total, b.dibayar, b.status, b.sumber])
    })],
    ["armada", "Armada", "Daftar unit dan statusnya", () => ({
        kolom: ["ID", "Plat", "Nama", "Jenis", "Tahun", "KM", "Pemilik", "Status"],
        baris: armada().map(a => [a.id, a.plat, a.nama, a.jenis, a.tahun, a.km, a.pemilik || "Numpang ID", a.status])
    })],
    ["pendapatan", "Pendapatan per bulan", "Ringkasan 12 bulan terakhir", () => ({
        kolom: ["Bulan", "Booking", "Pendapatan", "Pengeluaran", "Selisih"],
        baris: dataBulanan().map(b => [b.nama, b.booking, b.pendapatan, b.pengeluaran, b.pendapatan - b.pengeluaran])
    })],
    ["request", "Request booking", "Request Owner ke Administrasi", () => ({
        kolom: ["ID", "Pelanggan", "Kontak", "Armada", "Mulai", "Selesai", "Layanan", "Prioritas", "Status", "Waktu"],
        baris: baca(K.request, []).map(r => [r.id, r.pelanggan, r.kontak, namaArmada(r.armadaId), r.mulai, r.selesai, r.layanan, r.prioritas, r.status, r.waktu])
    })],
    ["servis", "Servis dan perawatan", "Riwayat servis armada", () => ({
        kolom: ["ID", "Armada", "Jenis", "Tanggal", "Bengkel", "Estimasi", "Status"],
        baris: baca(K.servis, []).map(s => [s.id, namaArmada(s.armadaId), s.jenis, s.tanggal, s.bengkel, s.estimasi, s.status])
    })],
    ["dokumen", "Dokumen kendaraan", "STNK, pajak, KIR, asuransi & keterangan polis", () => ({
        kolom: ["ID", "Armada", "Jenis", "Nomor", "Penanggung", "Jenis Polis", "Premi", "Risiko Sendiri", "Berlaku sampai", "Keterangan"],
        baris: baca(K.dokumen, []).map(d => [d.id, namaArmada(d.armadaId), d.jenis, d.nomor, d.penanggung || "-", d.jenisPolis || "-", d.premi || 0, d.risikoSendiri || 0, d.berlaku, d.keterangan || "-"])
    })],
    ["aset", "Aset & Penyusutan", "Harga perolehan, penyusutan unit produksi & siklus 5 tahun", () => ({
        kolom: ["Kode", "Kendaraan", "Plat", "Kepemilikan", "Tgl Perolehan", "Harga Perolehan", "Nilai Residu", "Akum. Penyusutan", "Nilai Buku", "Status Siklus", "Tgl Jual", "Harga Jual"],
        baris: (keuangan().aset || []).map(x => [x.kode, x.kendaraan, x.plat, x.kepemilikan, x.tanggalPerolehan || "-", x.harga || 0, x.nilaiResidu || 0, x.akumulasiPenyusutan || 0, Math.max(0, Number(x.harga || 0) - Number(x.akumulasiPenyusutan || 0)), x.statusAset || "Aktif", x.tanggalJual || "-", x.hargaJual || 0])
    })],
    ["mou", "MoU dan peraturan", "Isi pasal tiap MoU / peraturan", () => ({
        kolom: ["ID", "Jenis", "Judul", "Berlaku untuk", "Versi", "Status", "Pasal"],
        baris: daftarMou().map(m => [m.id, m.jenis, m.judul, m.untuk === "Semua" ? "Semua armada" : namaArmada(m.untuk), m.versi, m.status, m.pasal.join(" | ")])
    })],
    ["payroll", "Payroll", "Pengajuan gaji dari Keuangan", () => ({
        kolom: ["ID", "Nama", "Jabatan", "Periode", "Gaji", "Status"],
        baris: (keuangan().payroll || []).map(x => [x.id, x.nama, x.jabatan, x.periode, x.gaji, x.status])
    })],
    ["log", "Log aktivitas", "Catatan aktivitas Owner", () => ({
        kolom: ["Waktu", "Pelaku", "Aktivitas"],
        baris: baca(K.log, []).map(l => [l.waktu, l.pelaku, l.aksi])
    })]
];

function buatCSV(kolom, baris, sep) {
    const sel = v => {
        let t = v === null || v === undefined ? "" : String(v);
        // Cegah rumus tak sengaja saat dibuka di Excel
        if (/^[=+\-@]/.test(t) && isNaN(Number(t))) t = "'" + t;
        return /["\n\r]/.test(t) || t.indexOf(sep) >= 0 ? '"' + t.replace(/"/g, '""') + '"' : t;
    };
    return [kolom].concat(baris).map(r => r.map(sel).join(sep)).join("\r\n");
}

OW.halaman["Ekspor CSV"] = function () {
    return `
        <section class="dashboard-panel">
            <h3>Ekspor Data ke CSV</h3>
            <p>Pilih data yang ingin diunduh. File dapat dibuka di Excel atau Google Sheets.</p>
            <label class="it-form">Pemisah kolom
                <select data-ubah="sepCSV">
                    <option value=";" ${OW.sepCSV === ";" ? "selected" : ""}>Titik koma (cocok untuk Excel Indonesia)</option>
                    <option value="," ${OW.sepCSV === "," ? "selected" : ""}>Koma (cocok untuk Google Sheets)</option>
                </select>
            </label>
            ${DATASET.map(d => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(d[1])}</strong><br><small>${esc(d[2])}</small></span>
                    <button class="it-kecil" data-aksi="ekspor" data-set="${d[0]}">Unduh CSV</button>
                </div>`).join("")}
        </section>`;
};

OW.ubah.sepCSV = el => { OW.sepCSV = el.value; OW.segarkan(); };

OW.aksi.ekspor = function (el) {
    const d = DATASET.find(x => x[0] === el.dataset.set);
    if (!d) return;
    const { kolom, baris } = d[3]();
    const csv = "\uFEFF" + buatCSV(kolom, baris, OW.sepCSV);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `numpang-${d[0]}-${hariIni()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    catat(`Ekspor CSV: ${d[1]} (${baris.length} baris)`);
    OW.segarkan(`${d[1]} diunduh (${baris.length} baris).`);
};

if (["Tren bisnis", "Payroll", "Laporan", "Ekspor CSV"].includes(OW.aktif)) OW.segarkan();

})();