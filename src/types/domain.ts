import type {
  ApplicationStatus,
  DocumentStatus,
  NotificationChannel,
  PaymentStatus,
  UserRole,
  VerificationResult
} from '../config/constants';

export interface UserRecord {
  idPengguna: number;
  nama: string;
  email: string;
  kataSandi: string;
  peran: UserRole;
  gagalLogin: number;
  terkunciSampai: string | null;
  createdAt: string;
}

export interface ApplicantRecord extends UserRecord {
  kewarganegaraan: string;
  noPaspor: string;
  tglLahir: string;
  statusAktif: boolean;
  tokenAktivasi: string | null;
  tokenKadaluarsa: string | null;
}

export interface OfficerRecord extends UserRecord {
  nip: string;
  jabatan: string;
}

export interface VisaTypeRecord {
  idJenis: number;
  kodeJenis: string;
  namaJenis: string;
  biaya: number;
  masaBerlaku: number;
  negaraDikecualikan: string[];
}

export interface VisaRequirementRecord {
  idSyarat: number;
  idJenis: number;
  kodeDokumen: string;
  namaDokumen: string;
  formatDiizinkan: string;
  maksUkuranByte: number;
  wajib: boolean;
  urutan: number;
}

export interface ApplicationRecord {
  idPermohonan: number;
  nomorPermohonan: string;
  idPemohon: number;
  idJenis: number;
  namaSesuaiPaspor: string;
  noPaspor: string;
  tglLahir: string;
  tglBerlakuPaspor: string;
  tglKedatangan: string;
  tujuan: string;
  alamatTinggal: string;
  status: ApplicationStatus;
  tglPengajuan: string;
  updatedAt: string;
}

export interface DocumentRecord {
  idBerkas: number;
  idPermohonan: number;
  idSyarat: number;
  jenisBerkas: string;
  namaFile: string;
  pathFile: string;
  mimeType: string;
  ukuran: number;
  statusBerkas: DocumentStatus;
  uploadedAt: string;
}

export interface PaymentRecord {
  idPembayaran: number;
  nomorBukti: string;
  idPermohonan: number;
  jumlah: number;
  metode: string;
  tglBayar: string;
  statusBayar: PaymentStatus;
}

export interface VerificationRecord {
  idVerifikasi: number;
  idPermohonan: number;
  idPetugas: number;
  tglVerifikasi: string;
  hasil: VerificationResult;
  catatan: string | null;
}

export interface VisaRecord {
  idVisa: number;
  nomorVisa: string;
  idPermohonan: number;
  idJenis: number;
  tglTerbit: string;
  masaBerlaku: string;
  kodeQr: string;
  waktuUnduhPertama: string | null;
  waktuUnduhTerakhir: string | null;
  jumlahUnduh: number;
}

export interface NotificationRecord {
  idNotifikasi: number;
  idPengguna: number;
  idPermohonan: number | null;
  subjek: string;
  pesan: string;
  saluran: NotificationChannel;
  tautanAksi: string | null;
  sudahDibaca: boolean;
  waktuKirim: string;
}
