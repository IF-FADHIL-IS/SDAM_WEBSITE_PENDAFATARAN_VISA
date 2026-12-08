"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KontrolAkun = void 0;
const node_crypto_1 = require("node:crypto");
const constants_1 = require("../config/constants");
const PenggunaEntity_1 = require("../entities/PenggunaEntity");
const PasswordService_1 = require("../services/PasswordService");
const translations_1 = require("../i18n/translations");
const KontrolNotifikasi_1 = require("./KontrolNotifikasi");
class KontrolAkun {
    db;
    penggunaEntity;
    notifikasi;
    passwordService;
    constructor(db) {
        this.db = db;
        this.penggunaEntity = new PenggunaEntity_1.PenggunaEntity(db);
        this.notifikasi = new KontrolNotifikasi_1.KontrolNotifikasi(db);
        this.passwordService = new PasswordService_1.PasswordService();
    }
    validasiTanggalLahir(tglLahir) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tglLahir);
        if (!match) {
            return false;
        }
        const tahun = Number(match[1]);
        const bulan = Number(match[2]);
        const hari = Number(match[3]);
        const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
        if (tanggal.getUTCFullYear() !== tahun ||
            tanggal.getUTCMonth() + 1 !== bulan ||
            tanggal.getUTCDate() !== hari) {
            return false;
        }
        const hariIni = new Date().toISOString().slice(0, 10);
        return tglLahir <= hariIni;
    }
    async registrasi(data, lang = 'id') {
        const nama = data.nama.trim();
        const email = data.email.trim().toLowerCase();
        const kewarganegaraan = data.kewarganegaraan.trim();
        const noPaspor = data.no_paspor.trim().toUpperCase();
        const tglLahir = data.tgl_lahir.trim();
        if (!nama || !email || !data.kata_sandi ||
            !kewarganegaraan || !noPaspor || !tglLahir) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.allRequired') };
        }
        if (nama.length > 100 || !/^[\p{L}\s]+$/u.test(nama)) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.fullNameLetters')
            };
        }
        if (!/^[A-Z0-9]{6,9}$/.test(noPaspor)) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.passportFormat')
            };
        }
        if (!this.validasiTanggalLahir(tglLahir)) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.birthDateInvalid')
            };
        }
        if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.emailFormat') };
        }
        if (data.kata_sandi.length < 8 || data.kata_sandi.length > 50) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.passwordLength')
            };
        }
        if (!/[A-Za-z]/.test(data.kata_sandi) || !/\d/.test(data.kata_sandi)) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.passwordAlnum')
            };
        }
        if (data.konfirmasi_kata_sandi !== undefined &&
            data.konfirmasi_kata_sandi !== data.kata_sandi) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.passwordMismatch')
            };
        }
        if (data.persetujuan === false) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.termsRequired')
            };
        }
        if (this.penggunaEntity.cariBerdasarkanEmail(email)) {
            return { sukses: false, pesan: (0, translations_1.translate)(lang, 'val.emailRegistered') };
        }
        if (this.penggunaEntity.cariPemohonBerdasarkanPaspor(noPaspor)) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.passportRegistered')
            };
        }
        const hashPassword = await this.passwordService.hash(data.kata_sandi);
        const token = (0, node_crypto_1.randomBytes)(32).toString('hex');
        const kedaluwarsa = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        try {
            const idPengguna = this.penggunaEntity.buatPemohon({
                nama,
                email,
                kata_sandi: data.kata_sandi,
                kewarganegaraan,
                no_paspor: noPaspor,
                tgl_lahir: tglLahir
            }, hashPassword, token, kedaluwarsa);
            this.notifikasi.kirim(idPengguna, (0, translations_1.translate)(lang, 'notif.actSubj'), (0, translations_1.translate)(lang, 'notif.actBody', { name: nama }), `/aktivasi/${token}`, 'email_simulasi');
            return {
                sukses: true,
                pesan: (0, translations_1.translate)(lang, 'val.regSuccess'),
                idPengguna,
                tokenAktivasi: token
            };
        }
        catch (error) {
            if (error instanceof Error &&
                error.message.includes('UNIQUE constraint failed')) {
                return {
                    sukses: false,
                    pesan: (0, translations_1.translate)(lang, 'val.emailOrPassportRegistered')
                };
            }
            throw error;
        }
    }
    aktifkan(token, lang = 'id') {
        const tokenBersih = token.trim().toLowerCase();
        if (!/^[a-f0-9]{64}$/.test(tokenBersih)) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'err.invalidToken'),
                sudahDigunakan: false
            };
        }
        const pemohon = this.penggunaEntity.cariPemohonBerdasarkanToken(tokenBersih);
        if (!pemohon) {
            const pemohonDariNotifikasi = this.penggunaEntity.cariPemohonBerdasarkanNotifikasiAktivasi(`/aktivasi/${tokenBersih}`);
            if (pemohonDariNotifikasi && pemohonDariNotifikasi.status_aktif === 1) {
                return {
                    sukses: false,
                    pesan: (0, translations_1.translate)(lang, 'val.tokenUsed'),
                    sudahDigunakan: true
                };
            }
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.tokenInvalidOrMissing'),
                sudahDigunakan: false
            };
        }
        if (pemohon.status_aktif === 1) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.tokenUsed'),
                sudahDigunakan: true
            };
        }
        const waktuKedaluwarsa = pemohon.token_kadaluarsa
            ? Date.parse(pemohon.token_kadaluarsa)
            : Number.NaN;
        if (Number.isNaN(waktuKedaluwarsa) || waktuKedaluwarsa <= Date.now()) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.tokenExpired'),
                sudahDigunakan: false
            };
        }
        this.penggunaEntity.aktifkanAkun(pemohon.id_pengguna);
        return {
            sukses: true,
            pesan: (0, translations_1.translate)(lang, 'val.activationSuccess')
        };
    }
    async login(email, password, lang = 'id') {
        const emailNormal = email.trim().toLowerCase();
        const pengguna = this.penggunaEntity.cariBerdasarkanEmail(emailNormal);
        const pesanGagal = (0, translations_1.translate)(lang, 'val.loginInvalid');
        if (!pengguna) {
            return { sukses: false, pesan: pesanGagal };
        }
        if (pengguna.terkunci_sampai) {
            const waktuBuka = new Date(pengguna.terkunci_sampai);
            if (waktuBuka.getTime() > Date.now()) {
                return {
                    sukses: false,
                    pesan: (0, translations_1.translate)(lang, 'val.loginLockedWait')
                };
            }
            this.penggunaEntity.resetGagalLogin(pengguna.id_pengguna);
            pengguna.gagal_login = 0;
            pengguna.terkunci_sampai = null;
        }
        const passwordBenar = await this.passwordService.verify(password, pengguna.kata_sandi);
        if (!passwordBenar) {
            const jumlahGagal = pengguna.gagal_login + 1;
            const terkunciSampai = jumlahGagal >= constants_1.LOGIN_LOCK_MAX_ATTEMPTS
                ? new Date(Date.now() + constants_1.LOGIN_LOCK_MINUTES * 60 * 1000).toISOString()
                : null;
            this.penggunaEntity.catatGagalLogin(pengguna.id_pengguna, jumlahGagal, terkunciSampai);
            return {
                sukses: false,
                pesan: terkunciSampai
                    ? (0, translations_1.translate)(lang, 'val.loginLockedNow')
                    : pesanGagal
            };
        }
        if (pengguna.deleted_at || pengguna.status_aktif !== 1) {
            return {
                sukses: false,
                pesan: (0, translations_1.translate)(lang, 'val.accountInactive')
            };
        }
        if (pengguna.peran === 'PEMOHON') {
            const pemohon = this.penggunaEntity.cariPemohonBerdasarkanId(pengguna.id_pengguna);
            if (!pemohon || pemohon.status_aktif !== 1) {
                return {
                    sukses: false,
                    pesan: (0, translations_1.translate)(lang, 'val.accountInactive')
                };
            }
        }
        this.penggunaEntity.resetGagalLogin(pengguna.id_pengguna);
        return {
            sukses: true,
            pengguna: {
                id_pengguna: pengguna.id_pengguna,
                nama: pengguna.nama,
                email: pengguna.email,
                peran: pengguna.peran
            }
        };
    }
}
exports.KontrolAkun = KontrolAkun;
