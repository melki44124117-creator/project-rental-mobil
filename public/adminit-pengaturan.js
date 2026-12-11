/* =====================================================
   NUMPANG ID - MODUL ADMIN IT
===================================================== */

(function () {

if (ROLE !== "adminit" || !window.IT) return;

const IT = window.IT;
const esc = IT.esc;

const opsiRole = pilih => Object.entries(IT.ROLE_LABEL).map(([r, l]) =>
    `<option value="${r}" ${r === pilih ? "selected" : ""}>${l}</option>`).join("");

/* =====================================================
   1. MANAJEMEN USER
===================================================== */

IT.halaman["Manajemen user"] = function () {

    const d = IT.data();

    const baris = d.users.map((u, i) => `
        <tr>
            <td>${esc(u.nama)}</td>
            <td>${esc(u.username)}</td>
            <td>${u.bawaan
                ? esc(IT.ROLE_LABEL[u.role])
                : `<select data-ubah="roleUser" data-i="${i}">${opsiRole(u.role)}</select>`}</td>
            <td><span class="it-label ${u.aktif ? "rendah" : "kritis"}">${u.aktif ? "Aktif" : "Nonaktif"}</span></td>
            <td class="it-aksi-sel">
                ${u.username !== "adminit"
                    ? `<button class="it-kecil" data-aksi="toggleUser" data-i="${i}">${u.aktif ? "Nonaktifkan" : "Aktifkan"}</button>` : ""}
                ${!u.bawaan ? `<button class="it-kecil" data-aksi="resetPass" data-i="${i}">Reset password</button>
                               <button class="it-kecil merah" data-aksi="hapusUser" data-i="${i}">Hapus</button>` : ""}
            </td>
        </tr>`).join("");

    return `
        <section class="dashboard-panel">
            <h3>Tambah Pengguna</h3>
            <form data-form="tambahUser" class="it-grid">
                <label>Nama lengkap <input name="nama" required></label>
                <label>Username
                    <input name="username" required pattern="[a-z0-9._\\-]{3,}"
                           title="Huruf kecil, angka, titik, minimal 3 karakter">
                </label>
                <label>Password <input name="password" type="password" minlength="6" required></label>
                <label>Role <select name="role">${opsiRole("administrasi")}</select></label>
                <button type="submit" class="it-tombol">Tambah Pengguna</button>
            </form>
            <p class="it-catatan">Akun bawaan (demo) tidak dapat dihapus atau diubah passwordnya dari sini.
               Pengguna baru bisa login setelah <code>script.js</code> membaca data akun (lihat petunjuk).</p>
        </section>

        <section class="dashboard-panel">
            <h3>Daftar Pengguna (${d.users.length})</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Nama</th><th>Username</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead>
                    <tbody>${baris}</tbody>
                </table>
            </div>
        </section>
    `;
};

function sinkronNonaktif(d) {
    IT.tulis(IT.K.nonaktif, d.users.filter(u => !u.aktif).map(u => u.username));
}

IT.form.tambahUser = function (f) {

    const d = IT.data();
    const v = n => f.elements[n].value.trim();
    const username = v("username").toLowerCase();

    if (d.users.some(u => u.username === username)) {
        return IT.segarkan("Username sudah dipakai.");
    }

    d.users.push({
        id: "U" + Date.now(), nama: v("nama"), username: username,
        role: v("role"), aktif: true, bawaan: false
    });

    const akunBaru = IT.baca(IT.K.akunBaru, []);
    akunBaru.push({
        u: username, p: f.elements.password.value, nama: v("nama"),
        role: v("role"), url: IT.ROLE_URL[v("role")]
    });
    IT.tulis(IT.K.akunBaru, akunBaru);

    IT.catat(d, `Pengguna ${username} (${IT.ROLE_LABEL[v("role")]}) ditambahkan`);
    IT.simpan(d);
    IT.segarkan("Pengguna ditambahkan.");
};

IT.aksi.toggleUser = function (el) {
    const d = IT.data();
    const u = d.users[Number(el.dataset.i)];
    u.aktif = !u.aktif;
    sinkronNonaktif(d);
    IT.catat(d, `Pengguna ${u.username} ${u.aktif ? "diaktifkan" : "dinonaktifkan"}`);
    IT.simpan(d);
    IT.segarkan(u.aktif ? "Pengguna diaktifkan." : "Pengguna dinonaktifkan dan tidak bisa login.");
};

IT.aksi.resetPass = function (el) {
    const d = IT.data();
    const u = d.users[Number(el.dataset.i)];
    const baru = prompt("Password baru untuk " + u.username + " (minimal 6 karakter):");
    if (!baru || baru.length < 6) return;

    const akunBaru = IT.baca(IT.K.akunBaru, []);
    const a = akunBaru.find(x => x.u === u.username);
    if (a) a.p = baru;
    IT.tulis(IT.K.akunBaru, akunBaru);

    IT.catat(d, `Password ${u.username} direset`);
    IT.simpan(d);
    IT.segarkan("Password direset.");
};

IT.aksi.hapusUser = function (el) {
    const d = IT.data();
    const u = d.users[Number(el.dataset.i)];
    if (!confirm("Hapus pengguna " + u.username + "?")) return;

    d.users.splice(Number(el.dataset.i), 1);
    IT.tulis(IT.K.akunBaru, IT.baca(IT.K.akunBaru, []).filter(x => x.u !== u.username));
    sinkronNonaktif(d);
    IT.catat(d, `Pengguna ${u.username} dihapus`);
    IT.simpan(d);
    IT.segarkan("Pengguna dihapus.");
};

IT.ubah.roleUser = function (el) {
    const d = IT.data();
    const u = d.users[Number(el.dataset.i)];
    u.role = el.value;

    const akunBaru = IT.baca(IT.K.akunBaru, []);
    const a = akunBaru.find(x => x.u === u.username);
    if (a) { a.role = el.value; a.url = IT.ROLE_URL[el.value]; }
    IT.tulis(IT.K.akunBaru, akunBaru);

    IT.catat(d, `Role ${u.username} diubah menjadi ${IT.ROLE_LABEL[el.value]}`);
    IT.simpan(d);
    IT.segarkan("Role pengguna diubah.");
};

/* =====================================================
   2. ROLE DAN HAK AKSES
===================================================== */

IT.halaman["Role dan hak akses"] = function () {

    const d = IT.data();
    const roles = Object.keys(IT.ROLE_LABEL);

    const baris = Object.keys(d.akses).map(fitur => `
        <tr>
            <td>${esc(fitur)}</td>
            ${roles.map(r => {
                const terkunci = r === "adminit" && IT.TERKUNCI.includes(fitur);
                const centang = terkunci || (d.akses[fitur] || []).includes(r);
                return `<td class="tengah">
                    <input type="checkbox" data-f="${esc(fitur)}" data-r="${r}"
                           ${centang ? "checked" : ""} ${terkunci ? "disabled" : ""}>
                </td>`;
            }).join("")}
        </tr>`).join("");

    return `
        <section class="dashboard-panel">
            <h3>Matriks Hak Akses</h3>
            <p>Centang fitur yang boleh diakses tiap role. Admin IT tidak bisa dicabut dari fitur
               pengelolaan akun dan konfigurasi agar tidak terkunci.</p>
            <form data-form="akses">
                <div class="it-scroll">
                    <table class="it-tabel">
                        <thead><tr><th>Fitur</th>${roles.map(r => `<th class="tengah">${IT.ROLE_LABEL[r]}</th>`).join("")}</tr></thead>
                        <tbody>${baris}</tbody>
                    </table>
                </div>
                <div class="it-aksi">
                    <button type="submit" class="it-tombol">Simpan Hak Akses</button>
                    <button type="button" class="it-tombol sekunder" data-aksi="resetAkses">Kembalikan ke default</button>
                </div>
            </form>
            <p class="it-catatan">Pengaturan disimpan di <code>numpangSistemIT.akses</code>.
               Agar menu benar-benar dibatasi, tiap modul perlu membaca data ini.</p>
        </section>`;
};

IT.form.akses = function (f) {
    const d = IT.data();
    const baru = {};
    Object.keys(d.akses).forEach(fitur => { baru[fitur] = []; });

    f.querySelectorAll("input[type=checkbox]").forEach(cb => {
        const fitur = cb.dataset.f;
        if (cb.checked || cb.disabled) {
            if (!baru[fitur].includes(cb.dataset.r)) baru[fitur].push(cb.dataset.r);
        }
    });

    d.akses = baru;
    IT.catat(d, "Hak akses role diperbarui");
    IT.simpan(d);
    IT.siarkan(["owner"], "Hak Akses Diperbarui",
        "Admin IT memperbarui pengaturan role dan hak akses sistem.", "Informasi");
    IT.segarkan("Hak akses disimpan dan Owner diberi tahu.");
};

IT.aksi.resetAkses = function () {
    if (!confirm("Kembalikan hak akses ke default?")) return;
    const d = IT.data();
    d.akses = JSON.parse(JSON.stringify(IT.FITUR));
    IT.catat(d, "Hak akses dikembalikan ke default");
    IT.simpan(d);
    IT.segarkan("Hak akses dikembalikan ke default.");
};

/* =====================================================
   3. TARIF DAN PROMO
===================================================== */

IT.halaman["Tarif dan promo"] = function () {

    const tarif = IT.tarif();
    const promo = IT.promo();
    const web = IT.web();

    const barisTarif = tarif.map((t, i) => `
        <tr>
            <td><input name="jenis${i}" value="${esc(t.jenis)}" required></td>
            <td><input type="number" min="0" step="1000" name="harian${i}" value="${t.harian}" required></td>
            <td><input type="number" min="0" step="1000" name="supir${i}" value="${t.supir}" required></td>
            <td><input type="number" min="0" step="1000" name="denda${i}" value="${t.denda}" required></td>
            <td><button type="button" class="it-kecil merah" data-aksi="hapusTarif" data-i="${i}">Hapus</button></td>
        </tr>`).join("");

    const barisPromo = promo.map((p, i) => {
        const st = IT.statusPromo(p);
        return `
        <tr>
            <td><strong>${esc(p.kode)}</strong></td>
            <td>${esc(p.judul)}</td>
            <td>${p.diskon}%</td>
            <td>${IT.tanggal(p.mulai)} - ${IT.tanggal(p.selesai)}</td>
            <td><span class="it-label ${st[1]}">${st[0]}</span>
                ${web.banner.promoId === p.id ? '<span class="it-label sedang">Di website</span>' : ""}</td>
            <td class="it-aksi-sel">
                <button class="it-kecil" data-aksi="togglePromo" data-i="${i}">${p.aktif ? "Nonaktifkan" : "Aktifkan"}</button>
                <button class="it-kecil merah" data-aksi="hapusPromo" data-i="${i}">Hapus</button>
            </td>
        </tr>`;
    }).join("");

    return `
        <section class="dashboard-panel">
            <h3>Tarif Sewa</h3>
            <form data-form="tarif">
                <div class="it-scroll">
                    <table class="it-tabel">
                        <thead><tr><th>Jenis mobil</th><th>Tarif/hari (Rp)</th><th>Tambahan supir/hari (Rp)</th><th>Denda/jam (Rp)</th><th></th></tr></thead>
                        <tbody>${barisTarif}</tbody>
                    </table>
                </div>
                <button type="submit" class="it-tombol">Simpan Tarif</button>
            </form>

            <h4 class="it-sub">Tambah jenis tarif</h4>
            <form data-form="tambahTarif" class="it-grid">
                <label>Jenis mobil <input name="jenis" required></label>
                <label>Tarif/hari <input type="number" name="harian" min="0" required></label>
                <label>Supir/hari <input type="number" name="supir" min="0" value="0" required></label>
                <label>Denda/jam <input type="number" name="denda" min="0" value="0" required></label>
                <button type="submit" class="it-tombol">Tambah</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Buat Promo</h3>
            <form data-form="tambahPromo" class="it-grid">
                <label>Kode promo <input name="kode" required placeholder="HEMAT20"></label>
                <label>Judul promo <input name="judul" required placeholder="Diskon Akhir Tahun"></label>
                <label>Diskon (%) <input type="number" name="diskon" min="1" max="100" required></label>
                <label>Mulai <input type="date" name="mulai" required value="${IT.hariIni()}"></label>
                <label>Selesai <input type="date" name="selesai" required></label>
                <button type="submit" class="it-tombol">Simpan Promo</button>
            </form>
            <p class="it-catatan">Untuk memasang promo di website, buka menu Konten website.</p>
        </section>

        <section class="dashboard-panel">
            <h3>Daftar Promo (${promo.length})</h3>
            <div class="it-scroll">
                <table class="it-tabel">
                    <thead><tr><th>Kode</th><th>Judul</th><th>Diskon</th><th>Periode</th><th>Status</th><th>Aksi</th></tr></thead>
                    <tbody>${barisPromo || '<tr><td colspan="6">Belum ada promo.</td></tr>'}</tbody>
                </table>
            </div>
        </section>`;
};

function kabarTarif(judul, pesan) {
    IT.siarkan(["owner", "administrasi", "keuangan"], judul, pesan, "Informasi");
}

IT.form.tarif = function (f) {
    const tarif = IT.tarif().map((t, i) => ({
        jenis: f.elements["jenis" + i].value.trim(),
        harian: Number(f.elements["harian" + i].value),
        supir: Number(f.elements["supir" + i].value),
        denda: Number(f.elements["denda" + i].value)
    }));
    IT.tulis(IT.K.tarif, tarif);
    IT.catatLangsung("Tarif sewa diperbarui");
    kabarTarif("Tarif Sewa Diperbarui", "Admin IT memperbarui tarif sewa. Silakan periksa daftar tarif terbaru sebelum membuat booking baru.");
    IT.segarkan("Tarif disimpan dan Owner, Administrasi, Keuangan diberi tahu.");
};

IT.form.tambahTarif = function (f) {
    const tarif = IT.tarif();
    tarif.push({
        jenis: f.elements.jenis.value.trim(),
        harian: Number(f.elements.harian.value),
        supir: Number(f.elements.supir.value),
        denda: Number(f.elements.denda.value)
    });
    IT.tulis(IT.K.tarif, tarif);
    IT.catatLangsung("Tarif baru ditambahkan: " + f.elements.jenis.value.trim());
    IT.segarkan("Tarif ditambahkan.");
};

IT.aksi.hapusTarif = function (el) {
    if (!confirm("Hapus tarif ini?")) return;
    const tarif = IT.tarif();
    const [x] = tarif.splice(Number(el.dataset.i), 1);
    IT.tulis(IT.K.tarif, tarif);
    IT.catatLangsung("Tarif dihapus: " + x.jenis);
    IT.segarkan("Tarif dihapus.");
};

IT.form.tambahPromo = function (f) {
    const v = n => f.elements[n].value.trim();
    if (v("selesai") < v("mulai")) return IT.segarkan("Tanggal selesai harus setelah tanggal mulai.");

    const promo = IT.promo();
    const kode = v("kode").toUpperCase();
    if (promo.some(p => p.kode === kode)) return IT.segarkan("Kode promo sudah ada.");

    promo.unshift({
        id: "P" + Date.now(), kode: kode, judul: v("judul"),
        diskon: Number(v("diskon")), mulai: v("mulai"), selesai: v("selesai"), aktif: true
    });
    IT.tulis(IT.K.promo, promo);
    IT.catatLangsung(`Promo ${kode} dibuat`);
    IT.siarkan(["administrasi", "owner"], "Promo Baru: " + v("judul"),
        `Kode ${kode} diskon ${v("diskon")}% berlaku ${IT.tanggal(v("mulai"))} sampai ${IT.tanggal(v("selesai"))}.`,
        "Informasi");
    IT.segarkan("Promo dibuat dan Administrasi serta Owner diberi tahu.");
};

IT.aksi.togglePromo = function (el) {
    const promo = IT.promo();
    const p = promo[Number(el.dataset.i)];
    p.aktif = !p.aktif;
    IT.tulis(IT.K.promo, promo);
    IT.catatLangsung(`Promo ${p.kode} ${p.aktif ? "diaktifkan" : "dinonaktifkan"}`);
    IT.segarkan("Status promo diubah.");
};

IT.aksi.hapusPromo = function (el) {
    if (!confirm("Hapus promo ini?")) return;
    const promo = IT.promo();
    const [p] = promo.splice(Number(el.dataset.i), 1);
    IT.tulis(IT.K.promo, promo);

    const web = IT.web();
    if (web.banner.promoId === p.id) {
        web.banner = { promoId: "", teks: "" };
        IT.tulis(IT.K.web, web);
    }
    IT.catatLangsung(`Promo ${p.kode} dihapus`);
    IT.segarkan("Promo dihapus.");
};

/* =====================================================
   4. KONFIGURASI SISTEM
===================================================== */

IT.halaman["Konfigurasi sistem"] = function () {

    const k = IT.data().konfig;

    return `
        <section class="dashboard-panel">
            <h3>Pengaturan Umum dan Aturan Transaksi</h3>
            <form data-form="konfig" class="it-grid">
                <label>Nama usaha <input name="namaUsaha" value="${esc(k.namaUsaha)}" required></label>
                <label>Zona waktu
                    <select name="zona">
                        ${["WIB", "WITA", "WIT"].map(z => `<option ${z === k.zona ? "selected" : ""}>${z}</option>`).join("")}
                    </select>
                </label>
                <label>DP minimal (%) <input type="number" name="dpMinimal" min="0" max="100" value="${k.dpMinimal}" required></label>
                <label>Batas pelunasan (jam sebelum ambil) <input type="number" name="batasLunasJam" min="0" value="${k.batasLunasJam}" required></label>
                <label>Denda keterlambatan (% tarif harian per jam) <input type="number" name="dendaPerJam" min="0" step="0.5" value="${k.dendaPerJam}" required></label>
                <label>Sesi login otomatis berakhir (menit) <input type="number" name="sesiMenit" min="5" value="${k.sesiMenit}" required></label>
                <button type="submit" class="it-tombol">Simpan Konfigurasi</button>
            </form>
        </section>

        <section class="dashboard-panel">
            <h3>Mode Pemeliharaan</h3>
            <p>Status saat ini:
                <span class="it-label ${k.maintenance ? "kritis" : "rendah"}">${k.maintenance ? "AKTIF" : "Nonaktif"}</span>
            </p>
            <form data-form="maintenance" class="it-form">
                <label>Pesan untuk semua modul
                    <textarea name="pesan" required>${esc(k.pesanMaintenance)}</textarea>
                </label>
                <button type="submit" class="it-tombol">${k.maintenance ? "Matikan Mode Pemeliharaan" : "Aktifkan Mode Pemeliharaan"}</button>
            </form>
            <p class="it-catatan">Mengubah mode pemeliharaan mengirim notifikasi ke semua modul.</p>
        </section>`;
};

IT.form.konfig = function (f) {
    const d = IT.data();
    const lama = { ...d.konfig };
    const n = x => Number(f.elements[x].value);

    d.konfig = {
        ...d.konfig,
        namaUsaha: f.elements.namaUsaha.value.trim(),
        zona: f.elements.zona.value,
        dpMinimal: n("dpMinimal"),
        batasLunasJam: n("batasLunasJam"),
        dendaPerJam: n("dendaPerJam"),
        sesiMenit: n("sesiMenit")
    };

    const aturanBerubah = lama.dpMinimal !== d.konfig.dpMinimal ||
        lama.batasLunasJam !== d.konfig.batasLunasJam ||
        lama.dendaPerJam !== d.konfig.dendaPerJam;

    IT.catat(d, "Konfigurasi sistem diperbarui");
    IT.simpan(d);

    if (aturanBerubah) {
        IT.siarkan(["administrasi", "keuangan", "owner"], "Aturan Transaksi Diubah",
            `DP minimal ${d.konfig.dpMinimal}%, batas pelunasan ${d.konfig.batasLunasJam} jam, ` +
            `denda keterlambatan ${d.konfig.dendaPerJam}% tarif harian per jam.`, "Informasi");
    }
    IT.segarkan("Konfigurasi disimpan.");
};

IT.form.maintenance = function (f) {
    const d = IT.data();
    d.konfig.maintenance = !d.konfig.maintenance;
    d.konfig.pesanMaintenance = f.elements.pesan.value.trim();
    IT.catat(d, "Mode pemeliharaan " + (d.konfig.maintenance ? "diaktifkan" : "dimatikan"));
    IT.simpan(d);

    IT.siarkan(IT.SEMUA,
        d.konfig.maintenance ? "Sistem Dalam Pemeliharaan" : "Pemeliharaan Selesai",
        d.konfig.maintenance ? d.konfig.pesanMaintenance : "Sistem sudah dapat digunakan kembali seperti biasa.",
        d.konfig.maintenance ? "Kendala Sistem" : "Informasi");

    IT.segarkan("Mode pemeliharaan " + (d.konfig.maintenance ? "diaktifkan" : "dimatikan") + " dan semua modul diberi tahu.");
};

/* =====================================================
   5. KONTEN WEBSITE
===================================================== */

IT.webDariForm = function (f, lama) {
    const v = n => f.elements[n].value;
    return {
        ...lama,
        hero: { judul: v("heroJudul"), sub: v("heroSub"), tombol: v("heroTombol") },
        pengumuman: { aktif: f.elements.pengAktif.checked, teks: v("pengTeks") },
        kontak: { wa: v("wa"), email: v("email"), alamat: v("alamat"), jam: v("jam") },
        banner: { ...lama.banner, teks: v("bannerTeks") }
    };
};

IT.previewWeb = function (w) {
    return `
        <div class="it-web">
            ${w.pengumuman.aktif && w.pengumuman.teks ? `<div class="it-web-peng">📢 ${esc(w.pengumuman.teks)}</div>` : ""}
            ${w.banner.promoId && w.banner.teks ? `<div class="it-web-banner">${esc(w.banner.teks)}</div>` : ""}
            <div class="it-web-hero">
                <h4>${esc(w.hero.judul)}</h4>
                <p>${esc(w.hero.sub)}</p>
                <span class="it-web-btn">${esc(w.hero.tombol)}</span>
            </div>
            <div class="it-web-isi">
                ${w.faq.map(x => `<p><strong>${esc(x.t)}</strong><br>${esc(x.j)}</p>`).join("")}
            </div>
            <div class="it-web-kontak">
                ${w.kontak.wa ? "WhatsApp: " + esc(w.kontak.wa) + "<br>" : ""}
                ${w.kontak.email ? "Email: " + esc(w.kontak.email) + "<br>" : ""}
                ${w.kontak.alamat ? esc(w.kontak.alamat) + "<br>" : ""}
                Jam layanan: ${esc(w.kontak.jam)}
            </div>
        </div>`;
};

IT.halaman["Konten website"] = function () {

    const w = IT.web();
    const promo = IT.promo().filter(p => IT.statusPromo(p)[0] === "Berlaku");

    const barisPromo = promo.map(p => `
        <div class="it-tiket-mini">
            <strong>${esc(p.kode)}</strong>
            <span>${esc(p.judul)} (${p.diskon}%)</span>
            ${w.banner.promoId === p.id
                ? `<button class="it-kecil merah" data-aksi="lepasPromo">Lepas dari website</button>`
                : `<button class="it-kecil hijau" data-aksi="pasangPromo" data-id="${p.id}">Pasang di website</button>`}
        </div>`).join("");

    return `
        <div class="it-dua-kolom">
            <div>
                <section class="dashboard-panel">
                    <h3>Promo di Website</h3>
                    <p>Hanya promo berstatus Berlaku yang dapat dipasang. Satu promo tampil sebagai banner.</p>
                    ${barisPromo || "<p>Belum ada promo berlaku. Buat dulu di menu Tarif dan promo.</p>"}
                </section>

                <section class="dashboard-panel">
                    <h3>Edit Konten</h3>
                    <form id="formWeb" data-form="web" data-live="web" class="it-form">
                        <label>Judul utama <input name="heroJudul" value="${esc(w.hero.judul)}" required></label>
                        <label>Sub judul <textarea name="heroSub">${esc(w.hero.sub)}</textarea></label>
                        <label>Teks tombol <input name="heroTombol" value="${esc(w.hero.tombol)}"></label>
                        <label>Teks banner promo <input name="bannerTeks" value="${esc(w.banner.teks)}" placeholder="Terisi otomatis saat promo dipasang"></label>
                        <label class="it-cek"><input type="checkbox" name="pengAktif" ${w.pengumuman.aktif ? "checked" : ""}> Tampilkan pengumuman</label>
                        <label>Teks pengumuman <input name="pengTeks" value="${esc(w.pengumuman.teks)}" placeholder="Contoh: Libur lebaran layanan tutup 2 hari"></label>
                        <label>WhatsApp <input name="wa" value="${esc(w.kontak.wa)}"></label>
                        <label>Email <input name="email" type="email" value="${esc(w.kontak.email)}"></label>
                        <label>Alamat <input name="alamat" value="${esc(w.kontak.alamat)}"></label>
                        <label>Jam layanan <input name="jam" value="${esc(w.kontak.jam)}"></label>
                        <button type="submit" class="it-tombol">Simpan dan Terbitkan</button>
                    </form>
                </section>

                <section class="dashboard-panel">
                    <h3>FAQ</h3>
                    ${w.faq.map((x, i) => `
                        <div class="it-tiket-mini">
                            <div><strong>${esc(x.t)}</strong><br><small>${esc(x.j)}</small></div>
                            <button class="it-kecil merah" data-aksi="hapusFaq" data-i="${i}">Hapus</button>
                        </div>`).join("") || "<p>Belum ada FAQ.</p>"}
                    <form data-form="tambahFaq" class="it-form">
                        <label>Pertanyaan <input name="t" required></label>
                        <label>Jawaban <textarea name="j" required></textarea></label>
                        <button type="submit" class="it-tombol">Tambah FAQ</button>
                    </form>
                </section>
            </div>

            <aside class="dashboard-panel it-sticky">
                <h3>Pratinjau Website</h3>
                <small>Terakhir diterbitkan: ${IT.waktu(w.diubah)}</small>
                <div id="previewWeb">${IT.previewWeb(w)}</div>
            </aside>
        </div>`;
};

IT.live.web = function (f) {
    document.getElementById("previewWeb").innerHTML =
        IT.previewWeb(IT.webDariForm(f, IT.web()));
};

// Ambil isi form dulu supaya ketikan yang belum disimpan tidak hilang
function webTerkini() {
    const f = document.getElementById("formWeb");
    return f ? IT.webDariForm(f, IT.web()) : IT.web();
}

IT.form.web = function (f) {
    const w = IT.webDariForm(f, IT.web());
    w.diubah = new Date().toISOString();
    IT.tulis(IT.K.web, w);
    IT.catatLangsung("Konten website diperbarui dan diterbitkan");
    IT.segarkan("Konten website diterbitkan.");
};

IT.aksi.pasangPromo = function (el) {
    const p = IT.promo().find(x => x.id === el.dataset.id);
    if (!p) return;
    const w = webTerkini();
    w.banner = {
        promoId: p.id,
        teks: `🎉 ${p.judul}: diskon ${p.diskon}% dengan kode ${p.kode} sampai ${IT.tanggal(p.selesai)}`
    };
    w.diubah = new Date().toISOString();
    IT.tulis(IT.K.web, w);
    IT.catatLangsung(`Promo ${p.kode} dipasang di website`);
    IT.segarkan("Promo dipasang di website.");
};

IT.aksi.lepasPromo = function () {
    const w = webTerkini();
    w.banner = { promoId: "", teks: "" };
    w.diubah = new Date().toISOString();
    IT.tulis(IT.K.web, w);
    IT.catatLangsung("Promo dilepas dari website");
    IT.segarkan("Promo dilepas dari website.");
};

IT.form.tambahFaq = function (f) {
    const w = webTerkini();
    w.faq.push({ t: f.elements.t.value.trim(), j: f.elements.j.value.trim() });
    IT.tulis(IT.K.web, w);
    IT.catatLangsung("FAQ website ditambahkan");
    IT.segarkan("FAQ ditambahkan.");
};

IT.aksi.hapusFaq = function (el) {
    const w = webTerkini();
    w.faq.splice(Number(el.dataset.i), 1);
    IT.tulis(IT.K.web, w);
    IT.catatLangsung("FAQ website dihapus");
    IT.segarkan("FAQ dihapus.");
};

/* =====================================================
   6. BACKUP DAN RESTORE
===================================================== */

// Data yang tidak ikut dibackup
const KECUALI = ["numpangUser", "numpangBackupIT", "numpangNotifikasi"];

function kumpulkanData() {
    const hasil = {};
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith("numpang") && !KECUALI.includes(k)) hasil[k] = localStorage.getItem(k);
    }
    return hasil;
}

function terapkanData(data) {
    const hapus = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith("numpang") && !KECUALI.includes(k)) hapus.push(k);
    }
    hapus.forEach(k => localStorage.removeItem(k));
    Object.entries(data).forEach(([k, v]) => {
        if (k.startsWith("numpang") && !KECUALI.includes(k)) localStorage.setItem(k, v);
    });
}

IT.halaman["Backup dan restore"] = function () {

    const daftar = IT.backup();

    return `
        <section class="dashboard-panel">
            <h3>Buat Backup</h3>
            <p>Backup menyimpan data sistem (user, tarif, promo, website, booking, keuangan, dan lainnya).
               Notifikasi dan sesi login tidak ikut. Maksimal 3 backup terakhir disimpan di browser.</p>
            <button type="button" class="it-tombol" data-aksi="buatBackup">Buat Backup Sekarang</button>
        </section>

        <section class="dashboard-panel">
            <h3>Backup Tersimpan (${daftar.length})</h3>
            ${daftar.map((b, i) => `
                <div class="it-tiket-mini">
                    <strong>${IT.waktu(b.waktu)}</strong>
                    <small>${Object.keys(b.data).length} kelompok data · ${(b.ukuran / 1024).toFixed(1)} KB</small>
                    <div class="it-aksi">
                        <button class="it-kecil hijau" data-aksi="pulihkan" data-i="${i}">Pulihkan</button>
                        <button class="it-kecil" data-aksi="unduhBackup" data-i="${i}">Unduh</button>
                        <button class="it-kecil merah" data-aksi="hapusBackup" data-i="${i}">Hapus</button>
                    </div>
                </div>`).join("") || "<p>Belum ada backup.</p>"}
        </section>

        <section class="dashboard-panel">
            <h3>Restore dari File</h3>
            <p>Pilih file backup (.json) hasil unduhan dari halaman ini.</p>
            <input type="file" accept=".json,application/json" data-ubah="unggahBackup">
        </section>`;
};

IT.aksi.buatBackup = function () {
    const data = kumpulkanData();
    const daftar = IT.backup();
    daftar.unshift({
        id: "B" + Date.now(), waktu: new Date().toISOString(),
        ukuran: JSON.stringify(data).length, data: data
    });

    try {
        IT.tulis(IT.K.backup, daftar.slice(0, 3));
    } catch (err) {
        return IT.segarkan("Gagal: penyimpanan browser penuh. Hapus backup lama terlebih dahulu.");
    }
    IT.catatLangsung("Backup dibuat");
    IT.segarkan("Backup berhasil dibuat.");
};

IT.aksi.pulihkan = function (el) {
    const b = IT.backup()[Number(el.dataset.i)];
    if (!b) return;
    if (!confirm("Pulihkan data ke backup " + IT.waktu(b.waktu) + "? Data saat ini akan diganti.")) return;

    terapkanData(b.data);
    IT.catatLangsung("Restore dari backup " + IT.waktu(b.waktu));
    IT.segarkan("Data berhasil dipulihkan.");
};

IT.aksi.unduhBackup = function (el) {
    const b = IT.backup()[Number(el.dataset.i)];
    if (!b) return;
    const isi = JSON.stringify({ app: "numpang-id", waktu: b.waktu, data: b.data }, null, 2);
    const url = URL.createObjectURL(new Blob([isi], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "backup-numpang-" + b.waktu.slice(0, 10) + ".json";
    a.click();
    URL.revokeObjectURL(url);
};

IT.aksi.hapusBackup = function (el) {
    if (!confirm("Hapus backup ini?")) return;
    const daftar = IT.backup();
    daftar.splice(Number(el.dataset.i), 1);
    IT.tulis(IT.K.backup, daftar);
    IT.segarkan("Backup dihapus.");
};

IT.ubah.unggahBackup = function (el) {
    const file = el.files[0];
    if (!file) return;

    const baca = new FileReader();
    baca.onload = function () {
        try {
            const obj = JSON.parse(baca.result);
            if (obj.app !== "numpang-id" || !obj.data) throw new Error("format");
            if (!confirm("Pulihkan data dari file " + file.name + "? Data saat ini akan diganti.")) return;
            terapkanData(obj.data);
            IT.catatLangsung("Restore dari file " + file.name);
            IT.segarkan("Data berhasil dipulihkan dari file.");
        } catch (err) {
            IT.segarkan("File tidak valid. Gunakan file backup dari halaman ini.");
        }
    };
    baca.readAsText(file);
};

/* =====================================================
   7. DATA MASTER
===================================================== */

IT.halaman["Data master"] = function () {

    const m = IT.master();

    return `
        <section class="dashboard-panel">
            <h3>Data Master</h3>
            <p>Daftar pilihan yang dipakai di seluruh modul (kategori, lokasi, metode bayar, dan lainnya).</p>
        </section>
        ${Object.entries(m).map(([g, arr]) => `
            <section class="dashboard-panel">
                <h3>${esc(g)} (${arr.length})</h3>
                <div class="it-chips">
                    ${arr.map((x, i) => `
                        <span class="it-chip">${esc(x)}
                            <button type="button" aria-label="Hapus" data-aksi="hapusMaster" data-g="${esc(g)}" data-i="${i}">✕</button>
                        </span>`).join("") || "<small>Kosong</small>"}
                </div>
                <form data-form="tambahMaster" class="it-baris-form">
                    <input type="hidden" name="g" value="${esc(g)}">
                    <input name="nilai" placeholder="Tambah item baru" required>
                    <button type="submit" class="it-tombol">Tambah</button>
                </form>
            </section>`).join("")}`;
};

IT.form.tambahMaster = function (f) {
    const m = IT.master();
    const g = f.elements.g.value;
    const nilai = f.elements.nilai.value.trim();
    if (!m[g] || !nilai) return;
    if (m[g].some(x => x.toLowerCase() === nilai.toLowerCase())) return IT.segarkan("Item sudah ada.");

    m[g].push(nilai);
    IT.tulis(IT.K.master, m);
    IT.catatLangsung(`Data master ${g}: ditambah ${nilai}`);
    IT.segarkan("Item ditambahkan.");
};

IT.aksi.hapusMaster = function (el) {
    const m = IT.master();
    const g = el.dataset.g;
    const [x] = m[g].splice(Number(el.dataset.i), 1);
    IT.tulis(IT.K.master, m);
    IT.catatLangsung(`Data master ${g}: dihapus ${x}`);
    IT.segarkan("Item dihapus.");
};

/* =====================================================
   8. MULAI
===================================================== */

IT.simpan(IT.data());   // simpan data awal (akun bawaan, dll.)
IT.laporanMingguan();
window.bukaHalaman("Beranda");

})();