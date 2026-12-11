/* =====================================================
   NUMPANG ID - MODUL OWNER
===================================================== */

(function () {

if (ROLE !== "owner" || !window.OW) return;

const {
    esc, baca, tulis, waktu, rupiah, angka, buatId, label, kirim, catat,
    K, armada, bookingList, bookingSah, namaArmada, cariArmada,
    hariIni, tambahHari, tanggal, selisihHari, durasi, hariTumpang, isoTgl,
    NAMA_BULAN, NAMA_HARI, normalPlat
} = OW.u;

/* =====================================================
   1. KOMPONEN BERSAMA (juga dipakai owner-bisnis.js)
===================================================== */

/* Grafik batang: labels[], values[], opsi { format, puncak } */
OW.u.chartBatang = function (labels, values, opsi) {
    opsi = opsi || {};
    const fmt = opsi.format || (v => String(v));
    const maks = Math.max.apply(null, values.concat([1]));
    const puncak = opsi.puncak === false ? -1 : values.indexOf(Math.max.apply(null, values));
    return `
        <div class="ow-chart">
            ${values.map((v, i) => `
                <div class="ow-kol">
                    <div class="ow-area">
                        <div style="width:100%">
                            <div class="ow-nilai" style="text-align:center">${esc(fmt(v))}</div>
                            <div class="ow-batang ${i === puncak && v > 0 ? "puncak" : ""}"
                                 style="height:${Math.max(1, Math.round(v / maks * 150))}px"></div>
                        </div>
                    </div>
                    <small>${esc(labels[i])}</small>
                </div>`).join("")}
        </div>`;
};

/* Bar horizontal berperingkat */
OW.u.barPeringkat = function (baris, fmt) {
    const maks = Math.max.apply(null, baris.map(b => b.nilai).concat([1]));
    return baris.map(b => `
        <div class="it-baris">
            <div class="it-baris-atas"><span>${esc(b.nama)}</span><strong>${esc((fmt || String)(b.nilai))}</strong></div>
            <div class="it-bar"><div class="it-bar-isi ${b.kelas || "normal"}" style="width:${Math.round(b.nilai / maks * 100)}%"></div></div>
        </div>`).join("") || "<p>Belum ada data.</p>";
};

/* 12 bulan terakhir (termasuk bulan ini) -> [{ key, label, awal, akhir }] */
OW.u.duaBelasBulan = function () {
    const hasil = [];
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 11);
    for (let i = 0; i < 12; i++) {
        const y = d.getFullYear(), m = d.getMonth();
        const awal = isoTgl(new Date(y, m, 1));
        const akhir = isoTgl(new Date(y, m + 1, 0));
        hasil.push({ key: awal.slice(0, 7), label: NAMA_BULAN[m].slice(0, 3), nama: NAMA_BULAN[m] + " " + y, awal, akhir });
        d.setMonth(d.getMonth() + 1);
    }
    return hasil;
};

const opsiArmadaSemua = pilih => `<option value="Semua">Semua armada</option>` +
    armada().map(a => `<option value="${esc(a.id)}" ${a.id === pilih ? "selected" : ""}>${esc(a.nama)} - ${esc(a.plat)}</option>`).join("");

/* =====================================================
   2. BOOKING
===================================================== */

const TAB_BOOKING = [
    ["Kalender", "Kalender"], ["Daftar", "Daftar booking"],
    ["Statistik", "Statistik"], ["Request", "Request ke Administrasi"]
];

OW.halaman["Booking"] = function () {

    const tab = `
        <div class="it-aksi">
            ${TAB_BOOKING.map(([kode, teks]) => `
                <button type="button" class="it-tombol ${kode === OW.tabBooking ? "" : "sekunder"}"
                    data-aksi="tabBooking" data-tab="${kode}">${teks}</button>`).join("")}
        </div>`;

    const isi = { Kalender: tabKalender, Daftar: tabDaftar, Statistik: tabStatistik, Request: tabRequest }[OW.tabBooking] || tabKalender;
    return tab + isi();
};

OW.aksi.tabBooking = el => { OW.tabBooking = el.dataset.tab; OW.segarkan(); };

/* ---------- 2a. Kalender ---------- */

function bookingTampil() {
    const f = OW.filterBookingArmada;
    return bookingList().filter(b =>
        (b.status === "Disetujui" || b.status === "Menunggu") && (f === "Semua" || b.armadaId === f));
}

function tabKalender() {

    if (!OW.bulan) { const d = new Date(); OW.bulan = { y: d.getFullYear(), m: d.getMonth() }; }
    const { y, m } = OW.bulan;
    const hariDlmBulan = new Date(y, m + 1, 0).getDate();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;      // Senin sebagai hari pertama
    const semua = bookingTampil();
    const jumlahUnit = armada().length || 1;
    const sekarang = hariIni();
    const tunggal = OW.filterBookingArmada !== "Semua";

    let sel = "";
    for (let i = 0; i < offset; i++) sel += '<div class="ow-hari kosong"></div>';

    for (let h = 1; h <= hariDlmBulan; h++) {
        const tgl = isoTgl(new Date(y, m, h));
        const item = semua.filter(b => b.mulai <= tgl && tgl <= b.selesai);
        const unit = new Set(item.map(b => b.armadaId)).size;
        let kelas = "";
        let isi = "";

        if (tunggal) {
            if (item.length) {
                kelas = item[0].status === "Menunggu" ? "menunggu" : "sah";
                isi = `<small>${esc(item[0].pelanggan)}</small>`;
            }
        } else if (unit) {
            const r = unit / jumlahUnit;
            kelas = r >= 0.67 ? "l3" : r >= 0.34 ? "l2" : "l1";
            isi = `<small>${unit} unit</small>`;
        }

        sel += `<button type="button" class="ow-hari ${kelas} ${tgl === sekarang ? "hariini" : ""} ${tgl === OW.hari ? "pilih" : ""}"
                    data-aksi="pilihHari" data-tgl="${tgl}"><span class="no">${h}</span>${isi}</button>`;
    }

    return `
        <section class="dashboard-panel">
            <h3>Kalender Booking</h3>
            <p>Lihat hari-hari yang sudah dibooking dan mobil mana yang dipakai. Klik tanggal untuk melihat rinciannya.</p>
            <div class="ow-bar-kal">
                <button class="it-kecil" data-aksi="bulanGeser" data-n="-1">&lsaquo; Sebelumnya</button>
                <strong>${NAMA_BULAN[m]} ${y}</strong>
                <button class="it-kecil" data-aksi="bulanGeser" data-n="1">Berikutnya &rsaquo;</button>
                <button class="it-kecil" data-aksi="bulanIni">Hari ini</button>
                <label class="it-form" style="margin-left:auto">
                    <select data-ubah="filterBookingArmada">${opsiArmadaSemua(OW.filterBookingArmada)}</select>
                </label>
            </div>
            <div class="ow-kal">
                ${["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map(n => `<div class="ow-hd">${n}</div>`).join("")}
                ${sel}
            </div>
            <div class="ow-legenda">
                ${tunggal
                    ? '<span><i style="background:#fdba74"></i>Disetujui</span><span><i style="background:#fef9c3"></i>Menunggu</span>'
                    : '<span><i style="background:#ffedd5"></i>Sedikit unit</span><span><i style="background:#fdba74"></i>Sebagian</span><span><i style="background:#ea580c"></i>Hampir penuh</span>'}
            </div>
        </section>
        ${panelHari()}`;
}

function panelHari() {

    if (!OW.hari) return `<section class="dashboard-panel"><p>Pilih tanggal di kalender untuk melihat booking pada hari itu.</p></section>`;

    const tgl = OW.hari;
    const item = bookingTampil().filter(b => b.mulai <= tgl && tgl <= b.selesai);
    const terpakai = new Set(bookingList().filter(b => (b.status === "Disetujui" || b.status === "Menunggu") &&
        b.mulai <= tgl && tgl <= b.selesai).map(b => b.armadaId));
    const kosong = armada().filter(a => !terpakai.has(a.id) && a.status !== "Servis" && a.status !== "Rusak");
    const d = new Date(tgl + "T00:00:00");

    return `
        <section class="dashboard-panel">
            <h3>${NAMA_HARI[d.getDay()]}, ${tanggal(tgl)}</h3>
            ${item.map(b => `
                <div class="it-tiket-mini">
                    <div><strong>${esc(namaArmada(b.armadaId))}</strong><br>
                        <small>${esc(b.pelanggan)} · ${esc(b.kontak || "-")}</small><br>
                        <small>${tanggal(b.mulai)} - ${tanggal(b.selesai)} (${durasi(b)} hari) · ${esc(b.layanan)}</small></div>
                    <div>${label(b.status)}<br><small>${rupiah(b.total)}</small></div>
                </div>`).join("") || "<p>Tidak ada booking pada tanggal ini.</p>"}

            <h4 class="it-sub">Unit yang masih kosong (${kosong.length})</h4>
            <div class="it-chips">
                ${kosong.map(a => `
                    <span class="it-chip">${esc(a.nama)} - ${esc(a.plat)}
                        <button style="color:#16a34a" title="Kirim request booking ke Administrasi"
                            data-aksi="requestUnit" data-id="${esc(a.id)}" data-tgl="${tgl}">+ Request</button>
                    </span>`).join("") || "<small>Semua unit terpakai.</small>"}
            </div>
        </section>`;
}

OW.aksi.pilihHari = el => { OW.hari = el.dataset.tgl; OW.segarkan(); };
OW.aksi.bulanGeser = el => {
    const d = new Date(OW.bulan.y, OW.bulan.m + Number(el.dataset.n), 1);
    OW.bulan = { y: d.getFullYear(), m: d.getMonth() };
    OW.segarkan();
};
OW.aksi.bulanIni = () => { OW.bulan = null; OW.hari = hariIni(); OW.segarkan(); };
OW.ubah.filterBookingArmada = el => { OW.filterBookingArmada = el.value; OW.segarkan(); };

OW.aksi.requestUnit = el => {
    OW.prefill = { armadaId: el.dataset.id, mulai: el.dataset.tgl };
    OW.tabBooking = "Request";
    OW.segarkan();
};

/* ---------- 2b. Daftar booking ---------- */

function tabDaftar() {

    const fs = OW.filterBookingStatus;
    const fa = OW.filterBookingArmada;
    const daftar = bookingList()
        .filter(b => (fs === "Semua" || b.status === fs) && (fa === "Semua" || b.armadaId === fa))
        .sort((a, b) => b.mulai.localeCompare(a.mulai));

    return `
        <section class="dashboard-panel">
            <h3>Daftar Booking (${daftar.length})</h3>
            <div class="it-grid it-form">
                <label>Status
                    <select data-ubah="filterBookingStatus">
                        ${["Semua", "Disetujui", "Menunggu", "Ditolak"].map(s => `<option ${s === fs ? "selected" : ""}>${s}</option>`).join("")}
                    </select>
                </label>
                <label>Armada
                    <select data-ubah="filterBookingArmada">${opsiArmadaSemua(fa)}</select>
                </label>
            </div>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>ID</th><th>Pelanggan</th><th>Armada</th><th>Mulai</th><th>Selesai</th><th>Hari</th><th>Layanan</th><th>Total</th><th>Dibayar</th><th>Status</th></tr></thead>
                    <tbody>
                        ${daftar.slice(0, 100).map(b => `
                            <tr>
                                <td>${esc(b.id)}</td>
                                <td>${esc(b.pelanggan)}</td>
                                <td>${esc(namaArmada(b.armadaId))}</td>
                                <td>${tanggal(b.mulai)}</td>
                                <td>${tanggal(b.selesai)}</td>
                                <td>${durasi(b)}</td>
                                <td>${esc(b.layanan)}</td>
                                <td>${rupiah(b.total)}</td>
                                <td>${rupiah(b.dibayar)}</td>
                                <td>${label(b.status)}</td>
                            </tr>`).join("") || '<tr><td colspan="10">Tidak ada booking.</td></tr>'}
                    </tbody>
                </table>
            </div>
            ${daftar.length > 100 ? '<p class="it-catatan">Menampilkan 100 booking terbaru. Gunakan Ekspor CSV untuk data lengkap.</p>' : ""}
        </section>`;
}

OW.ubah.filterBookingStatus = el => { OW.filterBookingStatus = el.value; OW.segarkan(); };

/* ---------- 2c. Statistik ---------- */

function tabStatistik() {

    const sah = bookingSah();
    const bulan = OW.u.duaBelasBulan();
    const awal12 = bulan[0].awal;
    const sah12 = sah.filter(b => b.mulai >= awal12 && b.mulai <= hariIni());

    if (!sah12.length) {
        return `<section class="dashboard-panel"><h3>Statistik Booking</h3><p>Belum ada booking disetujui dalam 12 bulan terakhir.</p></section>`;
    }

    // Per bulan
    const perBulan = bulan.map(b => sah12.filter(x => x.mulai.slice(0, 7) === b.key).length);
    const rata = sah12.length / 12;
    const iRamai = perBulan.indexOf(Math.max.apply(null, perBulan));
    const iSepi = perBulan.indexOf(Math.min.apply(null, perBulan));

    // Per armada
    const perArmada = armada().map(a => {
        const item = sah12.filter(x => x.armadaId === a.id);
        return { nama: `${a.nama} (${a.plat})`, nilai: item.length, hari: item.reduce((t, x) => t + durasi(x), 0) };
    }).sort((a, b) => b.nilai - a.nilai);

    // Per hari mulai sewa
    const perHari = [0, 0, 0, 0, 0, 0, 0];
    sah12.forEach(b => perHari[new Date(b.mulai + "T00:00:00").getDay()]++);
    const urutHari = [1, 2, 3, 4, 5, 6, 0];
    const iHari = perHari.indexOf(Math.max.apply(null, perHari));

    const supir = sah12.filter(b => b.layanan === "Dengan supir").length;
    const rataDurasi = sah12.reduce((t, b) => t + durasi(b), 0) / sah12.length;
    const rataNilai = sah12.reduce((t, b) => t + b.total, 0) / sah12.length;

    const kartu = [
        ["Booking disetujui (12 bulan)", angka(sah12.length), "Dihitung dari tanggal mulai sewa"],
        ["Rata-rata per bulan", rata.toFixed(1).replace(".", ","), "Booking per bulan"],
        ["Bulan paling ramai", bulan[iRamai].nama, `${perBulan[iRamai]} booking`],
        ["Bulan paling sepi", bulan[iSepi].nama, `${perBulan[iSepi]} booking`],
        ["Mobil paling sering dibooking", perArmada[0].nama, `${perArmada[0].nilai} booking · ${perArmada[0].hari} hari`],
        ["Rata-rata durasi sewa", rataDurasi.toFixed(1).replace(".", ",") + " hari", `Rata-rata nilai ${rupiah(rataNilai)}`]
    ];

    return `
        <section class="dashboard-panel">
            <h3>Statistik Booking (12 bulan terakhir)</h3>
            <div class="ow-stat-grid">
                ${kartu.map(k => `
                    <article class="it-ringkas"><small>${esc(k[0])}</small><strong>${esc(k[1])}</strong><small>${esc(k[2])}</small></article>`).join("")}
            </div>
            <div class="ow-sorot">
                <strong>Ringkasan:</strong> booking paling ramai terjadi pada <strong>${esc(bulan[iRamai].nama)}</strong>
                (${perBulan[iRamai]} booking), sedangkan paling sepi pada ${esc(bulan[iSepi].nama)} (${perBulan[iSepi]} booking).
                Mobil yang paling sering dibooking adalah <strong>${esc(perArmada[0].nama)}</strong>, dan hari mulai sewa terbanyak
                jatuh pada <strong>${NAMA_HARI[iHari]}</strong>.
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Booking per bulan</h3>
            ${OW.u.chartBatang(bulan.map(b => b.label), perBulan)}
            <p class="it-catatan">Batang paling gelap menandai bulan terramai.</p>
        </section>

        <div class="ow-dua">
            <section class="dashboard-panel">
                <h3>Mobil paling sering dibooking</h3>
                ${OW.u.barPeringkat(perArmada, v => v + " booking")}
            </section>

            <section class="dashboard-panel">
                <h3>Hari mulai sewa</h3>
                ${OW.u.barPeringkat(urutHari.map(i => ({ nama: NAMA_HARI[i], nilai: perHari[i] })), v => v + " booking")}
                <h4 class="it-sub">Jenis layanan</h4>
                ${OW.u.barPeringkat([
                    { nama: "Lepas kunci", nilai: sah12.length - supir },
                    { nama: "Dengan supir", nilai: supir }
                ], v => v + " booking")}
            </section>
        </div>`;
}

/* ---------- 2d. Request booking ke Administrasi ---------- */

function tabRequest() {

    const pf = OW.prefill || {};
    OW.prefill = null;
    const req = baca(K.request, []).slice(0, 15);

    return `
        <section class="dashboard-panel">
            <h3>Kirim Request Booking ke Administrasi</h3>
            <p>Owner mengajukan permintaan booking, lalu Staff Administrasi menindaklanjuti (konfirmasi, jadwal, pelunasan).</p>
            <form data-form="requestBooking" class="it-form">
                <div class="it-grid">
                    <label>Nama pelanggan <input name="pelanggan" required></label>
                    <label>Kontak (HP / WhatsApp) <input name="kontak" required placeholder="08xxxxxxxxxx"></label>
                    <label>Armada
                        <select name="armadaId" required>
                            ${armada().map(a => `<option value="${esc(a.id)}" ${a.id === pf.armadaId ? "selected" : ""}>${esc(a.nama)} - ${esc(a.plat)} (${esc(a.status)})</option>`).join("")}
                        </select>
                    </label>
                    <label>Mulai sewa <input type="date" name="mulai" min="${hariIni()}" required value="${esc(pf.mulai || "")}"></label>
                    <label>Selesai sewa <input type="date" name="selesai" min="${hariIni()}" required value="${esc(pf.mulai || "")}"></label>
                    <label>Layanan
                        <select name="layanan"><option>Lepas kunci</option><option>Dengan supir</option></select>
                    </label>
                    <label>Prioritas
                        <select name="prioritas"><option>Biasa</option><option>Penting</option><option>Mendesak</option></select>
                    </label>
                </div>
                <label>Catatan untuk Administrasi <textarea name="catatan" placeholder="Contoh: pelanggan VIP, jemput di bandara"></textarea></label>
                <button type="submit" class="it-tombol">Kirim Request</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Request Terkirim</h3>
            ${req.map(r => `
                <div class="it-tiket-mini">
                    <div><strong>${esc(r.pelanggan)}</strong> · ${esc(namaArmada(r.armadaId))}<br>
                        <small>${tanggal(r.mulai)} - ${tanggal(r.selesai)} · ${esc(r.layanan)} · ${waktu(r.waktu)}</small>
                        ${r.catatan ? `<br><small>${esc(r.catatan)}</small>` : ""}</div>
                    <div class="it-aksi">${label(r.prioritas)} ${label(r.status)}
                        ${r.status === "Dikirim" ? `<button class="it-kecil" style="background:#dc2626" data-aksi="batalRequest" data-id="${esc(r.id)}">Batalkan</button>` : ""}</div>
                </div>`).join("") || "<p>Belum ada request.</p>"}
        </section>`;
}

OW.form.requestBooking = function (f) {

    const v = n => f.elements[n].value.trim();
    const mulai = v("mulai"), selesai = v("selesai"), id = v("armadaId");
    const a = cariArmada(id);

    if (!a) return OW.segarkan("Armada tidak ditemukan.");
    if (selesai < mulai) return OW.segarkan("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    if (a.status === "Servis" || a.status === "Rusak") {
        return OW.segarkan(`${a.nama} sedang berstatus ${a.status}, pilih unit lain.`);
    }

    const bentrok = bookingList().find(b => b.armadaId === id &&
        (b.status === "Disetujui" || b.status === "Menunggu") && b.mulai <= selesai && b.selesai >= mulai);
    if (bentrok) {
        return OW.segarkan(`Bentrok dengan booking ${bentrok.id} (${bentrok.pelanggan}, ${tanggal(bentrok.mulai)} - ${tanggal(bentrok.selesai)}). Pilih tanggal atau unit lain.`);
    }

    const semua = baca(K.request, []);
    const r = {
        id: buatId("RB", semua), dari: "owner", pelanggan: v("pelanggan"), kontak: v("kontak"),
        armadaId: id, mulai, selesai, layanan: v("layanan"), prioritas: v("prioritas"),
        catatan: v("catatan"), status: "Dikirim", waktu: new Date().toISOString()
    };
    semua.unshift(r);
    tulis(K.request, semua);

    const awalan = r.prioritas === "Mendesak" ? "[MENDESAK] " : r.prioritas === "Penting" ? "[PENTING] " : "";
    kirim(["administrasi"], awalan + "Request Booking dari Owner: " + r.pelanggan,
        `${namaArmada(id)} · ${tanggal(mulai)} - ${tanggal(selesai)} (${selisihHari(mulai, selesai) + 1} hari) · ${r.layanan}. ` +
        `Kontak: ${r.kontak}.${r.catatan ? " Catatan: " + r.catatan : ""}`, "Tugas");

    OW.segarkan("Request booking terkirim ke Staff Administrasi.");
};

OW.aksi.batalRequest = function (el) {
    const semua = baca(K.request, []);
    const r = semua.find(x => x.id === el.dataset.id);
    if (!r || r.status !== "Dikirim") return OW.segarkan("Request sudah diproses dan tidak bisa dibatalkan.");
    r.status = "Dibatalkan";
    tulis(K.request, semua);
    kirim(["administrasi"], "Request Booking Dibatalkan: " + r.pelanggan,
        `Owner membatalkan request booking ${namaArmada(r.armadaId)} (${tanggal(r.mulai)} - ${tanggal(r.selesai)}).`, "Informasi");
    OW.segarkan("Request dibatalkan.");
};

/* =====================================================
   3. JADWAL
===================================================== */

OW.halaman["Jadwal"] = function () {

    const sekarang = hariIni();
    const sah = bookingSah();
    const jadwalLap = baca(K.jadwal, []).filter(j => j.status === "Terjadwal" || j.status === "Berjalan");
    const tunggu = bookingList().filter(b => b.status === "Menunggu");
    const ar = armada();

    // Peristiwa 7 hari ke depan
    const peristiwa = [];
    for (let i = 0; i < 7; i++) {
        const tgl = tambahHari(i);
        sah.forEach(b => {
            if (b.mulai === tgl) peristiwa.push({ tgl, jenis: "Serah terima", b });
            if (b.selesai === tgl) peristiwa.push({ tgl, jenis: "Pengembalian", b });
        });
    }

    // Matriks 14 hari
    const hari = Array.from({ length: 14 }, (_, i) => tambahHari(i));

    const sel = (a, tgl) => {
        const s = sah.find(b => b.armadaId === a.id && b.mulai <= tgl && tgl <= b.selesai);
        const j = jadwalLap.find(x => x.armadaId === a.id && x.mulai <= tgl && tgl <= x.selesai);
        if (s || j) return `<td class="sibuk" title="${esc(s ? s.pelanggan : j.pelanggan)}">&#9679;</td>`;
        const t = tunggu.find(b => b.armadaId === a.id && b.mulai <= tgl && tgl <= b.selesai);
        if (t) return `<td class="tunggu" title="Menunggu: ${esc(t.pelanggan)}">&#9675;</td>`;
        if (a.status === "Servis" && tgl === sekarang) return `<td class="servis" title="Servis">S</td>`;
        return "<td></td>";
    };

    return `
        <section class="dashboard-panel">
            <h3>Jadwal 14 Hari ke Depan</h3>
            <div class="it-scroll">
                <table class="ow-matriks">
                    <thead><tr><th>Armada</th>
                        ${hari.map(t => {
                            const d = new Date(t + "T00:00:00");
                            return `<th class="${d.getDay() === 0 || d.getDay() === 6 ? "akhirpekan" : ""}">${NAMA_HARI[d.getDay()].slice(0, 3)}<br>${d.getDate()}</th>`;
                        }).join("")}</tr></thead>
                    <tbody>
                        ${ar.map(a => `<tr><td><strong>${esc(a.nama)}</strong><br><small>${esc(a.plat)}</small></td>${hari.map(t => sel(a, t)).join("")}</tr>`).join("")}
                    </tbody>
                </table>
            </div>
            <div class="ow-legenda">
                <span><i style="background:#fdba74"></i>Terpakai</span>
                <span><i style="background:#fef9c3"></i>Menunggu persetujuan</span>
                <span><i style="background:#cbd5e1"></i>Servis</span>
            </div>
        </section>

        <section class="dashboard-panel">
            <h3>Serah Terima dan Pengembalian (7 hari)</h3>
            ${peristiwa.map(p => `
                <div class="it-tiket-mini">
                    <span><strong>${tanggal(p.tgl)}</strong> · ${esc(p.jenis)}<br>
                        <small>${esc(namaArmada(p.b.armadaId))} · ${esc(p.b.pelanggan)}</small></span>
                    <span class="it-label ${p.jenis === "Serah terima" ? "sedang" : "aktif"}">${esc(p.jenis)}</span>
                </div>`).join("") || "<p>Tidak ada agenda dalam 7 hari ke depan.</p>"}
            <div class="it-aksi">
                <button class="it-kecil" data-aksi="buka" data-h="Booking">Buka kalender booking</button>
            </div>
        </section>`;
};

/* =====================================================
   4. OKUPANSI ARMADA
===================================================== */

OW.halaman["Okupansi armada"] = function () {

    const P = OW.periodeOkupansi;
    const akhir = hariIni();
    const awal = tambahHari(-(P - 1));
    const sah = bookingSah();
    const semuaAr = armada();
    const ar = semuaAr.filter(a => a.status !== "Terjual" && a.status !== "Nonaktif");
    const keu = baca(K.keuangan, {});
    const asets = keu.aset || [];
    const servisList = baca(K.servis, []);
    const dokList = baca(K.dokumen, []);

    const baris = ar.map(a => {
        const hari = sah.filter(b => b.armadaId === a.id).reduce((t, b) => t + hariTumpang(b, awal, akhir), 0);
        const persen = Math.min(100, Math.round(hari / P * 100));
        return { a, hari, persen };
    }).sort((x, y) => y.persen - x.persen);

    const rata = baris.length ? Math.round(baris.reduce((t, x) => t + x.persen, 0) / baris.length) : 0;
    const totalHari = baris.reduce((t, x) => t + x.hari, 0);
    const rendah = baris.filter(x => x.persen < 25);

    // Okupansi armada per bulan (seluruh armada)
    const bulan = OW.u.duaBelasBulan();
    const perBulan = bulan.map(b => {
        const hariBulan = selisihHari(b.awal, b.akhir) + 1;
        const terpakai = sah.reduce((t, x) => t + hariTumpang(x, b.awal, b.akhir), 0);
        return ar.length ? Math.round(terpakai / (hariBulan * ar.length) * 100) : 0;
    });

    const kelas = p => p >= 50 ? "normal" : p >= 25 ? "terganggu" : "gangguan";

    return `
        <section class="dashboard-panel">
            <h3>Okupansi Armada</h3>
            <label class="it-form">Periode (sampai hari ini)
                <select data-ubah="periodeOkupansi">
                    ${[[7, "7 hari"], [30, "30 hari"], [90, "90 hari"], [365, "1 tahun"]].map(([n, t]) =>
                        `<option value="${n}" ${n === P ? "selected" : ""}>${t}</option>`).join("")}
                </select>
            </label>
            <div class="ow-stat-grid">
                <article class="it-ringkas"><small>Okupansi rata-rata</small><strong>${rata}%</strong><small>Seluruh armada</small></article>
                <article class="it-ringkas"><small>Tertinggi</small><strong>${baris.length ? baris[0].persen + "%" : "-"}</strong><small>${baris.length ? esc(baris[0].a.nama) : ""}</small></article>
                <article class="it-ringkas"><small>Terendah</small><strong>${baris.length ? baris[baris.length - 1].persen + "%" : "-"}</strong><small>${baris.length ? esc(baris[baris.length - 1].a.nama) : ""}</small></article>
                <article class="it-ringkas"><small>Total hari tersewa</small><strong>${angka(totalHari)}</strong><small>Dalam ${P} hari</small></article>
            </div>
            ${baris.map(x => `
                <div class="it-baris">
                    <div class="it-baris-atas"><span>${esc(x.a.nama)} (${esc(x.a.plat)})</span><strong>${x.persen}% · ${x.hari} hari</strong></div>
                    <div class="it-bar"><div class="it-bar-isi ${kelas(x.persen)}" style="width:${x.persen}%"></div></div>
                </div>`).join("")}
            ${rendah.length ? `<div class="ow-sorot">Unit dengan okupansi di bawah 25%: <strong>${rendah.map(x => esc(x.a.nama)).join(", ")}</strong>.
                Pertimbangkan promo atau tinjau ulang tarif.</div>` : ""}
        </section>

        <section class="dashboard-panel">
            <h3>Okupansi per bulan (12 bulan)</h3>
            ${OW.u.chartBatang(bulan.map(b => b.label), perBulan, { format: v => v + "%" })}
        </section>

        <section class="dashboard-panel">
            <h3>Perputaran Mobil &amp; Siklus Aset 5 Tahun</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Unit</th><th>Umur &amp; KM</th><th>Sewa &amp; Okupansi</th><th>Pendapatan</th><th>Servis &amp; Susut</th><th>Nilai Buku &amp; Turnover</th><th>Status</th></tr></thead>
                    <tbody>
                        ${semuaAr.map(a => {
                            const aset = asets.find(x => x.armadaId === a.id || String(x.plat || "").toUpperCase().replace(/\s+/g, "") === String(a.plat || "").toUpperCase().replace(/\s+/g, ""));
                            const bk = sah.filter(b => b.armadaId === a.id);
                            const pend = bk.reduce((t, b) => t + Number(b.total || 0), 0);
                            const hr = bk.reduce((t, b) => t + Math.max(1, selisihHari(b.mulai, b.selesai) + 1), 0);
                            const srv = servisList.filter(s => s.armadaId === a.id).reduce((t, s) => t + Number(s.biayaAkhir ?? s.estimasi ?? 0), 0);
                            const dokBiaya = dokList.filter(d => d.armadaId === a.id).reduce((t, d) => t + Number(d.premi || 0), 0);
                            const harga = Number((aset && aset.harga) || 0);
                            const akum = Number((aset && aset.akumulasiPenyusutan) || 0);
                            const nilaiBuku = Math.max(0, harga - akum);
                            const targetThn = Number((aset && aset.umurEkonomisTahun) || 5);
                            const umur = aset && aset.tanggalPerolehan
                                ? Math.max(0, Number(((new Date() - new Date(aset.tanggalPerolehan + "T00:00:00")) / (365 * 86400000)).toFixed(1)))
                                : (a.tahun ? Math.max(0, new Date().getFullYear() - Number(a.tahun)) : 0);
                            const turnover = harga > 0 ? (pend / harga).toFixed(2) + "x" : "-";
                            const bInfo = baris.find(x => x.a.id === a.id);
                            const okp = bInfo ? bInfo.persen : 0;
                            const ket = a.status === "Terjual"
                                ? "Terjual"
                                : umur >= targetThn ? "Siap ganti (≥5 thn)"
                                : okp >= 50 ? "Cepat berputar"
                                : okp < 20 ? "Lambat" : "Normal";
                            return `<tr>
                                <td><strong>${esc(a.nama)}</strong><br><small>${esc(a.plat)}</small></td>
                                <td>${umur} / ${targetThn} thn<br><small>${angka(a.km)} km</small></td>
                                <td>${bk.length}x (${hr} hr)<br><small>Okupansi: ${okp}%</small></td>
                                <td>${OW.u.rupiah(pend)}</td>
                                <td>${OW.u.rupiah(srv + dokBiaya + akum)}<br><small>Susut: ${OW.u.rupiah(akum)}</small></td>
                                <td>${harga > 0 ? `${OW.u.rupiah(nilaiBuku)}<br><small>Turnover ${turnover}</small>` : "<small>Belum diset Keuangan</small>"}</td>
                                <td>${OW.u.label(ket)}</td>
                            </tr>`;
                        }).join("") || '<tr><td colspan="7">Belum ada armada.</td></tr>'}
                    </tbody>
                </table>
            </div>
        </section>`;
};

OW.ubah.periodeOkupansi = el => { OW.periodeOkupansi = Number(el.value); OW.segarkan(); };

/* Muat ulang halaman aktif agar halaman baru terdaftar */
if (["Booking", "Jadwal", "Okupansi armada"].includes(OW.aktif)) OW.segarkan();

})();