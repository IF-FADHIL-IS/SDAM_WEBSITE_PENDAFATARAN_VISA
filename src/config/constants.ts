export const APPLICATION_STATUSES = [
  'Draf',
  'Menunggu Pembayaran',
  'Menunggu Verifikasi',
  'Perlu Perbaikan',
  'Disetujui',
  'Ditolak'
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const USER_ROLES = ['PEMOHON', 'PETUGAS', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const DOCUMENT_STATUSES = ['Terunggah', 'Sesuai', 'Tidak Sesuai'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const PAYMENT_STATUSES = ['Lunas Simulasi', 'Gagal Simulasi'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const VERIFICATION_RESULTS = [
  'Lengkap',
  'Perlu Perbaikan',
  'Disetujui',
  'Ditolak'
] as const;
export type VerificationResult = (typeof VERIFICATION_RESULTS)[number];

export const NOTIFICATION_CHANNELS = ['dashboard', 'email_simulasi'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB (keputusan teknis simulasi prototipe)
export const ALLOWED_PHOTO_FORMATS = 'JPG,JPEG,PNG';
export const ALLOWED_DOCUMENT_FORMATS = 'PDF,JPG,JPEG,PNG';
export const LOGIN_LOCK_MAX_ATTEMPTS = 3;
export const LOGIN_LOCK_MINUTES = 15;

export interface SeedVisaRequirement {
  kodeDokumen: string;
  namaDokumen: string;
  formatDiizinkan: string;
  maksUkuranByte: number;
  wajib: boolean;
  urutan: number;
}

export interface SeedVisaType {
  kodeJenis: string;
  namaJenis: string;
  /** Biaya simulasi prototipe (BUKAN tarif resmi Imigrasi RI) */
  biaya: number;
  /** Masa berlaku simulasi dalam hari (BUKAN ketentuan resmi Imigrasi RI) */
  masaBerlaku: number;
  negaraDikecualikan: string[];
  persyaratan: SeedVisaRequirement[];
}

const COMMON_SIMULATION_DOCS: SeedVisaRequirement[] = [
  {
    kodeDokumen: 'PASPOR',
    namaDokumen: 'Scan Halaman Biodata Paspor',
    formatDiizinkan: ALLOWED_DOCUMENT_FORMATS,
    maksUkuranByte: MAX_UPLOAD_BYTES,
    wajib: true,
    urutan: 1
  },
  {
    kodeDokumen: 'PAS_FOTO',
    namaDokumen: 'Pas Foto Berwarna Terbaru',
    formatDiizinkan: ALLOWED_PHOTO_FORMATS,
    maksUkuranByte: MAX_UPLOAD_BYTES,
    wajib: true,
    urutan: 2
  }
];

/**
 * Data 4 jenis visa representatif untuk SIMULASI PROTOTIPE SDAM (P-09).
 * Seluruh nominal biaya, masa berlaku, dan syarat dokumen hanya untuk demonstrasi prototipe,
 * BUKAN tarif atau ketentuan keimigrasian resmi Direktorat Jenderal Imigrasi RI.
 */
export const SIMULATION_VISA_TYPES: SeedVisaType[] = [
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
        namaDokumen:
          'Bukti Tiket Pulang-Pergi & Reservasi Akomodasi / Surat Undangan Sosial Budaya',
        formatDiizinkan: ALLOWED_DOCUMENT_FORMATS,
        maksUkuranByte: MAX_UPLOAD_BYTES,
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
        formatDiizinkan: ALLOWED_DOCUMENT_FORMATS,
        maksUkuranByte: MAX_UPLOAD_BYTES,
        wajib: true,
        urutan: 3
      },
      {
        kodeDokumen: 'SURAT_TUGAS_PERUSAHAAN',
        namaDokumen: 'Surat Tugas / Keterangan dari Perusahaan Asal',
        formatDiizinkan: ALLOWED_DOCUMENT_FORMATS,
        maksUkuranByte: MAX_UPLOAD_BYTES,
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
        formatDiizinkan: ALLOWED_DOCUMENT_FORMATS,
        maksUkuranByte: MAX_UPLOAD_BYTES,
        wajib: true,
        urutan: 3
      },
      {
        kodeDokumen: 'REKOMENDASI_PENJAMIN',
        namaDokumen: 'Surat Rekomendasi / Izin Penjamin Kerja (Simulasi)',
        formatDiizinkan: ALLOWED_DOCUMENT_FORMATS,
        maksUkuranByte: MAX_UPLOAD_BYTES,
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
        namaDokumen:
          'Letter of Acceptance (LoA) / Surat Penerimaan Institusi Pendidikan di Indonesia',
        formatDiizinkan: ALLOWED_DOCUMENT_FORMATS,
        maksUkuranByte: MAX_UPLOAD_BYTES,
        wajib: true,
        urutan: 3
      },
      {
        kodeDokumen: 'BUKTI_FINANSIAL',
        namaDokumen: 'Bukti Kemampuan Finansial / Surat Keterangan Beasiswa',
        formatDiizinkan: ALLOWED_DOCUMENT_FORMATS,
        maksUkuranByte: MAX_UPLOAD_BYTES,
        wajib: true,
        urutan: 4
      }
    ]
  }
];

export interface SeedOfficerDefinition {
  nama: string;
  email: string;
  nip: string;
  jabatan: string;
  plainPasswordForSeedOnly: string;
}

export const SEEDED_OFFICERS: SeedOfficerDefinition[] = [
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
