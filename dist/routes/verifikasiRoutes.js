"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buatVerifikasiRoutes = buatVerifikasiRoutes;
const express_1 = require("express");
const translations_1 = require("../i18n/translations");
const authMiddleware_1 = require("../middlewares/authMiddleware");
function parsePositiveId(raw) {
    if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
        return null;
    }
    const num = Number(raw);
    return Number.isSafeInteger(num) && num > 0 ? num : null;
}
function redirectWithFlash(req, res, targetUrl, pesan, sukses) {
    req.session.flash = { pesan, sukses };
    req.session.save(() => {
        res.redirect(targetUrl);
    });
}
function buatVerifikasiRoutes(kontrolVerifikasi, kontrolVisa) {
    const router = (0, express_1.Router)();
    router.get('/petugas/antrean', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const q = typeof req.query.q === 'string' ? req.query.q : '';
        const status = typeof req.query.status === 'string' ? req.query.status : 'SEMUA';
        const kodeJenis = typeof req.query.kode_jenis === 'string' ? req.query.kode_jenis : 'SEMUA';
        const semuaNonDraf = kontrolVerifikasi.daftarAntrean({});
        const ringkasan = {
            menungguVerifikasi: semuaNonDraf.filter((a) => a.status === 'Menunggu Verifikasi').length,
            perluPerbaikan: semuaNonDraf.filter((a) => a.status === 'Perlu Perbaikan').length,
            disetujui: semuaNonDraf.filter((a) => a.status === 'Disetujui').length,
            ditolak: semuaNonDraf.filter((a) => a.status === 'Ditolak').length
        };
        const allFiltered = kontrolVerifikasi.daftarAntrean({ q, status, kodeJenis });
        const rawPage = typeof req.query.page === 'string' ? Number(req.query.page) : 1;
        const pageSize = 50;
        const totalFiltered = allFiltered.length;
        const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
        const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.min(totalPages, Math.trunc(rawPage)) : 1;
        const offset = (page - 1) * pageSize;
        const daftarAntrean = allFiltered.slice(offset, offset + pageSize);
        const daftarJenisVisa = kontrolVisa.daftarJenisVisa();
        res.render('petugas/antrean', {
            judul: (0, translations_1.translate)(lang, 'title.queue'),
            ringkasan,
            daftarAntrean,
            daftarJenisVisa,
            pagination: { page, totalPages, total: totalFiltered, pageSize },
            filter: { q, status, kodeJenis }
        });
    });
    router.get('/petugas/permohonan/:id', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const idPermohonan = parsePositiveId(req.params.id);
        if (!idPermohonan) {
            res.status(404).render('errors/404', {
                judul: (0, translations_1.translate)(lang, 'title.404'),
                pesan: (0, translations_1.translate)(lang, 'err.notFoundApp')
            });
            return;
        }
        const detail = kontrolVerifikasi.ambilDetail(idPermohonan, lang);
        if (!detail) {
            res.status(404).render('errors/404', {
                judul: (0, translations_1.translate)(lang, 'title.404'),
                pesan: (0, translations_1.translate)(lang, 'err.notFoundApp')
            });
            return;
        }
        res.render('petugas/detail', {
            judul: (0, translations_1.translate)(lang, 'title.review', { number: detail.permohonan.nomorPermohonan }),
            detail
        });
    });
    router.post('/petugas/permohonan/:id/berkas/:idBerkas', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const ajax = (0, authMiddleware_1.isAjaxRequest)(req);
        const idPermohonan = parsePositiveId(req.params.id);
        const idBerkas = parsePositiveId(req.params.idBerkas);
        if (!idPermohonan || !idBerkas) {
            if (ajax) {
                res.status(404).json({ sukses: false, pesan: (0, translations_1.translate)(lang, 'err.notFoundApp') });
                return;
            }
            res.status(404).render('errors/404', {
                judul: (0, translations_1.translate)(lang, 'title.404'),
                pesan: (0, translations_1.translate)(lang, 'err.notFoundApp')
            });
            return;
        }
        const statusBerkas = req.body?.status_berkas;
        if (statusBerkas !== 'Sesuai' && statusBerkas !== 'Tidak Sesuai') {
            const msg = (0, translations_1.translate)(lang, 'err.invalidDocCheckStatus');
            if (ajax) {
                res.status(400).json({ sukses: false, pesan: msg });
                return;
            }
            redirectWithFlash(req, res, `/petugas/permohonan/${idPermohonan}`, msg, false);
            return;
        }
        const hasil = kontrolVerifikasi.periksaBerkas(idPermohonan, idBerkas, statusBerkas, lang);
        const statusLabel = (0, translations_1.translateStatus)(lang, statusBerkas);
        const pesan = hasil.sukses
            ? (0, translations_1.translate)(lang, 'msg.docStatusUpdated', { status: statusLabel })
            : hasil.pesan;
        if (ajax) {
            if (!hasil.sukses) {
                res.status(hasil.statusCode ?? 400).json({ sukses: false, pesan });
                return;
            }
            res.status(200).json({
                sukses: true,
                idBerkas,
                statusBerkas,
                statusLabel,
                pesan
            });
            return;
        }
        redirectWithFlash(req, res, `/petugas/permohonan/${idPermohonan}`, pesan, hasil.sukses);
    });
    router.post('/petugas/permohonan/:id/keputusan', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const ajax = (0, authMiddleware_1.isAjaxRequest)(req);
        const idPermohonan = parsePositiveId(req.params.id);
        if (!idPermohonan) {
            if (ajax) {
                res.status(404).json({ sukses: false, pesan: (0, translations_1.translate)(lang, 'err.notFoundApp') });
                return;
            }
            res.status(404).render('errors/404', {
                judul: (0, translations_1.translate)(lang, 'title.404'),
                pesan: (0, translations_1.translate)(lang, 'err.notFoundApp')
            });
            return;
        }
        const rawHasil = req.body?.hasil;
        if (rawHasil !== 'Disetujui' &&
            rawHasil !== 'Perlu Perbaikan' &&
            rawHasil !== 'Ditolak') {
            const msg = (0, translations_1.translate)(lang, 'err.invalidDecisionChoice');
            if (ajax) {
                res.status(400).json({ sukses: false, pesan: msg });
                return;
            }
            redirectWithFlash(req, res, `/petugas/permohonan/${idPermohonan}`, msg, false);
            return;
        }
        const catatan = typeof req.body?.catatan === 'string' ? req.body.catatan : '';
        const keputusan = kontrolVerifikasi.ambilKeputusan(idPermohonan, req.session.userId, rawHasil, catatan, lang);
        if (!keputusan.sukses) {
            if (ajax) {
                res.status(keputusan.statusCode ?? 400).json({
                    sukses: false,
                    pesan: keputusan.pesan
                });
                return;
            }
            redirectWithFlash(req, res, `/petugas/permohonan/${idPermohonan}`, keputusan.pesan, false);
            return;
        }
        const pesanSukses = keputusan.hasil === 'Disetujui' && keputusan.nomorVisa
            ? (0, translations_1.translate)(lang, 'msg.decisionApproved', { visa: keputusan.nomorVisa })
            : (0, translations_1.translate)(lang, 'msg.decisionSaved', {
                result: (0, translations_1.translateStatus)(lang, keputusan.hasil)
            });
        if (ajax) {
            const updatedDetail = kontrolVerifikasi.ambilDetail(idPermohonan, lang);
            res.status(200).json({
                sukses: true,
                hasil: keputusan.hasil,
                status: updatedDetail?.permohonan.status ?? keputusan.hasil,
                statusLabel: (0, translations_1.translateStatus)(lang, updatedDetail?.permohonan.status ?? keputusan.hasil),
                nomorVisa: keputusan.nomorVisa ?? null,
                pdfUrl: keputusan.hasil === 'Disetujui' ? `/evisa/${idPermohonan}/pdf` : null,
                pesan: pesanSukses,
                riwayatVerifikasi: (updatedDetail?.riwayatVerifikasi ?? []).map((v) => ({
                    ...v,
                    hasilLabel: (0, translations_1.translateStatus)(lang, v.hasil)
                }))
            });
            return;
        }
        redirectWithFlash(req, res, `/petugas/permohonan/${idPermohonan}`, pesanSukses, true);
    });
    return router;
}
