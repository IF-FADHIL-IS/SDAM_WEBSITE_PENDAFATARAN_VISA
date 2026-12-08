"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KontrolPermohonan = void 0;
const BerkasEntity_1 = require("../entities/BerkasEntity");
const JenisVisaEntity_1 = require("../entities/JenisVisaEntity");
const NotifikasiEntity_1 = require("../entities/NotifikasiEntity");
const PenggunaEntity_1 = require("../entities/PenggunaEntity");
const PermohonanEntity_1 = require("../entities/PermohonanEntity");
const MultipartService_1 = require("../services/MultipartService");
const FileStorageService_1 = require("../services/FileStorageService");
const translations_1 = require("../i18n/translations");
const KontrolNotifikasi_1 = require("./KontrolNotifikasi");
function isValidIsoDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
        return false;
    }
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() + 1 === m && dt.getUTCDate() === d;
}
class KontrolPermohonan {
    db;
    storage;
    jenisVisaEntity;
    permohonanEntity;
    berkasEntity;
    penggunaEntity;
    notifikasiEntity;
    kontrolNotifikasi;
    constructor(db, storage = new FileStorageService_1.FileStorageService()) {
        this.db = db;
        this.storage = storage;
        this.jenisVisaEntity = new JenisVisaEntity_1.JenisVisaEntity(db);
        this.permohonanEntity = new PermohonanEntity_1.PermohonanEntity(db);
        this.berkasEntity = new BerkasEntity_1.BerkasEntity(db);
        this.penggunaEntity = new PenggunaEntity_1.PenggunaEntity(db);
        this.notifikasiEntity = new NotifikasiEntity_1.NotifikasiEntity(db);
        this.kontrolNotifikasi = new KontrolNotifikasi_1.KontrolNotifikasi(db);
    }
    validasiInputData(idPemohon, input, isNew, lang = 'id') {
        const pemohon = this.penggunaEntity.cariPemohonBerdasarkanId(idPemohon);
        if (!pemohon) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.applicantProfileMissing') };
        }
        const visaType = this.jenisVisaEntity.cariBerdasarkanKode(input.kodeJenis);
        if (!visaType) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.visaTypeInvalid') };
        }
        if (isNew &&
            visaType.negaraDikecualikan.some((n) => n.toLowerCase() === pemohon.kewarganegaraan.trim().toLowerCase())) {
            return {
                valid: false,
                pesan: (0, translations_1.translate)(lang, 'val.excludedCountry', {
                    country: pemohon.kewarganegaraan,
                    visa: (0, translations_1.translateVisaName)(lang, visaType.kodeJenis, visaType.namaJenis)
                })
            };
        }
        const namaSesuaiPaspor = input.namaSesuaiPaspor.trim();
        const noPaspor = input.noPaspor.trim().toUpperCase();
        const tglLahir = input.tglLahir.trim();
        const tglBerlakuPaspor = input.tglBerlakuPaspor.trim();
        const tglKedatangan = input.tglKedatangan.trim();
        const tujuan = input.tujuan.trim();
        const alamatTinggal = input.alamatTinggal.trim();
        if (!namaSesuaiPaspor ||
            !noPaspor ||
            !tglLahir ||
            !tglBerlakuPaspor ||
            !tglKedatangan ||
            !tujuan ||
            !alamatTinggal) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.appAllRequired') };
        }
        if (namaSesuaiPaspor.length > 100 || !/^[\p{L}\s.'-]+$/u.test(namaSesuaiPaspor)) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.passportNameInvalid') };
        }
        if (!/^[A-Z0-9]{6,9}$/.test(noPaspor)) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.passportFormat') };
        }
        const hariIni = new Date().toISOString().slice(0, 10);
        if (!isValidIsoDate(tglLahir) || tglLahir > hariIni) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.birthDateInvalidShort') };
        }
        if (!isValidIsoDate(tglKedatangan) || tglKedatangan < hariIni) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.arrivalBeforeToday') };
        }
        if (!isValidIsoDate(tglBerlakuPaspor) || tglBerlakuPaspor <= tglKedatangan) {
            return {
                valid: false,
                pesan: (0, translations_1.translate)(lang, 'val.passportExpiryShort')
            };
        }
        if (tujuan.length < 5 || tujuan.length > 300) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.purposeLength') };
        }
        if (alamatTinggal.length < 5 || alamatTinggal.length > 300) {
            return { valid: false, pesan: (0, translations_1.translate)(lang, 'val.addressLength') };
        }
        return {
            valid: true,
            idJenis: visaType.idJenis,
            namaJenis: visaType.namaJenis,
            normalized: {
                kodeJenis: visaType.kodeJenis,
                namaSesuaiPaspor,
                noPaspor,
                tglLahir,
                tglBerlakuPaspor,
                tglKedatangan,
                tujuan,
                alamatTinggal
            }
        };
    }
    buatDraf(idPemohon, input, lang = 'id') {
        const check = this.validasiInputData(idPemohon, input, true, lang);
        if (!check.valid) {
            return { sukses: false, pesan: check.pesan };
        }
        const created = this.permohonanEntity.buatDraf({
            idPemohon,
            idJenis: check.idJenis,
            namaSesuaiPaspor: check.normalized.namaSesuaiPaspor,
            noPaspor: check.normalized.noPaspor,
            tglLahir: check.normalized.tglLahir,
            tglBerlakuPaspor: check.normalized.tglBerlakuPaspor,
            tglKedatangan: check.normalized.tglKedatangan,
            tujuan: check.normalized.tujuan,
            alamatTinggal: check.normalized.alamatTinggal
        });
        return {
            sukses: true,
            idPermohonan: created.idPermohonan,
            nomorPermohonan: created.nomorPermohonan
        };
    }
    perbaruiDataDraf(idPermohonan, idPemohon, input, lang = 'id') {
        const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
        if (!permohonan) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'err.notFoundApp'), statusCode: 404 };
        }
        if (permohonan.idPemohon !== idPemohon) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.forbiddenEditApp'), statusCode: 403 };
        }
        if (permohonan.status !== 'Draf' && permohonan.status !== 'Perlu Perbaikan') {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.statusEditOnlyDraft'),
                statusCode: 400
            };
        }
        const check = this.validasiInputData(idPemohon, { ...input, kodeJenis: permohonan.kodeJenis }, false, lang);
        if (!check.valid) {
            return { sukses: false, pesan: check.pesan, statusCode: 400 };
        }
        this.permohonanEntity.perbaruiData(idPermohonan, idPemohon, {
            namaSesuaiPaspor: check.normalized.namaSesuaiPaspor,
            noPaspor: check.normalized.noPaspor,
            tglLahir: check.normalized.tglLahir,
            tglBerlakuPaspor: check.normalized.tglBerlakuPaspor,
            tglKedatangan: check.normalized.tglKedatangan,
            tujuan: check.normalized.tujuan,
            alamatTinggal: check.normalized.alamatTinggal
        });
        return { sukses: true };
    }
    unggahBerkas(idPermohonan, idPemohon, idSyarat, file, lang = 'id') {
        const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
        if (!permohonan) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'err.notFoundApp'), statusCode: 404 };
        }
        if (permohonan.idPemohon !== idPemohon) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.forbiddenUploadApp'), statusCode: 403 };
        }
        if (permohonan.status !== 'Draf' && permohonan.status !== 'Perlu Perbaikan') {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.statusUploadOnlyDraft'),
                statusCode: 400
            };
        }
        const syarat = this.jenisVisaEntity.cariSyaratBerdasarkanId(idSyarat);
        if (!syarat || syarat.idJenis !== permohonan.idJenis) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.reqMismatch'), statusCode: 400 };
        }
        const validation = (0, MultipartService_1.validateUploadedDocument)(file, syarat.formatDiizinkan, syarat.maksUkuranByte, lang);
        if (!validation.valid) {
            return { sukses: false, pesan: validation.reason, statusCode: 400 };
        }
        const saved = this.storage.saveFile(idPermohonan, file.originalName, file.buffer);
        try {
            const dbRes = this.berkasEntity.simpanAtauGanti({
                idPermohonan,
                idSyarat,
                jenisBerkas: syarat.kodeDokumen,
                namaFile: file.originalName,
                pathFile: saved.relativePath,
                mimeType: validation.normalizedMime,
                ukuran: file.size
            });
            if (dbRes.replacedPathFile) {
                this.storage.deleteFile(dbRes.replacedPathFile);
            }
            return {
                sukses: true,
                idBerkas: dbRes.idBerkas,
                mimeType: validation.normalizedMime,
                namaFile: file.originalName,
                ukuran: file.size
            };
        }
        catch (error) {
            this.storage.deleteFile(saved.relativePath);
            throw error;
        }
    }
    kirimPermohonan(idPermohonan, idPemohon, lang = 'id') {
        const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
        if (!permohonan) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'err.notFoundApp'), statusCode: 404 };
        }
        if (permohonan.idPemohon !== idPemohon) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.forbiddenSubmitApp'), statusCode: 403 };
        }
        if (permohonan.status !== 'Draf' && permohonan.status !== 'Perlu Perbaikan') {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.cannotResubmitStatus', {
                    status: (0, translations_1.translateStatus)(lang, permohonan.status)
                }),
                statusCode: 400
            };
        }
        const persyaratan = this.jenisVisaEntity.daftarPersyaratan(permohonan.idJenis);
        const berkasList = this.berkasEntity.daftarUntukPermohonan(idPermohonan);
        const bySyarat = new Map(berkasList.map((doc) => [doc.idSyarat, doc]));
        const kurang = [];
        for (const s of persyaratan) {
            if (s.wajib) {
                const docName = (0, translations_1.translateDocName)(lang, s.kodeDokumen, s.namaDokumen);
                const doc = bySyarat.get(s.idSyarat);
                if (!doc) {
                    kurang.push(docName);
                }
                else if (permohonan.status === 'Perlu Perbaikan' && doc.statusBerkas === 'Tidak Sesuai') {
                    kurang.push((0, translations_1.translate)(lang, 'val.reuploadNeeded', { name: docName }));
                }
            }
        }
        if (kurang.length > 0) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.incompleteDocsSubmit', { items: kurang.join(', ') }),
                statusCode: 400
            };
        }
        const statusBaru = permohonan.status === 'Draf' ? 'Menunggu Pembayaran' : 'Menunggu Verifikasi';
        this.db.exec('BEGIN IMMEDIATE;');
        try {
            this.permohonanEntity.ubahStatus(idPermohonan, statusBaru);
            if (statusBaru === 'Menunggu Pembayaran') {
                const visaLabel = (0, translations_1.translateVisaName)(lang, permohonan.kodeJenis, permohonan.namaJenis);
                this.kontrolNotifikasi.kirim(idPemohon, (0, translations_1.translate)(lang, 'notif.submitPaySubj', { number: permohonan.nomorPermohonan }), (0, translations_1.translate)(lang, 'notif.submitPayBody', {
                    visa: visaLabel,
                    number: permohonan.nomorPermohonan,
                    amount: permohonan.biaya.toLocaleString('id-ID')
                }), `/pengajuan/${idPermohonan}/pembayaran`, 'dashboard', idPermohonan);
            }
            else {
                this.kontrolNotifikasi.kirim(idPemohon, (0, translations_1.translate)(lang, 'notif.revisionSentSubj', { number: permohonan.nomorPermohonan }), (0, translations_1.translate)(lang, 'notif.revisionSentBody', { number: permohonan.nomorPermohonan }), `/pengajuan/${idPermohonan}`, 'dashboard', idPermohonan);
            }
            this.db.exec('COMMIT;');
        }
        catch (error) {
            this.db.exec('ROLLBACK;');
            throw error;
        }
        return {
            sukses: true,
            statusBaru,
            nomorPermohonan: permohonan.nomorPermohonan
        };
    }
    daftarUntukPemohon(idPemohon) {
        return this.permohonanEntity.daftarUntukPemohon(idPemohon);
    }
    ambilDetailLengkap(idPermohonan, lang = 'id') {
        const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
        if (!permohonan) {
            return null;
        }
        const syaratList = this.jenisVisaEntity.daftarPersyaratan(permohonan.idJenis);
        const berkasList = this.berkasEntity.daftarUntukPermohonan(idPermohonan);
        const docBySyarat = new Map(berkasList.map((b) => [b.idSyarat, b]));
        const checklistDokumen = syaratList.map((syarat) => ({
            syarat,
            berkas: docBySyarat.get(syarat.idSyarat) ?? null
        }));
        const semuaSyaratWajibTerunggah = checklistDokumen.every((item) => !item.syarat.wajib || item.berkas !== null);
        const rawPayment = this.db
            .prepare('SELECT * FROM payments WHERE id_permohonan = ?')
            .get(idPermohonan);
        const pembayaran = rawPayment
            ? {
                idPembayaran: rawPayment.id_pembayaran,
                nomorBukti: rawPayment.nomor_bukti,
                idPermohonan: rawPayment.id_permohonan,
                jumlah: rawPayment.jumlah,
                metode: rawPayment.metode,
                tglBayar: rawPayment.tgl_bayar,
                statusBayar: rawPayment.status_bayar
            }
            : null;
        const rawVerifications = this.db
            .prepare(`SELECT v.*, u.nama AS nama_petugas, o.nip AS nip_petugas
         FROM verifications v
         INNER JOIN officers o ON o.id_pengguna = v.id_petugas
         INNER JOIN users u ON u.id_pengguna = o.id_pengguna
         WHERE v.id_permohonan = ?
         ORDER BY v.tgl_verifikasi ASC, v.id_verifikasi ASC`)
            .all(idPermohonan);
        const riwayatVerifikasi = rawVerifications.map((v) => ({
            idVerifikasi: v.id_verifikasi,
            idPermohonan: v.id_permohonan,
            idPetugas: v.id_petugas,
            tglVerifikasi: v.tgl_verifikasi,
            hasil: v.hasil,
            catatan: v.catatan,
            namaPetugas: v.nama_petugas,
            nipPetugas: v.nip_petugas
        }));
        const rawVisa = this.db
            .prepare('SELECT * FROM visas WHERE id_permohonan = ?')
            .get(idPermohonan);
        const visa = rawVisa
            ? {
                idVisa: rawVisa.id_visa,
                nomorVisa: rawVisa.nomor_visa,
                idPermohonan: rawVisa.id_permohonan,
                idJenis: rawVisa.id_jenis,
                tglTerbit: rawVisa.tgl_terbit,
                masaBerlaku: rawVisa.masa_berlaku,
                kodeQr: rawVisa.kode_qr,
                waktuUnduhPertama: rawVisa.waktu_unduh_pertama,
                waktuUnduhTerakhir: rawVisa.waktu_unduh_terakhir,
                jumlahUnduh: rawVisa.jumlah_unduh
            }
            : null;
        const notifRows = this.notifikasiEntity
            .findByUser(permohonan.idPemohon)
            .filter((n) => n.idPermohonan === idPermohonan);
        const riwayatStatus = this.susunRiwayatStatus(permohonan, pembayaran, riwayatVerifikasi, visa, notifRows, lang);
        return {
            permohonan,
            checklistDokumen,
            semuaSyaratWajibTerunggah,
            pembayaran,
            riwayatVerifikasi,
            visa,
            riwayatStatus
        };
    }
    susunRiwayatStatus(permohonan, pembayaran, verifikasi, visa, notifikasi, lang = 'id') {
        const entries = [
            {
                waktu: permohonan.tglPengajuan,
                judul: (0, translations_1.translate)(lang, 'timeline.draftTitle'),
                keterangan: (0, translations_1.translate)(lang, 'timeline.draftDesc', {
                    number: permohonan.nomorPermohonan,
                    visa: (0, translations_1.translateVisaName)(lang, permohonan.kodeJenis, permohonan.namaJenis)
                }),
                statusLabel: 'Draf'
            }
        ];
        for (const n of notifikasi) {
            if (n.subjek.includes('Menunggu Pembayaran') ||
                n.subjek.includes('Awaiting Payment') ||
                n.tautanAksi?.endsWith('/pembayaran')) {
                entries.push({
                    waktu: n.waktuKirim,
                    judul: (0, translations_1.translate)(lang, 'timeline.sentPayTitle'),
                    keterangan: n.pesan,
                    statusLabel: 'Menunggu Pembayaran'
                });
            }
            else if (n.subjek.includes('Perbaikan Berkas') ||
                n.subjek.includes('Revised Documents') ||
                n.subjek.includes('Pembetulan Fail')) {
                entries.push({
                    waktu: n.waktuKirim,
                    judul: (0, translations_1.translate)(lang, 'timeline.resentRevisionTitle'),
                    keterangan: n.pesan,
                    statusLabel: 'Menunggu Verifikasi'
                });
            }
        }
        if (pembayaran) {
            entries.push({
                waktu: pembayaran.tglBayar,
                judul: pembayaran.statusBayar === 'Lunas Simulasi'
                    ? (0, translations_1.translate)(lang, 'timeline.paySuccessTitle')
                    : (0, translations_1.translate)(lang, 'timeline.payFailTitle'),
                keterangan: (0, translations_1.translate)(lang, 'timeline.payDesc', {
                    method: (0, translations_1.translatePaymentMethod)(lang, pembayaran.metode),
                    receipt: pembayaran.nomorBukti
                }),
                statusLabel: pembayaran.statusBayar === 'Lunas Simulasi'
                    ? 'Menunggu Verifikasi'
                    : 'Menunggu Pembayaran'
            });
        }
        for (const v of verifikasi) {
            entries.push({
                waktu: v.tglVerifikasi,
                judul: (0, translations_1.translate)(lang, 'timeline.verifyTitle', {
                    result: (0, translations_1.translateStatus)(lang, v.hasil)
                }),
                keterangan: v.catatan
                    ? (0, translations_1.translate)(lang, 'timeline.verifyDescNote', {
                        note: v.catatan,
                        officer: v.namaPetugas
                    })
                    : (0, translations_1.translate)(lang, 'timeline.verifyDescNoNote', { officer: v.namaPetugas }),
                statusLabel: v.hasil
            });
        }
        if (visa) {
            entries.push({
                waktu: visa.tglTerbit,
                judul: (0, translations_1.translate)(lang, 'timeline.evisaTitle'),
                keterangan: (0, translations_1.translate)(lang, 'timeline.evisaDesc', {
                    visa: visa.nomorVisa,
                    until: visa.masaBerlaku.slice(0, 10)
                }),
                statusLabel: 'Disetujui'
            });
        }
        return entries.sort((a, b) => a.waktu.localeCompare(b.waktu));
    }
    ambilDetailUntukPemohon(idPermohonan, idPemohon, lang = 'id') {
        const detail = this.ambilDetailLengkap(idPermohonan, lang);
        if (!detail) {
            return { status: 'NOT_FOUND' };
        }
        if (detail.permohonan.idPemohon !== idPemohon) {
            return { status: 'FORBIDDEN' };
        }
        return { status: 'OK', detail };
    }
    ambilBerkasUntukPemilikAtauPetugas(idBerkas, userId, userRole) {
        const berkas = this.berkasEntity.cariBerdasarkanId(idBerkas);
        if (!berkas) {
            return { status: 'NOT_FOUND' };
        }
        if (userRole === 'PEMOHON' && berkas.idPemohon !== userId) {
            return { status: 'FORBIDDEN' };
        }
        try {
            const buffer = this.storage.readFile(berkas.pathFile);
            return { status: 'OK', berkas, buffer };
        }
        catch {
            return { status: 'NOT_FOUND' };
        }
    }
}
exports.KontrolPermohonan = KontrolPermohonan;
