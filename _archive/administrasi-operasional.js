/* =====================================================
   NUMPANG ID - MODUL ADMINISTRASI (OPERASIONAL)
===================================================== */

(function () {

if (ROLE !== "administrasi" || !window.AD) return;

const {
    esc, baca, tulis, K, waktu, rupiah, angka, tanggal, hariIni, tambahHari, selisihHari, durasi,
    NAMA_HARI, label, kirim, buatId, armada, sopirList, cariArmada, cariSopir, namaArmada,
    bookingList, cariBooking, ubahBooking, catatRiwayat, armadaBebas, sopirBebas,
    sisaBayar, PESAN, bukaChat, periode, tumpang
} = AD.u;

AD.tabJadwal = "Agenda";
AD.offsetJadwal = 0;
AD.tabArmada = "Ketersediaan";
AD.cek = { mulai: hariIni(), selesai: tambahHari(2) };
AD.armadaPilih = "";

const aktifSaja = list => list.filter(b => b.status === "Disetujui" || b.status === "Menunggu");

/* =====================================================
   1. JADWAL
===================================================== */

AD.halaman["Jadwal"] = function () {

    const tab = AD.tabJadwal;
    const tombol = ["Agenda", "Armada", "Sopir"].map(t => `
        <button type="button" class="it-tombol ${t === tab ? "" : "sekunder"}" data-aksi="tabJadwal" data-tab="${t}">
            ${t === "Agenda" ? "Agenda" : "Jadwal " + t.toLowerCase()}</button>`).join("");

    return `
        <section class="dashboard-panel">
            <h3>Jadwal</h3>
            <div class="it-aksi">${tombol}</div>
        </section>
        ${tab === "Agenda" ? agenda() : matriks(tab)}`;
};

AD.aksi.tabJadwal = el => { AD.tabJadwal = el.dataset.tab; AD.segarkan(); };
AD.aksi.geserJadwal = el => {
    AD.offsetJadwal = el.dataset.n === "0" ? 0 : AD.offsetJadwal + Number(el.dataset.n);
    AD.segarkan();
};

function agenda() {

    const sah = bookingList().filter(b => b.status === "Disetujui");
    const jadwal = baca(K.jadwal, []);
    const hari = [];

    for (let i = 0; i < 7; i++) {
        const tgl = tambahHari(i);
        const item = [];
        sah.forEach(b => {
            if (b.mulai === tgl) item.push({ jenis: "Serah terima", b });
            if (b.selesai === tgl) item.push({ jenis: "Pengembalian", b });
        });
        hari.push({ tgl, item });
    }

    return `
        <section class="dashboard-panel">
            <h3>Agenda 7 Hari ke Depan</h3>
            ${hari.map(h => {
                const d = new Date(h.tgl + "T00:00:00");
                return `
                <h4 class="it-sub">${NAMA_HARI[d.getDay()]}, ${tanggal(h.tgl)}${h.tgl === hariIni() ? " (hari ini)" : ""}</h4>
                ${h.item.map(x => {
                    const j = jadwal.find(y => y.bookingId === x.b.id);
                    return `
                    <div class="it-tiket-mini">
                        <span><strong>${esc(x.jenis)}</strong> · ${esc(namaArmada(x.b.armadaId))}<br>
                            <small>${esc(x.b.pelanggan)} · ${esc(x.b.layanan)}${x.b.sopirNama ? " (" + esc(x.b.sopirNama) + ")" : ""}</small><br>
                            <small>${x.b.lokasi ? esc(x.b.lokasi) + " pukul " + esc(x.b.jam || "") : "Lokasi belum ditentukan"}</small></span>
                        <span class="it-aksi">${j ? label(j.status) : ""}
                            ${x.jenis === "Serah terima" ? `<button class="it-kecil" data-aksi="ingatkanJadwal" data-id="${esc(x.b.id)}">Ingatkan pelanggan (WA)</button>` : ""}</span>
                    </div>`;
                }).join("") || "<small>Tidak ada agenda.</small>"}`;
            }).join("")}
        </section>`;
}

AD.aksi.ingatkanJadwal = function (el) {
    const b = cariBooking(el.dataset.id);
    if (!b) return;
    if (bukaChat(b.kontak, PESAN.pengingat(b))) {
        ubahBooking(b.id, x => catatRiwayat(x, "Chat WhatsApp: pengingat jadwal serah terima."));
        AD.segarkan("Chat pengingat dibuka.");
    }
};

function matriks(tab) {

    const awal = tambahHari(AD.offsetJadwal);
    const hari = Array.from({ length: 14 }, (_, i) => tambahHari(i, awal));
    const baris = tab === "Armada" ? armada() : sopirList();
    const bookings = aktifSaja(bookingList());
    const kunci = tab === "Armada" ? "armadaId" : "sopirId";

    const sel = (r, tgl) => {
        const b = bookings.find(x => x[kunci] === r.id && x.mulai <= tgl && tgl <= x.selesai);
        if (b) return `<td class="${b.status === "Disetujui" ? "sibuk" : "tunggu"}" title="${esc(b.pelanggan)} (${esc(b.id)})">${b.status === "Disetujui" ? "&#9679;" : "&#9675;"}</td>`;
        if (tab === "Armada" && r.status === "Servis" && tgl <= tambahHari(3)) return `<td class="servis" title="Servis">S</td>`;
        return "<td></td>";
    };

    return `
        <section class="dashboard-panel">
            <h3>Jadwal ${tab === "Armada" ? "Armada" : "Sopir"} · ${tanggal(hari[0])} - ${tanggal(hari[13])}</h3>
            <div class="it-aksi">
                <button class="it-kecil" data-aksi="geserJadwal" data-n="-7">&lsaquo; 7 hari</button>
                <button class="it-kecil" data-aksi="geserJadwal" data-n="0">Hari ini</button>
                <button class="it-kecil" data-aksi="geserJadwal" data-n="7">7 hari &rsaquo;</button>
            </div>
            <div class="it-scroll">
                <table class="ow-matriks">
                    <thead><tr><th>${tab === "Armada" ? "Armada" : "Sopir"}</th>
                        ${hari.map(t => {
                            const d = new Date(t + "T00:00:00");
                            return `<th class="${d.getDay() === 0 || d.getDay() === 6 ? "akhirpekan" : ""}">${NAMA_HARI[d.getDay()].slice(0, 3)}<br>${d.getDate()}</th>`;
                        }).join("")}</tr></thead>
                    <tbody>
                        ${baris.map(r => `<tr><td><strong>${esc(r.nama)}</strong><br><small>${esc(r.plat || r.telepon || "")}</small></td>${hari.map(t => sel(r, t)).join("")}</tr>`).join("") ||
                            `<tr><td colspan="15">Belum ada data.</td></tr>`}
                    </tbody>
                </table>
            </div>
            <div class="ow-legenda">
                <span><i style="background:#fdba74"></i>Terpakai (disetujui)</span>
                <span><i style="background:#fef9c3"></i>Menunggu persetujuan</span>
                ${tab === "Armada" ? '<span><i style="background:#cbd5e1"></i>Servis</span>' : ""}
            </div>
        </section>`;
}

/* =====================================================
   2. KONTRAK DAN SURAT JALAN
===================================================== */

function mouUntuk(a) {
    const ids = (a && a.mouIds) || [];
    return baca(K.mou, []).filter(m => m.status === "Aktif" &&
        (m.untuk === "Semua" || (a && m.untuk === a.id) || ids.includes(m.id)));
}

AD.halaman["Kontrak dan surat jalan"] = function () {

    const daftar = bookingList()
        .filter(b => b.status === "Disetujui" && b.selesai >= tambahHari(-14))
        .sort((a, b) => a.mulai.localeCompare(b.mulai));

    return `
        <section class="dashboard-panel">
            <h3>Kontrak dan Surat Jalan</h3>
            <p>Dibuat dari data booking yang sudah disetujui. Isi pasal diambil dari MoU dan peraturan aktif milik Owner. Jendela cetak terbuka otomatis, lalu pilih Simpan sebagai PDF bila perlu.</p>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Booking</th><th>Pelanggan</th><th>Armada</th><th>Periode</th><th>Layanan</th><th>Dokumen</th></tr></thead>
                    <tbody>
                        ${daftar.map(b => `
                            <tr>
                                <td>${esc(b.id)}</td><td>${esc(b.pelanggan)}</td><td>${esc(namaArmada(b.armadaId))}</td>
                                <td>${esc(periode(b))}</td><td>${label(b.layanan)}</td>
                                <td>
                                    <button class="it-kecil" data-aksi="cetak" data-jenis="kontrak" data-id="${esc(b.id)}">Kontrak ${b.kontrakDicetak ? "&#10003;" : ""}</button>
                                    <button class="it-kecil" data-aksi="cetak" data-jenis="surat" data-id="${esc(b.id)}">Surat jalan ${b.suratDicetak ? "&#10003;" : ""}</button>
                                    <button class="it-kecil" data-aksi="kirimKontrak" data-id="${esc(b.id)}">Kirim WA</button>
                                </td>
                            </tr>`).join("") || '<tr><td colspan="6">Belum ada booking yang disetujui.</td></tr>'}
                    </tbody>
                </table>
            </div>
        </section>`;
};

function bungkus(judul, isi) {
    return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title>
<style>
body{font-family:Arial,Helvetica,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;color:#111;line-height:1.5;font-size:14px}
h1{text-align:center;font-size:18px;margin:0}.sub{text-align:center;margin:2px 0 18px;font-size:12px}
h2{font-size:14px;margin:18px 0 6px}table{width:100%;border-collapse:collapse}td{padding:4px 6px;vertical-align:top}
.kotak td{border:1px solid #888}ol{padding-left:20px}.ttd{display:flex;justify-content:space-between;margin-top:36px;text-align:center}
.ttd div{width:44%}.garis{border-top:1px solid #111;margin-top:64px;padding-top:4px}
button{margin-bottom:12px;padding:8px 14px}@media print{button{display:none}}
</style></head><body><button onclick="window.print()">Cetak / Simpan PDF</button>${isi}</body></html>`;
}

function htmlKontrak(b) {
    const a = cariArmada(b.armadaId) || {};
    const pasal = mouUntuk(a);
    const th = new Date().getFullYear();
    return bungkus("Kontrak " + b.id, `
        <h1>PERJANJIAN SEWA KENDARAAN</h1>
        <p class="sub">Nomor: KTR/${esc(b.id)}/${th}</p>
        <p>Pada ${tanggal(hariIni())}, kami yang bertanda tangan di bawah ini:</p>
        <table>
            <tr><td width="140">Pihak Pertama</td><td>: Numpang ID, diwakili ${esc(user.nama)}</td></tr>
            <tr><td>Pihak Kedua</td><td>: ${esc(b.pelanggan)} (WA ${esc(b.kontak || "-")})</td></tr>
            <tr><td>No. KTP</td><td>: ..............................................</td></tr>
        </table>
        <h2>Objek sewa</h2>
        <table class="kotak">
            <tr><td width="140">Kendaraan</td><td>${esc(a.nama || "-")} (${esc(a.plat || "-")})</td></tr>
            <tr><td>Periode</td><td>${esc(periode(b))}</td></tr>
            <tr><td>Layanan</td><td>${esc(b.layanan)}${b.sopirNama ? " · Supir: " + esc(b.sopirNama) : ""}</td></tr>
            <tr><td>Serah terima</td><td>${esc(b.lokasi || "-")} pukul ${esc(b.jam || "-")}</td></tr>
            <tr><td>Total biaya</td><td>${rupiah(b.total)} (dibayar ${rupiah(b.dibayar)}, sisa ${rupiah(sisaBayar(b))})</td></tr>
        </table>
        <h2>Ketentuan</h2>
        ${pasal.length ? pasal.map(m => `
            <p><strong>${esc(m.judul)}</strong> <small>(${esc(m.jenis)} v${m.versi})</small></p>
            <ol>${m.pasal.map(p => `<li>${esc(p)}</li>`).join("")}</ol>`).join("") : "<p>Mengikuti ketentuan umum Numpang ID.</p>"}
        <div class="ttd">
            <div>Pihak Pertama<div class="garis">${esc(user.nama)}</div></div>
            <div>Pihak Kedua<div class="garis">${esc(b.pelanggan)}</div></div>
        </div>`);
}

function htmlSurat(b) {
    const a = cariArmada(b.armadaId) || {};
    return bungkus("Surat jalan " + b.id, `
        <h1>SURAT JALAN KENDARAAN</h1>
        <p class="sub">Nomor: SJ/${esc(b.id)}/${new Date().getFullYear()}</p>
        <table class="kotak">
            <tr><td width="170">Kendaraan</td><td>${esc(a.nama || "-")}</td></tr>
            <tr><td>Plat nomor</td><td>${esc(a.plat || "-")}</td></tr>
            <tr><td>Penyewa</td><td>${esc(b.pelanggan)} (WA ${esc(b.kontak || "-")})</td></tr>
            <tr><td>Pengemudi</td><td>${b.layanan === "Dengan supir" ? esc(b.sopirNama || "-") : "Penyewa (lepas kunci)"}</td></tr>
            <tr><td>Periode sewa</td><td>${esc(periode(b))}</td></tr>
            <tr><td>Serah terima</td><td>${esc(b.lokasi || "-")} pukul ${esc(b.jam || "-")}</td></tr>
            <tr><td>Tujuan perjalanan</td><td>..............................................</td></tr>
            <tr><td>Kilometer keluar</td><td>.......................... km</td></tr>
            <tr><td>Bahan bakar keluar</td><td>.......................... / 8</td></tr>
        </table>
        <h2>Kondisi unit saat keluar</h2>
        <table class="kotak">
            <tr><td>Body / cat</td><td>&#9633; Baik &nbsp; &#9633; Ada lecet</td></tr>
            <tr><td>Ban dan velg</td><td>&#9633; Baik &nbsp; &#9633; Ada catatan</td></tr>
            <tr><td>Interior</td><td>&#9633; Bersih &nbsp; &#9633; Ada catatan</td></tr>
            <tr><td>Kelengkapan (STNK, ban serep, dongkrak)</td><td>&#9633; Lengkap &nbsp; &#9633; Kurang</td></tr>
            <tr><td>Catatan</td><td><br><br></td></tr>
        </table>
        <div class="ttd">
            <div>Petugas Numpang ID<div class="garis">&nbsp;</div></div>
            <div>Penerima / Penyewa<div class="garis">${esc(b.pelanggan)}</div></div>
        </div>`);
}

AD.aksi.cetak = function (el) {
    const b = cariBooking(el.dataset.id);
    if (!b) return AD.segarkan("Booking tidak ditemukan.");
    const kontrak = el.dataset.jenis === "kontrak";
    const w = window.open("", "_blank");
    if (!w) return AD.segarkan("Pop-up diblokir browser. Izinkan pop-up untuk halaman ini lalu coba lagi.");
    w.document.open();
    w.document.write(kontrak ? htmlKontrak(b) : htmlSurat(b));
    w.document.close();
    ubahBooking(b.id, x => {
        if (kontrak) x.kontrakDicetak = new Date().toISOString(); else x.suratDicetak = new Date().toISOString();
        catatRiwayat(x, kontrak ? "Kontrak sewa dicetak." : "Surat jalan dicetak.");
    });
    AD.segarkan((kontrak ? "Kontrak" : "Surat jalan") + " dibuka di tab baru.");
};

AD.aksi.kirimKontrak = function (el) {
    const b = cariBooking(el.dataset.id);
    if (!b) return;
    const a = cariArmada(b.armadaId) || {};
    const pasal = mouUntuk(a);
    const teks = `Halo kak ${b.pelanggan}, berikut ringkasan perjanjian sewa ${b.id}:\n` +
        `- Unit: ${namaArmada(b.armadaId)}\n- Periode: ${periode(b)}\n- Serah terima: ${b.lokasi || "-"} ${b.jam || ""}\n- Total: ${rupiah(b.total)}\n\n` +
        pasal.map(m => `*${m.judul}*\n` + m.pasal.map((p, i) => `${i + 1}. ${p}`).join("\n")).join("\n\n") +
        `\n\nDengan melanjutkan sewa, kakak dianggap menyetujui ketentuan di atas.\n\nTerima kasih,\nAdmin Numpang ID`;
    if (bukaChat(b.kontak, teks)) ubahBooking(b.id, x => catatRiwayat(x, "Ringkasan kontrak dikirim via WhatsApp."));
};

/* =====================================================
   3. PEMBATALAN DAN REFUND
===================================================== */

const ALASAN_BATAL = ["Pelanggan membatalkan", "Unit bermasalah / servis", "Sopir tidak tersedia", "Lainnya (pihak Numpang ID)"];

function persenRefund(b, internal) {
    if (internal) return 100;
    const h = selisihHari(hariIni(), b.mulai);
    return h >= 7 ? 100 : h >= 3 ? 50 : h >= 1 ? 25 : 0;
}

AD.halaman["Pembatalan dan refund"] = function () {

    const keu = baca(K.keuangan, {});
    const refund = keu.refund || [];
    const bisa = bookingList().filter(b => (b.status === "Menunggu" || b.status === "Disetujui") && b.selesai >= hariIni())
        .sort((a, b) => a.mulai.localeCompare(b.mulai)).slice(0, 25);
    const batal = bookingList().filter(b => b.status === "Dibatalkan").sort((a, b) => String(b.dibatalkanAt).localeCompare(String(a.dibatalkanAt))).slice(0, 15);

    return `
        <section class="dashboard-panel">
            <h3>Ketentuan Refund</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Waktu pembatalan</th><th>Refund dari yang dibayar</th></tr></thead>
                    <tbody>
                        <tr><td>7 hari atau lebih sebelum mulai</td><td>100%</td></tr>
                        <tr><td>3 sampai 6 hari sebelum mulai</td><td>50%</td></tr>
                        <tr><td>1 sampai 2 hari sebelum mulai</td><td>25%</td></tr>
                        <tr><td>Hari mulai atau sudah berjalan</td><td>0%</td></tr>
                        <tr><td>Dibatalkan oleh pihak Numpang ID</td><td>100%</td></tr>
                    </tbody>
                </table>
            </div>
            <p class="it-catatan">Jumlah refund bisa disesuaikan saat pembatalan. Pengajuan refund diteruskan ke Staff Keuangan.</p>
        </section>

        <section class="dashboard-panel">
            <h3>Batalkan Booking (${bisa.length})</h3>
            ${bisa.map(b => {
                const defaultJumlah = Math.round(b.dibayar * persenRefund(b, false) / 100);
                return `
                <div class="ad-kartu">
                    <div class="ad-kepala">
                        <div><strong>${esc(b.id)} · ${esc(b.pelanggan)}</strong> ${label(b.status)}<br>
                            <small>${esc(namaArmada(b.armadaId))} · ${esc(periode(b))}</small></div>
                        <div class="ad-harga"><small>Dibayar</small><br><strong>${rupiah(b.dibayar)}</strong></div>
                    </div>
                    <form data-form="batalkan" data-id="${esc(b.id)}" class="it-baris-form"
                          data-pelanggan="${Math.round(b.dibayar * persenRefund(b, false) / 100)}" data-internal="${b.dibayar}">
                        <select name="alasan" data-ubah="alasanBatal">${ALASAN_BATAL.map(a => `<option>${esc(a)}</option>`).join("")}</select>
                        <input type="number" name="jumlah" min="0" max="${b.dibayar}" value="${defaultJumlah}" title="Jumlah refund">
                        <input name="catatan" placeholder="Keterangan (opsional)">
                        <button type="submit" class="it-tombol" style="margin-top:0;background:#dc2626">Batalkan</button>
                    </form>
                </div>`;
            }).join("") || "<p>Tidak ada booking aktif.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Riwayat Pembatalan</h3>
            ${batal.map(b => {
                const r = refund.find(x => x.booking === b.id);
                return `
                <div class="it-tiket-mini">
                    <span><strong>${esc(b.id)} · ${esc(b.pelanggan)}</strong><br>
                        <small>${esc(b.alasanBatal || "-")} · ${waktu(b.dibatalkanAt)}</small></span>
                    <span>${r ? `${rupiah(r.jumlah)} ${label(r.status || "Menunggu")}` : "Tanpa refund"}</span>
                </div>`;
            }).join("") || "<p>Belum ada pembatalan.</p>"}
        </section>`;
};

AD.ubah.alasanBatal = function (el) {
    const f = el.closest("form");
    const internal = el.value !== "Pelanggan membatalkan";
    f.elements.jumlah.value = internal ? f.dataset.internal : f.dataset.pelanggan;
};

AD.form.batalkan = function (f) {

    const id = f.dataset.id;
    const b0 = cariBooking(id);
    if (!b0 || (b0.status !== "Menunggu" && b0.status !== "Disetujui")) return AD.segarkan("Booking tidak bisa dibatalkan.");

    const alasan = f.elements.alasan.value;
    const jumlah = Math.max(0, Math.round(Number(f.elements.jumlah.value) || 0));
    if (jumlah > b0.dibayar) return AD.segarkan(`Refund tidak boleh melebihi yang sudah dibayar (${rupiah(b0.dibayar)}).`);
    if (!confirm(`Batalkan ${b0.id} (${b0.pelanggan})? Refund ${rupiah(jumlah)}.`)) return;

    const adaJadwal = b0.status === "Disetujui";
    const b = ubahBooking(id, x => {
        x.status = "Dibatalkan"; x.alasanBatal = alasan + (f.elements.catatan.value ? ": " + f.elements.catatan.value.trim() : "");
        x.dibatalkanAt = new Date().toISOString(); x.refund = { jumlah, status: jumlah > 0 ? "Diajukan" : "Tanpa refund" };
        catatRiwayat(x, `Dibatalkan (${alasan}). Refund ${rupiah(jumlah)}.`);
    });

    tulis(K.jadwal, baca(K.jadwal, []).filter(j => j.bookingId !== id));

    if (jumlah > 0) {
        const keu = baca(K.keuangan, {});
        keu.refund = keu.refund || [];
        keu.refund.unshift({ id: buatId("RF", keu.refund), booking: b.id, pelanggan: b.pelanggan, jumlah, alasan, status: "Menunggu", tanggal: hariIni() });
        tulis(K.keuangan, keu);
        kirim(["keuangan"], "Pengajuan Refund: " + b.id, `${b.pelanggan} · ${rupiah(jumlah)} · ${alasan}.`, "Tugas");
    }
    if (adaJadwal) kirim(["lapangan"], "Jadwal Dibatalkan: " + namaArmada(b.armadaId), `${b.pelanggan} · ${periode(b)} dibatalkan. ${alasan}.`, "Informasi");

    bukaChat(b.kontak, PESAN.batal(b, jumlah));
    AD.segarkan(`Booking ${b.id} dibatalkan.${jumlah > 0 ? " Refund diajukan ke Keuangan." : ""} Chat ke pelanggan dibuka.`);
};

/* =====================================================
   4. ARMADA (ketersediaan, jadwal per mobil, sopir)
===================================================== */

AD.halaman["Armada"] = function () {

    const tab = AD.tabArmada;
    const tombol = [["Ketersediaan", "Cek ketersediaan"], ["Per mobil", "Jadwal per mobil"], ["Sopir", "Sopir"]].map(([k, t]) => `
        <button type="button" class="it-tombol ${k === tab ? "" : "sekunder"}" data-aksi="tabArmada" data-tab="${k}">${t}</button>`).join("");

    return `
        <section class="dashboard-panel"><h3>Armada</h3><div class="it-aksi">${tombol}</div></section>
        ${tab === "Ketersediaan" ? tabKetersediaan() : tab === "Per mobil" ? tabPerMobil() : tabSopir()}`;
};

AD.aksi.tabArmada = el => { AD.tabArmada = el.dataset.tab; AD.segarkan(); };

/* ---------- 4a. Ketersediaan ---------- */

function tabKetersediaan() {

    const { mulai, selesai } = AD.cek;
    const pakai = aktifSaja(bookingList()).filter(b => tumpang(b, { mulai, selesai }));
    const ar = armada();
    const bebas = armadaBebas(mulai, selesai);
    const sopir = sopirBebas(mulai, selesai);

    const alasan = a => {
        if (a.status === "Rusak") return "Rusak";
        if (a.status === "Servis" && mulai <= tambahHari(3)) return "Sedang servis";
        const b = pakai.find(x => x.armadaId === a.id);
        return b ? `${b.status === "Disetujui" ? "Dipakai" : "Menunggu persetujuan"}: ${b.pelanggan} (${tanggal(b.mulai)} - ${tanggal(b.selesai)})` : "";
    };

    return `
        <section class="dashboard-panel">
            <h3>Cek Ketersediaan</h3>
            <div class="it-grid it-form">
                <label>Mulai <input type="date" id="cekMulai" value="${mulai}" data-ubah="cekTanggal"></label>
                <label>Selesai <input type="date" id="cekSelesai" value="${selesai}" min="${mulai}" data-ubah="cekTanggal"></label>
            </div>
            <h4 class="it-sub">Mobil tersedia (${bebas.length} dari ${ar.length})</h4>
            ${bebas.map(a => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(a.nama)}</strong> · ${esc(a.plat)}<br><small>${esc(a.jenis)} · ${angka(a.km)} km</small></span>
                    ${label("Tersedia")}
                </div>`).join("") || "<p>Tidak ada mobil tersedia pada rentang ini.</p>"}
            <h4 class="it-sub">Tidak tersedia</h4>
            ${ar.filter(a => !bebas.some(x => x.id === a.id)).map(a => `
                <div class="it-tiket-mini"><span><strong>${esc(a.nama)}</strong> · ${esc(a.plat)}<br><small>${esc(alasan(a))}</small></span>${label(a.status === "Tersedia" ? "Disewa" : a.status)}</div>`).join("") || "<small>Semua mobil tersedia.</small>"}
            <h4 class="it-sub">Sopir tersedia (${sopir.length})</h4>
            <div class="it-chips">${sopir.map(s => `<span class="it-chip">${esc(s.nama)}</span>`).join("") || "<small>Tidak ada sopir tersedia.</small>"}</div>
        </section>`;
}

AD.ubah.cekTanggal = function () {
    let mulai = document.getElementById("cekMulai").value;
    let selesai = document.getElementById("cekSelesai").value;
    if (!mulai) return;
    if (!selesai || selesai < mulai) selesai = mulai;
    AD.cek = { mulai, selesai };
    AD.segarkan();
};

/* ---------- 4b. Jadwal per mobil ---------- */

function tabPerMobil() {

    const ar = armada();
    if (!ar.length) return `<section class="dashboard-panel"><p>Belum ada armada.</p></section>`;
    const a = ar.find(x => x.id === AD.armadaPilih) || ar[0];
    const semua = aktifSaja(bookingList()).filter(b => b.armadaId === a.id);
    const mendatang = semua.filter(b => b.selesai >= hariIni()).sort((x, y) => x.mulai.localeCompare(y.mulai));
    const hari = Array.from({ length: 30 }, (_, i) => tambahHari(i));
    const riwayat = bookingList().filter(b => b.armadaId === a.id && b.status === "Disetujui" && b.selesai < hariIni()).length;

    return `
        <section class="dashboard-panel">
            <h3>Jadwal per Mobil</h3>
            <label class="it-form">Pilih mobil
                <select data-ubah="pilihArmada">
                    ${ar.map(x => `<option value="${esc(x.id)}" ${x.id === a.id ? "selected" : ""}>${esc(x.nama)} - ${esc(x.plat)}</option>`).join("")}
                </select>
            </label>
            <div class="ow-stat-grid">
                <article class="it-ringkas"><small>Status</small><strong>${esc(a.status)}</strong><small>${esc(a.jenis)} · ${a.tahun}</small></article>
                <article class="it-ringkas"><small>Kilometer</small><strong>${angka(a.km)}</strong><small>Servis terakhir ${angka(a.kmServis || 0)}</small></article>
                <article class="it-ringkas"><small>Booking mendatang</small><strong>${mendatang.length}</strong><small>${riwayat} sewa selesai</small></article>
            </div>
            <h4 class="it-sub">30 hari ke depan</h4>
            <div class="ow-kal" style="grid-template-columns:repeat(10,minmax(0,1fr))">
                ${hari.map(t => {
                    const b = semua.find(x => x.mulai <= t && t <= x.selesai);
                    const d = new Date(t + "T00:00:00");
                    return `<div class="ow-hari ${b ? (b.status === "Disetujui" ? "sah" : "menunggu") : ""}" style="min-height:48px;cursor:default" title="${b ? esc(b.pelanggan) : "Kosong"}">
                        <span class="no">${d.getDate()}</span><small>${b ? "&#9679;" : ""}</small></div>`;
                }).join("")}
            </div>
            <div class="ow-legenda">
                <span><i style="background:#fdba74"></i>Disetujui</span><span><i style="background:#fef9c3"></i>Menunggu</span><span><i style="background:#fff"></i>Kosong</span>
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Booking Mendatang ${esc(a.nama)}</h3>
            ${mendatang.map(b => `
                <div class="it-tiket-mini">
                    <span><strong>${esc(b.id)} · ${esc(b.pelanggan)}</strong><br><small>${esc(periode(b))} · ${esc(b.layanan)}${b.sopirNama ? " (" + esc(b.sopirNama) + ")" : ""}</small></span>
                    ${label(b.status)}
                </div>`).join("") || "<p>Belum ada booking mendatang. Mobil ini kosong.</p>"}
        </section>`;
}

AD.ubah.pilihArmada = el => { AD.armadaPilih = el.value; AD.segarkan(); };

/* ---------- 4c. Sopir ---------- */

function tabSopir() {

    const sop = sopirList();
    const bookings = aktifSaja(bookingList()).filter(b => b.selesai >= hariIni());

    return `
        <section class="dashboard-panel">
            <h3>Daftar Sopir (${sop.length})</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Nama</th><th>WhatsApp</th><th>Pengalaman</th><th>Rating</th><th>Jadwal</th><th>Status</th><th></th></tr></thead>
                    <tbody>
                        ${sop.map(s => {
                            const j = bookings.filter(b => b.sopirId === s.id);
                            return `<tr>
                                <td><strong>${esc(s.nama)}</strong><br><small>${esc(s.keahlian || "")}</small></td>
                                <td>${esc(s.telepon || "-")}</td><td>${esc(s.pengalaman || "-")}</td><td>${esc(s.rating || "-")}</td>
                                <td>${j.map(b => `<small>${esc(b.id)}: ${tanggal(b.mulai)} - ${tanggal(b.selesai)}</small>`).join("<br>") || "<small>Kosong</small>"}</td>
                                <td>${label(s.aktif === false ? "Nonaktif" : "Aktif")}</td>
                                <td><button class="it-kecil" data-aksi="toggleSopir" data-id="${esc(s.id)}">${s.aktif === false ? "Aktifkan" : "Nonaktifkan"}</button></td>
                            </tr>`;
                        }).join("") || '<tr><td colspan="7">Belum ada sopir.</td></tr>'}
                    </tbody>
                </table>
            </div>
            <p class="it-catatan">Sopir yang nonaktif tidak muncul di pilihan website. Daftar ini dipakai juga oleh halaman booking pelanggan.</p>
        </section>

        <section class="dashboard-panel">
            <h3>Tambah Sopir</h3>
            <form data-form="tambahSopir" class="it-form">
                <div class="it-grid">
                    <label>Nama <input name="nama" required></label>
                    <label>No. WhatsApp <input name="telepon" required placeholder="08xxxxxxxxxx"></label>
                    <label>Pengalaman <input name="pengalaman" placeholder="Contoh: 6 Tahun Pengalaman"></label>
                    <label>Rating <input type="number" name="rating" min="1" max="5" step="0.1" value="4.8"></label>
                </div>
                <label>Keahlian <input name="keahlian" placeholder="Contoh: City tour, luar kota"></label>
                <button type="submit" class="it-tombol">Tambah Sopir</button>
            </form>
        </section>`;
}

AD.form.tambahSopir = function (f) {
    const v = n => f.elements[n].value.trim();
    const sop = sopirList();
    sop.push({
        id: "drv" + Date.now().toString(36), nama: v("nama"), telepon: v("telepon"), pengalaman: v("pengalaman"),
        rating: v("rating") || "4.8", keahlian: v("keahlian"), aktif: true
    });
    tulis(K.sopir, sop);
    AD.segarkan(`Sopir ${v("nama")} ditambahkan.`);
};

AD.aksi.toggleSopir = function (el) {
    const sop = sopirList();
    const s = sop.find(x => x.id === el.dataset.id);
    if (!s) return;
    const aktifKan = s.aktif === false;
    if (!aktifKan) {
        const dipakai = aktifSaja(bookingList()).filter(b => b.sopirId === s.id && b.selesai >= hariIni()).length;
        if (dipakai && !confirm(`${s.nama} masih punya ${dipakai} jadwal. Tetap nonaktifkan?`)) return;
    }
    s.aktif = aktifKan;
    tulis(K.sopir, sop);
    AD.segarkan(`${s.nama} sekarang ${aktifKan ? "aktif" : "nonaktif"}.`);
};

/* =====================================================
   5. TIKET BANTUAN
===================================================== */

const TUJUAN = { adminit: "Admin IT", owner: "Owner", lapangan: "Staff Lapangan", keuangan: "Staff Keuangan" };
const JENIS_TIKET = {
    "Kendala sistem": { notif: "Kendala Sistem", tujuan: ["adminit"], status: "Terkirim" },
    "Permintaan persetujuan": { notif: "Laporan", tujuan: ["owner"], status: "Menunggu persetujuan" },
    "Informasi": { notif: "Informasi", tujuan: ["lapangan", "keuangan"], status: "Terkirim" }
};

AD.halaman["Tiket bantuan"] = function () {

    const semua = baca(K.tiket, []);
    const masuk = semua.filter(t => (t.tujuan || []).includes("administrasi"));
    const keluar = semua.filter(t => t.dari === "administrasi");

    const baris = (t, dariSaya) => `
        <div class="it-tiket-mini">
            <div><strong>${esc(t.judul)}</strong> ${label(t.prioritas || "Biasa")}<br>
                <small>${dariSaya ? "Ke " + (t.tujuan || []).map(r => TUJUAN[r] || r).join(", ") : "Dari " + esc(t.pelapor || t.dari)} · ${esc(t.kategori)} · ${waktu(t.waktu)}</small><br>
                <small>${esc(t.deskripsi)}</small></div>
            <div class="it-aksi">${label(t.status)}
                ${!dariSaya && t.status !== "Selesai" ? `<button class="it-kecil hijau" data-aksi="selesaiTiket" data-id="${esc(t.id)}">Tandai selesai</button>` : ""}</div>
        </div>`;

    return `
        <section class="dashboard-panel">
            <h3>Kirim Tiket / Laporan</h3>
            <form data-form="tiketAdmin" class="it-form">
                <div class="it-grid">
                    <label>Jenis
                        <select name="kategori" data-ubah="jenisTiketAdmin">${Object.keys(JENIS_TIKET).map(j => `<option>${j}</option>`).join("")}</select>
                    </label>
                    <label>Prioritas
                        <select name="prioritas"><option>Biasa</option><option>Penting</option><option>Mendesak</option></select>
                    </label>
                </div>
                <div><small>Tujuan</small>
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
            <p class="it-catatan">Jenis "Permintaan persetujuan" muncul di halaman Persetujuan Owner.</p>
        </section>

        <section class="dashboard-panel"><h3>Masuk ke Administrasi (${masuk.length})</h3>
            ${masuk.map(t => baris(t, false)).join("") || "<p>Belum ada tiket masuk.</p>"}</section>

        <section class="dashboard-panel"><h3>Terkirim dari Administrasi (${keluar.length})</h3>
            ${keluar.map(t => baris(t, true)).join("") || "<p>Belum ada tiket terkirim.</p>"}</section>`;
};

AD.ubah.jenisTiketAdmin = function (el) {
    const tujuan = JENIS_TIKET[el.value].tujuan;
    el.closest("form").querySelectorAll("input[name=tujuan]").forEach(cb => { cb.checked = tujuan.includes(cb.value); });
};

AD.form.tiketAdmin = function (f) {

    const v = n => f.elements[n].value.trim();
    const tujuan = [...f.querySelectorAll("input[name=tujuan]:checked")].map(c => c.value);
    if (!tujuan.length) return AD.segarkan("Pilih minimal satu tujuan.");

    const jenis = JENIS_TIKET[v("kategori")];
    const semua = baca(K.tiket, []);
    const t = {
        id: buatId("TM", semua), dari: "administrasi", pelapor: user.nama, judul: v("judul"),
        kategori: v("kategori"), deskripsi: v("deskripsi"), tujuan, prioritas: v("prioritas"),
        status: tujuan.includes("owner") && jenis.status === "Menunggu persetujuan" ? "Menunggu persetujuan" : "Terkirim",
        waktu: new Date().toISOString()
    };
    semua.unshift(t);
    tulis(K.tiket, semua);

    const awalan = t.prioritas === "Mendesak" ? "[MENDESAK] " : t.prioritas === "Penting" ? "[PENTING] " : "";
    kirim(tujuan, awalan + t.kategori + ": " + t.judul, `${t.deskripsi} (Prioritas ${t.prioritas})`, jenis.notif);
    AD.segarkan("Tiket terkirim ke " + tujuan.map(r => TUJUAN[r]).join(", ") + ".");
};

AD.aksi.selesaiTiket = function (el) {
    const semua = baca(K.tiket, []);
    const t = semua.find(x => x.id === el.dataset.id);
    if (!t) return;
    t.status = "Selesai";
    t.diputus = new Date().toISOString();
    tulis(K.tiket, semua);
    AD.segarkan("Tiket ditandai selesai.");
};

/* Muat ulang bila halaman ini sedang terbuka */
if (["Jadwal", "Kontrak dan surat jalan", "Pembatalan dan refund", "Armada", "Tiket bantuan"].includes(AD.aktif)) AD.segarkan();

})();
