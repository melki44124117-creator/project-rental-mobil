// =====================================================
// NUMPANG ID - JEMBATAN SINKRONISASI BACKEND SQLITE
// Menghidrasi state dari /api/state saat boot dan
// menyinkronkan perubahan localStorage ke SQLite secara otomatis.
// =====================================================

(function () {
    const nativeSetItem = Storage.prototype.setItem;
    const nativeRemoveItem = Storage.prototype.removeItem;

    const SYNC_KEYS = new Set([
        "numpangSistemIT",
        "numpangAkunBaru",
        "numpangUserNonaktif",
        "numpangArmada",
        "numpangArmadaPengajuan",
        "numpangSopir",
        "numpangBooking",
        "numpangBerkas",
        "numpangBookingRequest",
        "numpangJadwal",
        "numpangCekKendaraan",
        "numpangServis",
        "numpangDokumen",
        "numpangPemeriksaan",
        "numpangKerusakan",
        "numpangMou",
        "numpangKerjaSama",
        "numpangPembatalan",
        "numpangNomorDokumen",
        "numpangKeuangan",
        "numpangNotifikasi",
        "numpangTiketMasuk",
        "numpangLogAktivitas",
        "numpangTarif",
        "numpangPromo",
        "numpangWebsite",
        "numpangMaster",
        "numpangBackupIT"
    ]);

    let currentVersion = 0;
    let isHydrating = false;
    let pendingWrites = 0;
    let globalWriteQueue = Promise.resolve();
    let lastSyncError = "";
    const syncChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("numpang-sync") : null;

    function enqueueSync(key, rawValue) {
        let parsed = null;
        try {
            parsed = rawValue === null ? null : JSON.parse(rawValue);
        } catch {
            return;
        }

        const bodyStr = JSON.stringify({ value: parsed });
        if (pendingWrites === 0) lastSyncError = "";
        pendingWrites++;
        try { nativeSetItem.call(localStorage, "numpangSyncBusyUntil", String(Date.now() + 8000)); } catch {}
        globalWriteQueue = globalWriteQueue.then(async () => {
            try {
                const res = await fetch("/api/state/" + encodeURIComponent(key), {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    cache: "no-store",
                    body: bodyStr
                });
                if (res.status === 401) {
                    lastSyncError = "Sesi login berakhir (401).";
                    location.href = "login.html";
                    return;
                }
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    lastSyncError = (data && data.pesan) || `HTTP ${res.status} saat menyimpan ${key}`;
                    console.error("Server menolak sinkronisasi " + key + ":", data);
                    window.dispatchEvent(new CustomEvent("numpang:sync-error", { detail: { key, pesan: lastSyncError } }));
                    return;
                }
                if (data && data.version && data.version > currentVersion) {
                    currentVersion = data.version;
                }
            } catch (err) {
                lastSyncError = (err && err.message) || `Gagal koneksi saat menyimpan ${key}`;
                console.error("Gagal sinkronisasi " + key + " ke server:", err);
                window.dispatchEvent(new CustomEvent("numpang:sync-error", { detail: { key, pesan: lastSyncError } }));
            } finally {
                pendingWrites = Math.max(0, pendingWrites - 1);
                // Tunggu seluruh batch selesai agar tab lain tidak menarik state setengah jadi
                if (pendingWrites === 0) {
                    try { nativeRemoveItem.call(localStorage, "numpangSyncBusyUntil"); } catch {}
                    if (syncChannel && currentVersion > 0) {
                        try { syncChannel.postMessage({ type: "version", version: currentVersion, key }); } catch {}
                    }
                }
            }
        });
    }

    window.NumpangFlushSync = async () => {
        try {
            await globalWriteQueue;
        } catch (err) {
            if (!lastSyncError) lastSyncError = (err && err.message) || "Gagal sinkronisasi.";
        }
        return { ok: !lastSyncError, error: lastSyncError };
    };

    function applyServerState(stateObj) {
        if (!stateObj || typeof stateObj !== "object" || pendingWrites > 0) return;
        const busyUntil = Number(localStorage.getItem("numpangSyncBusyUntil") || 0);
        if (busyUntil > Date.now()) return;
        isHydrating = true;
        try {
            Object.entries(stateObj).forEach(([k, v]) => {
                if (SYNC_KEYS.has(k)) {
                    nativeSetItem.call(localStorage, k, JSON.stringify(v));
                }
            });
        } finally {
            isHydrating = false;
        }
    }

    // Pasang interceptor tulis localStorage -> SQLite
    Storage.prototype.setItem = function (key, value) {
        nativeSetItem.call(this, key, value);
        if (this === window.localStorage && !isHydrating && SYNC_KEYS.has(key)) {
            enqueueSync(key, String(value));
        }
    };

    Storage.prototype.removeItem = function (key) {
        nativeRemoveItem.call(this, key);
        if (this === window.localStorage && !isHydrating && SYNC_KEYS.has(key)) {
            enqueueSync(key, null);
        }
    };

    function loadScriptSeq(src) {
        return new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = src;
            s.async = false;
            s.onload = resolve;
            s.onerror = () => reject(new Error("Gagal memuat " + src));
            document.body.appendChild(s);
        });
    }

    async function pullFromServer(force = false) {
        if (pendingWrites > 0) return false;
        if (!force && Number(localStorage.getItem("numpangSyncBusyUntil") || 0) > Date.now()) return false;
        try {
            if (!force) {
                const res = await fetch("/api/state/version?_t=" + Date.now(), { credentials: "same-origin", cache: "no-store" });
                if (!res.ok || pendingWrites > 0) return false;
                const d = await res.json();
                if (!d.version || d.version <= currentVersion) return false;
            }
            const fullRes = await fetch("/api/state?_t=" + Date.now(), { credentials: "same-origin", cache: "no-store" });
            if (!fullRes.ok || pendingWrites > 0) return false;
            const full = await fullRes.json();
            if (full.ok && full.state && pendingWrites === 0) {
                currentVersion = full.version || currentVersion;
                applyServerState(full.state);
                if (typeof window.tampilkanNotifikasi === "function") {
                    window.tampilkanNotifikasi();
                }
                window.dispatchEvent(new CustomEvent("numpang:synced", { detail: { version: currentVersion } }));
                return true;
            }
        } catch {
            // Abaikan gangguan jaringan sementara
        }
        return false;
    }

    window.NumpangSyncNow = () => pullFromServer(true);

    if (syncChannel) {
        syncChannel.onmessage = ev => {
            if (ev.data && ev.data.version && ev.data.version > currentVersion && pendingWrites === 0) {
                pullFromServer(true);
            }
        };
    }

    function startPolling() {
        setInterval(() => {
            if (document.hidden || pendingWrites > 0) return;
            pullFromServer(false);
        }, 3000);
        window.addEventListener("focus", () => {
            if (pendingWrites === 0) pullFromServer(false);
        });
    }

    window.NumpangBoot = async function (scripts) {
        try {
            const authRes = await fetch("/api/auth/me", { credentials: "same-origin" });
            if (!authRes.ok) {
                nativeRemoveItem.call(localStorage, "numpangUser");
                location.href = "login.html";
                return;
            }
            const authData = await authRes.json();
            if (!authData.ok || !authData.user || (typeof ROLE !== "undefined" && authData.user.role !== ROLE)) {
                nativeRemoveItem.call(localStorage, "numpangUser");
                location.href = "login.html";
                return;
            }
            nativeSetItem.call(localStorage, "numpangUser", JSON.stringify({
                nama: authData.user.nama,
                username: authData.user.username,
                role: authData.user.role
            }));

            const stateRes = await fetch("/api/state?_t=" + Date.now(), { credentials: "same-origin", cache: "no-store" });
            if (stateRes.ok) {
                const stateData = await stateRes.json();
                if (stateData.ok && stateData.state) {
                    currentVersion = stateData.version || 1;
                    applyServerState(stateData.state);
                }
            }

            for (const src of scripts) {
                await loadScriptSeq(src);
            }

            startPolling();
        } catch (err) {
            console.error("Boot error:", err);
            const area = document.getElementById("konten");
            if (area) {
                area.innerHTML = `<section class="dashboard-panel"><h3>Koneksi Server Bermasalah</h3><p>Pastikan server Node.js berjalan dan muat ulang halaman ini.</p></section>`;
            }
        }
    };
})();
