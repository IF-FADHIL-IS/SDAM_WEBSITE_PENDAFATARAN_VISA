"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const express_session_1 = __importDefault(require("express-session"));
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const env_1 = require("./config/env");
const connection_1 = require("./db/connection");
const KontrolAkun_1 = require("./controllers/KontrolAkun");
const KontrolAdmin_1 = require("./controllers/KontrolAdmin");
const KontrolManajemenAkun_1 = require("./controllers/KontrolManajemenAkun");
const KontrolEVisa_1 = require("./controllers/KontrolEVisa");
const KontrolNotifikasi_1 = require("./controllers/KontrolNotifikasi");
const KontrolPembayaran_1 = require("./controllers/KontrolPembayaran");
const KontrolPermohonan_1 = require("./controllers/KontrolPermohonan");
const KontrolVerifikasi_1 = require("./controllers/KontrolVerifikasi");
const KontrolVisa_1 = require("./controllers/KontrolVisa");
const PenggunaEntity_1 = require("./entities/PenggunaEntity");
const adminRoutes_1 = require("./routes/adminRoutes");
const akunRoutes_1 = require("./routes/akunRoutes");
const manajemenAkunRoutes_1 = require("./routes/manajemenAkunRoutes");
const pengajuanRoutes_1 = require("./routes/pengajuanRoutes");
const verifikasiPublikRoutes_1 = require("./routes/verifikasiPublikRoutes");
const verifikasiRoutes_1 = require("./routes/verifikasiRoutes");
const authMiddleware_1 = require("./middlewares/authMiddleware");
const translations_1 = require("./i18n/translations");
const FileStorageService_1 = require("./services/FileStorageService");
function resolveAssetDir(subDir) {
    const localDir = node_path_1.default.join(__dirname, subDir);
    if (node_fs_1.default.existsSync(localDir)) {
        return localDir;
    }
    return node_path_1.default.resolve(__dirname, '..', 'src', subDir);
}
function createApp(db = (0, connection_1.getDb)(), options = {}) {
    const storage = new FileStorageService_1.FileStorageService(options.uploadsDir ?? env_1.envConfig.uploadsDir);
    const penggunaEntity = new PenggunaEntity_1.PenggunaEntity(db);
    const kontrolAkun = new KontrolAkun_1.KontrolAkun(db);
    const kontrolNotifikasi = new KontrolNotifikasi_1.KontrolNotifikasi(db);
    const kontrolVisa = new KontrolVisa_1.KontrolVisa(db);
    const kontrolPermohonan = new KontrolPermohonan_1.KontrolPermohonan(db, storage);
    const kontrolPembayaran = new KontrolPembayaran_1.KontrolPembayaran(db);
    const kontrolVerifikasi = new KontrolVerifikasi_1.KontrolVerifikasi(db, storage);
    const kontrolEVisa = new KontrolEVisa_1.KontrolEVisa(db);
    const kontrolAdmin = new KontrolAdmin_1.KontrolAdmin(db, storage);
    const kontrolManajemenAkun = new KontrolManajemenAkun_1.KontrolManajemenAkun(db);
    const app = (0, express_1.default)();
    app.set('view engine', 'ejs');
    app.set('views', resolveAssetDir('views'));
    app.use(express_1.default.urlencoded({ extended: true }));
    app.use(express_1.default.json());
    app.use((0, express_session_1.default)({
        secret: env_1.envConfig.sessionSecret,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: 'lax',
            secure: false,
            maxAge: 1000 * 60 * 60 * 2
        }
    }));
    app.use(authMiddleware_1.pasangUserLocals);
    app.use(express_1.default.static(resolveAssetDir('public')));
    app.use((0, authMiddleware_1.cekAkunAktif)(db));
    app.use((0, akunRoutes_1.buatAkunRoutes)(kontrolAkun, kontrolNotifikasi));
    app.use((0, pengajuanRoutes_1.buatPengajuanRoutes)(kontrolVisa, kontrolPermohonan, kontrolPembayaran, kontrolEVisa, penggunaEntity));
    app.use((0, verifikasiRoutes_1.buatVerifikasiRoutes)(kontrolVerifikasi, kontrolVisa));
    app.use((0, adminRoutes_1.buatAdminRoutes)(kontrolAdmin, kontrolVisa));
    app.use((0, manajemenAkunRoutes_1.buatManajemenAkunRoutes)(kontrolManajemenAkun));
    app.use((0, verifikasiPublikRoutes_1.buatVerifikasiPublikRoutes)(kontrolEVisa));
    app.get('/', (_req, res) => {
        res.redirect('/login');
    });
    app.get('/health', (_req, res) => {
        res.json({
            sukses: true,
            pesan: 'Layanan Portal Visa berjalan normal.',
            database: db.prepare('SELECT 1 AS status').get()
        });
    });
    app.get('/dashboard', authMiddleware_1.wajibLogin, (req, res) => {
        const tujuan = req.session.userRole === 'ADMIN'
            ? '/admin'
            : req.session.userRole === 'PETUGAS'
                ? '/petugas'
                : '/pemohon';
        res.redirect(tujuan);
    });
    app.get('/petugas', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const semua = kontrolVerifikasi.daftarAntrean({});
        const ringkasanPetugas = {
            menungguVerifikasi: semua.filter((a) => a.status === 'Menunggu Verifikasi').length,
            perluPerbaikan: semua.filter((a) => a.status === 'Perlu Perbaikan').length,
            disetujui: semua.filter((a) => a.status === 'Disetujui').length,
            ditolak: semua.filter((a) => a.status === 'Ditolak').length
        };
        const antreanTerbaru = semua
            .filter((a) => a.status === 'Menunggu Verifikasi')
            .slice(0, 5);
        res.render('dashboard', {
            judul: (0, translations_1.translate)(lang, 'title.dashPetugas'),
            peranLabel: (0, translations_1.translate)(lang, 'role.PETUGAS'),
            namaPengguna: req.session.userName ?? 'Petugas',
            ringkasanPetugas,
            antreanTerbaru
        });
    });
    app.get('/pemohon', (0, authMiddleware_1.wajibRole)('PEMOHON'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const daftar = kontrolPermohonan.daftarUntukPemohon(req.session.userId);
        const notifs = kontrolNotifikasi.daftarUntukPengguna(req.session.userId);
        const ringkasan = {
            total: daftar.length,
            perluTindakan: daftar.filter((a) => a.status === 'Draf' ||
                a.status === 'Menunggu Pembayaran' ||
                a.status === 'Perlu Perbaikan').length,
            verifikasi: daftar.filter((a) => a.status === 'Menunggu Verifikasi').length,
            disetujui: daftar.filter((a) => a.status === 'Disetujui').length
        };
        res.render('dashboard', {
            judul: (0, translations_1.translate)(lang, 'title.dashPemohon'),
            peranLabel: (0, translations_1.translate)(lang, 'role.PEMOHON'),
            namaPengguna: req.session.userName ?? 'Pemohon',
            ringkasan,
            daftarTerbaru: daftar.slice(0, 5),
            notifBelumDibaca: notifs.filter((n) => !n.sudahDibaca).length
        });
    });
    app.use((_req, res) => {
        const lang = res.locals.lang ?? 'id';
        res.status(404).render('errors/404', {
            judul: (0, translations_1.translate)(lang, 'title.404'),
            pesan: (0, translations_1.translate)(lang, 'err.notFoundPage')
        });
    });
    return app;
}
