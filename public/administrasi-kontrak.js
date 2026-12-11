/* =====================================================
   NUMPANG ID - ADMINISTRASI: KONTRAK DAN SURAT JALAN
   1) MoU sewa kendaraan dengan penyewa + surat jalan
      (pasal Owner yang berstatus Aktif ikut dilampirkan)
   2) Pengajuan kerja sama / sewa aset / peminjaman mobil
      untuk disewakan -> minta persetujuan Owner
===================================================== */
(function () {
if (typeof ROLE === "undefined" || ROLE !== "administrasi" || !window.AD) return;

const U = AD.u, esc = U.esc, baca = U.baca, tulis = U.tulis, K = U.K;
const rupiah = U.rupiah, tanggal = U.tanggal, hariIni = U.hariIni, tambahHari = U.tambahHari;
const KEY_KS = "numpangKerjaSama", KEY_NO = "numpangNomorDokumen", KEY_PENGAJUAN = "numpangArmadaPengajuan";
const KT = { tab: "Penyewa" };
const tag = (t, k) => `<span class="jd-tag ${k || "abu"}">${esc(t)}</span>`;
const KELAS_KS = { "Menunggu persetujuan": "kuning", Disetujui: "hijau", Ditolak: "merah", Dibatalkan: "abu" };
const normalPlat = p => String(p || "").toUpperCase().replace(/\s+/g, "");
const JENIS_KS = ["Kerja sama mobil mitra untuk disewakan", "Sewa aset dari pihak lain", "Peminjaman mobil mitra"];
const SKEMA = ["Bagi hasil (%)", "Sewa tetap per bulan (Rp)", "Tanpa biaya (pinjam pakai)"];

/* ---------- Penomoran dokumen ---------- */
const PREFIX = { mou: "MOU", sj: "SJ", pks: "PKS" };
function nomor(ref, jenis) {
    const m = baca(KEY_NO, {}), rec = m[ref] || {};
    if (!rec[jenis]) {
        const n = Object.keys(m).filter(k => m[k][jenis]).length + 1;
        rec[jenis] = PREFIX[jenis] + "/" + new Date().getFullYear() + "/" + String(n).padStart(4, "0");
        rec[jenis + "Tgl"] = new Date().toISOString();
        m[ref] = rec; tulis(KEY_NO, m);
    }
    return rec[jenis];
}
const infoNomor = ref => baca(KEY_NO, {})[ref] || {};

/* ---------- Cetak ---------- */
function cetak(judul, isi) {
    const w = window.open("", "_blank");
    if (!w) return AD.segarkan("Popup diblokir browser. Izinkan popup untuk mencetak dokumen.");
    w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(judul)}</title><style>
        body{font:14px Arial,sans-serif;max-width:780px;margin:28px auto;color:#111;line-height:1.5}h2{text-align:center;margin-bottom:2px}h3{margin:16px 0 4px;font-size:14px}
        .c{text-align:center}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{padding:4px 8px;vertical-align:top}
        table.t td,table.t th{border:1px solid #444;height:28px}table.t td{text-align:center}ol{margin:4px 0 4px 18px;padding:0}li{margin:4px 0}
        .cat{font-size:12px;color:#555;border-top:1px solid #ccc;margin-top:18px;padding-top:6px}</style></head><body>${isi}</body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
}
const baris = (k, v) => `<tr><td style="width:190px">${esc(k)}</td><td>: ${esc(v)}</td></tr>`;
const ttd = (a, b, c) => `<table class="t"><tr><td>${a}<br><br><br><br><br></td><td>${b}<br><br><br><br><br></td>${c ? `<td>${c}<br><br><br><br><br></td>` : ""}</tr></table>`;

/* MoU / peraturan Owner yang aktif untuk unit tersebut */
const mouOwner = armadaId => baca(K.mou, []).filter(m => m.status === "Aktif" && (m.untuk === "Semua" || m.untuk === armadaId));

function dokMou(b) {
    const a = U.cariArmada(b.armadaId) || {}, no = nomor(b.id, "mou"), supir = b.layanan === "Dengan supir";
    const lampiran = mouOwner(b.armadaId);
    return `<h2>PERJANJIAN (MoU) SEWA KENDARAAN</h2><p class="c">No. ${esc(no)}</p>
        <p>Pada ${esc(tanggal(hariIni()))}, para pihak sepakat sebagai berikut:</p>
        <table>${baris("PIHAK PERTAMA", "Numpang ID, diwakili " + user.nama)}${baris("PIHAK KEDUA (Penyewa)", b.pelanggan)}${baris("Kontak WhatsApp", b.kontak || "-")}</table>
        <h3>Data sewa</h3><table>${baris("Kode booking", b.id)}${baris("Kendaraan", (a.nama || U.namaArmada(b.armadaId)) + (a.plat ? " - " + a.plat : "") + (a.tahun ? " (" + a.tahun + ")" : ""))}
            ${baris("Periode sewa", tanggal(b.mulai) + " s/d " + tanggal(b.selesai) + " (" + U.durasi(b) + " hari)")}${baris("Layanan", b.layanan + (b.sopirNama ? " - sopir " + b.sopirNama : ""))}
            ${baris("Serah terima", (b.lokasi || "-") + (b.jam ? " pukul " + b.jam : ""))}${baris("Total biaya sewa", rupiah(b.total))}${baris("Telah dibayar", rupiah(b.dibayar))}${baris("Batas pelunasan", tanggal(U.batasBayar(b)))}</table>
        <h3>Ketentuan</h3><ol>
            <li>Penyewa menggunakan kendaraan hanya untuk keperluan yang sah dan bertanggung jawab penuh atas kendaraan selama masa sewa.</li>
            ${supir ? "<li>Kendaraan dikemudikan oleh sopir Numpang ID. Penyewa tidak diperkenankan mengemudikan sendiri.</li>"
                : "<li>Penyewa wajib memiliki SIM A yang masih berlaku dan menunjukkan KTP serta SIM A asli saat serah terima.</li>"}
            <li>Biaya sewa dilunasi paling lambat pada batas pelunasan di atas.</li>
            <li>Jika terjadi kerusakan atau kecelakaan akibat pemakaian, biaya perbaikan ditanggung penyewa dan biaya sewa harian tetap berlaku selama kendaraan dalam perbaikan di bengkel.</li>
            <li>Keterlambatan pengembalian dikenakan biaya sesuai tarif harian.</li>
            <li>Kendaraan tidak boleh dipindahtangankan, digadaikan, atau disewakan kembali.</li>
            <li>Pembatalan dan pengembalian dana mengikuti kebijakan pembatalan Numpang ID.</li></ol>
        ${lampiran.map(m => `<h3>Lampiran: ${esc(m.judul)} (${esc(m.jenis)} v${m.versi || 1})</h3><ol>${(m.pasal || []).map(p => `<li>${esc(p)}</li>`).join("")}</ol>`).join("")}
        <p>Dengan menandatangani dokumen ini, kedua pihak menyatakan memahami dan menyetujui seluruh ketentuan.</p>
        ${ttd("Pihak Pertama<br>Numpang ID<br>(" + esc(user.nama) + ")", "Pihak Kedua<br>Penyewa<br>(" + esc(b.pelanggan) + ")")}
        <p class="cat">Draf standar. Mohon ditinjau pihak berwenang sebelum dipakai secara resmi.</p>`;
}

function dokSJ(b) {
    const a = U.cariArmada(b.armadaId) || {}, no = nomor(b.id, "sj");
    const cek = ["Kilometer awal / akhir", "Bahan bakar", "STNK dan kunci", "Dongkrak, ban serep, segitiga", "Kondisi bodi (catat goresan)", "Kebersihan interior"];
    return `<h2>SURAT JALAN KENDARAAN</h2><p class="c">No. ${esc(no)} | Dicetak ${esc(tanggal(hariIni()))}</p>
        <table>${baris("Kode booking", b.id)}${baris("Penyewa", b.pelanggan + " (" + (b.kontak || "-") + ")")}${baris("Kendaraan", (a.nama || "") + " - " + (a.plat || ""))}
            ${baris("Periode", tanggal(b.mulai) + " s/d " + tanggal(b.selesai))}${baris("Layanan", b.layanan + (b.sopirNama ? " - " + b.sopirNama : ""))}${baris("Serah terima", (b.lokasi || "-") + " " + (b.jam || ""))}</table>
        <h3>Pemeriksaan serah terima</h3><table class="t"><tr><th>Item</th><th>Keluar</th><th>Kembali</th></tr>${cek.map(i => `<tr><td style="text-align:left">${i}</td><td></td><td></td></tr>`).join("")}</table>
        ${ttd("Penyewa<br>(" + esc(b.pelanggan) + ")", "Admin Numpang ID<br>(" + esc(user.nama) + ")", "Petugas Lapangan<br>(..................)")}`;
}

function dokPKS(k) {
    const no = nomor(k.id, "pks");
    const biaya = k.skema === SKEMA[0] ? `Bagi hasil ${k.nilai}% dari pendapatan sewa kendaraan setelah dikurangi biaya operasional.`
        : k.skema === SKEMA[1] ? `Sewa tetap ${rupiah(k.nilai)} per bulan, dibayarkan paling lambat tanggal 5 bulan berikutnya.` : "Tanpa biaya (pinjam pakai).";
    return `<h2>PERJANJIAN KERJA SAMA</h2><p class="c">${esc(k.jenis)} | No. ${esc(no)}</p>
        <table>${baris("PIHAK PERTAMA", "Numpang ID")}${baris("PIHAK KEDUA", k.mitra)}${baris("Kontak", k.kontak || "-")}${baris("Kendaraan / aset", k.kendaraan + (k.plat ? " - " + k.plat : "") + (k.tahun ? " (" + k.tahun + ")" : ""))}
            ${baris("Jangka waktu", tanggal(k.mulai) + " s/d " + tanggal(k.selesai))}${baris("Skema", k.skema)}${baris("Persetujuan Owner", k.diputus ? tanggal(k.diputus) : "-")}</table>
        <h3>Ketentuan</h3><ol>
            <li>Objek perjanjian adalah ${esc(k.kendaraan)} yang dikelola dan disewakan oleh Pihak Pertama kepada pihak ketiga selama jangka waktu perjanjian.</li>
            <li>${esc(biaya)}</li>
            <li>Pihak Kedua menjamin kendaraan/aset adalah miliknya yang sah, dokumen (STNK, pajak) lengkap, dan tidak dalam sengketa.</li>
            <li>Perawatan rutin dan servis berkala dilakukan sesuai kesepakatan; kerusakan akibat pemakaian penyewa ditanggung penyewa.</li>
            <li>Pemeriksaan kondisi unit oleh Staff Lapangan dilakukan sebelum unit masuk daftar armada.</li>
            <li>Pengakhiran sebelum waktunya dilakukan dengan pemberitahuan tertulis dan penyelesaian hak kedua pihak.</li>
            ${k.ketentuan ? `<li>Ketentuan tambahan: ${esc(k.ketentuan)}</li>` : ""}</ol>
        ${ttd("Pihak Pertama<br>Numpang ID<br>(" + esc(user.nama) + ")", "Pihak Kedua<br>(" + esc(k.mitra) + ")")}
        <p class="cat">Draf standar. Mohon ditinjau pihak berwenang sebelum dipakai secara resmi.</p>`;
}

/* ---------- Kerja sama: data dan sinkron status dari Owner ---------- */
function ksList() {
    const list = baca(KEY_KS, []), tiket = baca(K.tiket, []); let ubah = false;
    list.forEach(k => {
        if (k.status !== "Menunggu persetujuan") return;
        const t = tiket.find(x => x.id === k.tiketId);
        if (t && (t.status === "Disetujui" || t.status === "Ditolak")) { k.status = t.status; k.diputus = t.diputus || new Date().toISOString(); ubah = true; }
    });
    if (ubah) tulis(KEY_KS, list);
    return list;
}
AD.ksList = ksList;

/* ---------- Halaman ---------- */
AD.halaman["Kontrak dan surat jalan"] = function () {
    const aktif = U.bookingList().filter(b => b.status === "Disetujui" && b.selesai >= hariIni());
    const rec = baca(KEY_NO, {}), ks = ksList();
    const kartu = [["Booking aktif", aktif.length], ["MoU belum ditandatangani", aktif.filter(b => !(rec[b.id] || {}).ttd).length],
        ["Kerja sama menunggu Owner", ks.filter(k => k.status === "Menunggu persetujuan").length], ["Kerja sama disetujui", ks.filter(k => k.status === "Disetujui").length]];
    return `
        <section class="dashboard-panel"><h3>Kontrak dan Surat Jalan</h3>
            <div class="ow-stat-grid">${kartu.map(r => `<article class="it-ringkas"><small>${r[0]}</small><strong>${r[1]}</strong></article>`).join("")}</div>
            <div class="jd-tabs">${[["Penyewa", "MoU dan surat jalan penyewa"], ["Kerja sama", "Kerja sama dan sewa aset"]].map(t =>
                `<button type="button" class="it-tombol ${t[0] === KT.tab ? "" : "sekunder"}" data-aksi="ktTab" data-tab="${t[0]}">${t[1]}</button>`).join("")}</div>
        </section>
        ${KT.tab === "Penyewa" ? tabPenyewa() : tabKerjaSama()}`;
};
AD.aksi.ktTab = el => { KT.tab = el.dataset.tab; AD.segarkan(); };

function tabPenyewa() {
    const rec = baca(KEY_NO, {});
    const data = U.bookingList().filter(b => b.status === "Disetujui" && b.selesai >= tambahHari(-14)).sort((a, b) => a.mulai.localeCompare(b.mulai));
    return `
        <section class="dashboard-panel"><h3>MoU Kendaraan dengan Penyewa dan Surat Jalan</h3>
            <p>Dibuat dari booking yang sudah di-ACC. Pasal MoU/peraturan dari Owner yang berstatus Aktif otomatis dilampirkan. Cetak lalu simpan sebagai PDF lewat dialog cetak browser.</p>
            <div style="overflow-x:auto"><table class="it-tabel"><thead><tr><th>Booking</th><th>Penyewa</th><th>Unit</th><th>Periode</th><th>MoU</th><th>Surat jalan</th><th>Aksi</th></tr></thead><tbody>
            ${data.map(b => {
                const r = rec[b.id] || {}, id = esc(b.id), lamp = mouOwner(b.armadaId).length;
                return `<tr><td>${id}</td><td>${esc(b.pelanggan)}<br><small>${esc(b.layanan)}</small></td><td>${esc(U.namaArmada(b.armadaId))}</td>
                    <td>${tanggal(b.mulai)} - ${tanggal(b.selesai)}</td>
                    <td>${r.mou ? esc(r.mou) : "-"}<br>${r.ttd ? tag("Sudah TTD", "hijau") : r.mou ? tag("Belum TTD", "kuning") : ""}<br><small>${lamp} lampiran Owner</small></td>
                    <td>${r.sj ? esc(r.sj) : "-"}</td>
                    <td><div class="it-aksi"><button class="it-kecil" data-aksi="ktMou" data-id="${id}">MoU</button>
                        <button class="it-kecil" data-aksi="ktSj" data-id="${id}">Surat jalan</button>
                        ${r.mou && !r.ttd ? `<button class="it-kecil hijau" data-aksi="ktTtd" data-id="${id}" data-ref="${id}">Tandai sudah TTD</button>` : ""}</div></td></tr>`;
            }).join("") || '<tr><td colspan="7">Belum ada booking yang disetujui.</td></tr>'}</tbody></table></div>
        </section>`;
}
AD.aksi.ktMou = el => { const b = U.cariBooking(el.dataset.id); if (b) { cetak("MoU " + b.id, dokMou(b)); AD.segarkan(); } };
AD.aksi.ktSj = el => { const b = U.cariBooking(el.dataset.id); if (b) { cetak("Surat jalan " + b.id, dokSJ(b)); AD.segarkan(); } };
AD.aksi.ktTtd = el => {
    const m = baca(KEY_NO, {}), r = m[el.dataset.ref];
    if (!r) return;
    r.ttd = true; r.ttdAt = new Date().toISOString(); tulis(KEY_NO, m);
    AD.segarkan("Dokumen ditandai sudah ditandatangani.");
};

function tabKerjaSama() {
    const ks = ksList(), rec = baca(KEY_NO, {});
    return `
        <section class="dashboard-panel"><h3>Ajukan Kerja Sama / Sewa Aset</h3>
            <p>Untuk kerja sama peminjaman mobil mitra yang disewakan, atau menyewa aset pihak lain. Pengajuan dikirim ke Owner dan muncul di menu Persetujuan Owner.</p>
            <form data-form="kerjasama" class="it-form"><div class="it-grid">
                <label>Jenis<select name="jenis">${JENIS_KS.map(j => `<option>${j}</option>`).join("")}</select></label>
                <label>Nama mitra / pemilik <input name="mitra" required></label>
                <label>No. WhatsApp mitra <input name="kontak" required placeholder="08xxxxxxxxxx"></label>
                <label>Kendaraan / aset <input name="kendaraan" required placeholder="Toyota Innova Zenix"></label>
                <label>Plat nomor (jika kendaraan) <input name="plat" placeholder="H 1234 XY"></label>
                <label>Tahun <input type="number" name="tahun" min="1990" max="2100"></label>
                <label>Skema<select name="skema">${SKEMA.map(s => `<option>${s}</option>`).join("")}</select></label>
                <label>Nilai (persen atau rupiah) <input type="number" name="nilai" min="0" value="0" required></label>
                <label>Mulai <input type="date" name="mulai" min="${hariIni()}" value="${hariIni()}" required></label>
                <label>Selesai <input type="date" name="selesai" min="${hariIni()}" value="${tambahHari(365)}" required></label>
            </div>
            <label>Ketentuan tambahan <textarea name="ketentuan"></textarea></label>
            <button type="submit" class="it-tombol">Kirim Pengajuan ke Owner</button></form>
        </section>
        <section class="dashboard-panel"><h3>Daftar Pengajuan (${ks.length})</h3>
            ${ks.map(k => {
                const id = esc(k.id), r = rec[k.id] || {};
                return `<div class="it-tiket-mini" style="align-items:flex-start"><div style="flex:1;min-width:240px">
                    <strong>${id} · ${esc(k.mitra)}</strong> ${tag(k.status, KELAS_KS[k.status])}<br>
                    <small>${esc(k.jenis)} · ${esc(k.kendaraan)}${k.plat ? " (" + esc(k.plat) + ")" : ""}</small><br>
                    <small>${esc(k.skema)}: ${k.skema === SKEMA[0] ? esc(k.nilai) + "%" : rupiah(k.nilai)} · ${tanggal(k.mulai)} - ${tanggal(k.selesai)}</small><br>
                    <small>Diajukan ${U.waktu(k.dibuat)} oleh ${esc(k.oleh)}${r.pks ? " · " + esc(r.pks) : ""}${r.ttd ? " · sudah TTD" : ""}</small></div>
                    <div class="it-aksi">
                        ${k.status === "Menunggu persetujuan" ? `<button class="it-kecil" data-aksi="ktIngatkan" data-id="${id}">Ingatkan Owner</button>` : ""}
                        ${k.status === "Disetujui" ? `<button class="it-kecil" data-aksi="ktPks" data-id="${id}">Cetak perjanjian</button>
                            ${r.pks && !r.ttd ? `<button class="it-kecil hijau" data-aksi="ktTtd" data-ref="${id}">Tandai sudah TTD</button>` : ""}
                            ${k.plat && !k.armadaDiajukan ? `<button class="it-kecil" data-aksi="ktDaftarArmada" data-id="${id}">Daftarkan unit ke armada</button>` : ""}
                            ${k.armadaDiajukan ? tag("Unit diajukan ke Owner", "biru") : ""}` : ""}
                        ${k.status !== "Ditolak" && k.status !== "Dibatalkan" ? `<button class="it-kecil" style="background:#dc2626" data-aksi="buka" data-h="Pembatalan dan refund">Batalkan / refund</button>` : ""}
                    </div></div>`;
            }).join("") || "<p>Belum ada pengajuan kerja sama.</p>"}
        </section>`;
}

AD.form.kerjasama = function (f) {
    const v = n => f.elements[n].value.trim();
    if (v("selesai") < v("mulai")) return AD.segarkan("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    const plat = v("plat");
    if (plat && U.armada().some(a => normalPlat(a.plat) === normalPlat(plat))) return AD.segarkan("Plat nomor itu sudah terdaftar di armada.");
    const nilai = Number(v("nilai")) || 0;
    if (v("skema") === SKEMA[0] && (nilai < 0 || nilai > 100)) return AD.segarkan("Bagi hasil harus antara 0 sampai 100 persen.");

    const list = baca(KEY_KS, []), tiket = baca(K.tiket, []);
    const id = U.buatId("KS", list), idTiket = U.buatId("TM", tiket);
    const ringkas = `${v("jenis")} dengan ${v("mitra")}. Aset: ${v("kendaraan")}${plat ? " (" + plat + ")" : ""}. Skema ${v("skema")}: ${v("skema") === SKEMA[0] ? nilai + "%" : rupiah(nilai)}. Periode ${tanggal(v("mulai"))} - ${tanggal(v("selesai"))}.`;

    list.unshift({ id, jenis: v("jenis"), mitra: v("mitra"), kontak: v("kontak"), kendaraan: v("kendaraan"), plat, tahun: Number(v("tahun")) || null,
        skema: v("skema"), nilai, mulai: v("mulai"), selesai: v("selesai"), ketentuan: v("ketentuan"),
        status: "Menunggu persetujuan", tiketId: idTiket, dibuat: new Date().toISOString(), oleh: user.nama });
    tulis(KEY_KS, list);

    tiket.unshift({ id: idTiket, dari: "administrasi", pelapor: user.nama, judul: "Pengajuan kerja sama: " + v("mitra"), kategori: "Permintaan persetujuan",
        deskripsi: ringkas + " (ID " + id + ")", tujuan: ["owner"], prioritas: "Penting", status: "Menunggu persetujuan", waktu: new Date().toISOString(), kerjasamaId: id });
    tulis(K.tiket, tiket);

    U.kirim(["owner"], "Pengajuan Kerja Sama: " + v("mitra"), ringkas + " Mohon diputuskan di menu Persetujuan.", "Tugas");
    AD.segarkan("Pengajuan " + id + " dikirim ke Owner.");
};

AD.aksi.ktIngatkan = function (el) {
    const k = ksList().find(x => x.id === el.dataset.id);
    if (!k) return;
    U.kirim(["owner"], "Pengingat: Pengajuan Kerja Sama " + k.mitra, "Pengajuan " + k.id + " masih menunggu keputusan Owner.", "Tugas");
    AD.segarkan("Pengingat dikirim ke Owner.");
};
AD.aksi.ktPks = function (el) {
    const k = ksList().find(x => x.id === el.dataset.id);
    if (!k || k.status !== "Disetujui") return AD.segarkan("Perjanjian hanya bisa dicetak setelah Owner menyetujui.");
    cetak("Perjanjian kerja sama " + k.id, dokPKS(k)); AD.segarkan();
};
AD.aksi.ktDaftarArmada = function (el) {
    const k = ksList().find(x => x.id === el.dataset.id);
    if (!k || k.status !== "Disetujui") return AD.segarkan("Kerja sama belum disetujui Owner.");
    const peng = baca(KEY_PENGAJUAN, []);
    if (U.armada().some(a => normalPlat(a.plat) === normalPlat(k.plat)) || peng.some(p => p.status === "Menunggu" && normalPlat(p.plat) === normalPlat(k.plat))) {
        return AD.segarkan("Plat nomor sudah terdaftar atau sedang diajukan.");
    }
    peng.unshift({ id: U.buatId("PA", peng), plat: k.plat.toUpperCase(), nama: k.kendaraan, jenis: U.master("Kategori mobil")[0] || "MPV", tahun: k.tahun || new Date().getFullYear(), km: 0,
        pemilik: "Mitra: " + k.mitra, mouIds: [], catatan: "Dari kerja sama " + k.id + ". Mohon isi jenis dan kilometer saat pemeriksaan.", pengaju: user.nama, status: "Menunggu", waktu: new Date().toISOString() });
    tulis(KEY_PENGAJUAN, peng);
    const list = baca(KEY_KS, []), x = list.find(z => z.id === k.id); x.armadaDiajukan = true; tulis(KEY_KS, list);
    U.kirim(["owner"], "Pengajuan Armada Mitra: " + k.kendaraan, `Unit ${k.kendaraan} (${k.plat}) milik ${k.mitra} diajukan masuk armada dari kerja sama ${k.id}.`, "Tugas");
    AD.segarkan("Unit diajukan ke Owner untuk masuk daftar armada.");
};

})();