"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KontrolEVisa = void 0;
const VisaEntity_1 = require("../entities/VisaEntity");
const translations_1 = require("../i18n/translations");
const PdfService_1 = require("../services/PdfService");
const QrCodeService_1 = require("../services/QrCodeService");
class KontrolEVisa {
    visaEntity;
    constructor(db) {
        this.visaEntity = new VisaEntity_1.VisaEntity(db);
    }
    ambilUntukPemohon(idPermohonan, idPemohon, lang = 'id') {
        const visa = this.visaEntity.cariBerdasarkanPermohonan(idPermohonan);
        if (!visa) {
            return { status: 'NOT_FOUND' };
        }
        if (visa.idPemohon !== idPemohon) {
            return { status: 'FORBIDDEN' };
        }
        const urlVerifikasi = `/verifikasi-evisa/${visa.kodeQr}`;
        const qrSvg = (0, QrCodeService_1.renderQrSvg)(urlVerifikasi, {
            size: 180,
            label: (0, translations_1.translate)(lang, 'evisa.qrAriaLabel', { visa: visa.nomorVisa })
        });
        return {
            status: 'OK',
            data: { visa, qrSvg, urlVerifikasi }
        };
    }
    unduhPdf(idPermohonan, userId, userRole, lang = 'id') {
        const visa = this.visaEntity.cariBerdasarkanPermohonan(idPermohonan);
        if (!visa) {
            return { status: 'NOT_FOUND' };
        }
        if (userRole === 'PEMOHON' && visa.idPemohon !== userId) {
            return { status: 'FORBIDDEN' };
        }
        this.visaEntity.catatUnduhan(visa.idVisa);
        const urlVerifikasi = `/verifikasi-evisa/${visa.kodeQr}`;
        const pdfBuffer = (0, PdfService_1.generateEVisaPdf)({
            nomorVisa: visa.nomorVisa,
            nomorPermohonan: visa.nomorPermohonan,
            namaJenisVisa: (0, translations_1.translateVisaName)(lang, visa.kodeJenis, visa.namaJenis),
            kodeJenisVisa: visa.kodeJenis,
            namaSesuaiPaspor: visa.namaSesuaiPaspor,
            noPaspor: visa.noPaspor,
            kewarganegaraan: visa.kewarganegaraan,
            tglLahir: visa.tglLahir,
            tglKedatangan: visa.tglKedatangan,
            tujuan: visa.tujuan,
            tglTerbit: visa.tglTerbit.slice(0, 10),
            masaBerlakuHingga: visa.masaBerlaku.slice(0, 10),
            kodeQr: visa.kodeQr,
            urlVerifikasi
        });
        return {
            status: 'OK',
            pdfBuffer,
            filename: `${visa.nomorVisa}-SIMULASI.pdf`
        };
    }
    verifikasiPublik(kodeAtauNomor, lang = 'id') {
        const query = kodeAtauNomor.trim();
        if (!query) {
            return { valid: false, kodeDicari: '' };
        }
        const visa = this.visaEntity.cariUntukVerifikasiPublik(query);
        if (!visa || visa.statusPermohonan !== 'Disetujui') {
            return { valid: false, kodeDicari: query };
        }
        const urlVerifikasi = `/verifikasi-evisa/${visa.kodeQr}`;
        const qrSvg = (0, QrCodeService_1.renderQrSvg)(urlVerifikasi, {
            size: 160,
            label: (0, translations_1.translate)(lang, 'evisa.qrAriaLabel', { visa: visa.nomorVisa })
        });
        return {
            valid: true,
            data: visa,
            qrSvg,
            urlVerifikasi
        };
    }
}
exports.KontrolEVisa = KontrolEVisa;
