/* =====================================================
   NUMPANG ID - ADMINISTRASI: PEMBATALAN DAN REFUND
   Satu pintu untuk pembatalan: penyewaan, kerja sama,
   dan layanan sopir. Refund otomatis diajukan ke Keuangan.
===================================================== */
(function () {
if (typeof ROLE === "undefined" || ROLE !== "administrasi" || !window.AD) return;

const U = AD.u, esc = U.esc, baca = U.baca, tulis = U.tulis, K = U.K;
const rupiah = U.rupiah, tanggal = U.tanggal, hariIni = U.hariIni;
const KEY_BATAL = "numpangPembatalan", KEY_KS = "numpangKerjaSama";
const RF = { jenis: "Penyewaan" };
const tag = (t, k) => `<span class="jd-tag ${k || "abu"}">${esc(t)}</span>`;
const JENIS = ["Penyewaan", "Kerja sama", "Sopir"];
const PENYEBAB = [["mundur", "Sopir mundur / berhalangan (booking kembali ke Menunggu, cari pengganti)"],
    ["pelanggan", "Pelanggan membatalkan layanan sopir (jadi lepas kunci, berkas diperiksa ulang)"]];

/* Kebijakan saran refund: dari jumlah yang sudah dibayar */
function persenKebijakan(b) {
    const sisa = U.selisihHari(hariIni(), b.mulai);
    return sisa >= 7 ? 100 : sisa >= 3 ? 75 : sisa >= 1 ? 50 : 0;
}

function pilihan(jenis) {
    const sekarang = hariIni();
    if (jenis === "Kerja sama") {
        const ks = AD.ksList ? AD.ksList() : baca(KEY_KS, []);
        return ks.filter(k => k.status === "Disetujui" || k.status === "Menunggu persetujuan").map(k => ({
            id: k.id, teks: `${k.id} · ${k.mitra} · ${k.kendaraan} (${k.status})`, saran: 0,
            info: "Isi nominal bila ada deposit atau biaya yang dikembalikan ke mitra."
        }));
    }
    const aktif = U.bookingList().filter(b => (b.status === "Menunggu" || b.status === "Disetujui") && b.selesai >= sekarang);
    if (jenis === "Sopir") {
        return aktif.filter(b => b.layanan === "Dengan supir" && b.sopirId).map(b => ({
            id: b.id, teks: `${b.id} · ${b.pelanggan} · sopir ${b.sopirNama} · ${U.periode(b)}`, saran: 0,
            info: "Untuk 'pelanggan membatalkan layanan sopir', isi pengurangan tagihan (biaya sopir). Refund dihitung dari kelebihan bayar."
        }));
    }
    return aktif.map(b => {
        const p = persenKebijakan(b);
        return { id: b.id, teks: `${b.id} · ${b.pelanggan} · ${U.namaArmada(b.armadaId)} · dibayar ${rupiah(b.dibayar)}`, saran: Math.round(b.dibayar * p / 100),
            info: `Saran kebijakan: ${p}% dari ${rupiah(b.dibayar)} = ${rupiah(Math.round(b.dibayar * p / 100))} (H-7: 100%, H-3 s/d H-6: 75%, H-1 s/d H-2: 50%, hari H: 0%). Boleh diubah.` };
    });
}
const opsiHtml = daftar => daftar.length
    ? '<option value="">Pilih...</option>' + daftar.map(o => `<option value="${esc(o.id)}" data-saran="${o.saran}" data-info="${esc(o.info)}">${esc(o.teks)}</option>`).join("")
    : '<option value="">Tidak ada data yang bisa dibatalkan</option>';

const records = () => { const d = baca(KEY_BATAL, []); return Array.isArray(d) ? d : []; };
const refundKeu = () => ((baca(K.keuangan, {}) || {}).refund) || [];

AD.halaman["Pembatalan dan refund"] = function () {
    const rec = records(), rf = refundKeu();
    const statusRf = r => { const x = rf.find(y => y.id === r.refundId); return x ? x.status : "-"; };
    const menunggu = rec.filter(r => r.refundId && statusRf(r) === "Menunggu").length;
    const totalRf = rec.reduce((t, r) => t + Number(r.jumlah || 0), 0);
    const kartu = [["Pembatalan tercatat", rec.length], ["Refund diproses Keuangan", menunggu], ["Total refund diajukan", rupiah(totalRf)]];

    return `
        <section class="dashboard-panel"><h3>Pembatalan dan Refund</h3>
            <p>Satu form untuk semua pembatalan: penyewaan, kerja sama, atau layanan sopir. Refund otomatis diajukan ke Staff Keuangan.</p>
            <div class="ow-stat-grid">${kartu.map(r => `<article class="it-ringkas"><small>${r[0]}</small><strong>${r[1]}</strong></article>`).join("")}</div>
        </section>
        <section class="dashboard-panel"><h3>Ajukan Pembatalan</h3>
            <form data-form="rfBatal" class="it-form"><div class="it-grid">
                <label>Jenis<select name="jenis" data-ubah="rfJenis">${JENIS.map(j => `<option ${j === RF.jenis ? "selected" : ""}>${j}</option>`).join("")}</select></label>
                <label>Yang dibatalkan<select name="objek" data-ubah="rfObjek" required>${opsiHtml(pilihan(RF.jenis))}</select></label>
                <label id="rfPenyebabBox" style="display:${RF.jenis === "Sopir" ? "" : "none"}">Penyebab
                    <select name="penyebab">${PENYEBAB.map(p => `<option value="${p[0]}">${p[1]}</option>`).join("")}</select></label>
                <label>Nominal refund / pengurangan (Rp)<input type="number" name="jumlah" min="0" value="0" required></label>
            </div>
            <p class="it-catatan" id="rfInfo">Pilih data yang akan dibatalkan.</p>
            <label>Alasan pembatalan<input name="alasan" required></label>
            <button type="submit" class="it-tombol" style="background:#dc2626">Batalkan dan ajukan refund</button></form>
        </section>
        <section class="dashboard-panel"><h3>Riwayat Pembatalan dan Refund</h3>
            <div style="overflow-x:auto"><table class="it-tabel"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Referensi</th><th>Pihak</th><th>Alasan</th><th>Refund</th><th>Status refund</th><th>Oleh</th></tr></thead><tbody>
            ${rec.map(r => `<tr><td>${U.waktu(r.waktu)}</td><td>${esc(r.jenis)}</td><td>${esc(r.ref)}</td><td>${esc(r.pihak)}</td><td>${esc(r.alasan)}</td>
                <td>${rupiah(r.jumlah)}</td><td>${r.refundId ? tag(statusRf(r), statusRf(r) === "Selesai" ? "hijau" : "kuning") : tag("Tanpa refund", "abu")}</td><td>${esc(r.oleh)}</td></tr>`).join("") ||
                '<tr><td colspan="8">Belum ada pembatalan.</td></tr>'}</tbody></table></div>
        </section>`;
};

/* Ganti jenis: perbarui pilihan tanpa render ulang agar isian tidak hilang */
AD.ubah.rfJenis = function (el) {
    RF.jenis = el.value;
    const f = el.form;
    f.elements.objek.innerHTML = opsiHtml(pilihan(RF.jenis));
    f.elements.jumlah.value = 0;
    document.getElementById("rfPenyebabBox").style.display = RF.jenis === "Sopir" ? "" : "none";
    document.getElementById("rfInfo").textContent = "Pilih data yang akan dibatalkan.";
};
AD.ubah.rfObjek = function (el) {
    const o = el.selectedOptions[0], f = el.form;
    f.elements.jumlah.value = o && o.dataset.saran ? o.dataset.saran : 0;
    document.getElementById("rfInfo").textContent = (o && o.dataset.info) || "Pilih data yang akan dibatalkan.";
};

/* ---------- Pembantu ---------- */
function batalJadwal(bookingId) {
    const jd = baca(K.jadwal, []);
    jd.forEach(j => { if (j.bookingId === bookingId) j.status = "Dibatalkan"; });
    tulis(K.jadwal, jd);
}
function ajukanRefund(ref, pihak, jumlah, alasan, jenis) {
    if (!(jumlah > 0)) return "";
    const keu = baca(K.keuangan, {});
    keu.refund = keu.refund || [];
    const id = U.buatId("RF", keu.refund);
    keu.refund.unshift({ id, booking: ref, pelanggan: pihak, jumlah, alasan: `[${jenis}] ${alasan}`, status: "Menunggu", tanggal: hariIni() });
    tulis(K.keuangan, keu);
    U.kirim(["keuangan"], "Pengajuan Refund " + ref, `${pihak}: ${rupiah(jumlah)}. ${jenis}. Alasan: ${alasan}`, "Refund");
    return id;
}
function catatBatal(jenis, ref, pihak, alasan, jumlah, refundId) {
    const r = records();
    r.unshift({ id: U.buatId("PB", r), jenis, ref, pihak, alasan, jumlah, refundId, waktu: new Date().toISOString(), oleh: user.nama });
    tulis(KEY_BATAL, r);
}

/* ---------- Proses ---------- */
AD.form.rfBatal = function (f) {
    const jenis = f.elements.jenis.value, id = f.elements.objek.value;
    const jumlah = Number(f.elements.jumlah.value) || 0, alasan = f.elements.alasan.value.trim();
    if (!id) return AD.segarkan("Pilih data yang akan dibatalkan.");
    if (!alasan) return AD.segarkan("Alasan pembatalan wajib diisi.");

    if (jenis === "Penyewaan") {
        const b = U.cariBooking(id);
        if (!b || (b.status !== "Menunggu" && b.status !== "Disetujui")) return AD.segarkan("Booking tidak ditemukan atau sudah diproses.");
        if (jumlah > b.dibayar) return AD.segarkan(`Refund tidak boleh melebihi pembayaran (${rupiah(b.dibayar)}).`);
        if (!confirm(`Batalkan booking ${b.id} (${b.pelanggan}) dan ajukan refund ${rupiah(jumlah)}?`)) return;
        const sempat = b.status === "Disetujui";
        U.ubahBooking(id, x => { x.status = "Dibatalkan"; x.alasan = alasan; x.dibatalkanAt = new Date().toISOString(); U.catatRiwayat(x, `Dibatalkan. Alasan: ${alasan}. Refund ${rupiah(jumlah)}.`); });
        batalJadwal(id);
        if (sempat) U.kirim(["lapangan"], "Booking Dibatalkan: " + id, `${b.pelanggan} · ${U.namaArmada(b.armadaId)} · ${U.periode(b)} dibatalkan. Jadwal dihapus.`, "Tugas");
        const rid = ajukanRefund(id, b.pelanggan, jumlah, alasan, "Penyewaan");
        catatBatal("Penyewaan", id, b.pelanggan, alasan, jumlah, rid);
        U.bukaChat(b.kontak, U.PESAN.batal(b, jumlah));
        return AD.segarkan(`Booking ${id} dibatalkan${rid ? ", refund diajukan ke Keuangan" : ""}. Chat ke pelanggan dibuka.`);
    }

    if (jenis === "Kerja sama") {
        const list = baca(KEY_KS, []), k = list.find(x => x.id === id);
        if (!k) return AD.segarkan("Kerja sama tidak ditemukan.");
        if (!confirm(`Batalkan kerja sama ${k.id} dengan ${k.mitra}?`)) return;
        k.status = "Dibatalkan"; k.alasanBatal = alasan; k.dibatalkanAt = new Date().toISOString();
        tulis(KEY_KS, list);
        U.kirim(["owner"], "Kerja Sama Dibatalkan: " + k.mitra, `${k.id} (${k.kendaraan}) dibatalkan. Alasan: ${alasan}${k.armadaDiajukan ? ". Unit sudah pernah diajukan ke armada, mohon ditinjau." : ""}`, "Informasi");
        const rid = ajukanRefund(k.id, k.mitra, jumlah, alasan, "Kerja sama");
        catatBatal("Kerja sama", k.id, k.mitra, alasan, jumlah, rid);
        return AD.segarkan(`Kerja sama ${k.id} dibatalkan dan Owner diberi tahu${rid ? "; pengembalian dana diajukan ke Keuangan" : ""}.`);
    }

    /* Sopir */
    const b = U.cariBooking(id), penyebab = f.elements.penyebab.value;
    if (!b || !b.sopirId) return AD.segarkan("Booking dengan sopir tidak ditemukan.");
    if (penyebab === "pelanggan" && jumlah > b.total) return AD.segarkan("Pengurangan tagihan melebihi total.");
    if (!confirm(`Batalkan penugasan sopir ${b.sopirNama} pada booking ${b.id}?`)) return;
    const sopirLama = U.cariSopir(b.sopirId), namaLama = b.sopirNama, sempat = b.status === "Disetujui";
    let refund = 0;
    U.ubahBooking(id, x => {
        x.sopirId = null; x.sopirNama = null; x.sopirUsulan = null; x.status = "Menunggu"; x.disetujuiAt = null;
        if (penyebab === "pelanggan") {
            x.total = Math.max(0, x.total - jumlah);
            refund = Math.max(0, x.dibayar - x.total);
            x.dibayar -= refund;
            x.layanan = "Lepas kunci"; x.sopirStatus = "-"; x.berkasStatus = "Belum diperiksa";
        } else { x.sopirStatus = "Belum ditanya"; }
        U.catatRiwayat(x, `Penugasan sopir ${namaLama} dibatalkan (${penyebab === "mundur" ? "sopir mundur" : "pelanggan"}). ${alasan}`);
    });
    batalJadwal(id);
    if (sempat) U.kirim(["lapangan"], "Jadwal Berubah: " + id, `Penugasan sopir ${namaLama} dibatalkan. Booking kembali menunggu ACC.`, "Tugas");
    const rid = ajukanRefund(id, b.pelanggan, refund, alasan, "Sopir");
    catatBatal("Sopir", id, `${namaLama} (${b.pelanggan})`, alasan, refund, rid);
    if (penyebab === "pelanggan" && sopirLama) {
        U.bukaChat(sopirLama.telepon, `Halo ${namaLama}, penugasan booking ${id} (${U.periode(b)}) dibatalkan karena penyewa tidak jadi memakai sopir. Mohon maaf atas perubahannya.\n\nTerima kasih,\nAdmin Numpang ID`);
    }
    AD.segarkan(penyebab === "mundur"
        ? `Sopir dilepas. Booking ${id} kembali ke tab Booking (Konfirmasi sopir) untuk mencari pengganti.`
        : `Layanan sopir dibatalkan. Booking ${id} menjadi lepas kunci dan perlu diperiksa ulang${rid ? "; refund diajukan ke Keuangan" : ""}.`);
};

})();