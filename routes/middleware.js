// =====================================================
// NUMPANG ID - MIDDLEWARE AUTENTIKASI & ROLE
// =====================================================

const ROLE_URL = {
    owner: "owner.html",
    adminit: "adminit.html",
    administrasi: "administrasi.html",
    lapangan: "lapangan.html",
    keuangan: "staffkeuangan.html"
};

function requireAuth(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.status(401).json({ ok: false, pesan: "Sesi berakhir. Silakan login kembali." });
    }
    next();
}

function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.session || !req.session.user) {
            return res.status(401).json({ ok: false, pesan: "Sesi berakhir. Silakan login kembali." });
        }
        if (!roles.includes(req.session.user.role)) {
            return res.status(403).json({ ok: false, pesan: "Anda tidak memiliki izin untuk aksi ini." });
        }
        next();
    };
}

module.exports = { ROLE_URL, requireAuth, requireRole };
