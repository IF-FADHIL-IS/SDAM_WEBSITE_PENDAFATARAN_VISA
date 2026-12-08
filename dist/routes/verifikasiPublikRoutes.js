"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buatVerifikasiPublikRoutes = buatVerifikasiPublikRoutes;
const express_1 = require("express");
const translations_1 = require("../i18n/translations");
function buatVerifikasiPublikRoutes(kontrolEVisa) {
    const router = (0, express_1.Router)();
    router.get('/verifikasi-evisa', (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const kodeInput = typeof req.query.kode === 'string' ? req.query.kode.trim() : '';
        const hasil = kodeInput ? kontrolEVisa.verifikasiPublik(kodeInput, lang) : null;
        res.render('status/verifikasi-evisa', {
            judul: (0, translations_1.translate)(lang, 'title.verify'),
            kodeInput,
            hasil
        });
    });
    router.get('/verifikasi-evisa/:kode', (req, res) => {
        const lang = res.locals.lang ?? 'id';
        const kodeInput = typeof req.params.kode === 'string' ? req.params.kode.trim() : '';
        const hasil = kontrolEVisa.verifikasiPublik(kodeInput, lang);
        res.render('status/verifikasi-evisa', {
            judul: (0, translations_1.translate)(lang, 'title.verify'),
            kodeInput,
            hasil
        });
    });
    return router;
}
