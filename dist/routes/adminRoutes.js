"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buatAdminRoutes = buatAdminRoutes;
const express_1 = require("express");
const translations_1 = require("../i18n/translations");
const authMiddleware_1 = require("../middlewares/authMiddleware");
function parsePositiveInt(raw, fallback = 1) {
    if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
        return fallback;
    }
    const num = Number(raw);
    return Number.isSafeInteger(num) && num > 0 ? num : fallback;
}
function buatAdminRoutes(kontrolAdmin, kontrolVisa) {
    const router = (0, express_1.Router)();
    router.get('/admin', (0, authMiddleware_1.wajibRole)('ADMIN'), (_req, res) => {
        const lang = res.locals.lang ?? 'id';
        const report = kontrolAdmin.ambilRingkasan();
        const samplePemohon = kontrolAdmin.daftarPemohon({ page: 1, pageSize: 25 });
        res.render('admin/dashboard', {
            judul: (0, translations_1.translate)(lang, 'title.dashAdmin'),
            report,
            samplePemohon
        });
    });
    router.get('/admin/pemohon', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const q = typeof req.query.q === 'string' ? req.query.q : '';
        const page = parsePositiveInt(req.query.page, 1);
        const pageSize = parsePositiveInt(req.query.pageSize, 50);
        const hasil = kontrolAdmin.daftarPemohon({ q, page, pageSize });
        res.render('admin/pemohon-list', {
            judul: (0, translations_1.translate)(lang, 'title.adminApplicants'),
            hasil,
            filter: { q, pageSize: hasil.pageSize }
        });
    });
    router.get('/admin/pemohon/:id', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const idPemohon = parsePositiveInt(req.params.id, 0);
        if (!idPemohon) {
            res.status(404).render('errors/404', {
                judul: (0, translations_1.translate)(lang, 'title.404'),
                pesan: (0, translations_1.translate)(lang, 'admin.errApplicantNotFound')
            });
            return;
        }
        const detailPemohon = kontrolAdmin.ambilDetailPemohon(idPemohon, lang);
        if (!detailPemohon) {
            res.status(404).render('errors/404', {
                judul: (0, translations_1.translate)(lang, 'title.404'),
                pesan: (0, translations_1.translate)(lang, 'admin.errApplicantNotFound')
            });
            return;
        }
        res.render('admin/pemohon-detail', {
            judul: (0, translations_1.translate)(lang, 'title.adminApplicantDetail'),
            detailPemohon
        });
    });
    router.get('/admin/pengajuan', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const q = typeof req.query.q === 'string' ? req.query.q : '';
        const status = typeof req.query.status === 'string' ? req.query.status : 'SEMUA';
        const kodeJenis = typeof req.query.kode_jenis === 'string' ? req.query.kode_jenis : 'SEMUA';
        const page = parsePositiveInt(req.query.page, 1);
        const pageSize = parsePositiveInt(req.query.pageSize, 50);
        const hasil = kontrolAdmin.daftarPengajuan({ q, status, kodeJenis, page, pageSize });
        const daftarJenisVisa = kontrolVisa.daftarJenisVisa();
        res.render('admin/pengajuan-list', {
            judul: (0, translations_1.translate)(lang, 'title.adminApplications'),
            hasil,
            daftarJenisVisa,
            filter: { q, status, kodeJenis, pageSize: hasil.pageSize }
        });
    });
    router.get('/admin/pengajuan/:id', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const idPermohonan = parsePositiveInt(req.params.id, 0);
        if (!idPermohonan) {
            res.status(404).render('errors/404', {
                judul: (0, translations_1.translate)(lang, 'title.404'),
                pesan: (0, translations_1.translate)(lang, 'err.notFoundApp')
            });
            return;
        }
        const data = kontrolAdmin.ambilDetailPengajuan(idPermohonan, lang);
        if (!data) {
            res.status(404).render('errors/404', {
                judul: (0, translations_1.translate)(lang, 'title.404'),
                pesan: (0, translations_1.translate)(lang, 'err.notFoundApp')
            });
            return;
        }
        res.render('admin/pengajuan-detail', {
            judul: (0, translations_1.translate)(lang, 'title.adminApplicationDetail'),
            detail: data.detail,
            qrSvg: data.qrSvg,
            urlVerifikasi: data.urlVerifikasi
        });
    });
    router.get('/admin/laporan', (0, authMiddleware_1.wajibRole)('ADMIN'), (_req, res) => {
        const lang = res.locals.lang ?? 'id';
        const report = kontrolAdmin.ambilRingkasan();
        res.render('admin/laporan', {
            judul: (0, translations_1.translate)(lang, 'title.adminReport'),
            report
        });
    });
    router.get('/admin/laporan/csv', (0, authMiddleware_1.wajibRole)('ADMIN'), (_req, res) => {
        const lang = res.locals.lang ?? 'id';
        const csv = kontrolAdmin.eksporLaporanCsv(lang);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="rekapitulasi-sdam-visa.csv"');
        res.send(csv);
    });
    return router;
}
