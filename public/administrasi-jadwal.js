/* =====================================================
   NUMPANG ID - ADMINISTRASI: JADWAL (ARMADA DAN SOPIR)
===================================================== */
(function () {
if (typeof ROLE === "undefined" || ROLE !== "administrasi" || !window.AD) return;

const U = AD.u, esc = U.esc, baca = U.baca, tulis = U.tulis, K = U.K;
const tanggal = U.tanggal, hariIni = U.hariIni, tambahHari = U.tambahHari;
const JD = { tab: "Per armada", geser: 0, cekMulai: "", cekSelesai: "" };
const TAB = ["Per armada", "Per sopir", "Cek ketersediaan", "Daftar jadwal"];
const SELESAI = ["Selesai", "Dibatalkan"];
const tag = (t, k) => `<span class="jd-tag ${k || "abu"}">${esc(t)}</span>`;
const KELAS = { Terjadwal: "kuning", Berjalan: "hijau", Menunggu: "biru", Selesai: "abu", Tersedia: "hijau", Terpakai: "kuning", Servis: "merah", Rusak: "merah" };
const pendek = s => String(s).slice(8, 10) + "/" + String(s).slice(5, 7);
const tumpang = (a, b) => a.mulai <= b.selesai && a.selesai >= b.mulai;

/* ---------- Gaya (dipakai juga oleh modul administrasi lain) ---------- */
const gaya = document.createElement("style");
gaya.textContent = `
.ad-kartu{margin-bottom:14px}.ad-kepala{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.ad-harga{text-align:right}
.ad-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:10px}
.ad-blok{border:1px solid #e5e7eb;border-radius:10px;padding:10px 12px;background:#fff}.ad-blok h5{margin:0 0 6px;font-size:14px}
.ad-berkas-baris{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0}.ad-berkas{margin:0;text-align:center;font-size:12px}
.ad-berkas img{width:120px;height:80px;object-fit:cover;border-radius:8px;cursor:pointer;border:1px solid #ddd}
.ad-kosong{width:120px;height:80px;border:1px dashed #bbb;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:11px;color:#777;text-align:center}
.jd-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.jd-scroll{overflow-x:auto}
.jd-grid{border-collapse:collapse;font-size:11px;min-width:780px;width:100%}
.jd-grid th,.jd-grid td{border:1px solid #e5e7eb;padding:5px 3px;text-align:center;min-width:44px}
.jd-grid th.jd-nama{text-align:left;min-width:150px;background:#fff7ed;position:sticky;left:0}
.jd-grid th.jd-skrg{background:#ffe3b0}.jd-grid td.kosong{background:#f0fdf4}.jd-grid td.terjadwal{background:#fdba74;font-weight:700}
.jd-grid td.berjalan{background:#f97316;color:#fff;font-weight:700}.jd-grid td.menunggu{background:#bfdbfe}.jd-grid td.selesai{background:#e5e7eb;color:#666}
.jd-grid td.mati{background:repeating-linear-gradient(45deg,#fecaca,#fecaca 4px,#fee2e2 4px,#fee2e2 8px)}
.jd-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin:8px 0}.jd-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:4px;vertical-align:middle}
.jd-tag{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;color:#fff;background:#6b7280}
.jd-tag.hijau{background:#16a34a}.jd-tag.kuning{background:#d97706}.jd-tag.biru{background:#2563eb}.jd-tag.merah{background:#dc2626}
.jd-kartu-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
.jd-kartu{border:1px solid #e5e7eb;border-radius:12px;padding:12px;background:#fff}.jd-kartu h4{margin:0 0 4px}
.jd-kartu ul{margin:6px 0 0 18px;padding:0;font-size:12px}.jd-bar{height:8px;border-radius:5px;background:#e5e7eb;overflow:hidden}.jd-bar i{display:block;height:100%;background:#f97316}
.jd-baris{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin:8px 0}
`;
document.head.appendChild(gaya);

/* ---------- Sumber data jadwal ---------- */
const jadwalLapangan = () => { const d = baca(K.jadwal, []); return Array.isArray(d) ? d : []; };

/* Gabungan booking (Menunggu/Disetujui) + jadwal Lapangan yang tidak terkait booking */
function acara() {
    const sekarang = hariIni(), jd = jadwalLapangan(), peta = {}, hasil = [];
    jd.forEach(j => { if (j.bookingId) peta[j.bookingId] = j; });

    U.bookingList().forEach(b => {
        if (b.status !== "Disetujui" && !(b.status === "Menunggu" && b.selesai >= sekarang)) return;
        const j = peta[b.id];
        if (j && j.status === "Dibatalkan") return;
        hasil.push({
            bookingId: b.id, armadaId: b.armadaId, sopirId: b.sopirId || null, sopirNama: b.sopirNama || "",
            pelanggan: b.pelanggan, mulai: b.mulai, selesai: b.selesai, layanan: b.layanan,
            lokasi: b.lokasi || (j && j.lokasi) || "", jam: b.jam || (j && j.jam) || "",
            disetujui: b.status === "Disetujui", ada: !!j,
            status: b.status === "Menunggu" ? "Menunggu" : (j ? j.status : (b.selesai < sekarang ? "Selesai" : "Terjadwal"))
        });
    });

    jd.forEach(j => {
        if (j.bookingId || j.status === "Dibatalkan") return;
        hasil.push({
            bookingId: "", armadaId: j.armadaId, sopirId: j.sopirId || null, sopirNama: j.sopir && j.sopir !== "-" ? j.sopir : "",
            pelanggan: j.pelanggan, mulai: j.mulai, selesai: j.selesai, layanan: j.layanan || "",
            lokasi: j.lokasi || "", jam: j.jam || "", disetujui: true, ada: true, lapangan: true, status: j.status || "Terjadwal"
        });
    });
    return hasil;
}
AD.acara = acara;
const memblokir = e => SELESAI.indexOf(e.status) < 0;

/* Rentang hari kosong dalam N hari ke depan */
function celah(ev, panjang) {
    const h = hariIni(), hasil = []; let awal = null;
    for (let i = 0; i <= panjang; i++) {
        const d = tambahHari(i, h);
        const bebas = i < panjang && !ev.some(e => e.mulai <= d && e.selesai >= d);
        if (bebas) { if (awal === null) awal = d; }
        else if (awal !== null) { hasil.push({ dari: awal, sampai: tambahHari(i - 1, h) }); awal = null; }
    }
    return hasil;
}
const teksCelah = c => `${pendek(c.dari)} - ${pendek(c.sampai)} (${U.selisihHari(c.dari, c.sampai) + 1} hari)`;

function armadaBebas(mulai, selesai) {
    const ev = acara().filter(memblokir).filter(e => tumpang(e, { mulai, selesai }));
    return U.armada().filter(a => a.status !== "Rusak" && a.status !== "Terjual" && a.status !== "Nonaktif" && !(a.status === "Servis" && mulai <= tambahHari(3)) && !ev.some(e => e.armadaId === a.id));
}
function sopirBebas(mulai, selesai) {
    const ev = acara().filter(memblokir).filter(e => tumpang(e, { mulai, selesai }));
    return U.sopirList().filter(s => s.aktif !== false && !ev.some(e => e.sopirId === s.id));
}

/* ---------- Peta jadwal 14 hari ---------- */
function peta(baris, ambil) {
    const awal = tambahHari(JD.geser), hari = [], nm = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    for (let i = 0; i < 14; i++) hari.push(tambahHari(i, awal));
    return `<div class="jd-scroll"><table class="jd-grid"><thead><tr><th class="jd-nama">${baris.judul}</th>` +
        hari.map(d => { const t = new Date(d + "T00:00:00"); return `<th class="${d === hariIni() ? "jd-skrg" : ""}">${nm[t.getDay()]}<br>${t.getDate()}/${t.getMonth() + 1}</th>`; }).join("") +
        "</tr></thead><tbody>" + baris.data.map(r => {
            const ev = ambil(r.id);
            return `<tr><th class="jd-nama">${esc(r.nama)}<br><small>${esc(r.sub || "")}</small> ${r.mati ? tag(r.mati, "merah") : ""}</th>` + hari.map(d => {
                const e = ev.find(x => x.mulai <= d && x.selesai >= d);
                if (e) return `<td class="${(e.status === "Berjalan" ? "berjalan" : e.status === "Menunggu" ? "menunggu" : e.status === "Selesai" ? "selesai" : "terjadwal")}" title="${esc(e.pelanggan + " | " + tanggal(e.mulai) + " - " + tanggal(e.selesai) + " | " + e.status)}">${esc(e.bookingId ? e.bookingId.replace(/^BK-/, "") : "L")}</td>`;
                return r.mati ? '<td class="mati"></td>' : '<td class="kosong"></td>';
            }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>" +
        `<div class="jd-legend"><span><i style="background:#f0fdf4;border:1px solid #ccc"></i>Kosong</span><span><i style="background:#fdba74"></i>Terjadwal</span>
        <span><i style="background:#f97316"></i>Berjalan</span><span><i style="background:#bfdbfe"></i>Menunggu ACC</span><span><i style="background:#e5e7eb"></i>Selesai</span>
        <small>Angka = kode booking. "L" = jadwal dari Staff Lapangan tanpa booking.</small></div>`;
}
function kontrolPeta() {
    return `<div class="it-aksi"><button class="it-kecil" data-aksi="jdGeser" data-n="-7">&lsaquo; 7 hari</button>
        <button class="it-kecil" data-aksi="jdGeser" data-n="0">Hari ini</button><button class="it-kecil" data-aksi="jdGeser" data-n="7">7 hari &rsaquo;</button></div>`;
}

/* ---------- Halaman ---------- */
AD.halaman["Jadwal"] = function () {
    const EV = acara(), sekarang = hariIni(), akhir7 = tambahHari(7);
    const armadaAda = U.armada(), sopirAda = U.sopirList();
    const unitKosong = armadaBebas(sekarang, sekarang).length, sopirKosong = sopirBebas(sekarang, sekarang).length;
    const dekat = EV.filter(e => memblokir(e) && e.mulai <= akhir7 && e.selesai >= sekarang).length;
    const belumLapangan = EV.filter(e => e.bookingId && e.disetujui && !e.ada && e.selesai >= sekarang).length;

    const ringkas = [["Unit kosong hari ini", `${unitKosong} / ${armadaAda.length}`], ["Sopir kosong hari ini", `${sopirKosong} / ${sopirAda.length}`],
        ["Jadwal 7 hari ke depan", dekat], ["Belum masuk jadwal Lapangan", belumLapangan]];

    return `
        <section class="dashboard-panel">
            <h3>Jadwal Armada dan Sopir</h3>
            <p>Booking yang di-ACC otomatis masuk ke jadwal dan diteruskan ke Staff Lapangan. Booking yang masih menunggu ACC tampil biru agar tidak terjadi bentrok.</p>
            <div class="ow-stat-grid">${ringkas.map(r => `<article class="it-ringkas"><small>${r[0]}</small><strong>${r[1]}</strong></article>`).join("")}</div>
            <div class="jd-tabs">${TAB.map(t => `<button type="button" class="it-tombol ${t === JD.tab ? "" : "sekunder"}" data-aksi="jdTab" data-tab="${t}">${t}</button>`).join("")}</div>
        </section>
        ${({ "Per armada": tabArmada, "Per sopir": tabSopir, "Cek ketersediaan": tabCek, "Daftar jadwal": tabDaftar }[JD.tab])(EV)}`;
};

AD.aksi.jdTab = el => { JD.tab = el.dataset.tab; AD.segarkan(); };
AD.aksi.jdGeser = el => { const n = Number(el.dataset.n); JD.geser = n === 0 ? 0 : JD.geser + n; AD.segarkan(); };

function tabArmada(EV) {
    const daftar = U.armada();
    const baris = { judul: "Armada", data: daftar.map(a => ({ id: a.id, nama: a.nama, sub: a.plat, mati: (a.status === "Servis" || a.status === "Rusak" || a.status === "Terjual" || a.status === "Nonaktif") ? a.status : "" })) };
    return `
        <section class="dashboard-panel"><h3>Peta Jadwal per Mobil (14 hari)</h3>${kontrolPeta()}
            ${peta(baris, id => EV.filter(e => e.armadaId === id && e.status !== "Dibatalkan"))}</section>
        <section class="dashboard-panel"><h3>Ketersediaan Tiap Mobil (30 hari ke depan)</h3>
            <div class="jd-kartu-grid">${daftar.map(a => {
                const mendatang = EV.filter(e => e.armadaId === a.id && memblokir(e) && e.selesai >= hariIni()).sort((x, y) => x.mulai.localeCompare(y.mulai));
                const mati = a.status === "Servis" || a.status === "Rusak" || a.status === "Terjual" || a.status === "Nonaktif";
                const kosong = mati ? [] : celah(mendatang, 30);
                const dipakai = mendatang.find(e => e.mulai <= hariIni());
                return `<article class="jd-kartu">
                    <h4>${esc(a.nama)}</h4><small>${esc(a.plat)} · ${esc(a.jenis || "")}</small><br>
                    ${tag(mati ? a.status : dipakai ? "Terpakai" : "Tersedia", mati ? "merah" : dipakai ? "kuning" : "hijau")}
                    <p><strong>Kosong:</strong> ${mati ? `Tidak tersedia (${esc(a.status)})` : kosong.slice(0, 4).map(c => esc(teksCelah(c))).join("; ") || "Penuh 30 hari ke depan"}</p>
                    <strong style="font-size:13px">Jadwal terisi</strong>
                    <ul>${mendatang.slice(0, 5).map(e => `<li>${pendek(e.mulai)}-${pendek(e.selesai)} · ${esc(e.pelanggan)}${e.sopirNama ? " (" + esc(e.sopirNama) + ")" : ""} ${tag(e.status, KELAS[e.status])}</li>`).join("") || "<li>Belum ada jadwal.</li>"}</ul>
                </article>`;
            }).join("") || "<p>Belum ada data armada.</p>"}</div></section>`;
}

function teksJadwalSopir(s, ev) {
    const baris = ev.map(e => `- ${tanggal(e.mulai)} s/d ${tanggal(e.selesai)}: ${U.namaArmada(e.armadaId)}, penyewa ${e.pelanggan}${e.lokasi ? ", titik " + e.lokasi + " " + e.jam : ""} (${e.status})`);
    return `Halo ${s.nama}, berikut jadwal tugas Anda di Numpang ID:\n` + (baris.join("\n") || "Belum ada penugasan.") + "\n\nMohon konfirmasi bila ada yang bentrok.\n\nTerima kasih,\nAdmin Numpang ID";
}

function tabSopir(EV) {
    const daftar = U.sopirList();
    const baris = { judul: "Sopir", data: daftar.map(s => ({ id: s.id, nama: s.nama, sub: s.pengalaman || "", mati: s.aktif === false ? "Nonaktif" : "" })) };
    return `
        <section class="dashboard-panel"><h3>Peta Jadwal Sopir (14 hari)</h3>${kontrolPeta()}
            ${peta(baris, id => EV.filter(e => e.sopirId === id && e.status !== "Dibatalkan"))}</section>
        <section class="dashboard-panel"><h3>Penugasan dan Ketersediaan Tiap Sopir</h3>
            <div class="jd-kartu-grid">${daftar.map(s => {
                const mendatang = EV.filter(e => e.sopirId === s.id && memblokir(e) && e.selesai >= hariIni()).sort((x, y) => x.mulai.localeCompare(y.mulai));
                const tugas = mendatang.find(e => e.mulai <= hariIni());
                const kosong = s.aktif === false ? [] : celah(mendatang, 30);
                return `<article class="jd-kartu">
                    <h4>${esc(s.nama)}</h4><small>${esc(s.pengalaman || "")} · WA ${esc(s.telepon || "-")}</small><br>
                    ${tag(s.aktif === false ? "Nonaktif" : tugas ? "Bertugas" : "Tersedia", s.aktif === false ? "merah" : tugas ? "kuning" : "hijau")}
                    <p><strong>Kosong:</strong> ${s.aktif === false ? "Nonaktif" : kosong.slice(0, 4).map(c => esc(teksCelah(c))).join("; ") || "Penuh 30 hari ke depan"}</p>
                    <strong style="font-size:13px">Penugasan</strong>
                    <ul>${mendatang.slice(0, 5).map(e => `<li>${pendek(e.mulai)}-${pendek(e.selesai)} · ${esc(U.namaArmada(e.armadaId))} · ${esc(e.pelanggan)} ${tag(e.status, KELAS[e.status])}</li>`).join("") || "<li>Belum ada penugasan.</li>"}</ul>
                    <div class="it-aksi" style="margin-top:8px"><button class="it-kecil" data-aksi="jdWaSopir" data-id="${esc(s.id)}">Kirim jadwal via WhatsApp</button></div>
                </article>`;
            }).join("") || "<p>Belum ada data sopir.</p>"}</div></section>`;
}

AD.aksi.jdWaSopir = function (el) {
    const s = U.cariSopir(el.dataset.id);
    if (!s) return AD.segarkan("Sopir tidak ditemukan.");
    const ev = acara().filter(e => e.sopirId === s.id && memblokir(e) && e.selesai >= hariIni()).sort((x, y) => x.mulai.localeCompare(y.mulai));
    U.bukaChat(s.telepon, teksJadwalSopir(s, ev));
};

function tabCek() {
    if (!JD.cekMulai) { JD.cekMulai = hariIni(); JD.cekSelesai = tambahHari(1); }
    const unit = armadaBebas(JD.cekMulai, JD.cekSelesai), sopir = sopirBebas(JD.cekMulai, JD.cekSelesai);
    return `
        <section class="dashboard-panel"><h3>Cek Ketersediaan Mobil dan Sopir</h3>
            <p>Masukkan tanggal sewa pelanggan untuk melihat mobil dan sopir yang masih kosong.</p>
            <div class="jd-baris">
                <label>Mulai <input type="date" value="${JD.cekMulai}" data-ubah="jdCek" data-f="mulai"></label>
                <label>Selesai <input type="date" value="${JD.cekSelesai}" min="${JD.cekMulai}" data-ubah="jdCek" data-f="selesai"></label>
                <span>${tag(U.selisihHari(JD.cekMulai, JD.cekSelesai) + 1 + " hari", "biru")}</span>
            </div>
            <div class="ad-grid">
                <div class="ad-blok"><h5>Mobil tersedia (${unit.length})</h5>
                    ${unit.map(a => `<div class="it-tiket-mini"><span><strong>${esc(a.nama)}</strong><br><small>${esc(a.plat)} · ${esc(a.jenis || "")}</small></span>${tag("Kosong", "hijau")}</div>`).join("") || "<p>Tidak ada mobil kosong pada tanggal ini.</p>"}</div>
                <div class="ad-blok"><h5>Sopir tersedia (${sopir.length})</h5>
                    ${sopir.map(s => `<div class="it-tiket-mini"><span><strong>${esc(s.nama)}</strong><br><small>${esc(s.pengalaman || "")}</small></span>${tag("Kosong", "hijau")}</div>`).join("") || "<p>Tidak ada sopir kosong pada tanggal ini.</p>"}</div>
            </div>
        </section>`;
}
AD.ubah.jdCek = function (el) {
    if (el.dataset.f === "mulai") JD.cekMulai = el.value || hariIni(); else JD.cekSelesai = el.value || JD.cekMulai;
    if (JD.cekSelesai < JD.cekMulai) JD.cekSelesai = JD.cekMulai;
    AD.segarkan();
};

function tabDaftar(EV) {
    const sekarang = hariIni();
    const daftar = EV.filter(e => e.selesai >= sekarang && e.status !== "Dibatalkan").sort((a, b) => a.mulai.localeCompare(b.mulai));
    const belum = EV.filter(e => e.bookingId && e.disetujui && !e.ada && e.selesai >= sekarang).length;
    return `
        <section class="dashboard-panel"><h3>Daftar Jadwal (${daftar.length})</h3>
            <div class="it-aksi">
                <button class="it-tombol" data-aksi="sinkronJadwal" ${belum ? "" : "disabled"}>Teruskan ke jadwal Lapangan (${belum})</button>
            </div>
            <p class="it-catatan">Booking yang di-ACC otomatis diteruskan. Tombol ini hanya menyusul booking lama yang belum ada di jadwal Lapangan.</p>
            <div class="jd-scroll"><table class="it-tabel"><thead><tr><th>Kode</th><th>Armada</th><th>Penyewa</th><th>Periode</th><th>Sopir</th><th>Serah terima</th><th>Status</th><th>Lapangan</th></tr></thead><tbody>
                ${daftar.map(e => `<tr><td>${esc(e.bookingId || "-")}</td><td>${esc(U.namaArmada(e.armadaId))}</td><td>${esc(e.pelanggan)}</td>
                    <td>${tanggal(e.mulai)} - ${tanggal(e.selesai)}</td><td>${esc(e.sopirNama || (e.layanan === "Dengan supir" ? "Belum ada" : "-"))}</td>
                    <td>${esc(e.lokasi || "-")} ${esc(e.jam || "")}</td><td>${tag(e.status, KELAS[e.status])}</td>
                    <td>${e.ada ? tag("Sudah", "hijau") : e.disetujui ? tag("Belum", "merah") : tag("Menunggu ACC", "biru")}</td></tr>`).join("") || '<tr><td colspan="8">Belum ada jadwal.</td></tr>'}
            </tbody></table></div>
        </section>`;
}

AD.aksi.sinkronJadwal = function () {
    const jd = jadwalLapangan(); let baru = 0, patch = 0;
    U.bookingList().filter(b => b.status === "Disetujui" && b.selesai >= hariIni()).forEach(b => {
        const j = jd.find(x => x.bookingId === b.id);
        if (j) { if (b.sopirId && !j.sopirId) { j.sopirId = b.sopirId; patch++; } return; }
        jd.push({ id: U.buatId("J", jd), bookingId: b.id, armadaId: b.armadaId, pelanggan: b.pelanggan, mulai: b.mulai, selesai: b.selesai,
            lokasi: b.lokasi || "Kantor pusat", jam: b.jam || "08:00", layanan: b.layanan, sopir: b.sopirNama || "-", sopirId: b.sopirId || null, status: "Terjadwal" });
        baru++;
    });
    tulis(K.jadwal, jd);
    if (baru) U.kirim(["lapangan"], "Jadwal Baru dari Administrasi", `${baru} booking disetujui ditambahkan ke jadwal Staff Lapangan.`, "Tugas");
    AD.segarkan(`${baru} booking diteruskan ke jadwal Lapangan${patch ? ", " + patch + " data sopir dilengkapi" : ""}.`);
};

})();