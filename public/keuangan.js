/* =====================================================
   NUMPANG ID
   MODUL STAFF KEUANGAN - LENGKAP (INPUT, AKSI & INTEGRASI)
===================================================== */

const KEY_KEUANGAN = "numpangKeuangan";
const KEY_BOOKING_KEU = "numpangBooking";
const KEY_ARMADA_KEU = "numpangArmada";
const KEY_SOPIR_KEU = "numpangSopir";
const KEY_MASTER_KEU = "numpangMaster";
const KEY_TIKET_KEU = "numpangTiketMasuk";
const KEY_SISTEM_IT_KEU = "numpangSistemIT";
const KEY_DOKUMEN_KEU = "numpangDokumen";
const KEY_SERVIS_KEU = "numpangServis";

const KU = window.KU = {
    aktif: "Beranda",
    pesan: "",
    filterDari: "",
    filterSampai: "",
    tabAkuntansi: "Jurnal Umum",
    tabLaporan: "Laporan Pemasukan",
    asetEditId: "",
    asetJualId: "",
    asetPenggantiId: "",
    aksi: {},
    form: {}
};

/* =====================================================
   1. DATA DASAR & HELPERS
===================================================== */

function bacaLS(key, awal) {
    try {
        const v = JSON.parse(localStorage.getItem(key));
        return v === null || v === undefined ? awal : v;
    } catch {
        return awal;
    }
}

function tulisLS(key, nilai) {
    localStorage.setItem(key, JSON.stringify(nilai));
}

function dataKeuangan() {
    const awal = {
        uangMasuk: [],
        uangKeluar: [],
        bookingLunas: [],
        piutang: [],
        qris: [],
        payroll: [],
        aset: [],
        refund: [],
        jurnal: [],
        bagiHasil: []
    };
    const tersimpan = bacaLS(KEY_KEUANGAN, null);
    return { ...awal, ...(tersimpan || {}) };
}

function simpanDataKeuangan(data) {
    tulisLS(KEY_KEUANGAN, data);
}

function masterKeu(nama, fallback) {
    const m = bacaLS(KEY_MASTER_KEU, {});
    return Array.isArray(m[nama]) && m[nama].length ? m[nama] : fallback;
}

function formatRupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(angka) || 0);
}

function formatTanggal(tanggal) {
    if (!tanggal) return "-";
    const d = new Date(String(tanggal).slice(0, 10) + "T00:00:00");
    if (isNaN(d.getTime())) return String(tanggal);
    return d.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
}

function tanggalSekarang() {
    const d = new Date();
    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
    ].join("-");
}

function buatIdKeu(awalan, list) {
    const n = (Array.isArray(list) ? list.length : 0) + 1;
    return `${awalan}-${String(n).padStart(3, "0")}-${Date.now().toString(36).slice(-4)}`;
}

function jumlahData(data) {
    return Array.isArray(data) ? data.length : 0;
}

function totalNominal(data) {
    return (Array.isArray(data) ? data : []).reduce((total, item) => {
        return total + Number(
            item.jumlah ??
            item.nominal ??
            item.total ??
            item.gaji ??
            0
        );
    }, 0);
}

function statusLabel(status) {
    const s = String(status || "Belum tersedia");
    const hijau = ["Lunas", "Cocok", "Disetujui", "Sudah dibayar", "Selesai", "Baik", "Dibayar", "Aktif", "Cepat berputar"];
    const merah = ["Selisih", "Ditolak", "Belum bayar", "Rusak", "Terlambat", "Kedaluwarsa", "Siap peremajaan", "Lambat / Idle tinggi"];
    const kuning = ["Menunggu", "Menunggu persetujuan", "Belum diperiksa", "Belum lunas", "DP", "Servis", "Terkirim", "Segera habis", "Mendekati 5 tahun", "Terjual", "Normal"];
    const kls = hijau.includes(s) ? "hijau" : merah.includes(s) ? "merah" : kuning.includes(s) ? "kuning" : "";
    return `<span class="status-keuangan ${kls}">${escapeHTML(s)}</span>`;
}

const normalPlatKeu = p => String(p || "").toUpperCase().replace(/\s+/g, "");

function cariUnitArmada(aset, armadaList) {
    const list = armadaList || bacaLS(KEY_ARMADA_KEU, []);
    if (!aset) return null;
    return list.find(u => (aset.armadaId && u.id === aset.armadaId) || (aset.plat && normalPlatKeu(u.plat) === normalPlatKeu(aset.plat))) || null;
}

function selisihHariKeu(a, b) {
    if (!a || !b) return 0;
    return Math.round((new Date(String(b).slice(0, 10) + "T00:00:00") - new Date(String(a).slice(0, 10) + "T00:00:00")) / 86400000);
}

function hitungUmurTahun(tglPerolehan) {
    if (!tglPerolehan) return null;
    const hari = selisihHariKeu(tglPerolehan, tanggalSekarang());
    return Math.max(0, Number((hari / 365).toFixed(1)));
}

function hitungInfoAset(aset, armadaList) {
    const arm = cariUnitArmada(aset, armadaList);
    const terjual = aset.statusAset === "Terjual" || aset.kondisi === "Terjual";
    const perusahaan = aset.kepemilikan === "Perusahaan";
    const harga = Number(aset.harga || 0);
    const nilaiResidu = Math.min(harga, Math.max(0, Number(aset.nilaiResidu || 0)));
    const estimasiTotalKm = Math.max(1, Number(aset.estimasiTotalKm || 200000));
    const akumulasi = Math.max(0, Number(aset.akumulasiPenyusutan || 0));
    const kmSaatIni = arm ? Number(arm.km || 0) : Number(aset.kmTerakhirSusut ?? aset.kmAwal ?? 0);
    const kmAwal = Number(aset.kmAwal ?? 0);
    const kmTerakhir = Number(aset.kmTerakhirSusut ?? kmAwal);
    const kmPeriode = Math.max(0, kmSaatIni - kmTerakhir);
    const kmTerpakaiTotal = Math.max(0, kmSaatIni - kmAwal);

    const nilaiDisusutkan = Math.max(0, harga - nilaiResidu);
    const tarifPerKm = nilaiDisusutkan > 0 ? nilaiDisusutkan / estimasiTotalKm : 0;
    const sisaBisaSusut = Math.max(0, nilaiDisusutkan - akumulasi);
    const estimasiSusut = (!terjual && perusahaan) ? Math.min(sisaBisaSusut, Math.round(tarifPerKm * kmPeriode)) : 0;
    const nilaiBuku = Math.max(0, harga - akumulasi);

    const targetTahun = Math.max(1, Number(aset.umurEkonomisTahun || 5));
    const umurTahun = hitungUmurTahun(aset.tanggalPerolehan);
    const siapPeremajaan = !terjual && perusahaan && ((umurTahun !== null && umurTahun >= targetTahun) || (harga > 0 && kmTerpakaiTotal >= estimasiTotalKm));
    const mendekatiPeremajaan = !terjual && !siapPeremajaan && perusahaan && umurTahun !== null && umurTahun >= targetTahun - 0.5;
    const statusSiklus = terjual ? "Terjual" : siapPeremajaan ? "Siap peremajaan" : mendekatiPeremajaan ? "Mendekati 5 tahun" : "Aktif";

    return {
        arm, terjual, perusahaan, harga, nilaiResidu, estimasiTotalKm, akumulasi,
        kmSaatIni, kmAwal, kmTerakhir, kmPeriode, kmTerpakaiTotal,
        tarifPerKm, estimasiSusut, nilaiBuku, targetTahun, umurTahun,
        siapPeremajaan, mendekatiPeremajaan, statusSiklus
    };
}

function dokumenPerluBayar() {
    const skrg = tanggalSekarang();
    const doks = bacaLS(KEY_DOKUMEN_KEU, []);
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    return doks.map(dok => {
        const sisa = selisihHariKeu(skrg, dok.berlaku);
        const a = arms.find(u => u.id === dok.armadaId);
        return {
            ...dok,
            sisa,
            armadaNama: a ? `${a.nama} (${a.plat})` : dok.armadaId,
            statusDok: sisa < 0 ? "Kedaluwarsa" : sisa <= 30 ? "Segera habis" : "Aktif"
        };
    }).filter(x => x.sisa <= 30).sort((a, b) => a.sisa - b.sisa);
}

function kirimNotifBanyak(penerimaList, judul, pesan, kategori) {
    const semua = ambilNotifikasi();
    penerimaList.forEach(role => {
        semua.push({
            id: Date.now() + "-" + role + "-" + Math.random().toString(36).slice(2, 7),
            pengirim: (typeof user !== "undefined" && user && user.nama) || "Staff Keuangan",
            penerima: role,
            judul,
            pesan,
            kategori: kategori || "Informasi",
            waktu: new Date().toISOString(),
            dibaca: false
        });
    });
    simpanNotifikasi(semua);
    tampilkanNotifikasi();
}

function tambahJurnalOtomatis(d, tgl, akunDebit, akunKredit, keterangan, nominal) {
    const nilai = Number(nominal || 0);
    if (!(nilai > 0)) return;
    d.jurnal = d.jurnal || [];
    const no = "JU-" + String(Math.floor(d.jurnal.length / 2) + 1).padStart(4, "0");
    d.jurnal.unshift(
        { tanggal: tgl, nomor: no, akun: akunKredit, keterangan, debit: 0, kredit: nilai },
        { tanggal: tgl, nomor: no, akun: akunDebit, keterangan, debit: nilai, kredit: 0 }
    );
}

function saringTanggal(list, field = "tanggal") {
    const dari = KU.filterDari;
    const sampai = KU.filterSampai;
    return (Array.isArray(list) ? list : []).filter(item => {
        const t = String(item[field] || "").slice(0, 10);
        if (!t && (dari || sampai)) return false;
        if (dari && t < dari) return false;
        if (sampai && t > sampai) return false;
        return true;
    });
}

function bookingBelumLunasList() {
    const arm = bacaLS(KEY_ARMADA_KEU, []);
    const namaArm = id => {
        const a = arm.find(x => x.id === id);
        return a ? `${a.nama} (${a.plat})` : String(id || "-");
    };
    return bacaLS(KEY_BOOKING_KEU, [])
        .filter(b => b.status === "Disetujui" && Number(b.total || 0) > Number(b.dibayar || 0))
        .map(b => ({
            id: b.id,
            pelanggan: b.pelanggan,
            kendaraan: namaArm(b.armadaId),
            total: Number(b.total || 0),
            dibayar: Number(b.dibayar || 0),
            sisa: Math.max(0, Number(b.total || 0) - Number(b.dibayar || 0)),
            jatuhTempo: b.batasBayar || b.mulai || "-"
        }));
}

function kosong(tulisan) {
    return `
        <div class="keuangan-kosong">
            <div class="ikon-kosong">📂</div>
            <strong>Belum ada data</strong>
            <p>${escapeHTML(tulisan)}</p>
        </div>
    `;
}

/* =====================================================
   2. KOMPONEN HALAMAN
===================================================== */

function kepalaHalaman(judul, deskripsi) {
    return `
        <div class="kepala-keuangan">
            <div>
                <h2>${escapeHTML(judul)}</h2>
                <p>${escapeHTML(deskripsi)}</p>
            </div>
            <div class="tanggal-keuangan">
                ${formatTanggal(tanggalSekarang())}
            </div>
        </div>
    `;
}

function kartuRingkasan(judul, nilai, ikon, warna) {
    return `
        <div class="kartu-keuangan ${warna || ""}">
            <div class="kartu-keuangan-ikon">${ikon}</div>
            <div>
                <small>${escapeHTML(judul)}</small>
                <h3>${escapeHTML(String(nilai))}</h3>
            </div>
        </div>
    `;
}

function panelKeuangan(judul, isi) {
    return `
        <section class="panel-keuangan">
            <div class="panel-keuangan-header">
                <h3>${escapeHTML(judul)}</h3>
            </div>
            ${isi}
        </section>
    `;
}

function tabelKosong(pesan, jumlahKolom = 5) {
    return `
        <tr>
            <td colspan="${jumlahKolom}">
                ${kosong(pesan)}
            </td>
        </tr>
    `;
}

function buatTabel(kolom, baris) {
    return `
        <div class="tabel-scroll">
            <table class="tabel-keuangan">
                <thead>
                    <tr>
                        ${kolom.map(x => `<th>${escapeHTML(x)}</th>`).join("")}
                    </tr>
                </thead>
                <tbody>
                    ${baris}
                </tbody>
            </table>
        </div>
    `;
}

function inputFilter() {
    return `
        <div class="filter-keuangan">
            <input type="date" id="filterDari" aria-label="Tanggal awal" value="${escapeHTML(KU.filterDari)}">
            <input type="date" id="filterSampai" aria-label="Tanggal akhir" value="${escapeHTML(KU.filterSampai)}">
            <button type="button" class="btn-keuangan" onclick="terapkanFilterKeuangan()">Terapkan</button>
            ${(KU.filterDari || KU.filterSampai)
                ? `<button type="button" class="btn-keuangan sekunder" onclick="resetFilterKeuangan()">Reset</button>`
                : ""}
        </div>
    `;
}

/* =====================================================
   3. BERANDA
===================================================== */

function halamanBerandaKeuangan() {
    const d = dataKeuangan();
    const masuk = totalNominal(d.uangMasuk);
    const keluar = totalNominal(d.uangKeluar);
    const saldo = masuk - keluar;

    const piutangManual = d.piutang.filter(x => x.status !== "Lunas")
        .reduce((t, x) => t + Math.max(0, Number(x.total || 0) - Number(x.dibayar || 0)), 0);
    const piutangBooking = bookingBelumLunasList().reduce((t, x) => t + x.sisa, 0);
    const totalPiutang = piutangManual + piutangBooking;

    const transaksi = [
        ...d.uangMasuk.map(x => ({ ...x, jenis: "Pemasukan" })),
        ...d.uangKeluar.map(x => ({ ...x, jenis: "Pengeluaran" }))
    ].sort((a, b) => new Date(b.tanggal || 0) - new Date(a.tanggal || 0)).slice(0, 5);

    const barisTransaksi = transaksi.length
        ? transaksi.map(x => `
            <tr>
                <td>${escapeHTML(x.id || "-")}</td>
                <td>${formatTanggal(x.tanggal)}</td>
                <td>${escapeHTML(x.keterangan || "-")}</td>
                <td>${statusLabel(x.jenis === "Pemasukan" ? "Lunas" : "Selisih")} <small>${escapeHTML(x.jenis)}</small></td>
                <td>${formatRupiah(x.jumlah)}</td>
            </tr>
        `).join("")
        : tabelKosong("Transaksi terbaru akan ditampilkan di sini.");

    const payrollMenunggu = d.payroll.filter(x => x.status === "Menunggu persetujuan").length;
    const payrollSiapBayar = d.payroll.filter(x => x.status === "Disetujui").length;
    const refundMenunggu = d.refund.filter(x => x.status === "Menunggu").length;
    const qrisBelum = d.qris.filter(x => x.status === "Belum diperiksa").length;
    const bkBelumLunas = bookingBelumLunasList().length;
    const dokJatuhTempo = dokumenPerluBayar().length;
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    const siapSusut = d.aset.reduce((t, a) => t + hitungInfoAset(a, arms).estimasiSusut, 0);
    const siapGanti = d.aset.filter(a => hitungInfoAset(a, arms).siapPeremajaan).length;

    return `
        ${kepalaHalaman("Ringkasan Keuangan", "Pantau kondisi keuangan dan kelola seluruh transaksi Numpang ID.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Total Uang Masuk", formatRupiah(masuk), "💰", "warna-hijau")}
            ${kartuRingkasan("Total Uang Keluar", formatRupiah(keluar), "💸", "warna-merah")}
            ${kartuRingkasan("Saldo Tercatat", formatRupiah(saldo), "🏦", "warna-biru")}
            ${kartuRingkasan("Total Piutang", formatRupiah(totalPiutang), "📋", "warna-oranye")}
        </div>

        <div class="grid-keuangan-dua">
            ${panelKeuangan(
                "Aktivitas Transaksi Terbaru",
                buatTabel(["ID Transaksi", "Tanggal", "Keterangan", "Jenis", "Nominal"], barisTransaksi)
            )}

            ${panelKeuangan(
                "Perlu Perhatian",
                `
                    <div class="informasi-keuangan">
                        <span>Payroll menunggu ACC Owner</span>
                        <span><strong>${payrollMenunggu}</strong> <button type="button" class="btn-keuangan kecil sekunder" data-aksi="bukaHalaman" data-h="Payroll">Buka</button></span>
                    </div>
                    <div class="informasi-keuangan">
                        <span>Payroll disetujui (siap bayar)</span>
                        <span><strong>${payrollSiapBayar}</strong> <button type="button" class="btn-keuangan kecil hijau" data-aksi="bukaHalaman" data-h="Payroll">Bayar</button></span>
                    </div>
                    <div class="informasi-keuangan">
                        <span>Refund menunggu proses</span>
                        <span><strong>${refundMenunggu}</strong> <button type="button" class="btn-keuangan kecil" data-aksi="bukaHalaman" data-h="Pembatalan dan refund">Proses</button></span>
                    </div>
                    <div class="informasi-keuangan">
                        <span>QRIS belum direkonsiliasi</span>
                        <span><strong>${qrisBelum}</strong> <button type="button" class="btn-keuangan kecil sekunder" data-aksi="bukaHalaman" data-h="Rekonsiliasi QRIS">Cek</button></span>
                    </div>
                    <div class="informasi-keuangan">
                        <span>Booking belum lunas</span>
                        <span><strong>${bkBelumLunas}</strong> <button type="button" class="btn-keuangan kecil sekunder" data-aksi="bukaHalaman" data-h="Rekap piutang">Lihat</button></span>
                    </div>
                    <div class="informasi-keuangan">
                        <span>Pajak / Asuransi ≤ 30 hari / lewat</span>
                        <span><strong>${dokJatuhTempo}</strong> <button type="button" class="btn-keuangan kecil" data-aksi="bukaHalaman" data-h="Uang keluar">Bayar</button></span>
                    </div>
                    <div class="informasi-keuangan">
                        <span>Penyusutan siap posting &amp; siklus 5 thn</span>
                        <span><strong>${formatRupiah(siapSusut)}${siapGanti ? ` · ${siapGanti} unit ≥5 thn` : ""}</strong> <button type="button" class="btn-keuangan kecil sekunder" data-aksi="bukaHalaman" data-h="Aset armada">Kelola</button></span>
                    </div>
                    <div class="informasi-keuangan" style="margin-top:8px">
                        <span>Sinkronisasi pembayaran &amp; booking website</span>
                        <span><button type="button" class="btn-keuangan kecil hijau" data-aksi="sinkronServerKeu">Sinkronkan Sekarang</button></span>
                    </div>
                `
            )}
        </div>

        ${typeof formLaporan === "function" ? formLaporan() : ""}
    `;
}

/* =====================================================
   4. BOOKING LUNAS
===================================================== */

function halamanBookingLunas() {
    const d = dataKeuangan();
    const list = saringTanggal(d.bookingLunas, "tanggal");

    const baris = list.length
        ? list.map(x => `
            <tr>
                <td>${escapeHTML(x.id || "-")}</td>
                <td>${escapeHTML(x.pelanggan || "-")}</td>
                <td>${escapeHTML(x.kendaraan || "-")}</td>
                <td>${formatRupiah(x.total || 0)}</td>
                <td>${formatTanggal(x.tanggal)}</td>
                <td>${statusLabel(x.status || "Lunas")}</td>
            </tr>
        `).join("")
        : tabelKosong("Booking lunas dari Administrasi atau pelunasan piutang akan muncul di sini.", 6);

    return `
        ${kepalaHalaman("Booking Lunas", "Daftar booking yang telah menyelesaikan seluruh pembayaran.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Total Booking Lunas", jumlahData(list), "🚘", "warna-biru")}
            ${kartuRingkasan("Total Pembayaran", formatRupiah(totalNominal(list)), "💰", "warna-hijau")}
        </div>

        ${panelKeuangan(
            "Daftar Pembayaran Booking",
            `
                <div class="filter-keuangan" style="justify-content:space-between;align-items:center">
                    ${inputFilter()}
                    <button type="button" class="btn-keuangan" data-aksi="sinkronBookingLunas">Sinkronkan Booking Lunas</button>
                </div>
                ${buatTabel(["ID Booking", "Pelanggan", "Kendaraan", "Total", "Tanggal", "Status"], baris)}
            `
        )}
    `;
}

/* =====================================================
   5. UANG MASUK
===================================================== */

function halamanUangMasuk() {
    const d = dataKeuangan();
    const list = saringTanggal(d.uangMasuk, "tanggal");
    const metode = masterKeu("Metode pembayaran", ["QRIS", "Transfer bank", "Tunai"]);

    const baris = list.length
        ? list.map(x => `
            <tr>
                <td>${escapeHTML(x.id || "-")}</td>
                <td>${formatTanggal(x.tanggal)}</td>
                <td>${escapeHTML(x.kategori || "-")}</td>
                <td>${escapeHTML(x.keterangan || "-")}</td>
                <td>${escapeHTML(x.metode || "-")}</td>
                <td>${formatRupiah(x.jumlah)}</td>
                <td><button type="button" class="btn-keuangan kecil merah" data-aksi="hapusUangMasuk" data-id="${escapeHTML(x.id)}">Hapus</button></td>
            </tr>
        `).join("")
        : tabelKosong("Belum ada transaksi pemasukan pada periode ini.", 7);

    return `
        ${kepalaHalaman("Uang Masuk", "Catat dan kelola seluruh pemasukan perusahaan (otomatis masuk jurnal).")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Total Pemasukan", formatRupiah(totalNominal(list)), "💰", "warna-hijau")}
            ${kartuRingkasan("Jumlah Transaksi", jumlahData(list), "🧾", "warna-biru")}
        </div>

        ${panelKeuangan(
            "Catat Uang Masuk Baru",
            `
                <form class="form-keuangan" data-form="tambahUangMasuk">
                    <label>Tanggal
                        <input type="date" name="tanggal" value="${tanggalSekarang()}" required>
                    </label>
                    <label>Kategori
                        <select name="kategori" required>
                            <option>Sewa kendaraan</option>
                            <option>Pelunasan booking</option>
                            <option>DP booking</option>
                            <option>Denda keterlambatan</option>
                            <option>Lainnya</option>
                        </select>
                    </label>
                    <label>Metode pembayaran
                        <select name="metode" required>
                            ${metode.map(m => `<option>${escapeHTML(m)}</option>`).join("")}
                        </select>
                    </label>
                    <label>Nominal (Rp)
                        <input type="number" name="jumlah" min="1000" step="1000" placeholder="500000" required>
                    </label>
                    <label style="grid-column:1 / -1">Keterangan
                        <input type="text" name="keterangan" placeholder="Contoh: Pelunasan BK-045 a.n. Budi" required>
                    </label>
                    <button type="submit" class="btn-keuangan">Simpan Uang Masuk</button>
                </form>
            `
        )}

        ${panelKeuangan(
            "Riwayat Uang Masuk",
            `
                ${inputFilter()}
                ${buatTabel(["ID", "Tanggal", "Kategori", "Keterangan", "Metode", "Nominal", "Aksi"], baris)}
            `
        )}
    `;
}

/* =====================================================
   6. UANG KELUAR
===================================================== */

function halamanUangKeluar() {
    const d = dataKeuangan();
    const list = saringTanggal(d.uangKeluar, "tanggal");
    const katList = [...new Set([...masterKeu("Kategori pengeluaran", ["Servis", "BBM", "Gaji", "Operasional"]), "Pajak & Asuransi", "Pembelian Aset", "Refund", "Pajak & STNK", "Bagi hasil", "Lainnya"])];
    const metode = masterKeu("Metode pembayaran", ["Transfer bank", "Tunai", "QRIS"]);
    const dokJatuhTempo = dokumenPerluBayar();

    const barisDok = dokJatuhTempo.length
        ? dokJatuhTempo.map(x => `
            <tr>
                <td>${escapeHTML(x.armadaNama)}</td>
                <td>${escapeHTML(x.jenis)}${x.jenisPolis && x.jenisPolis !== "-" ? ` <small>(${escapeHTML(x.jenisPolis)})</small>` : ""}</td>
                <td>${escapeHTML(x.nomor || "-")}${x.penanggung ? `<br><small>${escapeHTML(x.penanggung)}</small>` : ""}</td>
                <td>${formatTanggal(x.berlaku)}<br><small>${x.sisa < 0 ? "Lewat " + Math.abs(x.sisa) + " hari" : x.sisa + " hari lagi"}</small></td>
                <td>${formatRupiah(x.premi || 0)}</td>
                <td>${statusLabel(x.statusDok)}</td>
                <td><button type="button" class="btn-keuangan kecil hijau" data-aksi="bayarDokumen" data-id="${escapeHTML(x.id)}">Catat Bayar</button></td>
            </tr>
        `).join("")
        : tabelKosong("Tidak ada Pajak, STNK, KIR, atau Asuransi yang jatuh tempo dalam 30 hari ke depan.", 7);

    const baris = list.length
        ? list.map(x => `
            <tr>
                <td>${escapeHTML(x.id || "-")}</td>
                <td>${formatTanggal(x.tanggal)}</td>
                <td>${escapeHTML(x.kategori || "-")}</td>
                <td>${escapeHTML(x.keterangan || "-")}</td>
                <td>${escapeHTML(x.metode || "-")}</td>
                <td>${formatRupiah(x.jumlah)}</td>
                <td><button type="button" class="btn-keuangan kecil merah" data-aksi="hapusUangKeluar" data-id="${escapeHTML(x.id)}">Hapus</button></td>
            </tr>
        `).join("")
        : tabelKosong("Belum ada transaksi pengeluaran pada periode ini.", 7);

    return `
        ${kepalaHalaman("Uang Keluar", "Catat biaya operasional, servis, gaji, dan pengeluaran lainnya.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Total Pengeluaran", formatRupiah(totalNominal(list)), "💸", "warna-merah")}
            ${kartuRingkasan("Jumlah Transaksi", jumlahData(list), "🧾", "warna-oranye")}
        </div>

        ${panelKeuangan(
            "Catat Uang Keluar Baru",
            `
                <form class="form-keuangan" data-form="tambahUangKeluar">
                    <label>Tanggal
                        <input type="date" name="tanggal" value="${tanggalSekarang()}" required>
                    </label>
                    <label>Kategori
                        <select name="kategori" required>
                            ${katList.map(k => `<option>${escapeHTML(k)}</option>`).join("")}
                        </select>
                    </label>
                    <label>Metode pembayaran
                        <select name="metode" required>
                            ${metode.map(m => `<option>${escapeHTML(m)}</option>`).join("")}
                        </select>
                    </label>
                    <label>Nominal (Rp)
                        <input type="number" name="jumlah" min="1000" step="1000" placeholder="250000" required>
                    </label>
                    <label style="grid-column:1 / -1">Keterangan
                        <input type="text" name="keterangan" placeholder="Contoh: Ganti oli & servis rutin Toyota Avanza" required>
                    </label>
                    <button type="submit" class="btn-keuangan">Simpan Uang Keluar</button>
                </form>
            `
        )}

        ${panelKeuangan(
            "Jatuh Tempo Pajak, STNK, KIR & Asuransi (≤ 30 Hari / Lewat)",
            buatTabel(["Armada", "Dokumen", "Nomor / Penanggung", "Jatuh Tempo", "Estimasi Biaya / Premi", "Status", "Aksi"], barisDok)
        )}

        ${panelKeuangan(
            "Riwayat Uang Keluar",
            `
                ${inputFilter()}
                ${buatTabel(["ID", "Tanggal", "Kategori", "Keterangan", "Metode", "Nominal", "Aksi"], baris)}
            `
        )}
    `;
}

/* =====================================================
   7. REKONSILIASI QRIS
===================================================== */

function halamanRekonsiliasiQRIS() {
    const d = dataKeuangan();
    const cocok = d.qris.filter(x => x.status === "Cocok").length;
    const selisih = d.qris.filter(x => x.status === "Selisih").length;
    const belum = d.qris.filter(x => x.status === "Belum diperiksa").length;

    const baris = d.qris.length
        ? d.qris.map(x => `
            <tr>
                <td>${escapeHTML(x.id || "-")}</td>
                <td>${escapeHTML(x.booking || "-")}</td>
                <td>${escapeHTML(x.pelanggan || "-")}</td>
                <td>${formatRupiah(x.nominal || 0)}</td>
                <td>
                    <form data-form="cekQris" data-id="${escapeHTML(x.id)}" style="display:flex;gap:6px;align-items:center">
                        <input type="number" name="diterima" min="0" value="${Number(x.diterima || 0)}" style="width:110px;padding:6px 8px;border:1px solid #dce2ea;border-radius:6px">
                        <button type="submit" class="btn-keuangan kecil">Simpan</button>
                    </form>
                </td>
                <td>${formatRupiah(Number(x.nominal || 0) - Number(x.diterima || 0))}</td>
                <td>${statusLabel(x.status)}</td>
                <td>
                    ${x.status !== "Cocok" ? `<button type="button" class="btn-keuangan kecil hijau" data-aksi="cocokQris" data-id="${escapeHTML(x.id)}">Cocok</button>` : ""}
                    <button type="button" class="btn-keuangan kecil merah" data-aksi="hapusQris" data-id="${escapeHTML(x.id)}">Hapus</button>
                </td>
            </tr>
        `).join("")
        : tabelKosong("Belum ada transaksi QRIS untuk diperiksa.", 8);

    return `
        ${kepalaHalaman("Rekonsiliasi QRIS", "Pencocokan transaksi QRIS pelanggan dengan mutasi dana yang masuk.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Transaksi Cocok", cocok, "✅", "warna-hijau")}
            ${kartuRingkasan("Transaksi Selisih", selisih, "⚠️", "warna-merah")}
            ${kartuRingkasan("Belum Diperiksa", belum, "🔎", "warna-oranye")}
        </div>

        ${panelKeuangan(
            "Tambah / Tarik Transaksi QRIS",
            `
                <div style="margin-bottom:14px;display:flex;gap:10px;flex-wrap:wrap">
                    <button type="button" class="btn-keuangan" data-aksi="sinkronServerKeu">Sinkronkan dari Server &amp; Booking</button>
                    <button type="button" class="btn-keuangan sekunder" data-aksi="tarikQrisBooking">Tarik Pembayaran QRIS dari Booking</button>
                </div>
                <form class="form-keuangan" data-form="tambahQris">
                    <label>ID Booking / Referensi
                        <input type="text" name="booking" placeholder="BK-001" required>
                    </label>
                    <label>Nama Pelanggan
                        <input type="text" name="pelanggan" placeholder="Nama penyewa" required>
                    </label>
                    <label>Nominal Tagihan (Rp)
                        <input type="number" name="nominal" min="1000" required>
                    </label>
                    <label>Dana Diterima Mutasi (Rp)
                        <input type="number" name="diterima" min="0" value="0" required>
                    </label>
                    <button type="submit" class="btn-keuangan">Tambahkan ke Rekonsiliasi</button>
                </form>
            `
        )}

        ${panelKeuangan(
            "Daftar Transaksi QRIS",
            buatTabel(["ID QRIS", "Booking", "Pelanggan", "Nominal", "Dana Diterima", "Selisih", "Status", "Aksi"], baris)
        )}
    `;
}

/* =====================================================
   8. JURNAL DAN AKUNTANSI
===================================================== */

const DAFTAR_COA = [
    ["1-1001", "Kas", "Aset"],
    ["1-1002", "Bank / QRIS", "Aset"],
    ["1-1003", "Piutang Usaha", "Aset"],
    ["1-2001", "Aset Kendaraan", "Aset Tetap"],
    ["1-2002", "Akumulasi Penyusutan Kendaraan", "Aset Tetap (Kontra)"],
    ["2-1001", "Utang Refund Pelanggan", "Kewajiban"],
    ["2-1002", "Utang Gaji / Payroll", "Kewajiban"],
    ["3-1001", "Modal Pemilik", "Ekuitas"],
    ["4-1001", "Pendapatan Sewa Kendaraan", "Pendapatan"],
    ["4-1002", "Pendapatan Lain-lain", "Pendapatan"],
    ["4-1003", "Laba Penjualan Aset", "Pendapatan"],
    ["5-1001", "Beban Gaji / Payroll", "Beban"],
    ["5-1002", "Beban Servis & Perawatan", "Beban"],
    ["5-1003", "Beban BBM & Operasional", "Beban"],
    ["5-1004", "Beban Refund / Pengembalian", "Beban"],
    ["5-1005", "Beban Penyusutan Kendaraan", "Beban"],
    ["5-1006", "Beban Pajak & Asuransi", "Beban"],
    ["5-1007", "Rugi Penjualan Aset", "Beban"]
];

function renderSubAkuntansi(d) {
    const tab = KU.tabAkuntansi;

    if (tab === "Daftar Akun (COA)") {
        const rows = DAFTAR_COA.map(([kode, nama, kel]) => `
            <tr><td><strong>${escapeHTML(kode)}</strong></td><td>${escapeHTML(nama)}</td><td>${escapeHTML(kel)}</td></tr>
        `).join("");
        return panelKeuangan("Daftar Akun (Chart of Accounts)", buatTabel(["Kode", "Nama Akun", "Kelompok"], rows));
    }

    // Agregasi per akun untuk Buku Besar & Neraca Saldo
    const mapAkun = {};
    d.jurnal.forEach(j => {
        const akun = j.akun || "Tanpa Akun";
        if (!mapAkun[akun]) mapAkun[akun] = { debit: 0, kredit: 0, item: [] };
        mapAkun[akun].debit += Number(j.debit || 0);
        mapAkun[akun].kredit += Number(j.kredit || 0);
        mapAkun[akun].item.push(j);
    });

    if (tab === "Buku Besar") {
        const entries = Object.entries(mapAkun);
        if (!entries.length) return panelKeuangan("Buku Besar", kosong("Belum ada posting jurnal untuk ditampilkan di Buku Besar."));
        return entries.map(([akun, info]) => {
            const baris = info.item.map(x => `
                <tr>
                    <td>${formatTanggal(x.tanggal)}</td>
                    <td>${escapeHTML(x.nomor || "-")}</td>
                    <td>${escapeHTML(x.keterangan || "-")}</td>
                    <td>${formatRupiah(x.debit)}</td>
                    <td>${formatRupiah(x.kredit)}</td>
                </tr>
            `).join("");
            return panelKeuangan(
                `Akun: ${akun} (Saldo: ${formatRupiah(info.debit - info.kredit)})`,
                buatTabel(["Tanggal", "No. Jurnal", "Keterangan", "Debit", "Kredit"], baris)
            );
        }).join("");
    }

    if (tab === "Neraca Saldo") {
        const rows = Object.entries(mapAkun).map(([akun, info]) => `
            <tr>
                <td><strong>${escapeHTML(akun)}</strong></td>
                <td>${formatRupiah(info.debit)}</td>
                <td>${formatRupiah(info.kredit)}</td>
                <td>${formatRupiah(info.debit - info.kredit)}</td>
            </tr>
        `).join("");
        const totD = d.jurnal.reduce((t, x) => t + Number(x.debit || 0), 0);
        const totK = d.jurnal.reduce((t, x) => t + Number(x.kredit || 0), 0);
        return panelKeuangan(
            `Neraca Saldo · ${totD === totK ? "Seimbang" : "Tidak Seimbang"}`,
            rows ? buatTabel(["Nama Akun", "Total Debit", "Total Kredit", "Selisih (D - K)"], rows) : kosong("Belum ada data jurnal.")
        );
    }

    if (tab === "Laporan Laba Rugi") {
        const masuk = totalNominal(d.uangMasuk);
        const keluar = totalNominal(d.uangKeluar);
        const bebanSusut = d.jurnal.filter(j => j.akun === "Beban Penyusutan Kendaraan").reduce((t, j) => t + Number(j.debit || 0), 0);
        const labaJual = d.jurnal.filter(j => j.akun === "Laba Penjualan Aset").reduce((t, j) => t + Number(j.kredit || 0), 0);
        const rugiJual = d.jurnal.filter(j => j.akun === "Rugi Penjualan Aset").reduce((t, j) => t + Number(j.debit || 0), 0);
        const laba = masuk - keluar - bebanSusut + labaJual - rugiJual;
        return panelKeuangan(
            "Laporan Laba Rugi (Termasuk Penyusutan & Pelepasan Aset)",
            `
                <div class="informasi-keuangan"><span>Total Pendapatan (Uang Masuk)</span><strong>${formatRupiah(masuk)}</strong></div>
                <div class="informasi-keuangan"><span>Total Pengeluaran Operasional (Uang Keluar)</span><strong>${formatRupiah(keluar)}</strong></div>
                <div class="informasi-keuangan"><span>Beban Penyusutan Unit Produksi (Non-Tunai)</span><strong>${formatRupiah(bebanSusut)}</strong></div>
                ${labaJual || rugiJual ? `<div class="informasi-keuangan"><span>Laba / (Rugi) Penjualan Aset</span><strong>${formatRupiah(labaJual - rugiJual)}</strong></div>` : ""}
                <div class="informasi-keuangan"><span><strong>Laba / Rugi Bersih Akuntansi</strong></span><strong style="color:${laba >= 0 ? "#16a34a" : "#dc2626"}">${formatRupiah(laba)}</strong></div>
            `
        );
    }

    if (tab === "Posisi Keuangan") {
        const kas = totalNominal(d.uangMasuk) - totalNominal(d.uangKeluar);
        const piutang = d.piutang.filter(x => x.status !== "Lunas")
            .reduce((t, x) => t + Math.max(0, Number(x.total || 0) - Number(x.dibayar || 0)), 0)
            + bookingBelumLunasList().reduce((t, x) => t + x.sisa, 0);
        const asetAktif = d.aset.filter(x => x.kepemilikan === "Perusahaan" && x.statusAset !== "Terjual" && x.kondisi !== "Terjual");
        const nilaiPerolehan = asetAktif.reduce((t, x) => t + Number(x.harga || 0), 0);
        const akumSusut = asetAktif.reduce((t, x) => t + Number(x.akumulasiPenyusutan || 0), 0);
        const nilaiBuku = Math.max(0, nilaiPerolehan - akumSusut);
        const kewajibanPayroll = d.payroll.filter(x => x.status === "Disetujui" || x.status === "Menunggu persetujuan")
            .reduce((t, x) => t + Number(x.gaji || 0), 0);
        const kewajibanRefund = d.refund.filter(x => x.status === "Menunggu")
            .reduce((t, x) => t + Number(x.jumlah || 0), 0);
        return panelKeuangan(
            "Ringkasan Posisi Keuangan",
            `
                <div class="informasi-keuangan"><span>Kas &amp; Bank (Saldo tercatat)</span><strong>${formatRupiah(kas)}</strong></div>
                <div class="informasi-keuangan"><span>Piutang Usaha</span><strong>${formatRupiah(piutang)}</strong></div>
                <div class="informasi-keuangan"><span>Harga Perolehan Aset Armada Perusahaan</span><strong>${formatRupiah(nilaiPerolehan)}</strong></div>
                <div class="informasi-keuangan"><span>(-) Akumulasi Penyusutan Kendaraan</span><strong>(${formatRupiah(akumSusut)})</strong></div>
                <div class="informasi-keuangan"><span><strong>Nilai Buku Bersih Aset Armada</strong></span><strong>${formatRupiah(nilaiBuku)}</strong></div>
                <div class="informasi-keuangan"><span>Kewajiban Payroll (Belum dibayar)</span><strong>${formatRupiah(kewajibanPayroll)}</strong></div>
                <div class="informasi-keuangan"><span>Kewajiban Refund (Menunggu proses)</span><strong>${formatRupiah(kewajibanRefund)}</strong></div>
            `
        );
    }

    // Default: Jurnal Umum
    const baris = d.jurnal.length
        ? d.jurnal.map((x, idx) => `
            <tr>
                <td>${formatTanggal(x.tanggal)}</td>
                <td>${escapeHTML(x.nomor || "-")}</td>
                <td>${escapeHTML(x.akun || "-")}</td>
                <td>${escapeHTML(x.keterangan || "-")}</td>
                <td>${formatRupiah(x.debit)}</td>
                <td>${formatRupiah(x.kredit)}</td>
                <td><button type="button" class="btn-keuangan kecil merah" data-aksi="hapusJurnal" data-i="${idx}">Hapus</button></td>
            </tr>
        `).join("")
        : tabelKosong("Belum ada jurnal akuntansi.", 7);

    return `
        ${panelKeuangan(
            "Input Jurnal Umum (Berpasangan Debit & Kredit)",
            `
                <form class="form-keuangan" data-form="tambahJurnal">
                    <label>Tanggal
                        <input type="date" name="tanggal" value="${tanggalSekarang()}" required>
                    </label>
                    <label>Nominal (Rp)
                        <input type="number" name="nominal" min="1" required placeholder="500000">
                    </label>
                    <label>Akun Debit
                        <select name="akunDebit" required>
                            ${DAFTAR_COA.map(([, nama]) => `<option>${escapeHTML(nama)}</option>`).join("")}
                        </select>
                    </label>
                    <label>Akun Kredit
                        <select name="akunKredit" required>
                            ${DAFTAR_COA.slice().reverse().map(([, nama]) => `<option>${escapeHTML(nama)}</option>`).join("")}
                        </select>
                    </label>
                    <label style="grid-column:1 / -1">Keterangan
                        <input type="text" name="keterangan" required placeholder="Contoh: Setoran modal awal / Penyesuaian kas">
                    </label>
                    <button type="submit" class="btn-keuangan">Simpan Entri Jurnal</button>
                </form>
            `
        )}
        ${panelKeuangan(
            "Riwayat Jurnal Umum",
            buatTabel(["Tanggal", "Nomor Jurnal", "Nama Akun", "Keterangan", "Debit", "Kredit", "Aksi"], baris)
        )}
    `;
}

function halamanJurnalAkuntansi() {
    const d = dataKeuangan();
    const debit = d.jurnal.reduce((total, x) => total + Number(x.debit || 0), 0);
    const kredit = d.jurnal.reduce((total, x) => total + Number(x.kredit || 0), 0);
    const menus = [
        ["Jurnal Umum", "📖 Jurnal Umum"],
        ["Buku Besar", "📚 Buku Besar"],
        ["Daftar Akun (COA)", "🗂️ Daftar Akun (COA)"],
        ["Neraca Saldo", "⚖️ Neraca Saldo"],
        ["Laporan Laba Rugi", "📊 Laporan Laba Rugi"],
        ["Posisi Keuangan", "🏦 Posisi Keuangan"]
    ];

    return `
        ${kepalaHalaman("Jurnal dan Akuntansi", "Pencatatan jurnal berpasangan dan pelaporan akuntansi.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Total Debit", formatRupiah(debit), "📘", "warna-biru")}
            ${kartuRingkasan("Total Kredit", formatRupiah(kredit), "📗", "warna-hijau")}
            ${kartuRingkasan("Jumlah Baris Jurnal", jumlahData(d.jurnal), "📒", "warna-oranye")}
        </div>

        ${panelKeuangan(
            "Menu Akuntansi",
            `
                <div class="menu-akuntansi">
                    ${menus.map(([key, teks]) => `
                        <button type="button" class="menu-akuntansi-btn ${KU.tabAkuntansi === key ? "aktif" : ""}" data-aksi="tabAkuntansi" data-tab="${escapeHTML(key)}">
                            ${teks}
                        </button>
                    `).join("")}
                </div>
            `
        )}

        ${renderSubAkuntansi(d)}
    `;
}

/* =====================================================
   9. ASET ARMADA
===================================================== */

function halamanAsetArmada() {
    const d = dataKeuangan();
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    const doks = bacaLS(KEY_DOKUMEN_KEU, []);
    const infoList = d.aset.map(x => ({ x, info: hitungInfoAset(x, arms) }));

    const milikAktif = infoList.filter(i => i.info.perusahaan && !i.info.terjual);
    const mitra = infoList.filter(i => !i.info.perusahaan).length;
    const terjualCount = infoList.filter(i => i.info.terjual).length;
    const siapJualCount = infoList.filter(i => i.info.siapPeremajaan).length;
    const totalNilai = milikAktif.reduce((a, i) => a + i.info.harga, 0);
    const totalAkum = milikAktif.reduce((a, i) => a + i.info.akumulasi, 0);
    const totalNilaiBuku = Math.max(0, totalNilai - totalAkum);
    const totalBelumSusut = milikAktif.reduce((a, i) => a + i.info.estimasiSusut, 0);
    const unitSiapSusut = milikAktif.filter(i => i.info.estimasiSusut > 0).length;

    const editItem = KU.asetEditId ? d.aset.find(x => x.id === KU.asetEditId) : null;
    const jualItem = KU.asetJualId ? d.aset.find(x => x.id === KU.asetJualId) : null;
    const penggantiLama = KU.asetPenggantiId ? d.aset.find(x => x.id === KU.asetPenggantiId) : null;

    let panelAksiKhusus = "";
    if (editItem) {
        const inf = hitungInfoAset(editItem, arms);
        panelAksiKhusus = panelKeuangan(
            `Atur Parameter Penyusutan & Siklus 5 Tahun: ${escapeHTML(editItem.kendaraan)} (${escapeHTML(editItem.plat)})`,
            `
                <form class="form-keuangan" data-form="simpanEditAset" data-id="${escapeHTML(editItem.id)}">
                    <label>Harga Perolehan (Rp)
                        <input type="number" name="harga" min="0" value="${inf.harga}" required>
                    </label>
                    <label>Nilai Residu / Sisa Estimasi (Rp)
                        <input type="number" name="nilaiResidu" min="0" value="${inf.nilaiResidu}" required>
                    </label>
                    <label>Estimasi Total Kapasitas (KM)
                        <input type="number" name="estimasiTotalKm" min="1000" value="${inf.estimasiTotalKm}" required>
                    </label>
                    <label>Tanggal Perolehan / Mulai Pakai
                        <input type="date" name="tanggalPerolehan" value="${escapeHTML(editItem.tanggalPerolehan || tanggalSekarang())}">
                    </label>
                    <label>Target Siklus Pemakaian (Tahun)
                        <input type="number" name="umurEkonomisTahun" min="1" max="20" value="${inf.targetTahun}" required>
                    </label>
                    <label>KM Awal Perolehan
                        <input type="number" name="kmAwal" min="0" value="${inf.kmAwal}" required>
                    </label>
                    <label>KM Terakhir Disusutkan
                        <input type="number" name="kmTerakhirSusut" min="0" value="${inf.kmTerakhir}" required>
                    </label>
                    <label>Kondisi
                        <select name="kondisi">
                            ${["Baik", "Servis", "Rusak"].map(k => `<option ${editItem.kondisi === k ? "selected" : ""}>${k}</option>`).join("")}
                        </select>
                    </label>
                    <div style="grid-column:1 / -1;display:flex;gap:8px;flex-wrap:wrap">
                        <button type="submit" class="btn-keuangan">Simpan Pengaturan Aset</button>
                        <button type="button" class="btn-keuangan sekunder" data-aksi="tutupModalAset">Batal</button>
                    </div>
                </form>
            `
        );
    } else if (jualItem) {
        const inf = hitungInfoAset(jualItem, arms);
        panelAksiKhusus = panelKeuangan(
            `Jual / Lepas Unit Aset (Siklus 5 Tahun): ${escapeHTML(jualItem.kendaraan)} (${escapeHTML(jualItem.plat)})`,
            `
                <div class="informasi-keuangan"><span>Harga Perolehan</span><strong>${formatRupiah(inf.harga)}</strong></div>
                <div class="informasi-keuangan"><span>Akumulasi Penyusutan</span><strong>${formatRupiah(inf.akumulasi)}</strong></div>
                <div class="informasi-keuangan"><span>Nilai Buku Saat Ini (Perolehan - Akumulasi)</span><strong>${formatRupiah(inf.nilaiBuku)}</strong></div>
                <form class="form-keuangan" data-form="jualAset" data-id="${escapeHTML(jualItem.id)}" style="margin-top:12px">
                    <label>Tanggal Penjualan
                        <input type="date" name="tanggalJual" value="${tanggalSekarang()}" required>
                    </label>
                    <label>Harga Jual (Rp)
                        <input type="number" name="hargaJual" min="0" value="${inf.nilaiBuku}" required>
                    </label>
                    <label>Metode Terima Dana
                        <select name="metode">
                            <option>Transfer bank</option>
                            <option>Tunai</option>
                        </select>
                    </label>
                    <label>Keterangan Penjualan
                        <input type="text" name="keterangan" placeholder="Contoh: Peremajaan unit 5 tahun / jual ke showroom" required>
                    </label>
                    <div style="grid-column:1 / -1;display:flex;gap:8px;flex-wrap:wrap">
                        <button type="submit" class="btn-keuangan hijau">Konfirmasi Jual &amp; Posting Jurnal</button>
                        <button type="button" class="btn-keuangan sekunder" data-aksi="tutupModalAset">Batal</button>
                    </div>
                </form>
            `
        );
    }

    const baris = infoList.length
        ? infoList.map(({ x, info }) => {
            const asr = doks.find(dk => dk.armadaId === (info.arm ? info.arm.id : x.armadaId) && dk.jenis === "Asuransi");
            const pajak = doks.find(dk => dk.armadaId === (info.arm ? info.arm.id : x.armadaId) && dk.jenis === "Pajak");
            const umurTxt = info.umurTahun !== null ? `${info.umurTahun} / ${info.targetTahun} thn` : `Target ${info.targetTahun} thn`;
            const asrTxt = asr ? `${asr.jenisPolis || "Asuransi"} (${asr.penanggung || "-"}) s.d. ${formatTanggal(asr.berlaku)}` : "Belum tercatat";
            const pjkTxt = pajak ? `Pajak s.d. ${formatTanggal(pajak.berlaku)}` : "";
            return `
            <tr>
                <td>
                    <strong>${escapeHTML(x.kode || "-")}</strong> · ${escapeHTML(x.kendaraan || "-")}<br>
                    <small>${escapeHTML(x.plat || "-")} · ${escapeHTML(x.kepemilikan || "-")}${x.penggantiUntukId ? ` · Pengganti ${escapeHTML(x.penggantiUntukId)}` : ""}</small><br>
                    <small style="color:#64748b">Asuransi: ${escapeHTML(asrTxt)}${pjkTxt ? " · " + escapeHTML(pjkTxt) : ""}</small>
                </td>
                <td>
                    ${formatTanggal(x.tanggalPerolehan)}<br>
                    <small>${escapeHTML(umurTxt)}</small>
                </td>
                <td>
                    ${formatRupiah(info.harga)}<br>
                    <small>Residu: ${formatRupiah(info.nilaiResidu)}</small>
                </td>
                <td>
                    ${Number(info.kmSaatIni).toLocaleString("id-ID")} km<br>
                    <small>+${Number(info.kmPeriode).toLocaleString("id-ID")} km baru · ${info.perusahaan ? `${formatRupiah(Math.round(info.tarifPerKm))}/km` : "-"}</small>
                </td>
                <td>
                    ${formatRupiah(info.akumulasi)}<br>
                    <small>${info.estimasiSusut > 0 ? `+${formatRupiah(info.estimasiSusut)} siap susut` : "Sudah mutakhir"}</small>
                </td>
                <td>
                    <strong>${info.terjual ? formatRupiah(0) : formatRupiah(info.nilaiBuku)}</strong>
                    ${info.terjual ? `<br><small>Jual ${formatRupiah(x.hargaJual || 0)} (${Number(x.labaRugiJual || 0) >= 0 ? "Laba" : "Rugi"} ${formatRupiah(Math.abs(Number(x.labaRugiJual || 0)))})</small>` : ""}
                </td>
                <td>${statusLabel(info.statusSiklus)}</td>
                <td>
                    ${!info.terjual ? `
                        <button type="button" class="btn-keuangan kecil sekunder" data-aksi="bukaEditAset" data-id="${escapeHTML(x.id)}">Atur</button>
                        ${info.estimasiSusut > 0 ? `<button type="button" class="btn-keuangan kecil hijau" data-aksi="postingPenyusutanUnit" data-id="${escapeHTML(x.id)}">Susutkan</button>` : ""}
                        ${info.perusahaan ? `<button type="button" class="btn-keuangan kecil" data-aksi="bukaJualAset" data-id="${escapeHTML(x.id)}">Jual</button>` : ""}
                    ` : `<button type="button" class="btn-keuangan kecil hijau" data-aksi="bukaBeliPengganti" data-id="${escapeHTML(x.id)}">Beli Pengganti</button>`}
                    <button type="button" class="btn-keuangan kecil merah" data-aksi="hapusAset" data-id="${escapeHTML(x.id)}">Hapus</button>
                </td>
            </tr>`;
        }).join("")
        : tabelKosong("Belum ada data aset. Klik 'Sinkronkan dari Data Armada' untuk menarik unit yang ada.", 8);

    return `
        ${kepalaHalaman("Aset Armada & Penyusutan", "Penyusutan Metode Unit Produksi (berbasis KM Lapangan) serta manajemen siklus 5 tahun beli–jual–ganti.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Aset Aktif / Mitra", `${milikAktif.length} PT · ${mitra} Mitra`, "🚘", "warna-biru")}
            ${kartuRingkasan("Nilai Buku Bersih", formatRupiah(totalNilaiBuku), "💰", "warna-hijau")}
            ${kartuRingkasan("Siap Disusutkan (KM Baru)", formatRupiah(totalBelumSusut), "📉", "warna-oranye")}
            ${kartuRingkasan("Siklus 5 Tahun & Terjual", `${siapJualCount} siap jual · ${terjualCount} terjual`, "🔄", siapJualCount ? "warna-merah" : "warna-biru")}
        </div>

        ${panelAksiKhusus}

        ${panelKeuangan(
            penggantiLama ? `Beli Mobil Baru Pengganti Unit Terjual (${escapeHTML(penggantiLama.kendaraan)} - ${escapeHTML(penggantiLama.plat)})` : "Tambah / Sinkronkan Aset & Penyusutan",
            `
                <div style="margin-bottom:14px;display:flex;gap:10px;flex-wrap:wrap">
                    <button type="button" class="btn-keuangan" data-aksi="sinkronAsetArmada">Sinkronkan dari Data Armada</button>
                    <button type="button" class="btn-keuangan hijau" data-aksi="postingPenyusutanSemua" ${unitSiapSusut ? "" : "disabled"}>
                        Posting Penyusutan Unit Produksi (${unitSiapSusut} unit · ${formatRupiah(totalBelumSusut)})
                    </button>
                    ${penggantiLama ? `<button type="button" class="btn-keuangan sekunder" data-aksi="tutupModalAset">Batal Mode Pengganti</button>` : ""}
                </div>
                <form class="form-keuangan" data-form="tambahAset">
                    <input type="hidden" name="penggantiUntukId" value="${penggantiLama ? escapeHTML(penggantiLama.id) : ""}">
                    <label>Kode Aset
                        <input type="text" name="kode" placeholder="AST-007" value="${penggantiLama ? `AST-${String(d.aset.length + 1).padStart(3, "0")}` : ""}" required>
                    </label>
                    <label>Nama Kendaraan
                        <input type="text" name="kendaraan" placeholder="Toyota Avanza" required>
                    </label>
                    <label>Nomor Polisi
                        <input type="text" name="plat" placeholder="H 1234 AB" required>
                    </label>
                    <label>Jenis / Tahun (Opsional)
                        <input type="text" name="jenisTahun" placeholder="MPV · 2026">
                    </label>
                    <label>Kepemilikan
                        <select name="kepemilikan">
                            <option>Perusahaan</option>
                            <option>Mitra</option>
                        </select>
                    </label>
                    <label>Tanggal Perolehan
                        <input type="date" name="tanggalPerolehan" value="${tanggalSekarang()}" required>
                    </label>
                    <label>Harga Perolehan (Rp)
                        <input type="number" name="harga" min="0" value="250000000" required>
                    </label>
                    <label>Nilai Residu Estimasi (Rp)
                        <input type="number" name="nilaiResidu" min="0" value="100000000" required>
                    </label>
                    <label>Estimasi Total Kapasitas (KM)
                        <input type="number" name="estimasiTotalKm" min="1000" value="200000" required>
                    </label>
                    <label>KM Awal
                        <input type="number" name="kmAwal" min="0" value="0" required>
                    </label>
                    <label>Target Siklus (Tahun)
                        <input type="number" name="umurEkonomisTahun" min="1" max="20" value="5" required>
                    </label>
                    <label>Kondisi
                        <select name="kondisi">
                            <option>Baik</option>
                            <option>Servis</option>
                            <option>Rusak</option>
                        </select>
                    </label>
                    <label style="grid-column:1 / -1;flex-direction:row;align-items:center;gap:8px">
                        <input type="checkbox" name="otomatisArmadaDanKas" value="1" ${penggantiLama ? "checked" : ""}>
                        <span>Otomatis tambahkan ke Daftar Armada (Tersedia) &amp; catat pembelian ke Uang Keluar + Jurnal (untuk unit Perusahaan)</span>
                    </label>
                    <button type="submit" class="btn-keuangan">${penggantiLama ? "Simpan &amp; Beli Mobil Pengganti" : "Simpan Aset Kendaraan"}</button>
                </form>
            `
        )}

        ${panelKeuangan(
            "Daftar Kendaraan & Nilai Buku (Metode Unit Produksi)",
            buatTabel(["Kode & Unit", "Perolehan & Umur", "Harga & Residu", "KM & Tarif/KM", "Akum. Susut", "Nilai Buku / Jual", "Status Siklus", "Aksi"], baris)
        )}
    `;
}

/* =====================================================
   10. REKAP PIUTANG
===================================================== */

function halamanRekapPiutang() {
    const d = dataKeuangan();
    const bkBelum = bookingBelumLunasList();
    const totalPiutangManual = d.piutang.reduce((a, x) => a + Math.max(0, Number(x.total || 0) - Number(x.dibayar || 0)), 0);
    const totalPiutangBk = bkBelum.reduce((a, x) => a + x.sisa, 0);

    const barisManual = d.piutang.length
        ? d.piutang.map(x => {
            const sisa = Math.max(0, Number(x.total || 0) - Number(x.dibayar || 0));
            return `
            <tr>
                <td>${escapeHTML(x.booking || "-")}</td>
                <td>${escapeHTML(x.pelanggan || "-")}</td>
                <td>${formatRupiah(x.total || 0)}</td>
                <td>${formatRupiah(x.dibayar || 0)}</td>
                <td><strong>${formatRupiah(sisa)}</strong></td>
                <td>${formatTanggal(x.jatuhTempo)}</td>
                <td>${statusLabel(x.status)}</td>
                <td>
                    ${sisa > 0 ? `<button type="button" class="btn-keuangan kecil hijau" data-aksi="bayarPiutang" data-id="${escapeHTML(x.id)}">Catat Bayar</button>` : ""}
                    <button type="button" class="btn-keuangan kecil merah" data-aksi="hapusPiutang" data-id="${escapeHTML(x.id)}">Hapus</button>
                </td>
            </tr>`;
        }).join("")
        : tabelKosong("Belum ada catatan piutang tambahan.", 8);

    const barisBooking = bkBelum.length
        ? bkBelum.map(b => `
            <tr>
                <td><strong>${escapeHTML(b.id)}</strong></td>
                <td>${escapeHTML(b.pelanggan)}</td>
                <td>${escapeHTML(b.kendaraan)}</td>
                <td>${formatRupiah(b.total)}</td>
                <td>${formatRupiah(b.dibayar)}</td>
                <td><strong>${formatRupiah(b.sisa)}</strong></td>
                <td>${formatTanggal(b.jatuhTempo)}</td>
                <td>
                    <button type="button" class="btn-keuangan kecil hijau" data-aksi="bayarPiutangBooking" data-id="${escapeHTML(b.id)}">Catat Bayar</button>
                </td>
            </tr>
        `).join("")
        : tabelKosong("Semua booking yang disetujui sudah lunas.", 8);

    return `
        ${kepalaHalaman("Rekap Piutang", "Pemantauan tagihan booking yang belum lunas dan piutang pelanggan lainnya.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Piutang Booking Aktif", formatRupiah(totalPiutangBk), "🚘", "warna-oranye")}
            ${kartuRingkasan("Piutang Catatan Lain", formatRupiah(totalPiutangManual), "📋", "warna-biru")}
            ${kartuRingkasan("Total Semua Piutang", formatRupiah(totalPiutangBk + totalPiutangManual), "💰", "warna-merah")}
        </div>

        ${panelKeuangan(
            "Tagihan Booking Belum Lunas (Sinkron dari Booking)",
            buatTabel(["ID Booking", "Pelanggan", "Kendaraan", "Total", "Dibayar", "Sisa", "Batas Bayar", "Aksi"], barisBooking)
        )}

        ${panelKeuangan(
            "Catat Piutang Manual (Denda / Kerusakan / Lainnya)",
            `
                <form class="form-keuangan" data-form="tambahPiutang">
                    <label>ID Booking / Referensi
                        <input type="text" name="booking" placeholder="BK-001 / Umum" required>
                    </label>
                    <label>Nama Pelanggan
                        <input type="text" name="pelanggan" required>
                    </label>
                    <label>Total Tagihan (Rp)
                        <input type="number" name="total" min="1000" required>
                    </label>
                    <label>Jatuh Tempo
                        <input type="date" name="jatuhTempo" value="${tanggalSekarang()}" required>
                    </label>
                    <button type="submit" class="btn-keuangan">Simpan Piutang</button>
                </form>
            `
        )}

        ${panelKeuangan(
            "Daftar Piutang Manual",
            buatTabel(["Referensi", "Pelanggan", "Total Tagihan", "Sudah Dibayar", "Sisa", "Jatuh Tempo", "Status", "Aksi"], barisManual)
        )}
    `;
}

/* =====================================================
   11. PAYROLL
===================================================== */

function halamanPayroll() {
    const d = dataKeuangan();
    const menunggu = d.payroll.filter(x => x.status === "Menunggu persetujuan").length;
    const disetujui = d.payroll.filter(x => x.status === "Disetujui").length;
    const dibayar = d.payroll.filter(x => x.status === "Sudah dibayar").length;

    const baris = d.payroll.length
        ? d.payroll.map(x => `
            <tr>
                <td>${escapeHTML(x.id || "-")}</td>
                <td>${escapeHTML(x.nama || "-")}</td>
                <td>${escapeHTML(x.jabatan || "-")}</td>
                <td>${escapeHTML(x.periode || "-")}</td>
                <td>${formatRupiah(x.gaji || 0)}</td>
                <td>${statusLabel(x.status)}</td>
                <td>
                    ${x.status === "Disetujui" ? `<button type="button" class="btn-keuangan kecil hijau" data-aksi="bayarPayroll" data-id="${escapeHTML(x.id)}">Bayar Sekarang</button>` : ""}
                    ${(x.status === "Menunggu persetujuan" || x.status === "Ditolak") ? `<button type="button" class="btn-keuangan kecil merah" data-aksi="hapusPayroll" data-id="${escapeHTML(x.id)}">Hapus</button>` : ""}
                </td>
            </tr>
        `).join("")
        : tabelKosong("Belum ada pengajuan payroll.", 7);

    return `
        ${kepalaHalaman("Payroll Karyawan", "Ajukan gaji ke Owner dan lakukan pembayaran setelah disetujui.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Menunggu Persetujuan", menunggu, "⏳", "warna-oranye")}
            ${kartuRingkasan("Disetujui Owner", disetujui, "✅", "warna-hijau")}
            ${kartuRingkasan("Sudah Dibayar", dibayar, "💳", "warna-biru")}
        </div>

        ${panelKeuangan(
            "Buat Pengajuan Payroll ke Owner",
            `
                <form class="form-keuangan" data-form="ajukanPayroll">
                    <label>Nama Karyawan / Sopir
                        <input type="text" name="nama" placeholder="Contoh: Pak Hendra Wijaya" required>
                    </label>
                    <label>Jabatan
                        <select name="jabatan" required>
                            <option>Staff Administrasi</option>
                            <option>Staff Lapangan</option>
                            <option>Staff Keuangan</option>
                            <option>Admin IT</option>
                            <option>Sopir</option>
                        </select>
                    </label>
                    <label>Periode Gaji
                        <input type="text" name="periode" placeholder="Contoh: Desember 2026" required>
                    </label>
                    <label>Gaji Bersih (Rp)
                        <input type="number" name="gaji" min="10000" step="10000" placeholder="3500000" required>
                    </label>
                    <button type="submit" class="btn-keuangan">Ajukan Payroll ke Owner</button>
                </form>
            `
        )}

        ${panelKeuangan(
            "Daftar Payroll",
            buatTabel(["ID Payroll", "Nama Karyawan", "Jabatan", "Periode", "Gaji Bersih", "Status", "Aksi"], baris)
        )}
    `;
}

/* =====================================================
   12. LAPORAN
===================================================== */

function hitungPerputaranArmada(d) {
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    const bookings = bacaLS(KEY_BOOKING_KEU, []).filter(b => b.status === "Disetujui");
    const servisList = bacaLS(KEY_SERVIS_KEU, []);
    const dokList = bacaLS(KEY_DOKUMEN_KEU, []);
    const skrg = tanggalSekarang();

    return arms.map(a => {
        const aset = d.aset.find(x => (x.armadaId && x.armadaId === a.id) || normalPlatKeu(x.plat) === normalPlatKeu(a.plat));
        const info = aset ? hitungInfoAset(aset, arms) : null;
        const bkUnit = bookings.filter(b => b.armadaId === a.id);
        const pendapatan = bkUnit.reduce((t, b) => t + Number(b.total || 0), 0);
        const hariSewa = bkUnit.reduce((t, b) => t + Math.max(1, selisihHariKeu(b.mulai, b.selesai) + 1), 0);
        const biayaServis = servisList.filter(s => s.armadaId === a.id).reduce((t, s) => t + Number(s.biayaAkhir ?? s.estimasi ?? 0), 0);
        const biayaDok = dokList.filter(dk => dk.armadaId === a.id).reduce((t, dk) => t + Number(dk.premi || 0), 0);
        const akumSusut = info ? info.akumulasi : 0;
        const hargaPerolehan = info ? info.harga : 0;
        const perputaranAset = hargaPerolehan > 0 ? Number((pendapatan / hargaPerolehan).toFixed(2)) : null;
        const labaUnit = pendapatan - biayaServis - biayaDok - akumSusut;
        const roiPersen = hargaPerolehan > 0 ? Math.round((labaUnit / hargaPerolehan) * 100) : null;

        // Okupansi 30 hari terakhir
        let terpakai30 = 0;
        for (let i = 0; i < 30; i++) {
            const dCheck = new Date(skrg + "T00:00:00");
            dCheck.setDate(dCheck.getDate() - i);
            const iso = dCheck.toISOString().slice(0, 10);
            if (bkUnit.some(b => b.mulai <= iso && b.selesai >= iso)) terpakai30++;
        }
        const okupansi30 = Math.round((terpakai30 / 30) * 100);
        const rekomendasi = a.status === "Terjual" || (info && info.terjual)
            ? "Terjual"
            : info && info.siapPeremajaan
                ? "Siap peremajaan"
                : okupansi30 >= 50 || hariSewa >= 120
                    ? "Cepat berputar"
                    : okupansi30 < 20 && hariSewa < 45
                        ? "Lambat / Idle tinggi"
                        : "Normal";

        return {
            a, aset, info, pendapatan, jumlahSewa: bkUnit.length, hariSewa,
            okupansi30, biayaServis, biayaDok, akumSusut, hargaPerolehan,
            perputaranAset, labaUnit, roiPersen, rekomendasi
        };
    }).sort((x, y) => y.pendapatan - x.pendapatan);
}

function renderDetailLaporan(d) {
    const jenis = KU.tabLaporan;
    const masuk = totalNominal(d.uangMasuk);
    const keluar = totalNominal(d.uangKeluar);

    if (jenis === "Laporan Pemasukan") {
        const rows = d.uangMasuk.map(x => `<tr><td>${formatTanggal(x.tanggal)}</td><td>${escapeHTML(x.kategori)}</td><td>${escapeHTML(x.keterangan)}</td><td>${escapeHTML(x.metode)}</td><td>${formatRupiah(x.jumlah)}</td></tr>`).join("");
        return panelKeuangan("Detail Laporan Pemasukan", rows ? buatTabel(["Tanggal", "Kategori", "Keterangan", "Metode", "Nominal"], rows) : kosong("Belum ada data pemasukan."));
    }
    if (jenis === "Laporan Pengeluaran") {
        const rows = d.uangKeluar.map(x => `<tr><td>${formatTanggal(x.tanggal)}</td><td>${escapeHTML(x.kategori)}</td><td>${escapeHTML(x.keterangan)}</td><td>${escapeHTML(x.metode)}</td><td>${formatRupiah(x.jumlah)}</td></tr>`).join("");
        return panelKeuangan("Detail Laporan Pengeluaran", rows ? buatTabel(["Tanggal", "Kategori", "Keterangan", "Metode", "Nominal"], rows) : kosong("Belum ada data pengeluaran."));
    }
    if (jenis === "Laporan Laba Rugi") {
        const bebanSusut = d.jurnal.filter(j => j.akun === "Beban Penyusutan Kendaraan").reduce((t, j) => t + Number(j.debit || 0), 0);
        const labaJual = d.jurnal.filter(j => j.akun === "Laba Penjualan Aset").reduce((t, j) => t + Number(j.kredit || 0), 0);
        const rugiJual = d.jurnal.filter(j => j.akun === "Rugi Penjualan Aset").reduce((t, j) => t + Number(j.debit || 0), 0);
        const labaBersih = masuk - keluar - bebanSusut + labaJual - rugiJual;
        return panelKeuangan("Laporan Laba Rugi (Dengan Penyusutan & Pelepasan Aset)", `
            <div class="informasi-keuangan"><span>Total Pemasukan</span><strong>${formatRupiah(masuk)}</strong></div>
            <div class="informasi-keuangan"><span>Total Pengeluaran Tunai</span><strong>${formatRupiah(keluar)}</strong></div>
            <div class="informasi-keuangan"><span>Beban Penyusutan Unit Produksi (Non-Tunai)</span><strong>${formatRupiah(bebanSusut)}</strong></div>
            ${labaJual || rugiJual ? `<div class="informasi-keuangan"><span>Laba / (Rugi) Penjualan Aset</span><strong>${formatRupiah(labaJual - rugiJual)}</strong></div>` : ""}
            <div class="informasi-keuangan"><span>Laba / Rugi Bersih</span><strong>${formatRupiah(labaBersih)}</strong></div>
        `);
    }
    if (jenis === "Laporan Arus Kas") {
        const byMetode = {};
        d.uangMasuk.forEach(x => { byMetode[x.metode || "Lainnya"] = (byMetode[x.metode || "Lainnya"] || 0) + Number(x.jumlah || 0); });
        d.uangKeluar.forEach(x => { byMetode[x.metode || "Lainnya"] = (byMetode[x.metode || "Lainnya"] || 0) - Number(x.jumlah || 0); });
        const rows = Object.entries(byMetode).map(([m, v]) => `<tr><td>${escapeHTML(m)}</td><td>${formatRupiah(v)}</td></tr>`).join("");
        return panelKeuangan("Laporan Arus Kas per Metode Pembayaran", rows ? buatTabel(["Metode", "Arus Kas Bersih"], rows) : kosong("Belum ada transaksi kas."));
    }
    if (jenis === "Laporan Piutang") {
        const bk = bookingBelumLunasList();
        const rows = bk.map(b => `<tr><td>${escapeHTML(b.id)}</td><td>${escapeHTML(b.pelanggan)}</td><td>${formatRupiah(b.total)}</td><td>${formatRupiah(b.dibayar)}</td><td>${formatRupiah(b.sisa)}</td></tr>`).join("");
        return panelKeuangan("Laporan Piutang Booking Belum Lunas", rows ? buatTabel(["ID", "Pelanggan", "Total", "Dibayar", "Sisa"], rows) : kosong("Tidak ada piutang booking."));
    }
    if (jenis === "Laporan Payroll") {
        const rows = d.payroll.map(p => `<tr><td>${escapeHTML(p.id)}</td><td>${escapeHTML(p.nama)}</td><td>${escapeHTML(p.jabatan)}</td><td>${escapeHTML(p.periode)}</td><td>${formatRupiah(p.gaji)}</td><td>${statusLabel(p.status)}</td></tr>`).join("");
        return panelKeuangan("Laporan Payroll Karyawan", rows ? buatTabel(["ID", "Nama", "Jabatan", "Periode", "Gaji", "Status"], rows) : kosong("Belum ada data payroll."));
    }

    if (jenis === "Laporan Perputaran Mobil") {
        const list = hitungPerputaranArmada(d);
        const rows = list.map(x => `
            <tr>
                <td><strong>${escapeHTML(x.a.nama)}</strong><br><small>${escapeHTML(x.a.plat)} · KM ${Number(x.a.km || 0).toLocaleString("id-ID")}</small></td>
                <td>${x.jumlahSewa}x (${x.hariSewa} hr)<br><small>Okupansi 30h: ${x.okupansi30}%</small></td>
                <td>${formatRupiah(x.pendapatan)}</td>
                <td>${formatRupiah(x.biayaServis + x.biayaDok + x.akumSusut)}<br><small>Servis/Dok ${formatRupiah(x.biayaServis + x.biayaDok)} + Susut ${formatRupiah(x.akumSusut)}</small></td>
                <td>${x.hargaPerolehan > 0 ? `${formatRupiah(x.hargaPerolehan)}<br><small>Turnover ${x.perputaranAset}x · ROI ${x.roiPersen}%</small>` : "<small>Harga aset belum diisi</small>"}</td>
                <td>${statusLabel(x.rekomendasi)}</td>
            </tr>
        `).join("");
        return panelKeuangan(
            "Laporan Perputaran Mobil & ROI Unit (Operasional + Keuangan)",
            rows ? buatTabel(["Unit", "Sewa & Okupansi", "Pendapatan Sewa", "Servis, Pajak/Asuransi & Susut", "Perputaran & ROI Aset", "Status Perputaran"], rows)
                 : kosong("Belum ada data armada.")
        );
    }

    // Laporan Bagi Hasil Mitra
    const rowsBh = d.bagiHasil.map(b => `
        <tr>
            <td>${escapeHTML(b.id)}</td>
            <td>${escapeHTML(b.mitra)}</td>
            <td>${escapeHTML(b.periode)}</td>
            <td>${formatRupiah(b.nominal)}</td>
            <td>${statusLabel(b.status)}</td>
            <td>${b.status !== "Sudah dibayar" ? `<button type="button" class="btn-keuangan kecil hijau" data-aksi="bayarBagiHasil" data-id="${escapeHTML(b.id)}">Bayar</button>` : ""}</td>
        </tr>
    `).join("");

    return `
        ${panelKeuangan(
            "Catat Bagi Hasil Mitra",
            `
                <form class="form-keuangan" data-form="tambahBagiHasil">
                    <label>Nama Mitra <input type="text" name="mitra" required placeholder="Contoh: Bapak Hendra"></label>
                    <label>Periode <input type="text" name="periode" required placeholder="Desember 2026"></label>
                    <label>Nominal Bagi Hasil (Rp) <input type="number" name="nominal" min="1000" required></label>
                    <button type="submit" class="btn-keuangan">Simpan Bagi Hasil</button>
                </form>
            `
        )}
        ${panelKeuangan("Laporan Bagi Hasil Mitra", rowsBh ? buatTabel(["ID", "Mitra", "Periode", "Nominal", "Status", "Aksi"], rowsBh) : kosong("Belum ada catatan bagi hasil mitra."))}
    `;
}

function halamanLaporanKeuangan() {
    const d = dataKeuangan();
    const masuk = totalNominal(d.uangMasuk);
    const keluar = totalNominal(d.uangKeluar);
    const jenisList = [
        ["Laporan Pemasukan", "📈 Laporan Pemasukan"],
        ["Laporan Pengeluaran", "📉 Laporan Pengeluaran"],
        ["Laporan Laba Rugi", "📊 Laporan Laba Rugi"],
        ["Laporan Arus Kas", "🏦 Laporan Arus Kas"],
        ["Laporan Piutang", "📋 Laporan Piutang"],
        ["Laporan Payroll", "👥 Laporan Payroll"],
        ["Laporan Bagi Hasil Mitra", "🤝 Laporan Bagi Hasil Mitra"],
        ["Laporan Perputaran Mobil", "🔄 Laporan Perputaran Mobil"]
    ];

    return `
        ${kepalaHalaman("Laporan Keuangan", "Pilih jenis laporan keuangan atau cetak sebagai PDF.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Pendapatan", formatRupiah(masuk), "💰", "warna-hijau")}
            ${kartuRingkasan("Pengeluaran", formatRupiah(keluar), "💸", "warna-merah")}
            ${kartuRingkasan("Selisih Pendapatan", formatRupiah(masuk - keluar), "📊", "warna-biru")}
        </div>

        ${panelKeuangan(
            "Jenis Laporan",
            `
                <div style="margin-bottom:14px">
                    <button type="button" class="btn-keuangan" onclick="window.print()">Cetak / Simpan PDF</button>
                </div>
                <div class="menu-akuntansi">
                    ${jenisList.map(([k, t]) => `
                        <button type="button" class="menu-akuntansi-btn ${KU.tabLaporan === k ? "aktif" : ""}" data-aksi="tabLaporan" data-tab="${escapeHTML(k)}">
                            ${t}
                        </button>
                    `).join("")}
                </div>
            `
        )}

        ${renderDetailLaporan(d)}
    `;
}

/* =====================================================
   13. EKSPOR CSV
===================================================== */

function halamanEksporCSV() {
    const items = [
        ["uangMasuk", "Uang Masuk"],
        ["uangKeluar", "Uang Keluar"],
        ["bookingLunas", "Booking Lunas"],
        ["piutang", "Rekap Piutang"],
        ["payroll", "Payroll"],
        ["aset", "Aset Armada"],
        ["jurnal", "Jurnal"],
        ["refund", "Refund"],
        ["qris", "Rekonsiliasi QRIS"],
        ["bagiHasil", "Bagi Hasil Mitra"]
    ];

    return `
        ${kepalaHalaman("Ekspor CSV", "Unduh data keuangan untuk kebutuhan pengarsipan dan pelaporan.")}

        ${panelKeuangan(
            "Pilih Data yang Akan Diekspor",
            `
                <div class="daftar-ekspor">
                    ${items.map(([k, label]) => `
                        <div>
                            <strong>${escapeHTML(label)}</strong>
                            <button type="button" onclick="eksporKeuanganCSV('${k}')">Ekspor CSV</button>
                        </div>
                    `).join("")}
                </div>
            `
        )}
    `;
}

/* =====================================================
   14. PEMBATALAN DAN REFUND
===================================================== */

function halamanRefundKeuangan() {
    const d = dataKeuangan();
    const menunggu = d.refund.filter(x => x.status === "Menunggu").length;
    const selesai = d.refund.filter(x => x.status === "Selesai").length;
    const totalRf = d.refund.filter(x => x.status === "Selesai").reduce((t, x) => t + Number(x.jumlah || 0), 0);

    const baris = d.refund.length
        ? d.refund.map(x => `
            <tr>
                <td>${escapeHTML(x.id || "-")}</td>
                <td>${escapeHTML(x.booking || "-")}</td>
                <td>${escapeHTML(x.pelanggan || "-")}</td>
                <td>${formatRupiah(x.jumlah || 0)}</td>
                <td>${escapeHTML(x.alasan || "-")}</td>
                <td>${formatTanggal(x.tanggal)}</td>
                <td>${statusLabel(x.status)}</td>
                <td>
                    ${x.status === "Menunggu" ? `
                        <button type="button" class="btn-keuangan kecil hijau" data-aksi="selesaiRefund" data-id="${escapeHTML(x.id)}">Proses & Selesai</button>
                        <button type="button" class="btn-keuangan kecil merah" data-aksi="tolakRefund" data-id="${escapeHTML(x.id)}">Tolak</button>
                    ` : "-"}
                </td>
            </tr>
        `).join("")
        : tabelKosong("Belum ada pengajuan refund dari Administrasi.", 8);

    return `
        ${kepalaHalaman("Pembatalan dan Refund", "Proses pengembalian dana pelanggan yang diajukan oleh Staff Administrasi.")}

        <div class="grid-keuangan">
            ${kartuRingkasan("Menunggu Proses", menunggu, "⏳", "warna-oranye")}
            ${kartuRingkasan("Refund Selesai", selesai, "✅", "warna-hijau")}
            ${kartuRingkasan("Total Dana Dikembalikan", formatRupiah(totalRf), "💸", "warna-biru")}
        </div>

        ${panelKeuangan(
            "Daftar Pembatalan dan Refund",
            buatTabel(["ID Refund", "Booking", "Pelanggan", "Nominal", "Alasan", "Tanggal", "Status", "Aksi"], baris)
        )}
    `;
}

/* =====================================================
   15. TIKET BANTUAN
===================================================== */

function halamanTiketKeuangan() {
    const semuaTiket = bacaLS(KEY_TIKET_KEU, []);
    const saya = semuaTiket.filter(t => t.dari === "keuangan");
    const masuk = semuaTiket.filter(t => (t.tujuan || []).includes("keuangan"));
    const tujuanList = { adminit: "Admin IT", owner: "Owner", administrasi: "Staff Administrasi", lapangan: "Staff Lapangan" };

    return `
        ${kepalaHalaman("Tiket Bantuan", "Kirim kendala sistem atau permintaan persetujuan dan pantau riwayat tiket.")}

        ${panelKeuangan(
            "Kirim Tiket Bantuan",
            `
                <form class="form-keuangan" data-form="kirimTiketKeu">
                    <label>Jenis kendala
                        <select name="kategori" required>
                            <option value="">Pilih kategori</option>
                            <option>Masalah pembayaran</option>
                            <option>Kesalahan transaksi</option>
                            <option>Masalah laporan</option>
                            <option>Kesalahan data</option>
                            <option>Kendala sistem</option>
                            <option>Lainnya</option>
                        </select>
                    </label>
                    <label>Prioritas
                        <select name="prioritas">
                            <option>Biasa</option>
                            <option>Penting</option>
                            <option>Mendesak</option>
                        </select>
                    </label>
                    <div style="grid-column:1 / -1">
                        <strong style="font-size:12px;color:#102747">Tujuan Tiket</strong>
                        <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px">
                            ${Object.entries(tujuanList).map(([r, nama]) => `
                                <label style="display:flex;align-items:center;gap:6px;font-weight:500">
                                    <input type="checkbox" name="tujuan" value="${r}" ${r === "adminit" ? "checked" : ""} style="width:auto"> ${nama}
                                </label>
                            `).join("")}
                        </div>
                    </div>
                    <label style="grid-column:1 / -1">Judul laporan
                        <input name="judul" type="text" placeholder="Masukkan judul kendala" required>
                    </label>
                    <textarea name="pesan" placeholder="Jelaskan kendala yang dialami..." required></textarea>
                    <button type="submit" class="btn-keuangan">Kirim Tiket Bantuan</button>
                </form>
            `
        )}

        ${panelKeuangan(
            `Tiket Saya (${saya.length})`,
            saya.length
                ? buatTabel(
                    ["ID", "Judul", "Kategori", "Tujuan", "Status", "Waktu"],
                    saya.map(t => `
                        <tr>
                            <td>${escapeHTML(t.id)}</td>
                            <td><strong>${escapeHTML(t.judul)}</strong><br><small>${escapeHTML(t.deskripsi)}</small></td>
                            <td>${escapeHTML(t.kategori)}</td>
                            <td>${escapeHTML((t.tujuan || []).map(r => tujuanList[r] || r).join(", "))}</td>
                            <td>${statusLabel(t.status || "Terkirim")}</td>
                            <td>${formatTanggal(t.waktu)}</td>
                        </tr>
                    `).join("")
                )
                : kosong("Belum ada tiket yang dikirim.")
        )}

        ${masuk.length ? panelKeuangan(
            `Tiket Masuk untuk Keuangan (${masuk.length})`,
            buatTabel(
                ["ID", "Dari", "Judul", "Kategori", "Status", "Waktu"],
                masuk.map(t => `
                    <tr>
                        <td>${escapeHTML(t.id)}</td>
                        <td>${escapeHTML(t.pelapor || t.dari)}</td>
                        <td><strong>${escapeHTML(t.judul)}</strong><br><small>${escapeHTML(t.deskripsi)}</small></td>
                        <td>${escapeHTML(t.kategori)}</td>
                        <td>${statusLabel(t.status || "Terkirim")}</td>
                        <td>${formatTanggal(t.waktu)}</td>
                    </tr>
                `).join("")
            )
        ) : ""}
    `;
}

/* =====================================================
   16. AKSI & FORM HANDLER
===================================================== */

function segarkanKeuangan(pesan) {
    if (pesan) KU.pesan = pesan;
    window.bukaHalaman(KU.aktif);
}

KU.aksi.bukaHalaman = el => {
    window.bukaHalaman(el.dataset.h);
};

KU.aksi.tabAkuntansi = el => {
    KU.tabAkuntansi = el.dataset.tab;
    segarkanKeuangan();
};

KU.aksi.tabLaporan = el => {
    KU.tabLaporan = el.dataset.tab;
    segarkanKeuangan();
};

KU.form.tambahUangMasuk = f => {
    const d = dataKeuangan();
    const tgl = f.elements.tanggal.value || tanggalSekarang();
    const kategori = f.elements.kategori.value;
    const metode = f.elements.metode.value;
    const jumlah = Number(f.elements.jumlah.value);
    const keterangan = f.elements.keterangan.value.trim();
    if (!(jumlah > 0)) return segarkanKeuangan("Nominal harus lebih dari 0.");

    const id = buatIdKeu("UM", d.uangMasuk);
    d.uangMasuk.unshift({ id, tanggal: tgl, kategori, keterangan, metode, jumlah });
    const akunKas = metode.toLowerCase().includes("tunai") ? "Kas" : "Bank / QRIS";
    tambahJurnalOtomatis(d, tgl, akunKas, "Pendapatan Sewa Kendaraan", `${kategori}: ${keterangan}`, jumlah);

    if (metode.toLowerCase().includes("qris")) {
        d.qris.unshift({
            id: buatIdKeu("QR", d.qris),
            booking: id,
            pelanggan: keterangan,
            nominal: jumlah,
            diterima: 0,
            status: "Belum diperiksa",
            tanggal: tgl
        });
    }

    simpanDataKeuangan(d);
    segarkanKeuangan(`Uang masuk ${formatRupiah(jumlah)} disimpan & dijurnal.`);
};

KU.aksi.hapusUangMasuk = el => {
    if (!confirm("Hapus catatan uang masuk ini?")) return;
    const d = dataKeuangan();
    d.uangMasuk = d.uangMasuk.filter(x => x.id !== el.dataset.id);
    simpanDataKeuangan(d);
    segarkanKeuangan("Catatan uang masuk dihapus.");
};

KU.form.tambahUangKeluar = f => {
    const d = dataKeuangan();
    const tgl = f.elements.tanggal.value || tanggalSekarang();
    const kategori = f.elements.kategori.value;
    const metode = f.elements.metode.value;
    const jumlah = Number(f.elements.jumlah.value);
    const keterangan = f.elements.keterangan.value.trim();
    if (!(jumlah > 0)) return segarkanKeuangan("Nominal harus lebih dari 0.");

    const id = buatIdKeu("UK", d.uangKeluar);
    d.uangKeluar.unshift({ id, tanggal: tgl, kategori, keterangan, metode, jumlah });
    const akunKas = metode.toLowerCase().includes("tunai") ? "Kas" : "Bank / QRIS";
    const akunDebit = kategori === "Pembelian Aset"
        ? "Aset Kendaraan"
        : (kategori === "Pajak & Asuransi" || kategori === "Pajak & STNK")
            ? "Beban Pajak & Asuransi"
            : `Beban ${kategori}`;
    tambahJurnalOtomatis(d, tgl, akunDebit, akunKas, `${kategori}: ${keterangan}`, jumlah);

    simpanDataKeuangan(d);
    segarkanKeuangan(`Uang keluar ${formatRupiah(jumlah)} disimpan & dijurnal.`);
};

KU.aksi.bayarDokumen = el => {
    const doks = bacaLS(KEY_DOKUMEN_KEU, []);
    const dok = doks.find(x => x.id === el.dataset.id);
    if (!dok) return;
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    const arm = arms.find(u => u.id === dok.armadaId);
    const namaUnit = arm ? `${arm.nama} (${arm.plat})` : dok.armadaId;
    const val = prompt(`Nominal pembayaran ${dok.jenis} untuk ${namaUnit} (Rp):`, dok.premi || 0);
    if (val === null) return;
    const jumlah = Math.max(0, Number(val) || 0);
    if (!(jumlah > 0)) return segarkanKeuangan("Nominal pembayaran harus lebih dari 0.");

    const d = dataKeuangan();
    const tgl = tanggalSekarang();
    const ket = `Pembayaran ${dok.jenis}${dok.jenisPolis && dok.jenisPolis !== "-" ? " (" + dok.jenisPolis + ")" : ""} ${namaUnit} · No. ${dok.nomor || "-"}`;
    d.uangKeluar.unshift({
        id: buatIdKeu("UK", d.uangKeluar),
        tanggal: tgl,
        kategori: "Pajak & Asuransi",
        keterangan: ket,
        metode: "Transfer bank",
        jumlah
    });
    tambahJurnalOtomatis(d, tgl, "Beban Pajak & Asuransi", "Bank / QRIS", ket, jumlah);
    simpanDataKeuangan(d);

    dok.premi = jumlah;
    tulisLS(KEY_DOKUMEN_KEU, doks);

    kirimNotifBanyak(["lapangan", "owner"], `Pembayaran ${dok.jenis} Selesai: ${namaUnit}`,
        `Staff Keuangan telah membayar ${dok.jenis} (${formatRupiah(jumlah)}) untuk ${namaUnit}. Staff Lapangan silakan klik Perpanjang di Dokumen Kendaraan jika masa berlaku baru sudah terbit.`, "Informasi");
    segarkanKeuangan(`Pembayaran ${dok.jenis} ${formatRupiah(jumlah)} dicatat ke Uang Keluar & Jurnal.`);
};

KU.aksi.hapusUangKeluar = el => {
    if (!confirm("Hapus catatan uang keluar ini?")) return;
    const d = dataKeuangan();
    d.uangKeluar = d.uangKeluar.filter(x => x.id !== el.dataset.id);
    simpanDataKeuangan(d);
    segarkanKeuangan("Catatan uang keluar dihapus.");
};

KU.aksi.sinkronBookingLunas = () => {
    const d = dataKeuangan();
    const arm = bacaLS(KEY_ARMADA_KEU, []);
    const namaArm = id => { const a = arm.find(x => x.id === id); return a ? `${a.nama} (${a.plat})` : id; };
    let tambah = 0;
    bacaLS(KEY_BOOKING_KEU, []).filter(b => b.status !== "Ditolak" && b.status !== "Dibatalkan" && Number(b.dibayar || 0) >= Number(b.total || 0) && Number(b.total || 0) > 0)
        .forEach(b => {
            if (!d.bookingLunas.some(x => x.id === b.id)) {
                d.bookingLunas.unshift({
                    id: b.id,
                    pelanggan: b.pelanggan,
                    kendaraan: namaArm(b.armadaId),
                    total: Number(b.total || 0),
                    tanggal: (b.lunasAt || b.tanggalMasuk || tanggalSekarang()).slice(0, 10),
                    status: "Lunas"
                });
                tambah++;
            }
        });
    simpanDataKeuangan(d);
    segarkanKeuangan(tambah ? `${tambah} booking lunas berhasil disinkronkan.` : "Semua booking lunas sudah sinkron.");
};

KU.aksi.tarikQrisBooking = () => {
    const d = dataKeuangan();
    let tambah = 0;
    bacaLS(KEY_BOOKING_KEU, []).forEach(b => {
        (b.pembayaran || []).forEach(p => {
            if (String(p.metode || "").toLowerCase().includes("qris")) {
                const qid = "QR-" + b.id + "-" + p.id;
                const tglP = String(p.waktu || tanggalSekarang()).slice(0, 10);
                const nomP = Number(p.jumlah || 0);
                const sudahAda = d.qris.some(x =>
                    x.id === qid ||
                    (x.booking === b.id && Number(x.nominal || 0) === nomP && String(x.tanggal || "").slice(0, 10) === tglP)
                );
                if (!sudahAda && nomP > 0) {
                    const dariWeb = p.oleh === "Website";
                    d.qris.unshift({
                        id: qid,
                        booking: b.id,
                        pelanggan: b.pelanggan,
                        nominal: nomP,
                        diterima: dariWeb ? nomP : 0,
                        status: dariWeb ? "Cocok" : "Belum diperiksa",
                        tanggal: tglP
                    });
                    tambah++;
                }
            }
        });
    });
    simpanDataKeuangan(d);
    segarkanKeuangan(tambah ? `${tambah} transaksi QRIS dari booking ditarik.` : "Tidak ada pembayaran QRIS baru dari booking.");
};

KU.aksi.sinkronServerKeu = async () => {
    if (typeof window.NumpangSyncNow === "function") {
        await window.NumpangSyncNow();
    }
    const d = dataKeuangan();
    const arm = bacaLS(KEY_ARMADA_KEU, []);
    const namaArm = id => { const a = arm.find(x => x.id === id); return a ? `${a.nama} (${a.plat})` : id; };
    let tambahLunas = 0;
    let tambahQris = 0;
    bacaLS(KEY_BOOKING_KEU, []).forEach(b => {
        if (b.status !== "Ditolak" && b.status !== "Dibatalkan" && Number(b.dibayar || 0) >= Number(b.total || 0) && Number(b.total || 0) > 0) {
            if (!d.bookingLunas.some(x => x.id === b.id)) {
                d.bookingLunas.unshift({
                    id: b.id, pelanggan: b.pelanggan, kendaraan: namaArm(b.armadaId),
                    total: Number(b.total || 0), tanggal: (b.lunasAt || b.tanggalMasuk || tanggalSekarang()).slice(0, 10), status: "Lunas"
                });
                tambahLunas++;
            }
        }
        (b.pembayaran || []).forEach(p => {
            if (String(p.metode || "").toLowerCase().includes("qris")) {
                const qid = "QR-" + b.id + "-" + p.id;
                const tglP = String(p.waktu || tanggalSekarang()).slice(0, 10);
                const nomP = Number(p.jumlah || 0);
                const sudah = d.qris.some(x => x.id === qid || (x.booking === b.id && Number(x.nominal || 0) === nomP && String(x.tanggal || "").slice(0, 10) === tglP));
                if (!sudah && nomP > 0) {
                    const dariWeb = p.oleh === "Website";
                    d.qris.unshift({
                        id: qid, booking: b.id, pelanggan: b.pelanggan, nominal: nomP,
                        diterima: dariWeb ? nomP : 0, status: dariWeb ? "Cocok" : "Belum diperiksa", tanggal: tglP
                    });
                    tambahQris++;
                }
            }
        });
    });
    if (tambahLunas || tambahQris) simpanDataKeuangan(d);
    segarkanKeuangan(`Data Keuangan tersinkron dengan server MySQL.${tambahQris ? ` +${tambahQris} QRIS` : ""}${tambahLunas ? ` +${tambahLunas} booking lunas` : ""}`);
};

KU.form.tambahQris = f => {
    const d = dataKeuangan();
    const nominal = Number(f.elements.nominal.value);
    const diterima = Number(f.elements.diterima.value || 0);
    const status = diterima === 0 ? "Belum diperiksa" : (nominal === diterima ? "Cocok" : "Selisih");
    d.qris.unshift({
        id: buatIdKeu("QR", d.qris),
        booking: f.elements.booking.value.trim(),
        pelanggan: f.elements.pelanggan.value.trim(),
        nominal,
        diterima,
        status,
        tanggal: tanggalSekarang()
    });
    simpanDataKeuangan(d);
    segarkanKeuangan("Transaksi QRIS ditambahkan.");
};

KU.form.cekQris = f => {
    const d = dataKeuangan();
    const x = d.qris.find(q => q.id === f.dataset.id);
    if (!x) return;
    x.diterima = Number(f.elements.diterima.value || 0);
    x.status = Number(x.nominal || 0) === x.diterima ? "Cocok" : "Selisih";
    simpanDataKeuangan(d);
    segarkanKeuangan(`QRIS ${x.id} ditandai ${x.status}.`);
};

KU.aksi.cocokQris = el => {
    const d = dataKeuangan();
    const x = d.qris.find(q => q.id === el.dataset.id);
    if (!x) return;
    x.diterima = Number(x.nominal || 0);
    x.status = "Cocok";
    simpanDataKeuangan(d);
    segarkanKeuangan(`QRIS ${x.id} ditandai Cocok.`);
};

KU.aksi.hapusQris = el => {
    if (!confirm("Hapus baris QRIS ini?")) return;
    const d = dataKeuangan();
    d.qris = d.qris.filter(q => q.id !== el.dataset.id);
    simpanDataKeuangan(d);
    segarkanKeuangan("Transaksi QRIS dihapus.");
};

KU.form.tambahJurnal = f => {
    const d = dataKeuangan();
    const tgl = f.elements.tanggal.value || tanggalSekarang();
    const nominal = Number(f.elements.nominal.value);
    const debit = f.elements.akunDebit.value;
    const kredit = f.elements.akunKredit.value;
    const ket = f.elements.keterangan.value.trim();
    if (debit === kredit) return segarkanKeuangan("Akun Debit dan Kredit harus berbeda.");
    if (!(nominal > 0)) return segarkanKeuangan("Nominal harus lebih dari 0.");

    tambahJurnalOtomatis(d, tgl, debit, kredit, ket, nominal);
    simpanDataKeuangan(d);
    segarkanKeuangan("Entri jurnal tersimpan seimbang.");
};

KU.aksi.hapusJurnal = el => {
    if (!confirm("Hapus baris jurnal ini?")) return;
    const d = dataKeuangan();
    d.jurnal.splice(Number(el.dataset.i), 1);
    simpanDataKeuangan(d);
    segarkanKeuangan("Baris jurnal dihapus.");
};

function terapkanPenyusutanUnit(d, a, arms, tgl) {
    const info = hitungInfoAset(a, arms);
    if (!(info.estimasiSusut > 0)) return 0;
    a.akumulasiPenyusutan = info.akumulasi + info.estimasiSusut;
    a.kmTerakhirSusut = info.kmSaatIni;
    tambahJurnalOtomatis(
        d, tgl, "Beban Penyusutan Kendaraan", "Akumulasi Penyusutan Kendaraan",
        `Penyusutan unit produksi ${a.kendaraan} (${a.plat}) +${Number(info.kmPeriode).toLocaleString("id-ID")} km`,
        info.estimasiSusut
    );
    return info.estimasiSusut;
}

KU.aksi.sinkronAsetArmada = () => {
    const d = dataKeuangan();
    const arm = bacaLS(KEY_ARMADA_KEU, []);
    let tambah = 0;
    let taut = 0;
    arm.forEach(a => {
        const ada = d.aset.find(x => (x.armadaId && x.armadaId === a.id) || normalPlatKeu(x.plat) === normalPlatKeu(a.plat) || x.id === "AS-" + a.id);
        if (!ada) {
            const mitra = String(a.pemilik || "").toLowerCase().includes("mitra");
            const tahunStr = a.tahun ? `${a.tahun}-01-01` : tanggalSekarang();
            d.aset.push({
                id: "AS-" + a.id,
                armadaId: a.id,
                kode: "AST-" + a.id,
                kendaraan: `${a.nama} (${a.tahun || "-"})`,
                plat: a.plat,
                kepemilikan: mitra ? "Mitra" : "Perusahaan",
                harga: 0,
                kondisi: a.status === "Terjual" ? "Terjual" : a.status === "Rusak" ? "Rusak" : a.status === "Servis" ? "Servis" : "Baik",
                tanggalPerolehan: tahunStr,
                umurEkonomisTahun: 5,
                nilaiResidu: 0,
                estimasiTotalKm: 200000,
                kmAwal: Number(a.km || 0),
                kmTerakhirSusut: Number(a.km || 0),
                akumulasiPenyusutan: 0,
                statusAset: a.status === "Terjual" ? "Terjual" : "Aktif"
            });
            tambah++;
        } else if (!ada.armadaId) {
            ada.armadaId = a.id;
            if (!ada.tanggalPerolehan && a.tahun) ada.tanggalPerolehan = `${a.tahun}-01-01`;
            if (!ada.estimasiTotalKm) ada.estimasiTotalKm = 200000;
            if (!ada.umurEkonomisTahun) ada.umurEkonomisTahun = 5;
            taut++;
        }
    });
    simpanDataKeuangan(d);
    segarkanKeuangan(tambah ? `${tambah} unit armada disinkronkan ke Aset.` : taut ? `${taut} aset ditautkan ke data armada.` : "Semua unit armada sudah tercatat di Aset.");
};

KU.form.tambahAset = f => {
    const d = dataKeuangan();
    const plat = f.elements.plat.value.trim().toUpperCase();
    const nama = f.elements.kendaraan.value.trim();
    const jenisTahun = (f.elements.jenisTahun ? f.elements.jenisTahun.value.trim() : "");
    const parts = jenisTahun.split(/[·,/]/).map(s => s.trim()).filter(Boolean);
    const jenisArm = parts[0] || "MPV";
    const tahunArm = Number(parts[1]) || Number(String(f.elements.tanggalPerolehan.value || tanggalSekarang()).slice(0, 4)) || new Date().getFullYear();
    const kepemilikan = f.elements.kepemilikan.value;
    const harga = Number(f.elements.harga.value || 0);
    const kmAwal = Number(f.elements.kmAwal.value || 0);
    const tgl = f.elements.tanggalPerolehan.value || tanggalSekarang();
    const penggantiUntukId = f.elements.penggantiUntukId ? f.elements.penggantiUntukId.value.trim() : "";

    let armadaId = "";
    const auto = f.elements.otomatisArmadaDanKas && f.elements.otomatisArmadaDanKas.checked;
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    const existingArm = arms.find(u => normalPlatKeu(u.plat) === normalPlatKeu(plat));
    if (existingArm) {
        armadaId = existingArm.id;
    } else if (auto) {
        armadaId = "A" + Date.now().toString(36).toUpperCase();
        arms.push({
            id: armadaId,
            plat,
            nama,
            jenis: jenisArm,
            tahun: tahunArm,
            km: kmAwal,
            kmServis: kmAwal,
            status: f.elements.kondisi.value === "Baik" ? "Tersedia" : f.elements.kondisi.value,
            pemilik: kepemilikan === "Mitra" ? "Mitra" : "Numpang ID",
            mouIds: []
        });
        tulisLS(KEY_ARMADA_KEU, arms);
    }

    if (auto && kepemilikan === "Perusahaan" && harga > 0) {
        const ketBeli = `Pembelian aset kendaraan ${nama} (${plat})${penggantiUntukId ? " - Pengganti unit " + penggantiUntukId : ""}`;
        d.uangKeluar.unshift({
            id: buatIdKeu("UK", d.uangKeluar),
            tanggal: tgl,
            kategori: "Pembelian Aset",
            keterangan: ketBeli,
            metode: "Transfer bank",
            jumlah: harga
        });
        tambahJurnalOtomatis(d, tgl, "Aset Kendaraan", "Bank / QRIS", ketBeli, harga);
    }

    d.aset.unshift({
        id: buatIdKeu("AS", d.aset),
        armadaId,
        kode: f.elements.kode.value.trim(),
        kendaraan: `${nama}${tahunArm ? " (" + tahunArm + ")" : ""}`,
        plat,
        kepemilikan,
        harga,
        kondisi: f.elements.kondisi.value,
        tanggalPerolehan: tgl,
        umurEkonomisTahun: Number(f.elements.umurEkonomisTahun.value || 5),
        nilaiResidu: Number(f.elements.nilaiResidu.value || 0),
        estimasiTotalKm: Number(f.elements.estimasiTotalKm.value || 200000),
        kmAwal,
        kmTerakhirSusut: kmAwal,
        akumulasiPenyusutan: 0,
        statusAset: "Aktif",
        penggantiUntukId
    });
    KU.asetPenggantiId = "";
    simpanDataKeuangan(d);

    if (auto) {
        kirimNotifBanyak(["owner", "administrasi", "lapangan"], `Pembelian Armada Baru: ${nama}`,
            `${nama} (${plat}) dibeli sebagai aset${penggantiUntukId ? " pengganti unit lama" : ""} dan ditambahkan ke daftar Armada. Staff Lapangan mohon lengkapi Pajak, STNK & Asuransi unit baru.`, "Informasi");
    }
    segarkanKeuangan(auto ? "Aset baru disimpan, masuk ke Armada & dicatat di Kas/Jurnal." : "Aset kendaraan disimpan.");
};

KU.aksi.bukaEditAset = el => {
    KU.asetJualId = "";
    KU.asetEditId = el.dataset.id;
    segarkanKeuangan();
};

KU.aksi.bukaJualAset = el => {
    KU.asetEditId = "";
    KU.asetJualId = el.dataset.id;
    segarkanKeuangan();
};

KU.aksi.bukaBeliPengganti = el => {
    KU.asetEditId = "";
    KU.asetJualId = "";
    KU.asetPenggantiId = el.dataset.id;
    segarkanKeuangan("Silakan isi data mobil baru pengganti pada formulir di bawah.");
};

KU.aksi.tutupModalAset = () => {
    KU.asetEditId = "";
    KU.asetJualId = "";
    KU.asetPenggantiId = "";
    segarkanKeuangan();
};

KU.form.simpanEditAset = f => {
    const d = dataKeuangan();
    const a = d.aset.find(x => x.id === f.dataset.id);
    if (!a) return;
    a.harga = Math.max(0, Number(f.elements.harga.value || 0));
    a.nilaiResidu = Math.max(0, Number(f.elements.nilaiResidu.value || 0));
    a.estimasiTotalKm = Math.max(1000, Number(f.elements.estimasiTotalKm.value || 200000));
    a.tanggalPerolehan = f.elements.tanggalPerolehan.value || tanggalSekarang();
    a.umurEkonomisTahun = Math.max(1, Number(f.elements.umurEkonomisTahun.value || 5));
    a.kmAwal = Math.max(0, Number(f.elements.kmAwal.value || 0));
    a.kmTerakhirSusut = Math.max(a.kmAwal, Number(f.elements.kmTerakhirSusut.value || 0));
    a.kondisi = f.elements.kondisi.value;
    KU.asetEditId = "";
    simpanDataKeuangan(d);
    segarkanKeuangan("Parameter penyusutan & siklus 5 tahun diperbarui.");
};

KU.aksi.postingPenyusutanUnit = el => {
    const d = dataKeuangan();
    const a = d.aset.find(x => x.id === el.dataset.id);
    if (!a) return;
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    const nominal = terapkanPenyusutanUnit(d, a, arms, tanggalSekarang());
    if (!nominal) return segarkanKeuangan("Belum ada tambahan KM yang perlu disusutkan untuk unit ini.");
    simpanDataKeuangan(d);
    segarkanKeuangan(`Penyusutan ${a.kendaraan} sebesar ${formatRupiah(nominal)} berhasil diposting ke Jurnal.`);
};

KU.aksi.postingPenyusutanSemua = () => {
    const d = dataKeuangan();
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    const tgl = tanggalSekarang();
    let total = 0;
    let jumlahUnit = 0;
    d.aset.forEach(a => {
        const nom = terapkanPenyusutanUnit(d, a, arms, tgl);
        if (nom > 0) { total += nom; jumlahUnit++; }
    });
    if (!jumlahUnit) return segarkanKeuangan("Tidak ada unit dengan penambahan KM yang siap disusutkan.");
    simpanDataKeuangan(d);
    segarkanKeuangan(`Penyusutan Unit Produksi untuk ${jumlahUnit} unit (total ${formatRupiah(total)}) berhasil diposting ke Jurnal.`);
};

KU.form.jualAset = f => {
    const d = dataKeuangan();
    const a = d.aset.find(x => x.id === f.dataset.id);
    if (!a) return;
    const arms = bacaLS(KEY_ARMADA_KEU, []);
    const info = hitungInfoAset(a, arms);
    const tgl = f.elements.tanggalJual.value || tanggalSekarang();
    const hargaJual = Math.max(0, Number(f.elements.hargaJual.value || 0));
    const metode = f.elements.metode.value;
    const ket = f.elements.keterangan.value.trim();
    const labaRugi = hargaJual - info.nilaiBuku;

    a.statusAset = "Terjual";
    a.kondisi = "Terjual";
    a.tanggalJual = tgl;
    a.hargaJual = hargaJual;
    a.labaRugiJual = labaRugi;

    // Nonaktifkan unit di data armada agar tidak bisa dibooking lagi
    const armIdx = arms.findIndex(u => (a.armadaId && u.id === a.armadaId) || (a.plat && normalPlatKeu(u.plat) === normalPlatKeu(a.plat)));
    if (armIdx >= 0) {
        arms[armIdx].status = "Terjual";
        tulisLS(KEY_ARMADA_KEU, arms);
    }

    if (hargaJual > 0) {
        d.uangMasuk.unshift({
            id: buatIdKeu("UM", d.uangMasuk),
            tanggal: tgl,
            kategori: "Penjualan aset",
            keterangan: `Penjualan unit ${a.kendaraan} (${a.plat}): ${ket}`,
            metode,
            jumlah: hargaJual
        });
    }

    // Jurnal pelepasan aset seimbang (Debit == Kredit)
    d.jurnal = d.jurnal || [];
    const no = "JU-" + String(Math.floor(d.jurnal.length / 2) + 1).padStart(4, "0");
    const jKet = `Pelepasan aset ${a.kendaraan} (${a.plat}) - ${ket}`;
    const akunKas = metode.toLowerCase().includes("tunai") ? "Kas" : "Bank / QRIS";
    if (hargaJual > 0) d.jurnal.unshift({ tanggal: tgl, nomor: no, akun: akunKas, keterangan: jKet, debit: hargaJual, kredit: 0 });
    if (info.akumulasi > 0) d.jurnal.unshift({ tanggal: tgl, nomor: no, akun: "Akumulasi Penyusutan Kendaraan", keterangan: jKet, debit: info.akumulasi, kredit: 0 });
    if (labaRugi < 0) d.jurnal.unshift({ tanggal: tgl, nomor: no, akun: "Rugi Penjualan Aset", keterangan: jKet, debit: Math.abs(labaRugi), kredit: 0 });
    if (info.harga > 0) d.jurnal.unshift({ tanggal: tgl, nomor: no, akun: "Aset Kendaraan", keterangan: jKet, debit: 0, kredit: info.harga });
    if (labaRugi > 0) d.jurnal.unshift({ tanggal: tgl, nomor: no, akun: "Laba Penjualan Aset", keterangan: jKet, debit: 0, kredit: labaRugi });

    KU.asetJualId = "";
    simpanDataKeuangan(d);

    kirimNotifBanyak(["owner", "administrasi", "lapangan"], `Unit Aset Terjual: ${a.kendaraan}`,
        `${a.kendaraan} (${a.plat}) telah dijual seharga ${formatRupiah(hargaJual)} (${labaRugi >= 0 ? "Laba" : "Rugi"} ${formatRupiah(Math.abs(labaRugi))}). Status unit diubah menjadi Terjual agar tidak lagi muncul pada pemesanan.`, "Informasi");
    segarkanKeuangan(`Penjualan aset dicatat (${labaRugi >= 0 ? "Laba" : "Rugi"} ${formatRupiah(Math.abs(labaRugi))}) & status armada diset Terjual.`);
};

KU.aksi.hapusAset = el => {
    if (!confirm("Hapus data aset ini?")) return;
    const d = dataKeuangan();
    d.aset = d.aset.filter(x => x.id !== el.dataset.id);
    simpanDataKeuangan(d);
    segarkanKeuangan("Aset dihapus.");
};

KU.form.tambahPiutang = f => {
    const d = dataKeuangan();
    d.piutang.unshift({
        id: buatIdKeu("PT", d.piutang),
        booking: f.elements.booking.value.trim(),
        pelanggan: f.elements.pelanggan.value.trim(),
        total: Number(f.elements.total.value || 0),
        dibayar: 0,
        jatuhTempo: f.elements.jatuhTempo.value,
        status: "Belum lunas"
    });
    simpanDataKeuangan(d);
    segarkanKeuangan("Piutang dicatat.");
};

KU.aksi.bayarPiutang = el => {
    const d = dataKeuangan();
    const p = d.piutang.find(x => x.id === el.dataset.id);
    if (!p) return;
    const sisa = Math.max(0, Number(p.total || 0) - Number(p.dibayar || 0));
    const val = prompt(`Catat pembayaran piutang ${p.pelanggan} (sisa ${formatRupiah(sisa)}):`, sisa);
    if (val === null) return;
    const bayar = Math.min(sisa, Math.max(0, Number(val) || 0));
    if (!(bayar > 0)) return;

    p.dibayar = Number(p.dibayar || 0) + bayar;
    p.status = p.dibayar >= p.total ? "Lunas" : "DP";

    const tgl = tanggalSekarang();
    d.uangMasuk.unshift({
        id: buatIdKeu("UM", d.uangMasuk),
        tanggal: tgl,
        kategori: "Pelunasan piutang",
        keterangan: `Pembayaran piutang ${p.booking} (${p.pelanggan})`,
        metode: "Transfer bank",
        jumlah: bayar
    });
    tambahJurnalOtomatis(d, tgl, "Bank / QRIS", "Piutang Usaha", `Pembayaran piutang ${p.booking} - ${p.pelanggan}`, bayar);
    simpanDataKeuangan(d);
    segarkanKeuangan(`Pembayaran piutang ${formatRupiah(bayar)} dicatat ke Uang Masuk.`);
};

KU.aksi.hapusPiutang = el => {
    if (!confirm("Hapus catatan piutang ini?")) return;
    const d = dataKeuangan();
    d.piutang = d.piutang.filter(x => x.id !== el.dataset.id);
    simpanDataKeuangan(d);
    segarkanKeuangan("Piutang dihapus.");
};

KU.aksi.bayarPiutangBooking = el => {
    const bookings = bacaLS(KEY_BOOKING_KEU, []);
    const b = bookings.find(x => x.id === el.dataset.id);
    if (!b) return;
    const sisa = Math.max(0, Number(b.total || 0) - Number(b.dibayar || 0));
    const val = prompt(`Catat pembayaran booking ${b.id} (${b.pelanggan}, sisa ${formatRupiah(sisa)}):`, sisa);
    if (val === null) return;
    const bayar = Math.min(sisa, Math.max(0, Number(val) || 0));
    if (!(bayar > 0)) return;

    const tgl = tanggalSekarang();
    b.dibayar = Number(b.dibayar || 0) + bayar;
    b.pembayaran = b.pembayaran || [];
    b.pembayaran.push({ id: Date.now(), waktu: new Date().toISOString(), jumlah: bayar, metode: "Transfer bank", catatan: "Dicatat Staff Keuangan", oleh: "Staff Keuangan" });
    b.riwayat = b.riwayat || [];
    b.riwayat.push({ waktu: new Date().toISOString(), teks: `Pembayaran ${formatRupiah(bayar)} dicatat oleh Keuangan.`, oleh: "Staff Keuangan" });
    if (b.dibayar >= b.total && !b.lunasAt) b.lunasAt = new Date().toISOString();
    tulisLS(KEY_BOOKING_KEU, bookings);

    const d = dataKeuangan();
    d.uangMasuk.unshift({
        id: buatIdKeu("UM", d.uangMasuk),
        tanggal: tgl,
        kategori: b.dibayar >= b.total ? "Pelunasan booking" : "DP booking",
        keterangan: `Pembayaran ${b.id} (${b.pelanggan})`,
        metode: "Transfer bank",
        jumlah: bayar,
        bookingId: b.id
    });
    tambahJurnalOtomatis(d, tgl, "Bank / QRIS", "Pendapatan Sewa Kendaraan", `Pembayaran booking ${b.id} (${b.pelanggan})`, bayar);

    if (b.dibayar >= b.total && !d.bookingLunas.some(x => x.id === b.id)) {
        const arm = bacaLS(KEY_ARMADA_KEU, []).find(a => a.id === b.armadaId);
        d.bookingLunas.unshift({
            id: b.id,
            pelanggan: b.pelanggan,
            kendaraan: arm ? `${arm.nama} (${arm.plat})` : b.armadaId,
            total: Number(b.total || 0),
            tanggal: tgl,
            status: "Lunas"
        });
        kirimNotifBanyak(["administrasi"], `Booking Lunas: ${b.id}`, `${b.pelanggan} sudah melunasi pembayaran (${formatRupiah(b.total)}).`, "Informasi");
    }

    simpanDataKeuangan(d);
    segarkanKeuangan(`Pembayaran ${formatRupiah(bayar)} untuk ${b.id} dicatat.`);
};

KU.form.ajukanPayroll = f => {
    const d = dataKeuangan();
    const nama = f.elements.nama.value.trim();
    const jabatan = f.elements.jabatan.value;
    const periode = f.elements.periode.value.trim();
    const gaji = Number(f.elements.gaji.value);
    if (!(gaji > 0)) return segarkanKeuangan("Gaji harus lebih dari 0.");

    const item = {
        id: buatIdKeu("PRY", d.payroll),
        nama,
        jabatan,
        periode,
        gaji,
        status: "Menunggu persetujuan",
        diputus: null
    };
    d.payroll.unshift(item);
    simpanDataKeuangan(d);
    kirimNotifBanyak(["owner"], `Pengajuan Payroll: ${nama}`, `${jabatan} · periode ${periode} · ${formatRupiah(gaji)}. Mohon persetujuan di menu Persetujuan / Payroll.`, "Tugas");
    segarkanKeuangan("Payroll diajukan ke Owner.");
};

KU.aksi.bayarPayroll = el => {
    const d = dataKeuangan();
    const p = d.payroll.find(x => x.id === el.dataset.id);
    if (!p || p.status !== "Disetujui") return;
    if (!confirm(`Tandai payroll ${p.nama} (${formatRupiah(p.gaji)}) sebagai Sudah dibayar dan catat ke Uang Keluar?`)) return;

    const tgl = tanggalSekarang();
    p.status = "Sudah dibayar";
    d.uangKeluar.unshift({
        id: buatIdKeu("UK", d.uangKeluar),
        tanggal: tgl,
        kategori: "Gaji",
        keterangan: `Payroll ${p.nama} (${p.jabatan} - ${p.periode})`,
        metode: "Transfer bank",
        jumlah: Number(p.gaji || 0)
    });
    tambahJurnalOtomatis(d, tgl, "Beban Gaji / Payroll", "Bank / QRIS", `Pembayaran gaji ${p.nama} (${p.periode})`, p.gaji);
    simpanDataKeuangan(d);
    kirimNotifBanyak(["owner"], `Payroll Dibayar: ${p.nama}`, `Payroll ${p.id} periode ${p.periode} (${formatRupiah(p.gaji)}) telah dibayarkan.`, "Informasi");
    segarkanKeuangan(`Payroll ${p.nama} dibayarkan dan dicatat ke Uang Keluar.`);
};

KU.aksi.hapusPayroll = el => {
    if (!confirm("Hapus pengajuan payroll ini?")) return;
    const d = dataKeuangan();
    d.payroll = d.payroll.filter(x => x.id !== el.dataset.id);
    simpanDataKeuangan(d);
    segarkanKeuangan("Pengajuan payroll dihapus.");
};

KU.form.tambahBagiHasil = f => {
    const d = dataKeuangan();
    d.bagiHasil.unshift({
        id: buatIdKeu("BH", d.bagiHasil),
        mitra: f.elements.mitra.value.trim(),
        periode: f.elements.periode.value.trim(),
        nominal: Number(f.elements.nominal.value || 0),
        status: "Menunggu"
    });
    simpanDataKeuangan(d);
    segarkanKeuangan("Catatan bagi hasil mitra ditambahkan.");
};

KU.aksi.bayarBagiHasil = el => {
    const d = dataKeuangan();
    const b = d.bagiHasil.find(x => x.id === el.dataset.id);
    if (!b) return;
    if (!confirm(`Bayar bagi hasil ${b.mitra} (${formatRupiah(b.nominal)})?`)) return;
    const tgl = tanggalSekarang();
    b.status = "Sudah dibayar";
    d.uangKeluar.unshift({
        id: buatIdKeu("UK", d.uangKeluar),
        tanggal: tgl,
        kategori: "Bagi hasil",
        keterangan: `Bagi hasil mitra ${b.mitra} (${b.periode})`,
        metode: "Transfer bank",
        jumlah: Number(b.nominal || 0)
    });
    tambahJurnalOtomatis(d, tgl, "Beban BBM & Operasional", "Bank / QRIS", `Bagi hasil ${b.mitra} (${b.periode})`, b.nominal);
    simpanDataKeuangan(d);
    segarkanKeuangan("Bagi hasil dibayar dan dicatat ke Uang Keluar.");
};

KU.aksi.selesaiRefund = el => {
    const d = dataKeuangan();
    const r = d.refund.find(x => x.id === el.dataset.id);
    if (!r || r.status !== "Menunggu") return;
    if (!confirm(`Selesaikan refund ${r.id} sebesar ${formatRupiah(r.jumlah)} ke ${r.pelanggan}? Dana akan dicatat ke Uang Keluar.`)) return;

    const tgl = tanggalSekarang();
    r.status = "Selesai";
    d.uangKeluar.unshift({
        id: buatIdKeu("UK", d.uangKeluar),
        tanggal: tgl,
        kategori: "Refund",
        keterangan: `Refund ${r.booking} (${r.pelanggan}) - ${r.alasan}`,
        metode: "Transfer bank",
        jumlah: Number(r.jumlah || 0)
    });
    tambahJurnalOtomatis(d, tgl, "Beban Refund / Pengembalian", "Bank / QRIS", `Refund ${r.booking} (${r.pelanggan})`, r.jumlah);
    simpanDataKeuangan(d);
    kirimNotifBanyak(["administrasi", "owner"], `Refund Selesai: ${r.booking}`, `Pengembalian dana ${formatRupiah(r.jumlah)} kepada ${r.pelanggan} telah selesai diproses.`, "Informasi");
    segarkanKeuangan(`Refund ${r.id} selesai dan dicatat ke Uang Keluar.`);
};

KU.aksi.tolakRefund = el => {
    const d = dataKeuangan();
    const r = d.refund.find(x => x.id === el.dataset.id);
    if (!r || r.status !== "Menunggu") return;
    const alasan = prompt("Alasan penolakan refund:");
    if (alasan === null) return;
    r.status = "Ditolak";
    r.alasan = `${r.alasan} [Ditolak Keuangan: ${alasan.trim() || "-"}]`;
    simpanDataKeuangan(d);
    kirimNotifBanyak(["administrasi"], `Refund Ditolak: ${r.booking}`, `Pengajuan refund ${r.id} (${r.pelanggan}) ditolak Keuangan. ${alasan.trim()}`, "Informasi");
    segarkanKeuangan(`Refund ${r.id} ditolak.`);
};

KU.form.kirimTiketKeu = f => {
    const tujuan = [...f.querySelectorAll("input[name=tujuan]:checked")].map(c => c.value);
    if (!tujuan.length) return segarkanKeuangan("Pilih minimal satu tujuan tiket.");
    const kategori = f.elements.kategori.value;
    const prioritas = f.elements.prioritas.value;
    const judul = f.elements.judul.value.trim();
    const deskripsi = f.elements.pesan.value.trim();
    if (!kategori || !judul || !deskripsi) return;

    const semua = bacaLS(KEY_TIKET_KEU, []);
    const t = {
        id: buatIdKeu("TM", semua),
        dari: "keuangan",
        pelapor: (typeof user !== "undefined" && user && user.nama) || "Staff Keuangan",
        judul,
        kategori,
        deskripsi,
        tujuan,
        prioritas,
        status: (kategori === "Kesalahan transaksi" || tujuan.includes("owner")) && prioritas === "Mendesak" ? "Menunggu persetujuan" : "Terkirim",
        waktu: new Date().toISOString()
    };
    semua.unshift(t);
    tulisLS(KEY_TIKET_KEU, semua);

    const awalan = prioritas === "Mendesak" ? "[MENDESAK] " : prioritas === "Penting" ? "[PENTING] " : "";
    kirimNotifBanyak(tujuan, `${awalan}${kategori}: ${judul}`, `${deskripsi} (Prioritas ${prioritas})`, "Tiket Bantuan");
    segarkanKeuangan("Tiket bantuan terkirim.");
};

/* =====================================================
   17. ROUTER & EVENT DELEGATION STAFF KEUANGAN
===================================================== */

function renderHalamanKeuangan(nama) {
    const halaman = {
        "Beranda": halamanBerandaKeuangan,
        "Booking lunas": halamanBookingLunas,
        "Uang masuk": halamanUangMasuk,
        "Uang keluar": halamanUangKeluar,
        "Rekonsiliasi QRIS": halamanRekonsiliasiQRIS,
        "Jurnal dan akuntansi": halamanJurnalAkuntansi,
        "Aset armada": halamanAsetArmada,
        "Rekap piutang": halamanRekapPiutang,
        "Payroll": halamanPayroll,
        "Laporan": halamanLaporanKeuangan,
        "Ekspor CSV": halamanEksporCSV,
        "Pembatalan dan refund": halamanRefundKeuangan,
        "Tiket bantuan": halamanTiketKeuangan
    };
    if (!halaman[nama]) return null;
    return halaman[nama]();
}

const bukaHalamanLama = window.bukaHalaman;

window.bukaHalaman = function (nama) {
    if (ROLE !== "keuangan") {
        return bukaHalamanLama(nama);
    }

    const area = document.getElementById("konten");
    const isi = renderHalamanKeuangan(nama);
    if (isi === null) {
        return bukaHalamanLama(nama);
    }

    KU.aktif = nama;
    document.getElementById("judul").textContent = nama;
    area.innerHTML = `<p id="kuPesan" class="it-status"></p>` + isi;

    if (KU.pesan) {
        const p = document.getElementById("kuPesan");
        p.textContent = KU.pesan;
        p.scrollIntoView({ block: "nearest" });
        KU.pesan = "";
    }

    if (nama === "Beranda" && typeof aktifkanFormLaporan === "function") {
        aktifkanFormLaporan();
    }

    document.querySelectorAll(".role-menu a").forEach(link => {
        link.classList.toggle("aktif", link.textContent.trim() === nama);
    });
};

if (ROLE === "keuangan") {
    const areaKonten = document.getElementById("konten");
    areaKonten.addEventListener("click", ev => {
        const el = ev.target.closest("[data-aksi]");
        if (el && KU.aksi[el.dataset.aksi]) KU.aksi[el.dataset.aksi](el);
    });
    areaKonten.addEventListener("submit", ev => {
        const f = ev.target.closest("form[data-form]");
        if (!f) return;
        ev.preventDefault();
        if (KU.form[f.dataset.form]) KU.form[f.dataset.form](f);
    });
}

/* =====================================================
   18. FILTER TANGGAL & EKSPOR CSV
===================================================== */

function terapkanFilterKeuangan() {
    const awal = document.getElementById("filterDari")?.value || "";
    const akhir = document.getElementById("filterSampai")?.value || "";
    if (awal && akhir && awal > akhir) {
        alert("Tanggal awal tidak boleh melebihi tanggal akhir.");
        return;
    }
    KU.filterDari = awal;
    KU.filterSampai = akhir;
    segarkanKeuangan(awal || akhir ? `Filter tanggal diterapkan (${awal || "..."} s.d. ${akhir || "..."}).` : "Semua tanggal ditampilkan.");
}

function resetFilterKeuangan() {
    KU.filterDari = "";
    KU.filterSampai = "";
    segarkanKeuangan("Filter tanggal direset.");
}

function eksporKeuanganCSV(kategori) {
    const data = dataKeuangan();
    const daftar = data[kategori];
    if (!daftar || daftar.length === 0) {
        alert("Belum ada data untuk diekspor.");
        return;
    }

    const kolom = Object.keys(daftar[0]);
    const aman = nilai => {
        let teks = String(nilai ?? "");
        if (/^[=+\-@\t\r]/.test(teks)) teks = "'" + teks;
        return '"' + teks.replace(/"/g, '""') + '"';
    };

    const isi = [
        kolom.map(aman).join(","),
        ...daftar.map(item => kolom.map(k => aman(item[k])).join(","))
    ].join("\n");

    const blob = new Blob(["\uFEFF" + isi], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = kategori + "_numpang_id.csv";
    link.click();
    URL.revokeObjectURL(url);
}

/* =====================================================
   19. INISIALISASI
===================================================== */

const seenNotifKeu = new Set();

function cekSyncPembayaranKeu() {
    const ae = document.activeElement;
    const kontenEl = document.getElementById("konten");
    if (ae && kontenEl && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && kontenEl.contains(ae)) return;

    const notifs = typeof ambilNotifikasi === "function" ? ambilNotifikasi() : bacaLS("numpangNotifikasi", []);
    const baru = notifs.find(n => n.penerima === "keuangan" && !n.dibaca && !seenNotifKeu.has(n.id));
    let msg = "";
    if (baru) {
        seenNotifKeu.add(baru.id);
        msg = `🔔 ${baru.judul}: ${baru.pesan}`;
    }
    segarkanKeuangan(msg);
}

if (ROLE === "keuangan") {
    dataKeuangan();
    window.bukaHalaman("Beranda");
    window.addEventListener("numpang:synced", cekSyncPembayaranKeu);
    window.addEventListener("storage", ev => {
        if (ev.key && ev.key.indexOf("numpang") === 0) cekSyncPembayaranKeu();
    });
}
