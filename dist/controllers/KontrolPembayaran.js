"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KontrolPembayaran = exports.METODE_PEMBAYARAN_SIMULASI = void 0;
const PembayaranEntity_1 = require("../entities/PembayaranEntity");
const PermohonanEntity_1 = require("../entities/PermohonanEntity");
const translations_1 = require("../i18n/translations");
const QrCodeService_1 = require("../services/QrCodeService");
const KontrolNotifikasi_1 = require("./KontrolNotifikasi");
exports.METODE_PEMBAYARAN_SIMULASI = [
    'Virtual Account Simulasi',
    'QRIS Simulasi',
    'Transfer Bank Simulasi'
];
class KontrolPembayaran {
    db;
    permohonanEntity;
    pembayaranEntity;
    kontrolNotifikasi;
    constructor(db) {
        this.db = db;
        this.permohonanEntity = new PermohonanEntity_1.PermohonanEntity(db);
        this.pembayaranEntity = new PembayaranEntity_1.PembayaranEntity(db);
        this.kontrolNotifikasi = new KontrolNotifikasi_1.KontrolNotifikasi(db);
    }
    ambilHalamanPembayaran(idPermohonan, idPemohon) {
        const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
        if (!permohonan) {
            return { status: 'NOT_FOUND' };
        }
        if (permohonan.idPemohon !== idPemohon) {
            return { status: 'FORBIDDEN' };
        }
        const pembayaran = this.pembayaranEntity.cariBerdasarkanPermohonan(idPermohonan) ?? null;
        const internalRef = pembayaran?.nomorBukti ?? `INV-${permohonan.nomorPermohonan}`;
        const paddedId = String(permohonan.idPermohonan).padStart(6, '0');
        const vaNumber = `880800${String(permohonan.idPermohonan).padStart(8, '0')}`;
        const tfAccountNumber = `0099-01-${paddedId}-50`;
        const qrPayload = `SDAM-VISA|REF:${internalRef}|APP:${permohonan.nomorPermohonan}|AMT:${permohonan.biaya}`;
        const qrSvg = (0, QrCodeService_1.renderQrSvg)(qrPayload, {
            size: 168,
            label: `QR Pembayaran ${internalRef}`
        });
        const baseTime = new Date(permohonan.updatedAt || permohonan.tglPengajuan);
        const deadlineTime = new Date((Number.isNaN(baseTime.getTime()) ? Date.now() : baseTime.getTime()) + 24 * 60 * 60 * 1000);
        return {
            status: 'OK',
            permohonan,
            pembayaran,
            metodeTersedia: exports.METODE_PEMBAYARAN_SIMULASI,
            channelDetails: {
                internalRef,
                vaNumber,
                vaBankName: 'Bank Nusantara Virtual',
                tfBankName: 'Bank Nusantara',
                tfAccountNumber,
                tfAccountHolder: 'Portal Layanan Visa Akademik',
                qrPayload,
                qrSvg,
                deadlineLabel: deadlineTime.toISOString().slice(0, 19).replace('T', ' ') + ' UTC'
            }
        };
    }
    prosesSimulasi(idPermohonan, idPemohon, metode, simulasiHasil, lang = 'id') {
        const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
        if (!permohonan) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'err.notFoundApp'), statusCode: 404 };
        }
        if (permohonan.idPemohon !== idPemohon) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.forbiddenPayApp'), statusCode: 403 };
        }
        const existing = this.pembayaranEntity.cariBerdasarkanPermohonan(idPermohonan);
        if (existing && existing.statusBayar === 'Lunas Simulasi') {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.alreadyPaidApp'),
                statusCode: 400
            };
        }
        if (permohonan.status !== 'Menunggu Pembayaran') {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.payWrongStatus', {
                    status: (0, translations_1.translateStatus)(lang, permohonan.status)
                }),
                statusCode: 400
            };
        }
        const metodeBersih = metode.trim();
        if (!exports.METODE_PEMBAYARAN_SIMULASI.includes(metodeBersih)) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.payMethodInvalid'),
                statusCode: 400
            };
        }
        const statusBayar = simulasiHasil === 'berhasil' ? 'Lunas Simulasi' : 'Gagal Simulasi';
        let pembayaran;
        this.db.exec('BEGIN IMMEDIATE;');
        try {
            pembayaran = this.pembayaranEntity.simpanAtauPerbarui(idPermohonan, permohonan.biaya, metodeBersih, statusBayar);
            if (statusBayar === 'Lunas Simulasi') {
                const methodLabel = (0, translations_1.translatePaymentMethod)(lang, metodeBersih);
                this.permohonanEntity.ubahStatus(idPermohonan, 'Menunggu Verifikasi');
                this.kontrolNotifikasi.kirim(idPemohon, (0, translations_1.translate)(lang, 'notif.payOkSubj', { number: permohonan.nomorPermohonan }), (0, translations_1.translate)(lang, 'notif.payOkBody', {
                    amount: permohonan.biaya.toLocaleString('id-ID'),
                    method: methodLabel,
                    receipt: pembayaran.nomorBukti
                }), `/pengajuan/${idPermohonan}/bukti-pembayaran`, 'dashboard', idPermohonan);
            }
            else {
                const methodLabel = (0, translations_1.translatePaymentMethod)(lang, metodeBersih);
                this.kontrolNotifikasi.kirim(idPemohon, (0, translations_1.translate)(lang, 'notif.payFailSubj', { number: permohonan.nomorPermohonan }), (0, translations_1.translate)(lang, 'notif.payFailBody', {
                    method: methodLabel,
                    receipt: pembayaran.nomorBukti
                }), `/pengajuan/${idPermohonan}/pembayaran`, 'dashboard', idPermohonan);
            }
            this.db.exec('COMMIT;');
        }
        catch (error) {
            this.db.exec('ROLLBACK;');
            throw error;
        }
        return {
            sukses: true,
            statusBayar,
            nomorBukti: pembayaran.nomorBukti,
            pembayaran
        };
    }
}
exports.KontrolPembayaran = KontrolPembayaran;
