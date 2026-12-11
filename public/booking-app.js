/* =====================================================
   NUMPANG ID - WEB BOOKING PELANGGAN (TANPA LOGIN)
   Terhubung langsung ke MySQL, Akuntansi & Administrasi
===================================================== */

(function () {
  const UNIT_DAILY_RATE = 400000;
  const DRIVER_DAILY_RATE = 150000;
  const ADMIN_WA_NUMBER = "6283840207401";

  // Payload Dasar QRIS Merchant GoPay (VATUL MA'RIFATIL WAKHIDAH - NMID ID1025416272782)
  const STATIC_QRIS_BASE =
    "00020101021126610014COM.GO-JEK.WWW01189360091439491627270210G9491627270303UMI51440014ID.CO.QRIS.WWW0215ID10254162727820303UMI5204581253033605802ID5925VATUL MA'RIFATIL WAKHIDAH6004PATI61055918262070703A016304";

  let cars = [
    {
      id: "A1",
      name: "Toyota Avanza",
      category: "MPV",
      seats: "7 Kursi",
      transmission: "Manual / Matic",
      price: UNIT_DAILY_RATE,
      driverRate: DRIVER_DAILY_RATE,
      badge: "Tersedia",
      asuransi: null,
      color: "from-blue-900 to-slate-800",
    },
  ];

  let drivers = [
    {
      id: "drv1",
      name: "Pak Hendra Wijaya",
      experience: "8 Tahun Pengalaman",
      rating: "4.9",
      ratingCount: 24,
      specialty: "Rute Dalam & Luar Kota, Ramah Keluarga",
      phone: "6281211112222",
      avatarBg: "bg-navy-900",
    },
    {
      id: "drv2",
      name: "Mas Dimas Pratama",
      experience: "5 Tahun Pengalaman",
      rating: "4.8",
      ratingCount: 18,
      specialty: "Wisata Kuliner, Wisata Alam & City Tour",
      phone: "6281233334444",
      avatarBg: "bg-emerald-700",
    },
    {
      id: "drv3",
      name: "Pak Bambang Sutrisno",
      experience: "12 Tahun Pengalaman",
      rating: "5.0",
      ratingCount: 31,
      specialty: "Perjalanan Dinas VIP & Luar Kota",
      phone: "6281255556666",
      avatarBg: "bg-amber-700",
    },
  ];

  let driverReviews = [];
  let bookedSlots = [];
  let mouSistem = [];
  let adminWaSistem = ADMIN_WA_NUMBER;
  let lastPublicVersion = 0;
  let lastRenderedQrisKey = null;
  let lookupBookingData = null;
  let checkingPublicVersion = false;

  // Mode default "static" (010211 asli GoPay Merchant) agar tidak ditolak switching e-Wallet saat bayar
  const state = {
    selectedCarId: cars[0].id,
    serviceType: "lepas_kunci",
    selectedDriverId: drivers[0].id,
    paymentPercent: null,
    qrisMode: "static",
    selectedRatingStars: 5,
    qrisPaid: false,
    qrisPaidAmount: 0,
    qrisRef: "",
  };

  /* ---------- Utilities ---------- */

  function tglISO(d) {
    return (
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }

  function tambahHariWeb(tgl, n) {
    const d = new Date(tgl + "T00:00:00");
    d.setDate(d.getDate() + n);
    return tglISO(d);
  }

  function escWeb(t) {
    return String(t).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#039;",
        })[c],
    );
  }

  function formatRupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(angka);
  }

  function rateSupir(car) {
    if (car && typeof car.driverRate === "number") return car.driverRate;
    return DRIVER_DAILY_RATE;
  }

  function hitungNominalQris(grandTotal, percent) {
    return Math.max(1, Math.ceil((grandTotal * percent) / 100));
  }

  function showToast(message, type = "error") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    const isError = type === "error";
    const bgClass = isError
      ? "bg-red-600 text-white"
      : "bg-emerald-600 text-white";
    const iconClass = isError ? "fa-circle-exclamation" : "fa-circle-check";

    toast.className = `pointer-events-auto flex items-start gap-3 p-4 rounded-xl shadow-xl ${bgClass} text-xs sm:text-sm font-medium transition-all duration-300`;
    toast.innerHTML = `<i class="fa-solid ${iconClass} text-base mt-0.5"></i><div class="flex-1">${escWeb(message)}</div>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("opacity-0", "-translate-y-2");
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  /* ---------- QRIS Generator (EMVCo CRC16-CCITT) ---------- */

  function crc16CCITT(str) {
    let crc = 0xffff;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }

  function buildQrisPayload(amountRupiah, mode = "static") {
    let raw = STATIC_QRIS_BASE;
    const crcIdx = raw.lastIndexOf("6304");
    if (crcIdx !== -1) raw = raw.slice(0, crcIdx);

    if (mode === "static") {
      // QRIS Statis Asli (010211 tanpa modifikasi Tag 54): valid di semua e-Wallet & Bank tanpa ditolak switching
      raw = raw.replace("010212", "010211");
      const payloadToSign = raw + "6304";
      return payloadToSign + crc16CCITT(payloadToSign);
    }

    // Mode opsional Nominal Otomatis: pertahankan 010211 agar acquirer statis tetap menerima Tag 54 tanpa error invoice dinamis
    const nominalStr = String(Math.max(1, Math.round(amountRupiah)));
    const tag54 = "54" + String(nominalStr.length).padStart(2, "0") + nominalStr;
    const idx58 = raw.indexOf("5802ID");
    raw = idx58 !== -1 ? raw.slice(0, idx58) + tag54 + raw.slice(idx58) : raw + tag54;

    const payloadToSign = raw + "6304";
    return payloadToSign + crc16CCITT(payloadToSign);
  }

  function renderQrIntoBox(box, payload, size = 208) {
    if (!box) return;
    box.innerHTML = "";
    if (typeof QRCode !== "undefined") {
      try {
        new QRCode(box, {
          text: payload,
          width: size,
          height: size,
          colorDark: "#000000",
          colorLight: "#ffffff",
          correctLevel: QRCode.CorrectLevel.L,
        });
        return;
      } catch (err) {
        console.warn("QRCode.js fallback ke API QR:", err);
        box.innerHTML = "";
      }
    }
    box.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=12&data=${encodeURIComponent(payload)}" alt="QRIS" width="${size}" height="${size}" class="bg-white">`;
  }

  function renderDynamicQrisCode(amount, mode = "static") {
    const box = document.getElementById("dynamic-qris-box");
    if (!box) return;
    const key = `${mode}:${mode === "static" ? "base" : amount}`;
    if (lastRenderedQrisKey === key && box.innerHTML.trim() !== "") return;
    lastRenderedQrisKey = key;
    renderQrIntoBox(box, buildQrisPayload(amount, mode), 208);
  }

  /* ---------- Sinkronisasi Backend MySQL ---------- */

  function rentangPilihan() {
    const s = document.getElementById("start-date");
    const d = document.getElementById("duration");
    const mulai = s && s.value;
    const n = Math.max(1, parseInt(d && d.value, 10) || 1);
    return mulai ? { mulai, selesai: tambahHariWeb(mulai, n - 1) } : null;
  }

  function bentrokMobil(id) {
    const r = rentangPilihan();
    if (!r) return null;
    return bookedSlots.find((b) => b.armadaId === id && b.mulai <= r.selesai && b.selesai >= r.mulai) || null;
  }

  function bentrokSopir(id) {
    const r = rentangPilihan();
    if (!r) return null;
    return bookedSlots.find((b) => b.sopirId === id && b.mulai <= r.selesai && b.selesai >= r.mulai) || null;
  }

  async function sambungkanSistem() {
    try {
      const prevPrices = new Map(cars.map((c) => [c.id, `${c.price}:${c.driverRate}`]));
      const hadServerInit = lastPublicVersion > 0;
      const res = await fetch("/api/public/init?_t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return false;
      const d = await res.json();
      if (!d.ok) return false;
      if (d.version) lastPublicVersion = Number(d.version);

      if (Array.isArray(d.armada) && d.armada.length) {
        const warna = [
          "from-blue-900 to-slate-800",
          "from-amber-600 to-amber-800",
          "from-slate-800 to-navy-950",
          "from-emerald-800 to-slate-900",
        ];
        const kursi = { "City car": "5 Kursi", MPV: "7 Kursi", SUV: "7 Kursi", Minibus: "15 Kursi" };
        const tarifList = Array.isArray(d.tarif) ? d.tarif : [];
        const cariTarifJenis = (jenis) =>
          tarifList.find((t) => String(t.jenis || "").toLowerCase().indexOf(String(jenis || "").toLowerCase()) === 0) || null;

        cars = d.armada.map((a, i) => {
          const mt = cariTarifJenis(a.jenis);
          const price =
            a.hargaHarian !== null && a.hargaHarian !== undefined && Number(a.hargaHarian) > 0
              ? Number(a.hargaHarian)
              : mt && Number(mt.harian) > 0
                ? Number(mt.harian)
                : UNIT_DAILY_RATE;
          const driverRate =
            a.hargaSupir !== null && a.hargaSupir !== undefined && Number(a.hargaSupir) >= 0
              ? Number(a.hargaSupir)
              : mt && Number(mt.supir) > 0
                ? Number(mt.supir)
                : DRIVER_DAILY_RATE;
          return {
            id: a.id,
            name: a.nama,
            category: a.jenis,
            plat: a.plat,
            seats: kursi[a.jenis] || "7 Kursi",
            transmission: "Manual / Matic",
            price,
            driverRate,
            badge: a.status === "Servis" ? "Dalam servis" : "Tersedia",
            asuransi: a.asuransi || null,
            color: warna[i % warna.length],
          };
        });

        if (!cars.some((c) => c.id === state.selectedCarId)) {
          state.selectedCarId = cars[0].id;
        }
        if (hadServerInit) {
          const changed =
            cars.length !== prevPrices.size ||
            cars.some((c) => prevPrices.get(c.id) !== `${c.price}:${c.driverRate}`);
          if (changed) {
            showToast("Harga & data armada terbaru disinkronkan dari server.", "success");
          }
        }
      }

      if (Array.isArray(d.sopir) && d.sopir.length) {
        const bg = ["bg-navy-900", "bg-emerald-700", "bg-amber-700"];
        drivers = d.sopir.map((x, i) => ({
          id: x.id,
          name: x.nama,
          experience: x.pengalaman || "",
          rating: x.rating || "4.8",
          ratingCount: x.ratingCount || 15,
          specialty: x.keahlian || "",
          phone: x.telepon || "",
          avatarBg: bg[i % bg.length],
        }));
        if (!drivers.some((drv) => drv.id === state.selectedDriverId)) {
          state.selectedDriverId = drivers[0].id;
        }
      }

      if (Array.isArray(d.driverReviews)) driverReviews = d.driverReviews;
      if (Array.isArray(d.bookedSlots)) bookedSlots = d.bookedSlots;
      if (Array.isArray(d.mou)) mouSistem = d.mou;
      if (
        d.website &&
        d.website.kontak &&
        d.website.kontak.wa &&
        (d.website.diubah || d.website.kontak.wa !== "6281234567890")
      ) {
        const waClean = String(d.website.kontak.wa).replace(/\D/g, "");
        if (waClean) adminWaSistem = waClean.startsWith("0") ? "62" + waClean.slice(1) : waClean;
      }
      return true;
    } catch (err) {
      console.warn("Gagal memuat data publik dari server:", err);
      return false;
    }
  }

  /* ---------- Pricing & Rendering ---------- */

  function getCurrentPricing() {
    const car = cars.find((c) => c.id === state.selectedCarId) || cars[0];
    const durationInput = document.getElementById("duration");
    let duration = durationInput ? parseInt(durationInput.value, 10) : 1;
    if (isNaN(duration) || duration < 1) duration = 1;

    const isWithDriver = state.serviceType === "dengan_supir";
    const carSubtotal = car.price * duration;
    const driverSubtotal = isWithDriver ? rateSupir(car) * duration : 0;
    const grandTotal = carSubtotal + driverSubtotal;
    const effectivePct = state.paymentPercent || 100;
    const payNow = hitungNominalQris(grandTotal, effectivePct);
    const remaining = Math.max(0, grandTotal - payNow);

    return { car, duration, isWithDriver, carSubtotal, driverSubtotal, grandTotal, payNow, remaining };
  }

  window.renderCars = function () {
    const container = document.getElementById("car-list");
    if (!container) return;

    container.innerHTML = cars
      .map((car) => {
        const isSelected = car.id === state.selectedCarId;
        const bentrok = bentrokMobil(car.id);
        const penuh = !!bentrok;
        const borderCls =
          isSelected && penuh
            ? "border-red-500 ring-2 ring-red-400/40 bg-red-50/40 shadow-md"
            : isSelected
              ? "border-emerald-600 ring-2 ring-emerald-500/30 bg-emerald-50/30 shadow-md"
              : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm" + (penuh ? " opacity-60" : "");

        return `
          <div role="button" tabindex="0" onclick="window.selectCar('${escWeb(car.id)}')"
               onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.selectCar('${escWeb(car.id)}');}"
               class="cursor-pointer rounded-2xl border-2 p-4 transition-all relative overflow-hidden group select-none ${borderCls}">
            <div class="h-28 rounded-xl bg-gradient-to-br ${car.color} p-3 flex flex-col justify-between text-white mb-3 relative overflow-hidden">
              <div class="flex justify-between items-start z-10 gap-1">
                <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-sm">${escWeb(car.category)}</span>
                ${
                  penuh
                    ? `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-500 text-white shadow-sm flex items-center gap-1"><i class="fa-solid fa-ban"></i> Penuh (${escWeb(bentrok.mulai.slice(5))} s.d. ${escWeb(bentrok.selesai.slice(5))})</span>`
                    : isSelected
                      ? `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-400 text-navy-950 shadow-sm flex items-center gap-1"><i class="fa-solid fa-check"></i> Dipilih</span>`
                      : `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400 text-navy-950">${escWeb(car.badge)}</span>`
                }
              </div>
              <div class="self-end text-white/90 group-hover:scale-105 transition-transform duration-300 z-10"><i class="fa-solid fa-car-side text-4xl"></i></div>
              <div class="w-24 h-24 rounded-full bg-white/5 absolute -bottom-8 -left-6"></div>
            </div>
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-bold text-navy-900 text-base">${escWeb(car.name)}</h3>
                <div class="flex items-center gap-3 text-xs text-slate-500 mt-1">
                  <span class="flex items-center gap-1"><i class="fa-solid fa-users text-slate-400"></i> ${escWeb(car.seats)}</span>
                  <span class="flex items-center gap-1"><i class="fa-solid fa-gears text-slate-400"></i> ${escWeb(car.transmission)}</span>
                </div>
                ${car.asuransi ? `<p class="text-[11px] text-emerald-700 font-medium mt-1 flex items-center gap-1" title="${escWeb(car.asuransi.keterangan || "")}"><i class="fa-solid fa-shield-halved"></i> ${escWeb(car.asuransi.jenisPolis || "Asuransi")}${car.asuransi.penanggung ? " · " + escWeb(car.asuransi.penanggung) : ""}</p>` : ""}
              </div>
              ${
                isSelected
                  ? `<span class="w-6 h-6 rounded-full ${penuh ? "bg-red-500" : "bg-emerald-600"} text-white flex items-center justify-center text-xs shrink-0 shadow-sm"><i class="fa-solid ${penuh ? "fa-xmark" : "fa-check"}"></i></span>`
                  : `<span class="w-6 h-6 rounded-full border-2 border-slate-300 flex items-center justify-center text-xs shrink-0"></span>`
              }
            </div>
            <div class="mt-3 pt-3 border-t border-slate-100 flex items-baseline justify-between">
              <span class="text-xs text-slate-500">Harga Sewa</span>
              <div>
                <span class="font-extrabold text-navy-900 text-base">${formatRupiah(car.price)}</span>
                <span class="text-xs text-slate-500">/hari</span>
              </div>
            </div>
          </div>`;
      })
      .join("");
  };

  window.renderDrivers = function () {
    const container = document.getElementById("driver-list");
    if (!container) return;

    container.innerHTML = drivers
      .map((driver) => {
        const isSelected = driver.id === state.selectedDriverId;
        const initials = driver.name.split(" ").slice(0, 2).map((n) => n[0]).join("");
        const sibuk = bentrokSopir(driver.id);

        return `
          <div onclick="window.selectDriver('${escWeb(driver.id)}')"
               class="cursor-pointer rounded-xl border-2 p-3.5 sm:p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isSelected ? "border-emerald-600 bg-emerald-50/40 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300"}">
            <div class="flex items-center gap-3.5">
              <div class="w-12 h-12 rounded-full ${driver.avatarBg} text-white font-bold flex items-center justify-center text-sm shrink-0 relative shadow-sm">
                ${escWeb(initials)}
                ${isSelected ? '<span class="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-600 border-2 border-white text-white flex items-center justify-center text-[10px]"><i class="fa-solid fa-check"></i></span>' : ""}
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h5 class="font-bold text-navy-900 text-sm sm:text-base">${escWeb(driver.name)}</h5>
                  <span class="inline-flex items-center gap-1 text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    <i class="fa-solid fa-star text-[10px]"></i> ${escWeb(driver.rating)}
                    <span class="text-[10px] text-slate-400 font-normal">(${driver.ratingCount || 10})</span>
                  </span>
                </div>
                <p class="text-xs text-slate-600 font-medium mt-0.5">${escWeb(driver.experience)}</p>
                <p class="text-[11px] text-slate-500 mt-0.5">${escWeb(driver.specialty)}</p>
                ${sibuk ? `<p class="text-[11px] font-bold text-red-600 mt-0.5">Sudah terjadwal (${escWeb(sibuk.mulai)} s.d. ${escWeb(sibuk.selesai)})</p>` : ""}
              </div>
            </div>
            <div class="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button type="button" onclick="event.stopPropagation(); window.selectDriver('${escWeb(driver.id)}')"
                      class="inline-flex items-center justify-center gap-1.5 min-w-[112px] px-3.5 py-2.5 rounded-xl ${isSelected ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border-slate-200 hover:border-emerald-300"} font-bold text-xs border transition">
                <i class="fa-solid ${isSelected ? "fa-check" : "fa-user-plus"}"></i>
                <span>${isSelected ? "Dipilih" : "Pilih Supir"}</span>
              </button>
            </div>
          </div>`;
      })
      .join("");
  };

  /* ---------- Rating & Ulasan Supir ---------- */

  function populateDriverRatingSelect() {
    const select = document.getElementById("rate-driver-select");
    if (!select) return;
    const currentVal = select.value;
    select.innerHTML = drivers.map((d) => `<option value="${escWeb(d.id)}">${escWeb(d.name)} (★ ${escWeb(d.rating)})</option>`).join("");
    if (currentVal && drivers.some((d) => d.id === currentVal)) select.value = currentVal;
  }

  window.setRatingStars = function (stars) {
    state.selectedRatingStars = stars;
    const labels = {
      1: "1 / 5 - Kurang Memuaskan",
      2: "2 / 5 - Cukup",
      3: "3 / 5 - Baik",
      4: "4 / 5 - Memuaskan",
      5: "5 / 5 - Sangat Memuaskan",
    };
    document.querySelectorAll(".star-btn").forEach((btn) => {
      const val = parseInt(btn.getAttribute("data-star"), 10);
      btn.classList.toggle("text-amber-400", val <= stars);
      btn.classList.toggle("text-slate-300", val > stars);
    });
    const labelEl = document.getElementById("star-rating-label");
    if (labelEl) labelEl.textContent = labels[stars] || `${stars} / 5`;
  };

  window.renderDriverReviews = function () {
    const container = document.getElementById("driver-reviews-list");
    if (!container) return;
    if (!driverReviews.length) {
      container.innerHTML = '<p class="text-xs text-slate-400 italic">Belum ada ulasan supir.</p>';
      return;
    }
    container.innerHTML = driverReviews
      .map((rev) => {
        const starsHtml = Array.from({ length: 5 }, (_, idx) => `<i class="fa-solid fa-star text-[10px] ${idx < rev.stars ? "text-amber-400" : "text-slate-200"}"></i>`).join("");
        return `
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            <div class="flex items-center justify-between gap-2">
              <div class="font-bold text-navy-900">${escWeb(rev.reviewer)} <span class="font-normal text-slate-500">menilai</span> <span class="text-emerald-700">${escWeb(rev.driverName)}</span></div>
              <div class="flex items-center gap-0.5 shrink-0">${starsHtml}</div>
            </div>
            ${rev.comment ? `<p class="text-slate-600 mt-1 leading-relaxed">"${escWeb(rev.comment)}"</p>` : ""}
            <p class="text-[10px] text-slate-400 mt-1">${escWeb(rev.date)}</p>
          </div>`;
      })
      .join("");
  };

  window.submitDriverRating = async function (event) {
    event.preventDefault();
    const driverId = document.getElementById("rate-driver-select").value;
    const reviewer = document.getElementById("rate-reviewer-name").value.trim();
    const comment = document.getElementById("rate-comment").value.trim();
    const stars = state.selectedRatingStars;
    if (!driverId || !reviewer) return showToast("Mohon pilih supir dan isi nama Anda terlebih dahulu.");

    const driver = drivers.find((d) => d.id === driverId);
    if (!driver) return;

    try {
      const res = await fetch("/api/public/driver-ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driverId, reviewer, stars, comment }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        driver.rating = data.rating;
        driver.ratingCount = data.ratingCount;
        driverReviews.unshift(data.review);
      } else {
        throw new Error(data.pesan || "offline");
      }
    } catch {
      const oldCount = driver.ratingCount || 10;
      const newCount = oldCount + 1;
      driver.rating = (((parseFloat(driver.rating) || 4.8) * oldCount + stars) / newCount).toFixed(1);
      driver.ratingCount = newCount;
      driverReviews.unshift({ driverId: driver.id, driverName: driver.name, reviewer, stars, comment, date: "Baru saja" });
    }

    document.getElementById("rate-reviewer-name").value = "";
    document.getElementById("rate-comment").value = "";
    window.setRatingStars(5);
    populateDriverRatingSelect();
    window.renderDrivers();
    window.renderDriverReviews();
    showToast(`Terima kasih! Rating ${stars} bintang untuk ${driver.name} berhasil disimpan.`, "success");
  };

  /* ---------- Interaksi QRIS & Gating ---------- */

  window.toggleQrisMode = function () {
    state.qrisMode = state.qrisMode === "static" ? "dynamic" : "static";
    lastRenderedQrisKey = null;
    window.updateCalculation();
  };

  window.setPaymentPercent = function (pct) {
    state.paymentPercent = pct;
    [20, 50, 100].forEach((val) => {
      const btn = document.getElementById(`btn-pay-${val}`);
      if (!btn) return;
      btn.className =
        val === pct
          ? "pay-pct-btn p-2.5 rounded-xl border-2 border-navy-900 bg-navy-900/5 text-center transition shadow-sm"
          : "pay-pct-btn p-2.5 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 text-center transition";
    });
    window.updateCalculation();
  };

  window.downloadQrisImage = function () {
    const box = document.getElementById("dynamic-qris-box");
    if (!box) return;
    const canvas = box.querySelector("canvas");
    const img = box.querySelector("img");
    const pricing = getCurrentPricing();

    const triggerDownload = (dataUrl) => {
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `QRIS-NumpangID-Rp${pricing.payNow}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Gambar QRIS (${formatRupiah(pricing.payNow)}) berhasil diunduh.`, "success");
    };

    const exportWithQuietZone = (sourceEl) => {
      const pad = 28;
      const qrSize = 220;
      const out = document.createElement("canvas");
      out.width = qrSize + pad * 2;
      out.height = qrSize + pad * 2 + 28;
      const ctx2d = out.getContext("2d");
      ctx2d.fillStyle = "#ffffff";
      ctx2d.fillRect(0, 0, out.width, out.height);
      ctx2d.drawImage(sourceEl, pad, pad, qrSize, qrSize);
      ctx2d.fillStyle = "#0f172a";
      ctx2d.font = "bold 13px Inter, sans-serif";
      ctx2d.textAlign = "center";
      ctx2d.fillText(`numpang.id · ${formatRupiah(pricing.payNow)}`, out.width / 2, qrSize + pad + 18);
      triggerDownload(out.toDataURL("image/png"));
    };

    if (canvas) {
      exportWithQuietZone(canvas);
    } else if (img && img.src) {
      try {
        if (img.complete && img.naturalWidth > 0) exportWithQuietZone(img);
        else triggerDownload(img.src);
      } catch {
        triggerDownload(img.src);
      }
    } else {
      showToast("QRIS belum siap diunduh.");
    }
  };

  window.copyPaymentAmount = function () {
    const pricing = getCurrentPricing();
    const nilai = String(pricing.payNow);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(nilai).then(() => {
        showToast(`Nominal ${formatRupiah(pricing.payNow)} (${nilai}) disalin. Tempel di e-Wallet / m-Banking Anda.`, "success");
      });
    } else {
      showToast(`Nominal tagihan: ${formatRupiah(pricing.payNow)}`, "success");
    }
  };

  window.updateQrisDirectUI = function () {
    const pricing = getCurrentPricing();
    const btn = document.getElementById("btn-qris-direct-pay");
    const btnText = document.getElementById("btn-qris-direct-text");
    const statusEl = document.getElementById("qris-direct-status");

    if (state.qrisPaid && state.qrisPaidAmount !== pricing.payNow) {
      state.qrisPaid = false;
      state.qrisPaidAmount = 0;
      state.qrisRef = "";
    }
    if (btnText) {
      btnText.textContent = state.qrisPaid
        ? `QRIS Terkonfirmasi (${formatRupiah(pricing.payNow)})`
        : `Konfirmasi Sudah Bayar QRIS (${formatRupiah(pricing.payNow)})`;
    }
    if (btn) {
      btn.className = state.qrisPaid
        ? "w-full py-2.5 px-3 rounded-xl bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition"
        : "w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition";
    }
    if (statusEl) {
      if (state.qrisPaid) {
        statusEl.classList.remove("hidden");
        statusEl.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-600 mr-1"></i> Pembayaran QRIS <strong>${formatRupiah(pricing.payNow)}</strong> dikonfirmasi (Ref: <strong>${escWeb(state.qrisRef)}</strong>). Klik <strong>Konfirmasi &amp; Booking Sekarang</strong> di bawah untuk langsung masuk ke Database, Akuntansi &amp; Administrasi.`;
      } else {
        statusEl.classList.add("hidden");
        statusEl.innerHTML = "";
      }
    }
  };

  window.konfirmasiQrisLangsung = function () {
    const pricing = getCurrentPricing();
    state.qrisPaid = true;
    state.qrisPaidAmount = pricing.payNow;
    state.qrisRef = "QRIS-" + new Date().toISOString().slice(11, 19).replace(/:/g, "") + "-" + Math.floor(100 + Math.random() * 900);
    window.updateQrisDirectUI();
    showToast(`Pembayaran QRIS ${formatRupiah(pricing.payNow)} dikonfirmasi. Silakan klik Konfirmasi & Booking Sekarang.`, "success");
  };

  window.previewPaymentProof = function (event) {
    const file = event.target.files && event.target.files[0];
    const wrap = document.getElementById("payment-proof-preview-wrap");
    const img = document.getElementById("payment-proof-preview");
    if (!file || !wrap || !img) return;

    const reader = new FileReader();
    reader.onload = function (e) {
      img.src = e.target.result;
      wrap.classList.remove("hidden");
    };
    reader.readAsDataURL(file);

    const pricing = getCurrentPricing();
    state.qrisPaid = true;
    state.qrisPaidAmount = pricing.payNow;
    if (!state.qrisRef) {
      state.qrisRef = "QRIS-" + new Date().toISOString().slice(11, 19).replace(/:/g, "") + "-" + Math.floor(100 + Math.random() * 900);
    }
    window.updateQrisDirectUI();
  };

  window.clearPaymentProof = function () {
    const input = document.getElementById("file-payment-proof");
    const wrap = document.getElementById("payment-proof-preview-wrap");
    const img = document.getElementById("payment-proof-preview");
    if (input) input.value = "";
    if (img) img.src = "";
    if (wrap) wrap.classList.add("hidden");
  };

  /* ---------- Cek & Bayar Tagihan Existing ---------- */

  window.cekBookingUntukBayar = async function (overrideCode) {
    const input = document.getElementById("lookup-booking-code");
    const box = document.getElementById("lookup-booking-result");
    const code = String(overrideCode || (input && input.value) || "").trim().toUpperCase();
    if (!code) return showToast("Masukkan kode booking terlebih dahulu (mis. BK-001).");
    if (input && overrideCode) input.value = code;
    if (!box) return;

    box.classList.remove("hidden");
    box.innerHTML = `<p class="text-xs text-slate-500">Mengecek data booking ${escWeb(code)}...</p>`;

    try {
      const res = await fetch(`/api/public/bookings/${encodeURIComponent(code)}`);
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok || !d.booking) {
        box.innerHTML = `<div class="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">${escWeb(d.pesan || "Kode booking tidak ditemukan.")}</div>`;
        return;
      }

      lookupBookingData = d.booking;
      const b = d.booking;
      const sisa = Math.max(0, Number(b.sisaBayar ?? Number(b.total || 0) - Number(b.dibayar || 0)));
      const blocked = ["Ditolak", "Dibatalkan"].includes(b.status);

      box.innerHTML = `
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div>
              <span class="font-mono font-extrabold text-navy-900 text-sm">${escWeb(b.id)}</span>
              <span class="text-slate-600 font-semibold ml-1.5">· ${escWeb(b.pelanggan)}</span>
            </div>
            <span class="px-2.5 py-0.5 rounded-full font-bold ${sisa <= 0 ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}">${sisa <= 0 ? "LUNAS" : escWeb(b.status)}</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div><span class="text-slate-400 block">Armada</span><strong>${escWeb(b.armada_nama || "-")}</strong></div>
            <div><span class="text-slate-400 block">Jadwal</span><strong>${escWeb(b.mulai)} s.d. ${escWeb(b.selesai)}</strong></div>
            <div><span class="text-slate-400 block">Total / Dibayar</span><strong>${formatRupiah(b.total)} / ${formatRupiah(b.dibayar)}</strong></div>
            <div><span class="text-slate-400 block">Sisa Tagihan</span><strong class="${sisa > 0 ? "text-red-600" : "text-emerald-700"}">${formatRupiah(sisa)}</strong></div>
          </div>
          ${
            sisa > 0 && !blocked
              ? `
            <div class="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div class="flex flex-col items-center justify-center bg-white p-3 rounded-xl border border-slate-200">
                <div id="lookup-qris-box" class="w-[156px] h-[156px] flex items-center justify-center"></div>
                <span class="text-[10px] text-slate-500 mt-1.5 text-center">${state.qrisMode === "static" ? "Scan QRIS lalu masukkan nominal di samping" : "Scan QRIS nominal otomatis"}</span>
              </div>
              <div class="space-y-2.5">
                <label class="block font-bold text-slate-700">Nominal Pembayaran QRIS (Rp)
                  <input type="number" id="lookup-pay-amount" min="1" max="${sisa}" value="${sisa}" oninput="window.renderLookupQris()" class="mt-1 w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold text-navy-900">
                </label>
                <div class="flex gap-2">
                  <button type="button" onclick="document.getElementById('lookup-pay-amount').value=${Math.max(1, Math.ceil(sisa / 2))};window.renderLookupQris()" class="px-2.5 py-1 rounded bg-slate-200 hover:bg-slate-300 font-bold text-[11px]">Bayar 50%</button>
                  <button type="button" onclick="document.getElementById('lookup-pay-amount').value=${sisa};window.renderLookupQris()" class="px-2.5 py-1 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-[11px]">Lunasi 100%</button>
                </div>
                <label class="block text-[11px] font-semibold text-slate-600">Bukti Bayar (Opsional)
                  <input type="file" id="lookup-proof-file" accept="image/*" class="mt-1 w-full text-[11px]">
                </label>
                <button type="button" id="btn-lookup-pay-now" onclick="window.bayarBookingQrisSekarang()" class="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition">
                  <i class="fa-solid fa-bolt"></i>
                  <span>Konfirmasi Sudah Bayar QRIS</span>
                </button>
              </div>
            </div>`
              : `<p class="text-emerald-700 font-semibold">${blocked ? `Pesanan berstatus ${escWeb(b.status)}.` : "Seluruh tagihan booking ini sudah lunas & tercatat di Keuangan."}</p>`
          }
        </div>`;
      if (sisa > 0 && !blocked) window.renderLookupQris();
    } catch {
      box.innerHTML = `<div class="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">Gagal terhubung ke server.</div>`;
    }
  };

  window.renderLookupQris = function () {
    const box = document.getElementById("lookup-qris-box");
    const amtInput = document.getElementById("lookup-pay-amount");
    if (!box || !amtInput) return;
    const amt = Math.max(1, Math.round(Number(amtInput.value || 1)));
    renderQrIntoBox(box, buildQrisPayload(amt, state.qrisMode || "static"), 156);
  };

  window.bayarBookingQrisSekarang = async function () {
    if (!lookupBookingData) return;
    const amtInput = document.getElementById("lookup-pay-amount");
    const proofInput = document.getElementById("lookup-proof-file");
    const btn = document.getElementById("btn-lookup-pay-now");
    const sisa = Math.max(0, Number(lookupBookingData.sisaBayar || 0));
    const nominalBayar = Math.min(sisa, Math.max(1, Math.round(Number((amtInput && amtInput.value) || sisa))));

    let buktiBayarBase64 = "";
    let buktiBayarName = "";
    const proofFile = proofInput && proofInput.files && proofInput.files[0];
    if (proofFile) {
      try {
        buktiBayarBase64 = await kompresFoto(proofFile);
        buktiBayarName = proofFile.name;
      } catch {
        return showToast("Foto bukti tidak bisa dibaca.");
      }
    }

    if (btn) btn.disabled = true;
    try {
      const res = await fetch(`/api/public/bookings/${encodeURIComponent(lookupBookingData.id)}/pay-qris`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nominalBayar,
          metodeBayar: "QRIS",
          qrisPaid: true,
          buktiBayarBase64,
          buktiBayarName,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok) return showToast(d.pesan || "Gagal memproses pembayaran QRIS.");

      showToast(`Pembayaran QRIS ${formatRupiah(d.bayar)} untuk ${d.bookingId} berhasil masuk ke Database, Akuntansi & Administrasi!`, "success");
      await window.cekBookingUntukBayar(d.bookingId);
    } catch {
      showToast("Gagal menghubungi server pembayaran.");
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  /* ---------- Pilihan Mobil, Supir & Kalkulasi Form ---------- */

  window.selectCar = function (carId) {
    const b = bentrokMobil(carId);
    if (b) return showToast(`Mobil ini sudah dibooking pada ${b.mulai} s.d. ${b.selesai}. Ubah tanggal atau pilih mobil lain.`);
    state.selectedCarId = carId;
    window.renderCars();
    window.renderDrivers();
    window.updateCalculation();
  };

  window.selectDriver = function (driverId) {
    const b = bentrokSopir(driverId);
    if (b) return showToast(`Supir ini sudah terjadwal pada ${b.mulai} s.d. ${b.selesai}. Pilih supir lain.`);
    state.selectedDriverId = driverId;
    window.renderDrivers();
    window.updateCalculation();
  };

  window.setServiceMode = function (mode) {
    state.serviceType = mode;
    const panelLepas = document.getElementById("panel-lepas-kunci");
    const panelSupir = document.getElementById("panel-dengan-supir");
    const wrapSim = document.getElementById("wrap-file-sim");
    const isSupir = mode === "dengan_supir";

    if (panelLepas) panelLepas.classList.toggle("hidden", isSupir);
    if (panelSupir) panelSupir.classList.toggle("hidden", !isSupir);
    if (wrapSim) wrapSim.classList.toggle("hidden", isSupir);
    if (isSupir) window.renderDrivers();
    window.updateCalculation();
  };

  window.adjustDuration = function (delta) {
    const input = document.getElementById("duration");
    if (!input) return;
    let current = parseInt(input.value, 10);
    if (isNaN(current)) current = 1;
    input.value = Math.min(30, Math.max(1, current + delta));
    window.updateCalculation();
  };

  function getBookingChecklist(pricing) {
    const nameEl = document.getElementById("renter-name");
    const phoneEl = document.getElementById("renter-phone");
    const dateEl = document.getElementById("start-date");
    const durEl = document.getElementById("duration");
    const ktpEl = document.getElementById("file-ktp");
    const simEl = document.getElementById("file-sim");
    const chkSimEl = document.getElementById("check-sim");
    const chkMouEl = document.getElementById("check-mou");

    const nameOk = Boolean(nameEl && nameEl.value.trim().length >= 2);
    const phoneOk = (phoneEl ? phoneEl.value.replace(/\D/g, "") : "").length >= 8;
    const durVal = durEl ? parseInt(durEl.value, 10) : 0;
    const dateOk = Boolean(dateEl && dateEl.value) && durVal >= 1;
    const carBusy = Boolean(bentrokMobil(pricing.car.id));
    const drvObj = pricing.isWithDriver ? drivers.find((d) => d.id === state.selectedDriverId) || drivers[0] : null;
    const drvBusy = pricing.isWithDriver && drvObj ? Boolean(bentrokSopir(drvObj.id)) : false;
    const jadwalOk = dateOk && !carBusy && !drvBusy;
    const ktpOk = Boolean(ktpEl && ktpEl.files && ktpEl.files[0]);
    const simFileOk = pricing.isWithDriver || Boolean(simEl && simEl.files && simEl.files[0]);
    const simCheckOk = pricing.isWithDriver || Boolean(chkSimEl && chkSimEl.checked);
    const mouCheckOk = pricing.isWithDriver || Boolean(chkMouEl && chkMouEl.checked);
    const dpOk = state.paymentPercent === 20 || state.paymentPercent === 50 || state.paymentPercent === 100;

    const items = [
      { ok: nameOk, label: "Nama Lengkap Penyewa terisi" },
      { ok: phoneOk, label: "Nomor WhatsApp valid terisi (min. 8 angka)" },
      { ok: jadwalOk, label: carBusy || drvBusy ? "Pilih tanggal/unit/supir yang tidak bentrok" : "Tanggal mulai & durasi sewa terisi" },
      { ok: ktpOk, label: "Foto KTP sudah diunggah" },
    ];
    if (!pricing.isWithDriver) {
      items.push(
        { ok: simFileOk, label: "Foto SIM A sudah diunggah (Lepas Kunci)" },
        { ok: simCheckOk && mouCheckOk, label: "Pernyataan SIM A & MoU Digital sudah dicentang" },
      );
    }
    items.push({ ok: dpOk, label: "Pilihan DP / Pelunasan (20% / 50% / 100%) sudah dipilih" });
    return { ready: items.every((i) => i.ok), items };
  }

  function updateQrisModeUI(payNow) {
    const badge = document.getElementById("qris-mode-badge");
    const modeNote = document.getElementById("qris-mode-note");
    const toggleBtn = document.getElementById("btn-toggle-qris-mode");
    const isStatic = state.qrisMode === "static";

    if (badge) {
      badge.textContent = isStatic ? "Statis Terverifikasi" : "Dengan Tag Nominal";
      badge.className = isStatic
        ? "px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold"
        : "px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold";
    }
    if (modeNote) {
      modeNote.innerHTML = isStatic
        ? `<i class="fa-solid fa-circle-check"></i> QRIS Merchant Asli: setelah scan, masukkan/tempel nominal <strong>${formatRupiah(payNow)}</strong> di ShopeePay / GoPay / DANA / m-Banking agar pembayaran langsung berhasil.`
        : `<i class="fa-solid fa-circle-info"></i> Mode Tag Nominal Otomatis (${formatRupiah(payNow)}). Jika e-Wallet menampilkan pesan kesalahan sistem saat bayar, kembalikan ke <strong>QRIS Statis Terverifikasi</strong>.`;
    }
    if (toggleBtn) {
      toggleBtn.textContent = isStatic
        ? "Coba Mode Tag Nominal Otomatis (opsional)"
        : "Kembali ke QRIS Statis Terverifikasi (Direkomendasikan)";
    }
  }

  window.updateCalculation = function () {
    window.renderCars();
    const pricing = getCurrentPricing();
    const { car, duration, isWithDriver, carSubtotal, driverSubtotal, grandTotal, payNow, remaining } = pricing;
    const driver = drivers.find((d) => d.id === state.selectedDriverId) || drivers[0];

    const driverBadgeEl = document.getElementById("driver-rate-badge");
    if (driverBadgeEl) driverBadgeEl.textContent = `+${formatRupiah(rateSupir(car))} / hari`;

    const badgeEl = document.getElementById("summary-badge");
    if (badgeEl) {
      badgeEl.textContent = isWithDriver ? "Dengan Supir" : "Lepas Kunci";
      badgeEl.className = isWithDriver
        ? "px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold"
        : "px-2 py-0.5 rounded bg-slate-800 text-amber-400 font-semibold";
    }

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setTxt("summary-car-name", car.name);
    setTxt("summary-car-calc", `${formatRupiah(car.price)} x ${duration} hari`);
    setTxt("summary-car-subtotal", formatRupiah(carSubtotal));
    setTxt("summary-total", formatRupiah(grandTotal));

    const driverRowEl = document.getElementById("summary-driver-row");
    if (driverRowEl) {
      driverRowEl.classList.toggle("hidden", !isWithDriver);
      if (isWithDriver) {
        setTxt("summary-driver-name", `Driver: ${driver.name}`);
        setTxt("summary-driver-calc", `${formatRupiah(rateSupir(car))} x ${duration} hari`);
        setTxt("summary-driver-subtotal", formatRupiah(driverSubtotal));
      }
    }

    setTxt("pay-amt-20", formatRupiah(hitungNominalQris(grandTotal, 20)));
    setTxt("pay-amt-50", formatRupiah(hitungNominalQris(grandTotal, 50)));
    setTxt("pay-amt-100", formatRupiah(hitungNominalQris(grandTotal, 100)));

    const labelMap = { 20: "DP Minimal 20%", 50: "DP 50%", 100: "100% Lunas" };
    setTxt("qris-pct-label", labelMap[state.paymentPercent] || "Belum Dipilih");
    setTxt("qris-pay-now", formatRupiah(payNow));
    setTxt(
      "qris-remaining-note",
      remaining > 0 ? `Sisa pelunasan saat serah terima: ${formatRupiah(remaining)}` : "Pembayaran lunas penuh via QRIS",
    );

    const checklist = getBookingChecklist(pricing);
    const lockedBox = document.getElementById("qris-locked-box");
    const checklistEl = document.getElementById("qris-checklist");
    const qrisWrap = document.getElementById("qris-payment-wrapper");

    if (checklistEl) {
      checklistEl.innerHTML = checklist.items
        .map(
          (item) =>
            `<li class="flex items-center gap-1.5 ${item.ok ? "text-emerald-700 font-semibold" : "text-amber-900"}">
              <i class="fa-solid ${item.ok ? "fa-circle-check text-emerald-600" : "fa-circle-dot text-amber-500"}"></i>
              <span>${escWeb(item.label)}</span>
            </li>`,
        )
        .join("");
    }

    if (checklist.ready) {
      if (lockedBox) lockedBox.classList.add("hidden");
      if (qrisWrap) qrisWrap.classList.remove("hidden");
      updateQrisModeUI(payNow);
      renderDynamicQrisCode(payNow, state.qrisMode);
      window.updateQrisDirectUI();
    } else {
      if (lockedBox) lockedBox.classList.remove("hidden");
      if (qrisWrap) qrisWrap.classList.add("hidden");
      lastRenderedQrisKey = null;
      if (state.qrisPaid) {
        state.qrisPaid = false;
        state.qrisPaidAmount = 0;
        state.qrisRef = "";
      }
    }

    setTxt("mobile-bar-car", `${car.name} (${duration} hr)`);
    setTxt("mobile-bar-service", isWithDriver ? "Dengan Supir" : "Lepas Kunci");
    setTxt("mobile-bar-total", state.paymentPercent ? `${formatRupiah(payNow)} (${state.paymentPercent}%)` : `${formatRupiah(grandTotal)} (Pilih DP)`);

    const warnBox = document.getElementById("availability-warning");
    const warnText = document.getElementById("availability-warning-text");
    if (warnBox && warnText) {
      const bCar = bentrokMobil(car.id);
      const bDrv = isWithDriver && driver ? bentrokSopir(driver.id) : null;
      if (bCar) {
        warnText.textContent = `${car.name} sudah dibooking pada ${bCar.mulai} s.d. ${bCar.selesai}. Pilih tanggal/durasi atau mobil lain.`;
        warnBox.classList.remove("hidden");
      } else if (bDrv) {
        warnText.textContent = `Supir ${driver.name} sudah terjadwal pada ${bDrv.mulai} s.d. ${bDrv.selesai}. Pilih supir lain.`;
        warnBox.classList.remove("hidden");
      } else {
        warnBox.classList.add("hidden");
      }
    }

    if (isWithDriver) window.renderDrivers();
  };

  /* ---------- Submit Booking ke Backend ---------- */

  function kompresFoto(file) {
    return new Promise((resolve, reject) => {
      const rd = new FileReader();
      rd.onerror = () => reject(new Error("baca"));
      rd.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("gambar"));
        img.onload = () => {
          const skala = Math.min(1, 900 / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * skala);
          c.height = Math.round(img.height * skala);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/jpeg", 0.65));
        };
        img.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }

  window.simpanKeSistem = async function (d) {
    const selesai = tambahHariWeb(d.startDate, d.duration - 1);
    const bentrokC = bentrokMobil(d.car.id);
    if (bentrokC) return { ok: false, pesan: `Maaf, ${d.car.name} bentrok pada ${bentrokC.mulai} s.d. ${bentrokC.selesai}.` };

    const bentrokD = d.isWithDriver && d.driver ? bentrokSopir(d.driver.id) : null;
    if (bentrokD) return { ok: false, pesan: `Supir ${d.driver.name} sudah terjadwal pada ${bentrokD.mulai} s.d. ${bentrokD.selesai}.` };

    const ktp = document.getElementById("file-ktp").files[0];
    const sim = document.getElementById("file-sim").files[0];
    if (!ktp) return { ok: false, pesan: "Mohon unggah foto KTP." };
    if (!d.isWithDriver && !sim) return { ok: false, pesan: "Untuk Lepas Kunci, mohon unggah foto SIM A." };

    let ktpBase64 = "";
    let simBase64 = "";
    let buktiBayarBase64 = "";
    try {
      ktpBase64 = await kompresFoto(ktp);
      if (sim) simBase64 = await kompresFoto(sim);
      if (d.proofFile) buktiBayarBase64 = await kompresFoto(d.proofFile);
    } catch {
      return { ok: false, pesan: "Berkas tidak bisa dibaca. Pastikan berupa foto (JPG/PNG)." };
    }

    try {
      const res = await fetch("/api/public/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: d.name,
          phone: d.phone,
          startDate: d.startDate,
          duration: d.duration,
          carId: d.car.id,
          isWithDriver: d.isWithDriver,
          driverId: d.isWithDriver && d.driver ? d.driver.id : null,
          simSetuju: !d.isWithDriver,
          mouSetuju: !d.isWithDriver,
          ktpBase64,
          ktpName: ktp.name,
          simBase64,
          simName: sim ? sim.name : "",
          totalEstimasi: d.total,
          metodeBayar: "QRIS",
          persenBayar: d.paymentPercent,
          nominalBayar: d.payNow,
          sisaBayar: d.remaining,
          qrisPaid: Boolean(d.qrisPaid),
          qrisRef: d.qrisRef || "",
          buktiBayarBase64,
          buktiBayarName: d.proofFile ? d.proofFile.name : "",
        }),
      });
      const hasil = await res.json().catch(() => ({}));
      if (!res.ok || !hasil.ok) return { ok: false, pesan: hasil.pesan || "Gagal menyimpan booking ke server." };

      bookedSlots.push({
        id: hasil.id,
        armadaId: d.car.id,
        sopirId: d.isWithDriver && d.driver ? d.driver.id : null,
        mulai: d.startDate,
        selesai,
        status: "Menunggu",
      });
      window.renderCars();
      if (d.isWithDriver) window.renderDrivers();
      return { ok: true, id: hasil.id };
    } catch {
      return { ok: false, pesan: "Gagal terhubung ke server. Pastikan server backend aktif." };
    }
  };

  window.submitBooking = async function (event) {
    event.preventDefault();
    const name = document.getElementById("renter-name").value.trim();
    const phone = document.getElementById("renter-phone").value.trim();
    const startDate = document.getElementById("start-date").value;
    const duration = Math.max(1, parseInt(document.getElementById("duration").value, 10) || 1);
    if (!name || !phone || !startDate) return showToast("Mohon lengkapi Nama, Nomor WhatsApp, dan Tanggal Mulai sewa.");

    const isWithDriver = state.serviceType === "dengan_supir";
    if (!isWithDriver) {
      if (!document.getElementById("check-sim").checked) {
        showToast("Untuk layanan Lepas Kunci, centang pernyataan kepemilikan SIM A aktif.");
        return document.getElementById("check-sim").focus();
      }
      if (!document.getElementById("check-mou").checked) {
        showToast("Anda wajib menyetujui MoU Digital terlebih dahulu.");
        return document.getElementById("check-mou").focus();
      }
    }

    if (!state.paymentPercent) {
      showToast("Silakan pilih nominal DP / Pelunasan (20%, 50%, atau 100%) terlebih dahulu.");
      const b20 = document.getElementById("btn-pay-20");
      if (b20) b20.focus();
      return;
    }

    const proofFile = document.getElementById("file-payment-proof").files[0];
    if (!state.qrisPaid && !proofFile) {
      showToast("Silakan scan QRIS lalu klik 'Konfirmasi Sudah Bayar QRIS' (atau unggah bukti bayar).");
      const btn = document.getElementById("btn-qris-direct-pay");
      if (btn) btn.focus();
      return;
    }

    const pricing = getCurrentPricing();
    const { car, grandTotal: total, payNow, remaining } = pricing;
    const driver = isWithDriver ? drivers.find((d) => d.id === state.selectedDriverId) || drivers[0] : null;

    const hasil = await window.simpanKeSistem({
      name,
      phone,
      startDate,
      duration,
      car,
      isWithDriver,
      driver,
      total,
      paymentPercent: state.paymentPercent,
      payNow,
      remaining,
      proofFile,
      qrisPaid: state.qrisPaid || Boolean(proofFile),
      qrisRef: state.qrisRef,
    });

    if (!hasil.ok) return showToast(hasil.pesan);
    const bookingCode = hasil.id;
    if (remaining > 0) {
      const lookupIn = document.getElementById("lookup-booking-code");
      if (lookupIn) lookupIn.value = bookingCode;
    }

    document.getElementById("modal-booking-code").textContent = bookingCode;
    document.getElementById("modal-name").textContent = name;
    document.getElementById("modal-phone").textContent = phone;
    document.getElementById("modal-car").textContent = car.name;
    document.getElementById("modal-service").textContent = isWithDriver ? `Dengan Supir (+${formatRupiah(rateSupir(car))}/hr)` : "Lepas Kunci";
    document.getElementById("modal-schedule").textContent = `${startDate} (${duration} Hari)`;
    document.getElementById("modal-total").textContent = formatRupiah(total);
    document.getElementById("modal-paid-qris").textContent = `${formatRupiah(payNow)} (${state.paymentPercent}%)`;
    document.getElementById("modal-remaining-qris").textContent = formatRupiah(remaining);

    const modalDriverRow = document.getElementById("modal-driver-row");
    const modalRuleNote = document.getElementById("modal-rule-note");
    if (isWithDriver && driver) {
      modalDriverRow.classList.remove("hidden");
      document.getElementById("modal-driver").textContent = driver.name;
      modalRuleNote.className = "text-xs bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-xl p-3";
      modalRuleNote.innerHTML = `<i class="fa-solid fa-circle-info mr-1"></i> Pembayaran QRIS <strong>${formatRupiah(payNow)}</strong> tercatat otomatis ke Database, Akuntansi &amp; Administrasi. Supir: <strong>${escWeb(driver.name)}</strong>.`;
    } else {
      modalDriverRow.classList.add("hidden");
      modalRuleNote.className = "text-xs bg-amber-50 text-amber-900 border border-amber-200 rounded-xl p-3";
      modalRuleNote.innerHTML = `<i class="fa-solid fa-id-card mr-1"></i> Pembayaran QRIS <strong>${formatRupiah(payNow)}</strong> tercatat otomatis ke Database, Akuntansi &amp; Administrasi. Wajib membawa SIM A aktif saat serah terima unit.`;
    }

    const adminMsg =
      `Halo Admin Numpang.id, saya konfirmasi booking & pembayaran QRIS:\n\n` +
      `*Kode Booking:* ${bookingCode}\n` +
      `*Nama Penyewa:* ${name}\n*No. WA:* ${phone}\n*Armada:* ${car.name}\n` +
      `*Layanan:* ${isWithDriver ? "Dengan Supir" : "Lepas Kunci (SIM A & MoU Disetujui)"}\n` +
      (isWithDriver && driver ? `*Supir:* ${driver.name}\n` : "") +
      `*Mulai:* ${startDate} (${duration} Hari)\n*Total:* ${formatRupiah(total)}\n` +
      `*Dibayar QRIS (${state.paymentPercent}%):* ${formatRupiah(payNow)}\n*Sisa:* ${formatRupiah(remaining)}\n` +
      `*Ref:* ${state.qrisRef || "-"}\n\nMohon verifikasi unitnya. Terima kasih!`;

    state.qrisPaid = false;
    state.qrisPaidAmount = 0;
    state.qrisRef = "";
    window.clearPaymentProof();
    window.updateQrisDirectUI();

    document.getElementById("modal-wa-admin-btn").href = `https://wa.me/${adminWaSistem}?text=${encodeURIComponent(adminMsg)}`;
    const modal = document.getElementById("success-modal");
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  };

  window.renderMouDariSistem = function () {
    const box = document.getElementById("mou-sistem");
    if (!box || !mouSistem.length) return;
    box.innerHTML = mouSistem
      .map(
        (m) => `
          <p class="font-medium text-white mb-1">${escWeb(m.judul)} <span class="text-[10px] text-slate-400">(${escWeb(m.jenis)})</span></p>
          <ol class="list-decimal ml-5 mb-3 space-y-1 text-amber-300 font-semibold">
            ${m.pasal.map((p) => `<li>${escWeb(p)}</li>`).join("")}
          </ol>`,
      )
      .join("");
  };

  window.closeSuccessModal = function () {
    const modal = document.getElementById("success-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }
  };

  window.refreshDataPublic = async function (showNotif = false) {
    await sambungkanSistem();
    const tersedia = cars.find((c) => !bentrokMobil(c.id));
    if (tersedia && bentrokMobil(state.selectedCarId)) state.selectedCarId = tersedia.id;
    window.renderMouDariSistem();
    window.renderCars();
    window.renderDrivers();
    populateDriverRatingSelect();
    window.updateCalculation();
    if (showNotif) showToast("Data armada dan harga terbaru dimuat dari database.", "success");
  };

  async function cekVersiPublic() {
    if (checkingPublicVersion) return;
    checkingPublicVersion = true;
    try {
      const res = await fetch("/api/public/version?_t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      if (d.ok && d.version && Number(d.version) > lastPublicVersion) {
        await window.refreshDataPublic(false);
      }
    } catch {
      // Abaikan gangguan sementara
    } finally {
      checkingPublicVersion = false;
    }
  }

  async function initApp() {
    const dateInput = document.getElementById("start-date");
    if (dateInput && !dateInput.value) {
      const today = tglISO(new Date());
      dateInput.value = today;
      dateInput.min = today;
    }

    await window.refreshDataPublic(false);
    window.setRatingStars(5);
    window.renderDriverReviews();

    window.addEventListener("focus", () => cekVersiPublic());
    if (typeof BroadcastChannel !== "undefined") {
      try {
        const ch = new BroadcastChannel("numpang-sync");
        ch.onmessage = () => cekVersiPublic();
      } catch {}
    }
    setInterval(() => {
      if (!document.hidden) cekVersiPublic();
    }, 3000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
})();
