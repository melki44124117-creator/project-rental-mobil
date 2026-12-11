/* =====================================================
   NUMPANG ID - ADMINISTRASI: ARMADA DAN TIKET BANTUAN
   Pemantauan armada terpakai / tidak terpakai, pengajuan
   penambahan armada (diputuskan Owner), dan tiket bantuan.
   Butuh administrasi-jadwal.js dimuat lebih dulu.
===================================================== */
(function () {
if (typeof ROLE === "undefined" || ROLE !== "administrasi" || !window.AD) return;

const U = AD.u, esc = U.esc, baca = U.baca, tulis = U.tulis, K = U.K;
const rupiah = U.rupiah, tanggal = U.tanggal, hariIni = U.hariIni, tambahHari = U.tambahHari;
const KEY_PENGAJUAN = "numpangArmadaPengajuan";
const AR = { filter: "Semua", tab: "Pemantauan" };
const FILTER = ["Semua", "Terpakai", "Tidak terpakai", "Servis dan rusak"];
const INTERVAL_SERVIS = 5000;
const tag = (t, k) => `<span class="jd-tag ${k || "abu"}">${esc(t)}</span>`;
const normalPlat = p => String(p || "").toUpperCase().replace(/\s+/g, "");
const acara = () => (AD.acara ? AD.acara() : []);
const SELESAI = ["Selesai", "Dibatalkan"];

/* ---------- Analisis satu unit ---------- */
function analisis(a, EV) {
    const h = hariIni(), ev = EV.filter(e => e.armadaId === a.id && SELESAI.indexOf(e.status) < 0);
    const sekarang = ev.find(e => e.mulai <= h && e.selesai >= h);
    const mendatang = ev.filter(e => e.mulai > h).sort((x, y) => x.mulai.localeCompare(y.mulai));
    const lampau = EV.filter(e => e.armadaId === a.id && e.disetujui && e.selesai < h).map(e => e.selesai).sort();
    let terisi = 0;
    for (let i = 0; i < 30; i++) { const d = tambahHari(i, h); if (ev.some(e => e.disetujui && e.mulai <= d && e.selesai >= d)) terisi++; }
    const mati = a.status === "Servis" || a.status === "Rusak" || a.status === "Terjual" || a.status === "Nonaktif";
    const status = mati ? a.status : sekarang ? "Terpakai" : "Tidak terpakai";
    const idle = !mati && !sekarang && lampau.length ? U.selisihHari(lampau[lampau.length - 1], h) : null;
    const sejakServis = Number(a.km || 0) - Number(a.kmServis || 0);
    return { a, status, sekarang, berikut: mendatang[0], persen: Math.round(terisi / 30 * 100), idle, sejakServis, jatuhTempo: sejakServis >= INTERVAL_SERVIS };
}

AD.halaman["Armada"] = function () {
    return `
        <section class="dashboard-panel">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
                <h3 style="margin:0">Armada</h3>
                <button type="button" class="it-kecil" data-aksi="sinkronServerAdm">Sinkronkan Server</button>
            </div>
            <div class="jd-tabs">${[
                ["Pemantauan", "Pemantauan armada"],
                ["Kelola", "Tambah mobil & ubah harga"],
                ["Pengajuan", "Ajukan penambahan armada"]
            ].map(t =>
                `<button type="button" class="it-tombol ${t[0] === AR.tab ? "" : "sekunder"}" data-aksi="arTab" data-tab="${t[0]}">${t[1]}</button>`).join("")}</div>
        </section>
        ${AR.tab === "Pemantauan" ? tabPemantauan() : AR.tab === "Kelola" ? tabKelola() : tabPengajuan()}`;
};
AD.aksi.arTab = el => { AR.tab = el.dataset.tab; AD.segarkan(); };
AD.aksi.arFilter = el => { AR.filter = el.dataset.f; AD.segarkan(); };

function tabPemantauan() {
    const EV = acara(), semua = U.armada().map(a => analisis(a, EV));
    const doks = baca("numpangDokumen", []);
    const hitung = s => semua.filter(x => x.status === s).length;
    const rata = semua.length ? Math.round(semua.reduce((t, x) => t + x.persen, 0) / semua.length) : 0;
    const kartu = [["Total armada", semua.length], ["Terpakai hari ini", hitung("Terpakai")], ["Tidak terpakai", hitung("Tidak terpakai")],
        ["Servis / rusak / terjual", hitung("Servis") + hitung("Rusak") + hitung("Terjual")], ["Pemakaian 30 hari ke depan", rata + "%"]];
    const f = AR.filter;
    const daftar = semua.filter(x => f === "Semua" || (f === "Servis dan rusak" ? (x.status === "Servis" || x.status === "Rusak" || x.status === "Terjual") : x.status === f));

    return `
        <section class="dashboard-panel"><h3>Pemantauan Armada</h3>
            <div class="ow-stat-grid">${kartu.map(r => `<article class="it-ringkas"><small>${r[0]}</small><strong>${r[1]}</strong></article>`).join("")}</div>
            <div class="jd-tabs">${FILTER.map(t => `<button type="button" class="it-kecil ${t === f ? "hijau" : ""}" data-aksi="arFilter" data-f="${t}">${t}</button>`).join("")}</div>
            <div style="overflow-x:auto"><table class="it-tabel"><thead><tr><th>Unit &amp; Asuransi</th><th>Status hari ini</th><th>Sedang / berikutnya</th><th>Pemakaian 30 hari</th><th>Tidak terpakai</th><th>KM sejak servis</th></tr></thead><tbody>
            ${daftar.map(x => {
                const a = x.a, kls = x.status === "Terpakai" ? "kuning" : x.status === "Tidak terpakai" ? "hijau" : "merah";
                const asr = doks.find(d => d.armadaId === a.id && d.jenis === "Asuransi");
                const asrTeks = asr ? `Asuransi: ${asr.jenisPolis || "Aktif"} (${asr.penanggung || "-"}) s.d. ${tanggal(asr.berlaku)}` : "Asuransi: belum tercatat";
                return `<tr><td><strong>${esc(a.nama)}</strong><br><small>${esc(a.plat)} · ${esc(a.jenis || "")} · ${esc(a.tahun || "")}<br>${esc(a.pemilik || "Numpang ID")}<br>${esc(asrTeks)}</small></td>
                    <td>${tag(x.status, kls)}</td>
                    <td>${x.sekarang ? `<small>Dipakai ${esc(x.sekarang.pelanggan)} sampai ${tanggal(x.sekarang.selesai)}</small>` : ""}
                        ${x.berikut ? `<br><small>Berikutnya ${tanggal(x.berikut.mulai)} (${esc(x.berikut.pelanggan)})</small>` : (x.sekarang ? "" : "<small>Belum ada jadwal</small>")}</td>
                    <td style="min-width:120px"><div class="jd-bar"><i style="width:${x.persen}%"></i></div><small>${x.persen}% hari terisi</small></td>
                    <td>${x.idle === null ? "-" : `${x.idle} hari${x.idle >= 14 ? " " + tag("Lama", "merah") : ""}`}</td>
                    <td>${U.angka(x.sejakServis)} km ${x.jatuhTempo ? tag("Waktunya servis", "merah") : ""}</td></tr>`;
            }).join("") || '<tr><td colspan="6">Tidak ada unit pada filter ini.</td></tr>'}</tbody></table></div>
            <p class="it-catatan">Status dihitung dari booking yang disetujui dan jadwal Lapangan. Servis/rusak/terjual mengikuti data armada. Unit yang lama tidak terpakai atau pemakaiannya rendah bisa dipromosikan atau dipertimbangkan Owner untuk peremajaan.</p>
        </section>`;
}

function pengajuanMenungguList() {
    return baca(KEY_PENGAJUAN, []).filter(p => p.status === "Menunggu");
}

function tabKelola() {
    const daftar = U.armada();
    const mou = baca(K.mou, []).filter(m => m.status === "Aktif");
    const tahunSkrg = new Date().getFullYear();
    const pendingList = pengajuanMenungguList();
    const pendingUnit = pendingList.filter(p => (p.tipe || "tambah") === "tambah");

    return `
        <section class="dashboard-panel">
            <h3>Tambah Mobil Baru (Dengan Verifikasi Owner)</h3>
            <p>Pengajuan mobil baru dan tarif sewa disimpan ke database MySQL dan dikirim ke <strong>Owner</strong> untuk diverifikasi. Setelah disetujui Owner, mobil langsung aktif &amp; tampil di halaman web booking.</p>
            <form data-form="tambahMobilLangsung" class="it-form">
                <div class="it-grid">
                    <label>Plat nomor <input name="plat" required placeholder="H 8888 AB"></label>
                    <label>Nama kendaraan <input name="nama" required placeholder="Honda Jazz RS"></label>
                    <label>Jenis <select name="jenis">${U.master("Kategori mobil").map(j => `<option>${esc(j)}</option>`).join("")}</select></label>
                    <label>Tahun <input type="number" name="tahun" min="1990" max="2100" value="${tahunSkrg}" required></label>
                    <label>Kilometer saat ini <input type="number" name="km" min="0" value="0" required></label>
                    <label>Harga Sewa / Hari (Rp) <input type="number" name="hargaHarian" min="1" value="400000" required placeholder="400000"></label>
                    <label>Tarif Supir / Hari (Rp, opsional) <input type="number" name="hargaSupir" min="0" value="150000" placeholder="150000"></label>
                    <label>Pemilik <select name="pemilik"><option>Numpang ID</option><option>Mitra</option></select></label>
                    <label>Nama mitra (jika Mitra) <input name="namaMitra" placeholder="Opsional"></label>
                </div>
                ${mou.length ? `<h4 class="it-sub">Lampirkan MoU / peraturan</h4>${mou.map(m => `<label style="flex-direction:row;align-items:center;gap:8px">
                    <input type="checkbox" name="mouIds" value="${esc(m.id)}" ${m.untuk === "Semua" ? "checked" : ""}> <span>${esc(m.judul)} <small>(${esc(m.jenis)})</small></span></label>`).join("")}` : ""}
                <label>Catatan untuk Owner <textarea name="catatan" placeholder="Contoh: Tambah unit &amp; set harga perdana"></textarea></label>
                <button type="submit" class="it-tombol">Ajukan Tambah Mobil ke Owner</button>
            </form>
            ${pendingUnit.length ? `<div style="margin-top:12px"><small><strong>Pengajuan mobil baru menunggu verifikasi Owner (${pendingUnit.length}):</strong> ${pendingUnit.map(p => `${esc(p.nama)} (${esc(p.plat)}, ${rupiah(p.hargaHarian || 0)}/hr)`).join("; ")}</small></div>` : ""}
        </section>

        <section class="dashboard-panel">
            <h3>Ubah Harga Sewa &amp; Status Mobil (${daftar.length} unit)</h3>
            <p>Perubahan harga dari Administrasi akan masuk ke menu <strong>Persetujuan Owner</strong> terlebih dahulu. Setelah Owner menyetujui, harga baru otomatis tersinkron ke MySQL dan tampil di web booking (<code>booking.html</code>).</p>
            <div style="overflow-x:auto">
                <table class="it-tabel">
                    <thead><tr><th>Unit Armada</th><th>Tarif &amp; Status Aktif</th><th>Ajukan Perubahan Harga / Status (Verifikasi Owner)</th></tr></thead>
                    <tbody>
                        ${daftar.map(a => {
                            const hUnit = U.harian(a);
                            const sUnit = U.tarifSupir(a);
                            const pend = pendingList.find(p => (p.tipe === "ubah_harga" || p.tipe === "hapus") && (p.armadaId === a.id || normalPlat(p.plat) === normalPlat(a.plat)));
                            return `
                            <tr>
                                <td>
                                    <strong>${esc(a.nama)}</strong><br>
                                    <small>${esc(a.plat)} · ${esc(a.jenis || "-")} · ${esc(a.tahun || "-")}</small><br>
                                    <small>${esc(a.pemilik || "Numpang ID")}</small>
                                </td>
                                <td>
                                    <strong>${rupiah(hUnit)}</strong>/hari<br>
                                    <small>Supir: ${rupiah(sUnit)}/hari</small><br>
                                    ${tag(a.status || "Tersedia", a.status === "Tersedia" ? "hijau" : a.status === "Disewa" ? "kuning" : "merah")}
                                    ${pend ? `<br>${tag(pend.tipe === "hapus" ? "Menunggu ACC Hapus" : `Menunggu ACC Owner: ${rupiah(pend.hargaHarian || hUnit)}/hr`, "kuning")}` : ""}
                                </td>
                                <td>
                                    <form data-form="ubahHargaMobil" data-id="${esc(a.id)}" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
                                        <label style="font-size:12px">Harga/Hari (Rp)
                                            <input type="number" name="hargaHarian" min="1" value="${pend && pend.hargaHarian ? pend.hargaHarian : hUnit}" required style="width:125px">
                                        </label>
                                        <label style="font-size:12px">Supir/Hari (Rp)
                                            <input type="number" name="hargaSupir" min="0" value="${pend && pend.hargaSupir !== null && pend.hargaSupir !== undefined ? pend.hargaSupir : sUnit}" required style="width:115px">
                                        </label>
                                        <label style="font-size:12px">Status
                                            <select name="status" style="width:115px">
                                                ${["Tersedia", "Disewa", "Servis", "Rusak", "Terjual"].map(st => `<option ${(pend && pend.statusBaru ? pend.statusBaru : a.status) === st ? "selected" : ""}>${st}</option>`).join("")}
                                            </select>
                                        </label>
                                        <button type="submit" class="it-kecil hijau">Ajukan Ubah Harga</button>
                                        <button type="button" class="it-kecil" style="background:#dc2626" data-aksi="hapusMobilAdm" data-id="${esc(a.id)}">Ajukan Hapus</button>
                                    </form>
                                </td>
                            </tr>`;
                        }).join("") || '<tr><td colspan="3">Belum ada data armada.</td></tr>'}
                    </tbody>
                </table>
            </div>
        </section>`;
}

async function kirimPengajuanKeOwner(data, judulNotif, pesanNotif) {
    let peng = baca(KEY_PENGAJUAN, []);
    if (data.armadaId && (data.tipe === "ubah_harga" || data.tipe === "hapus")) {
        peng = peng.filter(p => !(p.status === "Menunggu" && (p.tipe === "ubah_harga" || p.tipe === "hapus") && p.armadaId === data.armadaId));
    }
    peng.unshift({
        id: U.buatId("PA", peng),
        tipe: data.tipe || "tambah",
        armadaId: data.armadaId || "",
        plat: data.plat,
        nama: data.nama,
        jenis: data.jenis || "MPV",
        tahun: data.tahun || null,
        km: Number(data.km || 0),
        pemilik: data.pemilik || "Numpang ID",
        mouIds: data.mouIds || [],
        hargaHarian: data.hargaHarian ?? null,
        hargaSupir: data.hargaSupir ?? null,
        statusBaru: data.statusBaru || "",
        catatan: data.catatan || "",
        pengaju: user.nama,
        status: "Menunggu",
        waktu: new Date().toISOString()
    });
    tulis(KEY_PENGAJUAN, peng);
    U.kirim(["owner"], judulNotif, pesanNotif, "Tugas");
    if (typeof window.NumpangFlushSync === "function") {
        return await window.NumpangFlushSync();
    }
    return { ok: true };
}

async function prosesAjukanUnitBaru(f) {
    const v = n => f.elements[n] ? f.elements[n].value.trim() : "";
    const plat = v("plat").toUpperCase();
    const nama = v("nama");
    const peng = baca(KEY_PENGAJUAN, []);
    if (!plat || !nama) return AD.segarkan("Plat nomor dan nama kendaraan wajib diisi.");
    if (U.armada().some(a => normalPlat(a.plat) === normalPlat(plat)) || peng.some(p => p.status === "Menunggu" && (p.tipe || "tambah") === "tambah" && normalPlat(p.plat) === normalPlat(plat))) {
        return AD.segarkan("Plat nomor sudah terdaftar atau sedang diajukan ke Owner.");
    }
    const hargaHarian = Math.max(1, Math.round(Number(v("hargaHarian") || 400000)));
    const hargaSupir = Math.max(0, Math.round(Number(v("hargaSupir") || 0)));
    const km = Math.max(0, Math.round(Number(v("km") || 0)));
    const mouIds = [...f.querySelectorAll("input[name=mouIds]:checked")].map(c => c.value);
    const pemilik = v("pemilik") === "Mitra" && v("namaMitra") ? "Mitra: " + v("namaMitra") : v("pemilik");

    const syncRes = await kirimPengajuanKeOwner({
        tipe: "tambah", plat, nama, jenis: v("jenis"), tahun: Number(v("tahun")) || new Date().getFullYear(),
        km, pemilik, mouIds, hargaHarian, hargaSupir, catatan: v("catatan")
    }, `Verifikasi Mobil Baru: ${nama}`, `${nama} (${plat}), harga ${rupiah(hargaHarian)}/hari, diajukan ${user.nama}. Mohon verifikasi di Persetujuan / Armada.`);

    if (syncRes && !syncRes.ok) {
        return AD.segarkan(`Gagal menyinkronkan pengajuan ke MySQL (${syncRes.error}). Pastikan server Node.js sudah direstart.`);
    }
    AD.segarkan(`Pengajuan mobil baru ${nama} (${plat}) seharga ${rupiah(hargaHarian)}/hari dikirim ke Owner untuk verifikasi.`);
}

AD.form.tambahMobilLangsung = prosesAjukanUnitBaru;

AD.form.ubahHargaMobil = async function (f) {
    const id = f.dataset.id;
    const ar = baca(K.armada, []);
    const a = ar.find(x => x.id === id);
    if (!a) return AD.segarkan("Unit armada tidak ditemukan.");

    const hargaLama = U.harian(a);
    const hargaHarian = Math.max(1, Math.round(Number(f.elements.hargaHarian.value || 0)));
    const hargaSupir = Math.max(0, Math.round(Number(f.elements.hargaSupir.value || 0)));
    const statusBaru = f.elements.status.value;

    const syncRes = await kirimPengajuanKeOwner({
        tipe: "ubah_harga",
        armadaId: a.id,
        plat: a.plat,
        nama: a.nama,
        jenis: a.jenis,
        tahun: a.tahun,
        km: a.km,
        pemilik: a.pemilik,
        hargaHarian,
        hargaSupir,
        statusBaru,
        catatan: `Ubah harga ${rupiah(hargaLama)} -> ${rupiah(hargaHarian)}/hr · Supir ${rupiah(hargaSupir)}/hr · Status: ${statusBaru}`
    }, `Verifikasi Ubah Harga: ${a.nama}`, `${user.nama} mengajukan perubahan harga ${a.nama} (${a.plat}) dari ${rupiah(hargaLama)} menjadi ${rupiah(hargaHarian)}/hari (status ${statusBaru}). Mohon verifikasi.`);

    if (syncRes && !syncRes.ok) {
        return AD.segarkan(`Gagal menyimpan pengajuan ubah harga ke MySQL (${syncRes.error}). Pastikan server Node.js sudah direstart.`);
    }
    AD.segarkan(`Pengajuan ubah harga ${a.nama} (${rupiah(hargaLama)} → ${rupiah(hargaHarian)}/hari) tersimpan & menunggu persetujuan Owner.`);
};

AD.aksi.hapusMobilAdm = async function (el) {
    const id = el.dataset.id;
    const ar = baca(K.armada, []);
    const a = ar.find(x => x.id === id);
    if (!a) return;
    if (!confirm(`Ajukan penghapusan unit ${a.nama} (${a.plat}) ke Owner untuk verifikasi?`)) return;
    const syncRes = await kirimPengajuanKeOwner({
        tipe: "hapus", armadaId: a.id, plat: a.plat, nama: a.nama, jenis: a.jenis, tahun: a.tahun, km: a.km, pemilik: a.pemilik,
        catatan: `Pengajuan hapus unit ${a.nama} (${a.plat}) oleh Administrasi`
    }, `Verifikasi Hapus Unit: ${a.nama}`, `${user.nama} mengajukan penghapusan unit ${a.nama} (${a.plat}). Mohon putuskan di Persetujuan Owner.`);
    if (syncRes && !syncRes.ok) {
        return AD.segarkan(`Gagal menyinkronkan pengajuan hapus ke MySQL (${syncRes.error}). Pastikan server Node.js sudah direstart.`);
    }
    AD.segarkan(`Pengajuan penghapusan ${a.nama} (${a.plat}) dikirim ke Owner untuk verifikasi.`);
};

function tabPengajuan() {
    const peng = baca(KEY_PENGAJUAN, []), mou = baca(K.mou, []).filter(m => m.status === "Aktif");
    const labelTipe = t => t === "ubah_harga" ? "Ubah Harga" : t === "hapus" ? "Hapus Unit" : "Mobil Baru";
    return `
        <section class="dashboard-panel"><h3>Ajukan Penambahan Armada</h3>
            <p>Pengajuan dikirim ke Owner dan muncul di Armada > Persetujuan armada. Setelah Owner menyetujui, unit &amp; harga langsung aktif di seluruh web termasuk halaman booking.</p>
            <form data-form="ajukanArmada" class="it-form"><div class="it-grid">
                <label>Plat nomor <input name="plat" required placeholder="H 1111 XY"></label>
                <label>Nama kendaraan <input name="nama" required placeholder="Toyota Innova"></label>
                <label>Jenis<select name="jenis">${U.master("Kategori mobil").map(j => `<option>${esc(j)}</option>`).join("")}</select></label>
                <label>Tahun <input type="number" name="tahun" min="1990" max="2100" required></label>
                <label>Kilometer saat ini <input type="number" name="km" min="0" required></label>
                <label>Harga Sewa / Hari (Rp) <input type="number" name="hargaHarian" min="1" value="400000" required></label>
                <label>Tarif Supir / Hari (Rp) <input type="number" name="hargaSupir" min="0" value="150000"></label>
                <label>Pemilik<select name="pemilik"><option>Numpang ID</option><option>Mitra</option></select></label>
                <label>Nama mitra (jika Mitra) <input name="namaMitra"></label>
            </div>
            ${mou.length ? `<h4 class="it-sub">Lampirkan MoU / peraturan</h4>${mou.map(m => `<label style="flex-direction:row;align-items:center;gap:8px">
                <input type="checkbox" name="mouIds" value="${esc(m.id)}" ${m.untuk === "Semua" ? "checked" : ""}> <span>${esc(m.judul)} <small>(${esc(m.jenis)})</small></span></label>`).join("")}` : ""}
            <label>Alasan / catatan <textarea name="catatan" placeholder="Contoh: permintaan sewa meningkat, unit MPV sering penuh"></textarea></label>
            <button type="submit" class="it-tombol">Kirim Pengajuan ke Owner</button></form>
        </section>
        <section class="dashboard-panel"><h3>Status Pengajuan &amp; Verifikasi Harga (${peng.length})</h3>
            ${peng.map(p => `<div class="it-tiket-mini"><div><strong>[${labelTipe(p.tipe)}] ${esc(p.nama)} (${esc(p.plat)})</strong><br>
                <small>${esc(p.jenis)} · ${esc(p.tahun || "-")} · ${p.hargaHarian ? `Harga ${rupiah(p.hargaHarian)}/hr` : ""}${p.statusBaru ? ` · Status ${esc(p.statusBaru)}` : ""}</small><br>
                <small>Diajukan ${esc(p.pengaju)} · ${U.waktu(p.waktu)}</small>
                ${p.catatan ? `<br><small>Catatan: ${esc(p.catatan)}</small>` : ""}
                ${p.alasan ? `<br><small>Alasan Owner: ${esc(p.alasan)}</small>` : ""}</div>
                ${tag(p.status, p.status === "Disetujui" ? "hijau" : p.status === "Ditolak" ? "merah" : "kuning")}</div>`).join("") || "<p>Belum ada pengajuan.</p>"}
        </section>`;
}

AD.form.ajukanArmada = prosesAjukanUnitBaru;

/* =====================================================
   TIKET BANTUAN
===================================================== */
const TUJUAN = { adminit: "Admin IT", owner: "Owner", keuangan: "Staff Keuangan", lapangan: "Staff Lapangan" };

AD.halaman["Tiket bantuan"] = function () {
    const saya = baca(K.tiket, []).filter(t => t.dari === "administrasi");
    return `
        <section class="dashboard-panel"><h3>Buat Tiket Bantuan</h3>
            <form data-form="tiketAdm" class="it-form"><div class="it-grid">
                <label>Judul <input name="judul" required></label>
                <label>Kategori<select name="kategori"><option>Kendala sistem</option><option>Data booking</option><option>Armada</option><option>Sopir</option><option>Pelanggan</option><option>Permintaan persetujuan</option><option>Lainnya</option></select></label>
                <label>Prioritas<select name="prioritas"><option>Biasa</option><option>Penting</option><option>Mendesak</option></select></label></div>
                <h4 class="it-sub">Tujuan</h4>
                ${Object.keys(TUJUAN).map(k => `<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="tujuan" value="${k}" ${k === "adminit" ? "checked" : ""}> ${TUJUAN[k]}</label>`).join("")}
                <label>Deskripsi <textarea name="deskripsi" required></textarea></label>
                <button type="submit" class="it-tombol">Kirim Tiket</button></form>
        </section>
        <section class="dashboard-panel"><h3>Tiket Saya (${saya.length})</h3>
            ${saya.map(t => `<div class="it-tiket-mini"><div><strong>${esc(t.judul)}</strong> ${tag(t.prioritas || "Biasa", t.prioritas === "Mendesak" ? "merah" : t.prioritas === "Penting" ? "kuning" : "abu")}<br>
                <small>${esc(t.kategori)} · ke ${esc((t.tujuan || []).map(r => TUJUAN[r] || r).join(", "))} · ${U.waktu(t.waktu)}</small><br><small>${esc(t.deskripsi)}</small></div>
                ${tag(t.status || "Terkirim", t.status === "Disetujui" ? "hijau" : t.status === "Ditolak" ? "merah" : t.status === "Menunggu persetujuan" ? "kuning" : "biru")}</div>`).join("") || "<p>Belum ada tiket.</p>"}
        </section>`;
};

AD.form.tiketAdm = function (f) {
    const v = n => f.elements[n].value.trim();
    const tujuan = [...f.querySelectorAll("input[name=tujuan]:checked")].map(c => c.value);
    if (!tujuan.length) return AD.segarkan("Pilih minimal satu tujuan tiket.");
    const semua = baca(K.tiket, []);
    const butuhOwner = v("kategori") === "Permintaan persetujuan" && tujuan.indexOf("owner") >= 0;
    const t = { id: U.buatId("TM", semua), dari: "administrasi", pelapor: user.nama, judul: v("judul"), kategori: v("kategori"), deskripsi: v("deskripsi"),
        tujuan, prioritas: v("prioritas"), status: butuhOwner ? "Menunggu persetujuan" : "Terkirim", waktu: new Date().toISOString() };
    semua.unshift(t); tulis(K.tiket, semua);
    const awalan = t.prioritas === "Mendesak" ? "[MENDESAK] " : t.prioritas === "Penting" ? "[PENTING] " : "";
    U.kirim(tujuan, awalan + t.kategori + ": " + t.judul, `${t.deskripsi} (Prioritas ${t.prioritas})`, butuhOwner ? "Tugas" : "Laporan");
    AD.segarkan("Tiket terkirim ke " + tujuan.map(r => TUJUAN[r]).join(", ") + ".");
};

})();