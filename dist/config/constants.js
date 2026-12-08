"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SEEDED_OFFICERS = exports.SIMULATION_VISA_TYPES = exports.LOGIN_LOCK_MINUTES = exports.LOGIN_LOCK_MAX_ATTEMPTS = exports.ALLOWED_DOCUMENT_FORMATS = exports.ALLOWED_PHOTO_FORMATS = exports.MAX_UPLOAD_BYTES = exports.NOTIFICATION_CHANNELS = exports.VERIFICATION_RESULTS = exports.PAYMENT_STATUSES = exports.DOCUMENT_STATUSES = exports.USER_ROLES = exports.APPLICATION_STATUSES = void 0;
exports.APPLICATION_STATUSES = [
    'Draf',
    'Menunggu Pembayaran',
    'Menunggu Verifikasi',
    'Perlu Perbaikan',
    'Disetujui',
    'Ditolak'
];
exports.USER_ROLES = ['PEMOHON', 'PETUGAS', 'ADMIN'];
exports.DOCUMENT_STATUSES = ['Terunggah', 'Sesuai', 'Tidak Sesuai'];
exports.PAYMENT_STATUSES = ['Lunas Simulasi', 'Gagal Simulasi'];
exports.VERIFICATION_RESULTS = [
    'Lengkap',
    'Perlu Perbaikan',
    'Disetujui',
    'Ditolak'
];
exports.NOTIFICATION_CHANNELS = ['dashboard', 'email_simulasi'];
exports.MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB (keputusan teknis simulasi prototipe)
exports.ALLOWED_PHOTO_FORMATS = 'JPG,JPEG,PNG';
exports.ALLOWED_DOCUMENT_FORMATS = 'PDF,JPG,JPEG,PNG';
exports.LOGIN_LOCK_MAX_ATTEMPTS = 3;
exports.LOGIN_LOCK_MINUTES = 15;
const COMMON_SIMULATION_DOCS = [
    {
        kodeDokumen: 'PASPOR',
        namaDokumen: 'Scan Halaman Biodata Paspor',
        formatDiizinkan: exports.ALLOWED_DOCUMENT_FORMATS,
        maksUkuranByte: exports.MAX_UPLOAD_BYTES,
        wajib: true,
        urutan: 1
    },
    {
        kodeDokumen: 'PAS_FOTO',
        namaDokumen: 'Pas Foto Berwarna Terbaru',
        formatDiizinkan: exports.ALLOWED_PHOTO_FORMATS,
        maksUkuranByte: exports.MAX_UPLOAD_BYTES,
        wajib: true,
        urutan: 2
    }
];
/**
 * Data 4 jenis visa representatif untuk SIMULASI PROTOTIPE SDAM (P-09).
 * Seluruh nominal biaya, masa berlaku, dan syarat dokumen hanya untuk demonstrasi prototipe,
 * BUKAN tarif atau ketentuan keimigrasian resmi Direktorat Jenderal Imigrasi RI.
 */
exports.SIMULATION_VISA_TYPES = [
    {
        kodeJenis: 'V-WSB',
        namaJenis: 'Visa Kunjungan Wisata/Sosial Budaya',
        biaya: 500000,
        masaBerlaku: 60,
        negaraDikecualikan: [],
        persyaratan: [
            ...COMMON_SIMULATION_DOCS,
            {
                kodeDokumen: 'TIKET_AKOMODASI',
                namaDokumen: 'Bukti Tiket Pulang-Pergi & Reservasi Akomodasi / Surat Undangan Sosial Budaya',
                formatDiizinkan: exports.ALLOWED_DOCUMENT_FORMATS,
                maksUkuranByte: exports.MAX_UPLOAD_BYTES,
                wajib: true,
                urutan: 3
            }
        ]
    },
    {
        kodeJenis: 'V-BIS',
        namaJenis: 'Visa Kunjungan Bisnis',
        biaya: 1000000,
        masaBerlaku: 60,
        negaraDikecualikan: [],
        persyaratan: [
            ...COMMON_SIMULATION_DOCS,
            {
                kodeDokumen: 'SURAT_UNDANGAN_BISNIS',
                namaDokumen: 'Surat Undangan dari Perusahaan/Mitra di Indonesia',
                formatDiizinkan: exports.ALLOWED_DOCUMENT_FORMATS,
                maksUkuranByte: exports.MAX_UPLOAD_BYTES,
                wajib: true,
                urutan: 3
            },
            {
                kodeDokumen: 'SURAT_TUGAS_PERUSAHAAN',
                namaDokumen: 'Surat Tugas / Keterangan dari Perusahaan Asal',
                formatDiizinkan: exports.ALLOWED_DOCUMENT_FORMATS,
                maksUkuranByte: exports.MAX_UPLOAD_BYTES,
                wajib: true,
                urutan: 4
            }
        ]
    },
    {
        kodeJenis: 'V-KRJ',
        namaJenis: 'Visa Tinggal Terbatas untuk Kerja',
        biaya: 2500000,
        masaBerlaku: 365,
        negaraDikecualikan: ['Demo-Restricted'],
        persyaratan: [
            ...COMMON_SIMULATION_DOCS,
            {
                kodeDokumen: 'KONTRAK_KERJA',
                namaDokumen: 'Kontrak Kerja / Surat Penawaran Kerja dari Perusahaan di Indonesia',
                formatDiizinkan: exports.ALLOWED_DOCUMENT_FORMATS,
                maksUkuranByte: exports.MAX_UPLOAD_BYTES,
                wajib: true,
                urutan: 3
            },
            {
                kodeDokumen: 'REKOMENDASI_PENJAMIN',
                namaDokumen: 'Surat Rekomendasi / Izin Penjamin Kerja (Simulasi)',
                formatDiizinkan: exports.ALLOWED_DOCUMENT_FORMATS,
                maksUkuranByte: exports.MAX_UPLOAD_BYTES,
                wajib: true,
                urutan: 4
            }
        ]
    },
    {
        kodeJenis: 'V-STD',
        namaJenis: 'Visa Tinggal Terbatas untuk Studi',
        biaya: 1500000,
        masaBerlaku: 365,
        negaraDikecualikan: [],
        persyaratan: [
            ...COMMON_SIMULATION_DOCS,
            {
                kodeDokumen: 'LOA_PENDIDIKAN',
                namaDokumen: 'Letter of Acceptance (LoA) / Surat Penerimaan Institusi Pendidikan di Indonesia',
                formatDiizinkan: exports.ALLOWED_DOCUMENT_FORMATS,
                maksUkuranByte: exports.MAX_UPLOAD_BYTES,
                wajib: true,
                urutan: 3
            },
            {
                kodeDokumen: 'BUKTI_FINANSIAL',
                namaDokumen: 'Bukti Kemampuan Finansial / Surat Keterangan Beasiswa',
                formatDiizinkan: exports.ALLOWED_DOCUMENT_FORMATS,
                maksUkuranByte: exports.MAX_UPLOAD_BYTES,
                wajib: true,
                urutan: 4
            }
        ]
    }
];
exports.SEEDED_OFFICERS = [
    {
        nama: 'Petugas Imigrasi Demo',
        email: 'petugas1@sdam-visa.local',
        nip: '199001012026011001',
        jabatan: 'Analis Verifikasi Visa',
        plainPasswordForSeedOnly: process.env.SEED_OFFICER_PASSWORD ?? 'Petugas123!'
    },
    {
        nama: 'Petugas Verifikator Senior',
        email: 'petugas2@sdam-visa.local',
        nip: '198805152026012002',
        jabatan: 'Kepala Seksi Verifikasi',
        plainPasswordForSeedOnly: process.env.SEED_OFFICER_PASSWORD ?? 'Petugas123!'
    }
];
