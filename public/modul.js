
// ==========================================
// NUMPANG ID - MODUL DASHBOARD DAN NOTIFIKASI
// ==========================================

const user = JSON.parse(localStorage.getItem("numpangUser") || "null");

if (!user || user.role !== ROLE) {
    location.href = "login.html";
}

const namaRole = {
    owner: "Owner",
    adminit: "Admin IT",
    administrasi: "Staff Administrasi",
    lapangan: "Staff Lapangan",
    keuangan: "Staff Keuangan"
};

const KEY_NOTIF = "numpangNotifikasi";
const KEY_BOOKING = "numpangBooking";

if (user) {
    document.getElementById("nama").textContent = user.nama;
}

// ==========================================
// DATA RINGKASAN DASHBOARD
// ==========================================

const ringkas = {
    owner: [
        ["Total armada", "32"],
        ["Booking aktif", "18"],
        ["Pendapatan bulan ini", "Rp48 jt"],
        ["Persetujuan", "4"]
    ],
    adminit: [
        ["Pengguna aktif", "24"],
        ["Tiket bantuan", "3"],
        ["Status sistem", "Normal"],
        ["Backup", "Hari ini"]
    ],
    administrasi: [
        ["Booking hari ini", "8"],
        ["Menunggu konfirmasi", "3"],
        ["Belum lunas", "5"],
        ["Siap dijadwalkan", "4"]
    ],
    lapangan: [
        ["Jadwal hari ini", "6"],
        ["Cek keluar", "2"],
        ["Cek kembali", "3"],
        ["Kerusakan", "1"]
    ],
    keuangan: [
        ["Uang masuk", "Rp26 jt"],
        ["Uang keluar", "Rp9 jt"],
        ["Booking lunas", "14"],
        ["Piutang", "Rp5 jt"]
    ]
};

// ==========================================
// FUNGSI PENYIMPANAN NOTIFIKASI
// ==========================================

function ambilNotifikasi() {
    return JSON.parse(localStorage.getItem(KEY_NOTIF) || "[]");
}

function simpanNotifikasi(data) {
    localStorage.setItem(KEY_NOTIF, JSON.stringify(data));
}

// ==========================================
// FUNGSI KIRIM NOTIFIKASI
// ==========================================

function kirimNotifikasi(penerima, judul, pesan, kategori) {

    if (!namaRole[penerima]) {
        console.error("Penerima tidak ditemukan.");
        return;
    }

    const data = ambilNotifikasi();

    const notifBaru = {
        id: Date.now() + Math.random(),
        pengirim: user.nama,
        penerima: penerima,
        judul: judul,
        pesan: pesan,
        kategori: kategori || "Informasi",
        waktu: new Date().toISOString(),
        dibaca: false
    };

    data.push(notifBaru);
    simpanNotifikasi(data);

    tampilkanNotifikasi();

    return notifBaru;
}

// ==========================================
// MENAMPILKAN NOTIFIKASI
// ==========================================

function tampilkanNotifikasi() {

    const daftar = document.getElementById("daftarNotifikasi");
    const jumlah = document.getElementById("jumlahNotifikasi");

    if (!daftar || !jumlah) return;

    const data = ambilNotifikasi()
        .filter(x => x.penerima === ROLE)
        .sort((a, b) => new Date(b.waktu) - new Date(a.waktu));

    const belumDibaca = data.filter(x => !x.dibaca).length;

    jumlah.textContent = belumDibaca;
    jumlah.hidden = belumDibaca === 0;

    if (data.length === 0) {
        daftar.innerHTML = `
            <p class="notif-kosong">
                Belum ada notifikasi.
            </p>
        `;
        return;
    }

    daftar.innerHTML = data.map(x => `
        <div class="notif-item ${x.dibaca ? "sudah-dibaca" : "belum-dibaca"}"
             onclick="tandaiDibaca('${x.id}')">

            <div class="notif-judul">
                <strong>${escapeHTML(x.judul)}</strong>
                <span>${escapeHTML(x.kategori)}</span>
            </div>

            <p>${escapeHTML(x.pesan)}</p>

            <small>
                ${escapeHTML(x.pengirim)} ·
                ${new Date(x.waktu).toLocaleString("id-ID")}
            </small>

            <small>
                ${x.dibaca ? "Sudah dibaca" : "Belum dibaca"}
            </small>

        </div>
    `).join("");
}

// Mencegah teks notifikasi memasukkan HTML berbahaya.
function escapeHTML(teks) {
    return String(teks).replace(/[&<>"']/g, karakter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[karakter]);
}

// ==========================================
// MENANDAI NOTIFIKASI SUDAH DIBACA
// ==========================================

function tandaiDibaca(id) {

    const data = ambilNotifikasi();

    const hasil = data.map(x => {
        if (String(x.id) === String(id) && x.penerima === ROLE) {
            x.dibaca = true;
        }
        return x;
    });

    simpanNotifikasi(hasil);
    tampilkanNotifikasi();
}

// ==========================================
// MENANDAI SEMUA SUDAH DIBACA
// ==========================================

function tandaiSemuaDibaca() {

    const data = ambilNotifikasi().map(x => {
        if (x.penerima === ROLE) {
            x.dibaca = true;
        }
        return x;
    });

    simpanNotifikasi(data);
    tampilkanNotifikasi();
}

// ==========================================
// MEMBUKA DAN MENUTUP PANEL NOTIFIKASI
// ==========================================

const tombolNotif = document.getElementById("tombolNotifikasi");
const panelNotif = document.getElementById("panelNotifikasi");

if (tombolNotif && panelNotif) {

    tombolNotif.onclick = function(event) {
        event.stopPropagation();
        panelNotif.classList.toggle("buka");
    };

    document.addEventListener("click", function(event) {
        if (!event.target.closest(".lonceng")) {
            panelNotif.classList.remove("buka");
        }
    });
}

document.getElementById("tandaiSemua")?.addEventListener(
    "click", tandaiSemuaDibaca
);

// ==========================================
// FORM KIRIM LAPORAN ANTAR-ROLE
// ==========================================

function formLaporan() {

    const pilihan = Object.entries(namaRole)
        .filter(([role]) => role !== ROLE)
        .map(([role, nama]) =>
            `<option value="${role}">${nama}</option>`
        ).join("");

    return `
        <section class="form-notifikasi">

            <h3>Kirim Laporan / Informasi</h3>

            <form id="formKirimNotif">

                <label>Penerima</label>
                <select id="penerimaNotif" required>
                    <option value="">Pilih penerima</option>
                    ${pilihan}
                </select>

                <label>Kategori</label>
                <select id="kategoriNotif" required>
                    <option value="Laporan">Laporan</option>
                    <option value="Tugas">Tugas</option>
                    <option value="Kendala Sistem">Kendala Sistem</option>
                    <option value="Informasi">Informasi</option>
                </select>

                <label>Judul</label>
                <input type="text" id="judulNotif"
                    placeholder="Masukkan judul laporan" required>

                <label>Isi laporan</label>
                <textarea id="pesanNotif"
                    placeholder="Tuliskan laporan atau informasi..."
                    required></textarea>

                <button type="submit" class="kirim-notifikasi">
                    Kirim Notifikasi
                </button>

                <p id="statusKirimNotif"></p>

            </form>
        </section>
    `;
}

function aktifkanFormLaporan() {

    const form = document.getElementById("formKirimNotif");

    if (!form) return;

    form.addEventListener("submit", function(e) {

        e.preventDefault();

        const penerima = document.getElementById("penerimaNotif").value;
        const kategori = document.getElementById("kategoriNotif").value;
        const judul = document.getElementById("judulNotif").value.trim();
        const pesan = document.getElementById("pesanNotif").value.trim();

        if (!penerima || !judul || !pesan) return;

        kirimNotifikasi(penerima, judul, pesan, kategori);

        document.getElementById("statusKirimNotif").textContent =
            "Notifikasi berhasil dikirim.";

        form.reset();
    });
}

// ==========================================
// LAPORAN BOOKING MINGGUAN UNTUK OWNER
// ==========================================

function laporanBookingMingguan() {

    if (ROLE !== "owner") return;

    const sekarang = new Date();

    // Laporan dibuat setiap hari Senin.
    if (sekarang.getDay() !== 1) return;

    const seninIni = new Date(
        sekarang.getFullYear(),
        sekarang.getMonth(),
        sekarang.getDate()
    );

    const periodeKey = [
        seninIni.getFullYear(),
        String(seninIni.getMonth() + 1).padStart(2, "0"),
        String(seninIni.getDate()).padStart(2, "0")
    ].join("-");

    // Mencegah laporan terkirim dua kali dalam minggu yang sama.
    if (localStorage.getItem("laporanOwner_" + periodeKey)) return;

    const seninLalu = new Date(seninIni);
    seninLalu.setDate(seninLalu.getDate() - 7);

    const booking = JSON.parse(
        localStorage.getItem(KEY_BOOKING) || "[]"
    );

    const dataMingguan = booking.filter(x => {

        const tanggal = new Date(x.tanggalMasuk);

        return !isNaN(tanggal.getTime()) &&
            tanggal >= seninLalu &&
            tanggal < seninIni;
    });

    const total = dataMingguan.length;

    const disetujui = dataMingguan.filter(
        x => x.status === "Disetujui"
    ).length;

    const menunggu = dataMingguan.filter(
        x => x.status === "Menunggu"
    ).length;

    const ditolak = dataMingguan.filter(
        x => x.status === "Ditolak"
    ).length;

    const awal = seninLalu.toLocaleDateString("id-ID");

    const akhir = new Date(
        seninIni.getTime() - 1
    ).toLocaleDateString("id-ID");

    const pesan = `
        Periode laporan: ${awal} sampai ${akhir}.
        Total booking masuk: ${total}.
        Booking disetujui: ${disetujui}.
        Menunggu persetujuan: ${menunggu}.
        Booking ditolak: ${ditolak}.
    `;

    // Laporan berasal dari sistem, bukan dari staff.
    const semuaNotif = ambilNotifikasi();

    semuaNotif.push({
        id: "laporan-" + periodeKey,
        pengirim: "Sistem",
        penerima: "owner",
        judul: "Laporan Booking Mingguan",
        pesan: pesan,
        kategori: "Laporan Mingguan",
        waktu: new Date().toISOString(),
        dibaca: false
    });

    simpanNotifikasi(semuaNotif);

    localStorage.setItem("laporanOwner_" + periodeKey, "terkirim");

}

// ==========================================
// MEMBUKA HALAMAN DASHBOARD
// ==========================================

function bukaHalaman(nama) {

    document.getElementById("judul").textContent = nama;

    const area = document.getElementById("konten");

    if (nama === "Beranda") {

        area.innerHTML = `
            <h2>Selamat datang, ${escapeHTML(user.nama)}!</h2>

            <p>Ringkasan aktivitas modul ${ROLE}.</p>

            <div class="dashboard-cards">

                ${ringkas[ROLE].map(x => `
                    <article class="dashboard-card">
                        <small>${escapeHTML(x[0])}</small>
                        <strong>${escapeHTML(x[1])}</strong>
                        <small>Data contoh</small>
                    </article>
                `).join("")}

            </div>

            <section class="dashboard-panel">
                <h3>Informasi</h3>
                <p>
                    Selamat datang di dashboard Numpang ID.
                    Silakan gunakan menu yang tersedia untuk
                    mengelola aktivitas sesuai hak akses.
                </p>
            </section>
        `;

    } else {

        area.innerHTML = `
            <section class="dashboard-panel">
                <h3>${escapeHTML(nama)}</h3>
                <p>
                    Kerangka halaman ${escapeHTML(nama)}.
                    Fitur dapat dikembangkan sesuai kebutuhan modul.
                </p>
            </section>
        `;
    }

    area.insertAdjacentHTML("beforeend", formLaporan());

    aktifkanFormLaporan();
}

// ==========================================
// LOGOUT
// ==========================================

async function keluar() {

    if (confirm("Yakin ingin keluar?")) {

        try {
            await fetch("/api/auth/logout", {
                method: "POST",
                credentials: "same-origin"
            });
        } catch (err) {}

        localStorage.removeItem("numpangUser");

        location.href = "login.html";
    }
}

// ==========================================
// PEMBARUAN NOTIFIKASI ANTAR-TAB
// ==========================================

window.addEventListener("storage", function(event) {

    if (event.key === KEY_NOTIF) {
        tampilkanNotifikasi();
    }

});

// ==========================================
// JALANKAN SISTEM
// ==========================================

laporanBookingMingguan();
tampilkanNotifikasi();
bukaHalaman("Beranda");
