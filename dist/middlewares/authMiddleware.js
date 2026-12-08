"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireRole = exports.requireAuth = exports.LANG_COOKIE_NAME = void 0;
exports.readCookieValue = readCookieValue;
exports.sanitizeRedirectPath = sanitizeRedirectPath;
exports.isAjaxRequest = isAjaxRequest;
exports.resolveRequestLanguage = resolveRequestLanguage;
exports.statusBadgeClass = statusBadgeClass;
exports.pasangUserLocals = pasangUserLocals;
exports.wajibLogin = wajibLogin;
exports.wajibRole = wajibRole;
exports.cekAkunAktif = cekAkunAktif;
const translations_1 = require("../i18n/translations");
exports.LANG_COOKIE_NAME = 'sdam_lang';
function readCookieValue(cookieHeader, name) {
    if (!cookieHeader) {
        return null;
    }
    const parts = cookieHeader.split(';');
    for (const part of parts) {
        const eqIdx = part.indexOf('=');
        if (eqIdx === -1) {
            continue;
        }
        const key = part.slice(0, eqIdx).trim();
        if (key === name) {
            return decodeURIComponent(part.slice(eqIdx + 1).trim());
        }
    }
    return null;
}
function sanitizeRedirectPath(raw, fallback = '/') {
    if (typeof raw !== 'string') {
        return fallback;
    }
    const trimmed = raw.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
        return fallback;
    }
    return trimmed;
}
function isAjaxRequest(req) {
    const accept = (req.headers.accept ?? '').toLowerCase();
    const xrw = (req.headers['x-requested-with'] ?? '').toString().toLowerCase();
    return xrw === 'xmlhttprequest' || accept.includes('application/json');
}
function resolveRequestLanguage(req, res) {
    const rawQueryLang = typeof req.query?.lang === 'string' ? req.query.lang.trim().toLowerCase() : '';
    if (translations_1.SUPPORTED_LANGUAGES.includes(rawQueryLang)) {
        const lang = rawQueryLang;
        if (req.session) {
            req.session.lang = lang;
        }
        res.cookie(exports.LANG_COOKIE_NAME, lang, {
            maxAge: 1000 * 60 * 60 * 24 * 30,
            sameSite: 'lax',
            path: '/'
        });
        return lang;
    }
    if (req.session?.lang) {
        return (0, translations_1.normalizeLanguage)(req.session.lang);
    }
    const cookieLang = readCookieValue(req.headers.cookie, exports.LANG_COOKIE_NAME);
    if (cookieLang && translations_1.SUPPORTED_LANGUAGES.includes(cookieLang.toLowerCase())) {
        const lang = (0, translations_1.normalizeLanguage)(cookieLang);
        if (req.session) {
            req.session.lang = lang;
        }
        return lang;
    }
    return 'id';
}
function statusBadgeClass(status) {
    switch (status) {
        case 'Menunggu Pembayaran':
            return 'badge-menunggu-bayar';
        case 'Menunggu Verifikasi':
        case 'Terunggah':
        case 'Lengkap':
            return 'badge-menunggu-verifikasi';
        case 'Perlu Perbaikan':
            return 'badge-perlu-perbaikan';
        case 'Disetujui':
        case 'Lunas Simulasi':
        case 'Sesuai':
            return 'badge-disetujui';
        case 'Ditolak':
        case 'Gagal Simulasi':
        case 'Tidak Sesuai':
            return 'badge-ditolak';
        default:
            return 'badge-draf';
    }
}
function pasangUserLocals(req, res, next) {
    const lang = resolveRequestLanguage(req, res);
    const roleTheme = (0, translations_1.getRoleThemeMeta)(req.session.userRole ?? 'PEMOHON');
    res.locals.lang = lang;
    res.locals.t = (key, params) => (0, translations_1.translate)(lang, key, params);
    res.locals.tStatus = (rawStatus) => (0, translations_1.translateStatus)(lang, rawStatus);
    res.locals.tVisa = (kodeJenis, fallback) => (0, translations_1.translateVisaName)(lang, kodeJenis, fallback);
    res.locals.tDoc = (kodeDokumen, fallback) => (0, translations_1.translateDocName)(lang, kodeDokumen, fallback);
    res.locals.tPayMethod = (metode) => (0, translations_1.translatePaymentMethod)(lang, metode);
    res.locals.tCountry = (rawCountry) => (0, translations_1.translateCountry)(lang, rawCountry);
    res.locals.roleTheme = roleTheme;
    res.locals.currentPath = sanitizeRedirectPath(req.originalUrl, '/');
    res.locals.currentUser = req.session.userId
        ? {
            id: req.session.userId,
            nama: req.session.userName ?? '',
            email: req.session.userEmail ?? '',
            peran: req.session.userRole ?? 'PEMOHON'
        }
        : null;
    res.locals.badgeClass = statusBadgeClass;
    if (req.session.flash) {
        res.locals.pesan = req.session.flash.pesan;
        res.locals.sukses = req.session.flash.sukses;
        delete req.session.flash;
    }
    next();
}
function wajibLogin(req, res, next) {
    if (!req.session.userId) {
        if (isAjaxRequest(req)) {
            const lang = res.locals.lang ?? 'id';
            res.status(401).json({ sukses: false, pesan: (0, translations_1.translate)(lang, 'err.forbiddenPage') });
            return;
        }
        res.redirect('/login');
        return;
    }
    next();
}
function wajibRole(...roles) {
    return (req, res, next) => {
        const lang = res.locals.lang ?? 'id';
        if (!req.session.userId) {
            if (isAjaxRequest(req)) {
                res.status(401).json({ sukses: false, pesan: (0, translations_1.translate)(lang, 'err.forbiddenPage') });
                return;
            }
            res.redirect('/login');
            return;
        }
        if (!req.session.userRole || !roles.includes(req.session.userRole)) {
            if (isAjaxRequest(req)) {
                res.status(403).json({ sukses: false, pesan: (0, translations_1.translate)(lang, 'err.forbiddenPage') });
                return;
            }
            res.status(403).render('errors/403', {
                judul: (0, translations_1.translate)(lang, 'title.403'),
                pesan: (0, translations_1.translate)(lang, 'err.forbiddenPage')
            });
            return;
        }
        next();
    };
}
function cekAkunAktif(db) {
    return (req, res, next) => {
        if (!req.session.userId) {
            next();
            return;
        }
        const row = db.prepare(`
      SELECT u.peran, u.status_aktif, u.deleted_at, ap.status_aktif AS status_pemohon
      FROM users u
      LEFT JOIN applicants ap ON ap.id_pengguna = u.id_pengguna
      WHERE u.id_pengguna = ?
    `).get(req.session.userId);
        const tidakAktif = !row ||
            row.deleted_at !== null ||
            row.status_aktif !== 1 ||
            row.peran !== req.session.userRole ||
            (row.peran === 'PEMOHON' && row.status_pemohon !== 1);
        if (!tidakAktif) {
            next();
            return;
        }
        req.session.destroy(() => {
            if (isAjaxRequest(req)) {
                res.status(401).json({ sukses: false, pesan: 'Akun tidak aktif atau telah dihapus.' });
                return;
            }
            res.redirect('/login');
        });
    };
}
exports.requireAuth = wajibLogin;
exports.requireRole = wajibRole;
