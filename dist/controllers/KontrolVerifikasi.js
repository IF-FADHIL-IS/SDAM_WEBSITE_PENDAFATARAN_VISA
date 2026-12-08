"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KontrolVerifikasi = void 0;
const BerkasEntity_1 = require("../entities/BerkasEntity");
const JenisVisaEntity_1 = require("../entities/JenisVisaEntity");
const PermohonanEntity_1 = require("../entities/PermohonanEntity");
const VerifikasiEntity_1 = require("../entities/VerifikasiEntity");
const VisaEntity_1 = require("../entities/VisaEntity");
const FileStorageService_1 = require("../services/FileStorageService");
const translations_1 = require("../i18n/translations");
const KontrolNotifikasi_1 = require("./KontrolNotifikasi");
const KontrolPermohonan_1 = require("./KontrolPermohonan");
class KontrolVerifikasi {
    db;
    permohonanEntity;
    berkasEntity;
    jenisVisaEntity;
    verifikasiEntity;
    visaEntity;
    kontrolNotifikasi;
    kontrolPermohonan;
    constructor(db, storage = new FileStorageService_1.FileStorageService()) {
        this.db = db;
        this.permohonanEntity = new PermohonanEntity_1.PermohonanEntity(db);
        this.berkasEntity = new BerkasEntity_1.BerkasEntity(db);
        this.jenisVisaEntity = new JenisVisaEntity_1.JenisVisaEntity(db);
        this.verifikasiEntity = new VerifikasiEntity_1.VerifikasiEntity(db);
        this.visaEntity = new VisaEntity_1.VisaEntity(db);
        this.kontrolNotifikasi = new KontrolNotifikasi_1.KontrolNotifikasi(db);
        this.kontrolPermohonan = new KontrolPermohonan_1.KontrolPermohonan(db, storage);
    }
    daftarAntrean(filter = {}) {
        return this.permohonanEntity.cariAntreanPetugas(filter);
    }
    ambilDetail(idPermohonan, lang = 'id') {
        return this.kontrolPermohonan.ambilDetailLengkap(idPermohonan, lang);
    }
    periksaBerkas(idPermohonan, idBerkas, statusBerkas, lang = 'id') {
        const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
        if (!permohonan) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'err.notFoundApp'), statusCode: 404 };
        }
        if (permohonan.status !== 'Menunggu Verifikasi') {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.verifyWrongStatus'),
                statusCode: 400
            };
        }
        const updated = this.berkasEntity.perbaruiStatus(idBerkas, idPermohonan, statusBerkas);
        if (!updated) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.docMissingOnApp'), statusCode: 404 };
        }
        return { sukses: true };
    }
    ambilKeputusan(idPermohonan, idPetugas, hasil, catatanRaw, lang = 'id') {
        const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
        if (!permohonan) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'err.notFoundApp'), statusCode: 404 };
        }
        if (permohonan.status !== 'Menunggu Verifikasi') {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.decisionWrongStatus', {
                    status: (0, translations_1.translateStatus)(lang, permohonan.status)
                }),
                statusCode: 400
            };
        }
        const catatan = catatanRaw.trim();
        if ((hasil === 'Ditolak' || hasil === 'Perlu Perbaikan') && catatan.length < 5) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.decisionNoteRequired', {
                    result: (0, translations_1.translateStatus)(lang, hasil)
                }),
                statusCode: 400
            };
        }
        if (hasil === 'Disetujui') {
            const syaratWajib = this.jenisVisaEntity
                .daftarPersyaratan(permohonan.idJenis)
                .filter((s) => s.wajib);
            const berkasList = this.berkasEntity.daftarUntukPermohonan(idPermohonan);
            const bySyarat = new Map(berkasList.map((b) => [b.idSyarat, b]));
            for (const s of syaratWajib) {
                const docName = (0, translations_1.translateDocName)(lang, s.kodeDokumen, s.namaDokumen);
                const doc = bySyarat.get(s.idSyarat);
                if (!doc) {
                    return {
                        sukses: false,
                        pesan: (0, translations_1.translate)(lang, 'val.mandatoryDocMissing', { name: docName }),
                        statusCode: 400
                    };
                }
                if (doc.statusBerkas === 'Tidak Sesuai') {
                    return {
                        sukses: false,
                        pesan: (0, translations_1.translate)(lang, 'val.mandatoryDocInvalid', { name: docName }),
                        statusCode: 400
                    };
                }
            }
        }
        let nomorVisa;
        this.db.exec('BEGIN IMMEDIATE;');
        try {
            this.verifikasiEntity.catat(idPermohonan, idPetugas, hasil, catatan || null);
            this.permohonanEntity.ubahStatus(idPermohonan, hasil);
            if (hasil === 'Disetujui') {
                const visaType = this.jenisVisaEntity.cariBerdasarkanId(permohonan.idJenis);
                const masaBerlakuHari = visaType?.masaBerlaku ?? 60;
                const visa = this.visaEntity.terbitkanAtauAmbil(idPermohonan, permohonan.idJenis, masaBerlakuHari);
                nomorVisa = visa.nomorVisa;
                this.kontrolNotifikasi.kirim(permohonan.idPemohon, (0, translations_1.translate)(lang, 'notif.approvedSubj', { number: permohonan.nomorPermohonan }), (0, translations_1.translate)(lang, 'notif.approvedBody', {
                    visa: (0, translations_1.translateVisaName)(lang, permohonan.kodeJenis, permohonan.namaJenis),
                    number: permohonan.nomorPermohonan,
                    evisa: visa.nomorVisa
                }), `/evisa/${idPermohonan}`, 'dashboard', idPermohonan);
            }
            else if (hasil === 'Perlu Perbaikan') {
                this.kontrolNotifikasi.kirim(permohonan.idPemohon, (0, translations_1.translate)(lang, 'notif.revisionSubj', { number: permohonan.nomorPermohonan }), (0, translations_1.translate)(lang, 'notif.revisionBody', {
                    number: permohonan.nomorPermohonan,
                    note: catatan
                }), `/pengajuan/${idPermohonan}/berkas`, 'dashboard', idPermohonan);
            }
            else {
                this.kontrolNotifikasi.kirim(permohonan.idPemohon, (0, translations_1.translate)(lang, 'notif.rejectedSubj', { number: permohonan.nomorPermohonan }), (0, translations_1.translate)(lang, 'notif.rejectedBody', {
                    number: permohonan.nomorPermohonan,
                    note: catatan
                }), `/pengajuan/${idPermohonan}`, 'dashboard', idPermohonan);
            }
            this.db.exec('COMMIT;');
        }
        catch (error) {
            this.db.exec('ROLLBACK;');
            throw error;
        }
        return { sukses: true, hasil, nomorVisa };
    }
}
exports.KontrolVerifikasi = KontrolVerifikasi;
