"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buatAkunRoutes = buatAkunRoutes;
const express_1 = require("express");
const translations_1 = require("../i18n/translations");
const authMiddleware_1 = require("../middlewares/authMiddleware");
const DAFTAR_NEGARA = [
    'Amerika Serikat',
    'Australia',
    'Belanda',
    'Demo-Restricted',
    'India',
    'Inggris',
    'Jepang',
    'Jerman',
    'Kanada',
    'Korea Selatan',
    'Malaysia',
    'Prancis',
    'Singapura',
    'Thailand',
    'Tiongkok'
];
function buatAkunRoutes(kontrolAkun, kontrolNotifikasi) {
    const router = (0, express_1.Router)();
    router.post('/bahasa', (req, res) => {
        const lang = (0, translations_1.normalizeLanguage)(req.body?.lang);
        const redirectTarget = (0, authMiddleware_1.sanitizeRedirectPath)(req.body?.redirectTo, '/login');
        res.cookie(authMiddleware_1.LANG_COOKIE_NAME, lang, {
            maxAge: 1000 * 60 * 60 * 24 * 30,
            sameSite: 'lax',
            path: '/'
        });
        if (req.session) {
            req.session.lang = lang;
            req.session.save(() => {
                res.redirect(redirectTarget);
            });
            return;
        }
        res.redirect(redirectTarget);
    });
    router.get('/registrasi', (_req, res) => {
        const lang = res.locals.lang ?? 'id';
        res.render('auth/registrasi', {
            judul: (0, translations_1.translate)(lang, 'title.register'),
            pesan: null,
            sukses: false,
            daftarNegara: DAFTAR_NEGARA,
            nilaiForm: {
                nama: '',
                no_paspor: '',
                tgl_lahir: '',
                kewarganegaraan: '',
                email: '',
                persetujuan: false
            }
        });
    });
    router.post('/registrasi', async (req, res) => {
        const lang = res.locals.lang ?? 'id';
        try {
            const nama = typeof req.body.nama === 'string' ? req.body.nama : '';
            const noPaspor = typeof req.body.no_paspor === 'string' ? req.body.no_paspor : '';
            const tglLahir = typeof req.body.tgl_lahir === 'string' ? req.body.tgl_lahir : '';
            const kewarganegaraan = typeof req.body.kewarganegaraan === 'string' ? req.body.kewarganegaraan : '';
            const email = typeof req.body.email === 'string' ? req.body.email : '';
            const kataSandi = typeof req.body.kata_sandi === 'string' ? req.body.kata_sandi : '';
            const konfirmasiKataSandi = typeof req.body.konfirmasi_kata_sandi === 'string'
                ? req.body.konfirmasi_kata_sandi
                : '';
            const persetujuan = req.body.persetujuan === 'on' ||
                req.body.persetujuan === 'true' ||
                req.body.persetujuan === true;
            const hasil = await kontrolAkun.registrasi({
                nama,
                no_paspor: noPaspor,
                tgl_lahir: tglLahir,
                kewarganegaraan,
                email,
                kata_sandi: kataSandi,
                konfirmasi_kata_sandi: konfirmasiKataSandi,
                persetujuan
            }, lang);
            if (!hasil.sukses) {
                res.status(400).render('auth/registrasi', {
                    judul: (0, translations_1.translate)(lang, 'title.register'),
                    pesan: hasil.pesan,
                    sukses: false,
                    daftarNegara: DAFTAR_NEGARA,
                    nilaiForm: {
                        nama,
                        no_paspor: noPaspor,
                        tgl_lahir: tglLahir,
                        kewarganegaraan,
                        email,
                        persetujuan
                    }
                });
                return;
            }
            // Simpan ID tertunda di sesi agar kotak pesan dapat menampilkan tautan aktivasi sebelum login.
            req.session.pendingActivationUserId = hasil.idPengguna;
            req.session.save((error) => {
                if (error) {
                    res.status(500).send((0, translations_1.translate)(lang, 'err.sessionError'));
                    return;
                }
                res.redirect('/simulasi-kotak-pesan');
            });
        }
        catch (error) {
            console.error('Kesalahan registrasi:', error);
            res.status(500).send((0, translations_1.translate)(lang, 'err.serverError'));
        }
    });
    router.get('/login', (_req, res) => {
        const lang = res.locals.lang ?? 'id';
        res.render('auth/login', {
            judul: (0, translations_1.translate)(lang, 'title.login'),
            pesan: null,
            sukses: false,
            emailTerakhir: ''
        });
    });
    router.post('/login', async (req, res) => {
        const lang = res.locals.lang ?? 'id';
        try {
            const { email, kata_sandi } = req.body;
            if (typeof email !== 'string' ||
                typeof kata_sandi !== 'string' ||
                !email.trim() ||
                !kata_sandi) {
                res.status(400).render('auth/login', {
                    judul: (0, translations_1.translate)(lang, 'title.login'),
                    pesan: (0, translations_1.translate)(lang, 'err.loginRequiredFields'),
                    sukses: false,
                    emailTerakhir: typeof email === 'string' ? email : ''
                });
                return;
            }
            const hasil = await kontrolAkun.login(email, kata_sandi, lang);
            if (!hasil.sukses) {
                res.status(401).render('auth/login', {
                    judul: (0, translations_1.translate)(lang, 'title.login'),
                    pesan: hasil.pesan,
                    sukses: false,
                    emailTerakhir: email
                });
                return;
            }
            const preservedLang = (0, translations_1.normalizeLanguage)(req.session.lang ?? (0, authMiddleware_1.readCookieValue)(req.headers.cookie, authMiddleware_1.LANG_COOKIE_NAME) ?? lang);
            req.session.regenerate((regenErr) => {
                if (regenErr) {
                    res.status(500).send((0, translations_1.translate)(lang, 'err.sessionError'));
                    return;
                }
                req.session.userId = hasil.pengguna.id_pengguna;
                req.session.userName = hasil.pengguna.nama;
                req.session.userEmail = hasil.pengguna.email;
                req.session.userRole = hasil.pengguna.peran;
                req.session.lang = preservedLang;
                delete req.session.pendingActivationUserId;
                req.session.save((saveErr) => {
                    if (saveErr) {
                        res.status(500).send((0, translations_1.translate)(lang, 'err.sessionError'));
                        return;
                    }
                    const tujuan = hasil.pengguna.peran === 'ADMIN'
                        ? '/admin'
                        : hasil.pengguna.peran === 'PETUGAS'
                            ? '/petugas'
                            : '/pemohon';
                    res.redirect(tujuan);
                });
            });
        }
        catch (error) {
            console.error('Kesalahan login:', error);
            res.status(500).send((0, translations_1.translate)(lang, 'err.serverError'));
        }
    });
    router.post('/logout', (req, res) => {
        const lang = res.locals.lang ?? 'id';
        req.session.destroy((error) => {
            if (error) {
                res.status(500).send((0, translations_1.translate)(lang, 'err.sessionError'));
                return;
            }
            res.clearCookie('connect.sid');
            res.redirect('/login');
        });
    });
    router.get('/aktivasi/:token', (req, res) => {
        const lang = res.locals.lang ?? 'id';
        if (req.method === 'HEAD') {
            res.status(200).end();
            return;
        }
        const token = req.params.token;
        if (typeof token !== 'string') {
            res.status(400).render('auth/aktivasi', {
                judul: (0, translations_1.translate)(lang, 'title.activation'),
                sukses: false,
                sudahDigunakan: false,
                pesan: (0, translations_1.translate)(lang, 'err.invalidToken')
            });
            return;
        }
        const hasil = kontrolAkun.aktifkan(token, lang);
        res.status(hasil.sukses ? 200 : 400).render('auth/aktivasi', {
            judul: (0, translations_1.translate)(lang, 'title.activation'),
            sukses: hasil.sukses,
            sudahDigunakan: !hasil.sukses && Boolean(hasil.sudahDigunakan),
            pesan: hasil.pesan
        });
    });
    router.get('/simulasi-kotak-pesan', (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const targetUserId = req.session.userId ?? req.session.pendingActivationUserId ?? null;
        const daftarNotifikasi = targetUserId && kontrolNotifikasi
            ? kontrolNotifikasi.daftarUntukPengguna(targetUserId)
            : [];
        const akunSudahAktif = targetUserId && kontrolNotifikasi
            ? kontrolNotifikasi.apakahPemohonAktif(targetUserId)
            : false;
        res.render('status/notifikasi', {
            judul: (0, translations_1.translate)(lang, 'title.inbox'),
            modeSimulasi: true,
            akunSudahAktif,
            daftarNotifikasi
        });
    });
    router.get('/notifikasi', (0, authMiddleware_1.wajibRole)('PEMOHON'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const daftarNotifikasi = kontrolNotifikasi
            ? kontrolNotifikasi.daftarUntukPengguna(req.session.userId)
            : [];
        const akunSudahAktif = kontrolNotifikasi
            ? kontrolNotifikasi.apakahPemohonAktif(req.session.userId)
            : false;
        res.render('status/notifikasi', {
            judul: (0, translations_1.translate)(lang, 'title.notif'),
            modeSimulasi: false,
            akunSudahAktif,
            daftarNotifikasi
        });
    });
    router.post('/notifikasi/:id/dibaca', (0, authMiddleware_1.wajibRole)('PEMOHON'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const idNotifikasi = Number(req.params.id);
        if (!Number.isInteger(idNotifikasi) || idNotifikasi <= 0 || !kontrolNotifikasi) {
            res.status(400).send((0, translations_1.translate)(lang, 'err.invalidNotifId'));
            return;
        }
        const berhasil = kontrolNotifikasi.tandaiDibaca(idNotifikasi, req.session.userId);
        if (!berhasil) {
            res.status(403).render('errors/403', {
                judul: (0, translations_1.translate)(lang, 'title.403'),
                pesan: (0, translations_1.translate)(lang, 'err.forbiddenNotif')
            });
            return;
        }
        res.redirect('/notifikasi');
    });
    return router;
}
