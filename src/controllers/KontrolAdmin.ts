import { DatabaseSync } from 'node:sqlite';
import { FileStorageService } from '../services/FileStorageService';
import { renderQrSvg } from '../services/QrCodeService';
import {
  SupportedLanguage,
  translate,
  translateVisaName
} from '../i18n/translations';
import {
  KontrolPermohonan,
  type DetailPermohonanLengkap
} from './KontrolPermohonan';

export interface AdminSummaryCounts {
  totalPemohon: number;
  totalAkunPemohon: number;
  totalPetugas: number;
  totalAdmin: number;
  totalPengajuan: number;
  disetujui: number;
  menungguVerifikasi: number;
  perluPerbaikan: number;
  menungguPembayaran: number;
  draf: number;
  ditolak: number;
  totalPembayaran: number;
  totalPembayaranLunas: number;
  totalNominalLunas: number;
  totalVerifikasi: number;
  totalEvisa: number;
}

export interface AdminVisaTypeRecap {
  kodeJenis: string;
  namaJenis: string;
  biaya: number;
  masaBerlaku: number;
  totalPengajuan: number;
  disetujui: number;
  menungguVerifikasi: number;
  perluPerbaikan: number;
  menungguPembayaran: number;
  draf: number;
  ditolak: number;
  totalBayar: number;
}

export interface AdminDashboardReport {
  counts: AdminSummaryCounts;
  rekapPerJenisVisa: AdminVisaTypeRecap[];
}

export interface AdminApplicantListItem {
  idPengguna: number;
  nama: string;
  email: string;
  kewarganegaraan: string;
  noPaspor: string;
  tglLahir: string;
  statusAktif: boolean;
  createdAt: string;
  jumlahPengajuan: number;
  idPermohonanTerbaru: number | null;
  nomorPermohonanTerbaru: string | null;
  statusPermohonanTerbaru: string | null;
  kodeJenisTerbaru: string | null;
  namaJenisTerbaru: string | null;
  nomorBuktiTerbaru: string | null;
  statusBayarTerbaru: string | null;
  nomorVisaTerbaru: string | null;
}

export interface AdminApplicantProfile {
  idPengguna: number;
  nama: string;
  email: string;
  kewarganegaraan: string;
  noPaspor: string;
  tglLahir: string;
  statusAktif: boolean;
  createdAt: string;
}

export interface AdminApplicantApplicationDetail {
  detail: DetailPermohonanLengkap;
  qrSvg: string | null;
  urlVerifikasi: string | null;
}

export interface AdminApplicantDetail {
  pemohon: AdminApplicantProfile;
  daftarPengajuan: AdminApplicantApplicationDetail[];
}

export interface AdminApplicationListItem {
  idPermohonan: number;
  nomorPermohonan: string;
  idPemohon: number;
  namaSesuaiPaspor: string;
  emailPemohon: string;
  noPaspor: string;
  kewarganegaraan: string;
  kodeJenis: string;
  namaJenis: string;
  biaya: number;
  tglKedatangan: string;
  status: string;
  tglPengajuan: string;
  nomorBukti: string | null;
  statusBayar: string | null;
  nomorVisa: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export class KontrolAdmin {
  private readonly kontrolPermohonan: KontrolPermohonan;

  constructor(
    private readonly db: DatabaseSync,
    storage: FileStorageService = new FileStorageService()
  ) {
    this.kontrolPermohonan = new KontrolPermohonan(db, storage);
  }

  ambilRingkasan(): AdminDashboardReport {
    const userCounts = this.db
      .prepare(
        `SELECT
           SUM(CASE WHEN peran = 'PEMOHON' THEN 1 ELSE 0 END) AS akun_pemohon,
           SUM(CASE WHEN peran = 'PETUGAS' THEN 1 ELSE 0 END) AS akun_petugas,
           SUM(CASE WHEN peran = 'ADMIN' THEN 1 ELSE 0 END) AS akun_admin
         FROM users`
      )
      .get() as {
      akun_pemohon: number | null;
      akun_petugas: number | null;
      akun_admin: number | null;
    };

    const applicantCount = (
      this.db.prepare('SELECT COUNT(*) AS c FROM applicants').get() as { c: number }
    ).c;

    const appCounts = this.db
      .prepare(
        `SELECT
           COUNT(*) AS total_pengajuan,
           SUM(CASE WHEN status = 'Disetujui' THEN 1 ELSE 0 END) AS disetujui,
           SUM(CASE WHEN status = 'Menunggu Verifikasi' THEN 1 ELSE 0 END) AS menunggu_verifikasi,
           SUM(CASE WHEN status = 'Perlu Perbaikan' THEN 1 ELSE 0 END) AS perlu_perbaikan,
           SUM(CASE WHEN status = 'Menunggu Pembayaran' THEN 1 ELSE 0 END) AS menunggu_pembayaran,
           SUM(CASE WHEN status = 'Draf' THEN 1 ELSE 0 END) AS draf,
           SUM(CASE WHEN status = 'Ditolak' THEN 1 ELSE 0 END) AS ditolak
         FROM applications`
      )
      .get() as {
      total_pengajuan: number;
      disetujui: number | null;
      menunggu_verifikasi: number | null;
      perlu_perbaikan: number | null;
      menunggu_pembayaran: number | null;
      draf: number | null;
      ditolak: number | null;
    };

    const payCounts = this.db
      .prepare(
        `SELECT
           COUNT(*) AS total_pembayaran,
           SUM(CASE WHEN status_bayar = 'Lunas Simulasi' THEN 1 ELSE 0 END) AS total_lunas,
           COALESCE(SUM(CASE WHEN status_bayar = 'Lunas Simulasi' THEN jumlah ELSE 0 END), 0) AS nominal_lunas
         FROM payments`
      )
      .get() as {
      total_pembayaran: number;
      total_lunas: number | null;
      nominal_lunas: number | null;
    };

    const totalVerifikasi = (
      this.db.prepare('SELECT COUNT(*) AS c FROM verifications').get() as { c: number }
    ).c;

    const totalEvisa = (
      this.db.prepare('SELECT COUNT(*) AS c FROM visas').get() as { c: number }
    ).c;

    const recapRows = this.db
      .prepare(
        `SELECT
           vt.kode_jenis,
           vt.nama_jenis,
           vt.biaya,
           vt.masa_berlaku,
           COUNT(a.id_permohonan) AS total_pengajuan,
           SUM(CASE WHEN a.status = 'Disetujui' THEN 1 ELSE 0 END) AS disetujui,
           SUM(CASE WHEN a.status = 'Menunggu Verifikasi' THEN 1 ELSE 0 END) AS menunggu_verifikasi,
           SUM(CASE WHEN a.status = 'Perlu Perbaikan' THEN 1 ELSE 0 END) AS perlu_perbaikan,
           SUM(CASE WHEN a.status = 'Menunggu Pembayaran' THEN 1 ELSE 0 END) AS menunggu_pembayaran,
           SUM(CASE WHEN a.status = 'Draf' THEN 1 ELSE 0 END) AS draf,
           SUM(CASE WHEN a.status = 'Ditolak' THEN 1 ELSE 0 END) AS ditolak,
           COALESCE(SUM(CASE WHEN p.status_bayar = 'Lunas Simulasi' THEN p.jumlah ELSE 0 END), 0) AS total_bayar
         FROM visa_types vt
         LEFT JOIN applications a ON a.id_jenis = vt.id_jenis
         LEFT JOIN payments p ON p.id_permohonan = a.id_permohonan
         GROUP BY vt.id_jenis
         ORDER BY vt.id_jenis ASC`
      )
      .all() as Array<{
      kode_jenis: string;
      nama_jenis: string;
      biaya: number;
      masa_berlaku: number;
      total_pengajuan: number;
      disetujui: number | null;
      menunggu_verifikasi: number | null;
      perlu_perbaikan: number | null;
      menunggu_pembayaran: number | null;
      draf: number | null;
      ditolak: number | null;
      total_bayar: number | null;
    }>;

    return {
      counts: {
        totalPemohon: applicantCount,
        totalAkunPemohon: Number(userCounts.akun_pemohon ?? 0),
        totalPetugas: Number(userCounts.akun_petugas ?? 0),
        totalAdmin: Number(userCounts.akun_admin ?? 0),
        totalPengajuan: Number(appCounts.total_pengajuan ?? 0),
        disetujui: Number(appCounts.disetujui ?? 0),
        menungguVerifikasi: Number(appCounts.menunggu_verifikasi ?? 0),
        perluPerbaikan: Number(appCounts.perlu_perbaikan ?? 0),
        menungguPembayaran: Number(appCounts.menunggu_pembayaran ?? 0),
        draf: Number(appCounts.draf ?? 0),
        ditolak: Number(appCounts.ditolak ?? 0),
        totalPembayaran: Number(payCounts.total_pembayaran ?? 0),
        totalPembayaranLunas: Number(payCounts.total_lunas ?? 0),
        totalNominalLunas: Number(payCounts.nominal_lunas ?? 0),
        totalVerifikasi,
        totalEvisa
      },
      rekapPerJenisVisa: recapRows.map((r) => ({
        kodeJenis: r.kode_jenis,
        namaJenis: r.nama_jenis,
        biaya: r.biaya,
        masaBerlaku: r.masa_berlaku,
        totalPengajuan: Number(r.total_pengajuan ?? 0),
        disetujui: Number(r.disetujui ?? 0),
        menungguVerifikasi: Number(r.menunggu_verifikasi ?? 0),
        perluPerbaikan: Number(r.perlu_perbaikan ?? 0),
        menungguPembayaran: Number(r.menunggu_pembayaran ?? 0),
        draf: Number(r.draf ?? 0),
        ditolak: Number(r.ditolak ?? 0),
        totalBayar: Number(r.total_bayar ?? 0)
      }))
    };
  }

  daftarPemohon(options: {
    q?: string;
    page?: number;
    pageSize?: number;
  } = {}): PaginatedResult<AdminApplicantListItem> {
    const q = (options.q ?? '').trim();
    const rawPageSize = Number(options.pageSize ?? 50);
    const pageSize = [25, 50, 100, 1000].includes(rawPageSize) ? rawPageSize : 50;

    const conditions: string[] = ["u.peran = 'PEMOHON'"];
    const params: Array<string | number> = [];

    if (q) {
      const pattern = `%${q.toLowerCase()}%`;
      conditions.push(
        `(LOWER(u.nama) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(ap.no_paspor) LIKE ? OR LOWER(ap.kewarganegaraan) LIKE ? OR EXISTS (
           SELECT 1 FROM applications ax
           LEFT JOIN visas vx ON vx.id_permohonan = ax.id_permohonan
           WHERE ax.id_pemohon = u.id_pengguna
             AND (LOWER(ax.nomor_permohonan) LIKE ? OR LOWER(COALESCE(vx.nomor_visa, '')) LIKE ?)
         ))`
      );
      params.push(pattern, pattern, pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.join(' AND ');
    const total = (
      this.db
        .prepare(
          `SELECT COUNT(*) AS c
           FROM users u
           INNER JOIN applicants ap ON ap.id_pengguna = u.id_pengguna
           WHERE ${whereClause}`
        )
        .get(...params) as { c: number }
    ).c;

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const requestedPage = Number(options.page ?? 1);
    const page = Number.isFinite(requestedPage)
      ? Math.min(totalPages, Math.max(1, Math.trunc(requestedPage)))
      : 1;
    const offset = (page - 1) * pageSize;

    const rows = this.db
      .prepare(
        `SELECT
           u.id_pengguna,
           u.nama,
           u.email,
           u.created_at,
           ap.kewarganegaraan,
           ap.no_paspor,
           ap.tgl_lahir,
           ap.status_aktif,
           (SELECT COUNT(*) FROM applications ac WHERE ac.id_pemohon = u.id_pengguna) AS jumlah_pengajuan,
           la.id_permohonan AS id_permohonan_terbaru,
           la.nomor_permohonan AS nomor_permohonan_terbaru,
           la.status AS status_permohonan_terbaru,
           vt.kode_jenis AS kode_jenis_terbaru,
           vt.nama_jenis AS nama_jenis_terbaru,
           p.nomor_bukti AS nomor_bukti_terbaru,
           p.status_bayar AS status_bayar_terbaru,
           v.nomor_visa AS nomor_visa_terbaru
         FROM users u
         INNER JOIN applicants ap ON ap.id_pengguna = u.id_pengguna
         LEFT JOIN applications la ON la.id_permohonan = (
           SELECT a2.id_permohonan
           FROM applications a2
           WHERE a2.id_pemohon = u.id_pengguna
           ORDER BY a2.id_permohonan DESC
           LIMIT 1
         )
         LEFT JOIN visa_types vt ON vt.id_jenis = la.id_jenis
         LEFT JOIN payments p ON p.id_permohonan = la.id_permohonan
         LEFT JOIN visas v ON v.id_permohonan = la.id_permohonan
         WHERE ${whereClause}
         ORDER BY u.id_pengguna ASC
         LIMIT ? OFFSET ?`
      )
      .all(...params, pageSize, offset) as Array<{
      id_pengguna: number;
      nama: string;
      email: string;
      created_at: string;
      kewarganegaraan: string;
      no_paspor: string;
      tgl_lahir: string;
      status_aktif: number;
      jumlah_pengajuan: number;
      id_permohonan_terbaru: number | null;
      nomor_permohonan_terbaru: string | null;
      status_permohonan_terbaru: string | null;
      kode_jenis_terbaru: string | null;
      nama_jenis_terbaru: string | null;
      nomor_bukti_terbaru: string | null;
      status_bayar_terbaru: string | null;
      nomor_visa_terbaru: string | null;
    }>;

    return {
      items: rows.map((r) => ({
        idPengguna: r.id_pengguna,
        nama: r.nama,
        email: r.email,
        kewarganegaraan: r.kewarganegaraan,
        noPaspor: r.no_paspor,
        tglLahir: r.tgl_lahir,
        statusAktif: r.status_aktif === 1,
        createdAt: r.created_at,
        jumlahPengajuan: Number(r.jumlah_pengajuan ?? 0),
        idPermohonanTerbaru: r.id_permohonan_terbaru,
        nomorPermohonanTerbaru: r.nomor_permohonan_terbaru,
        statusPermohonanTerbaru: r.status_permohonan_terbaru,
        kodeJenisTerbaru: r.kode_jenis_terbaru,
        namaJenisTerbaru: r.nama_jenis_terbaru,
        nomorBuktiTerbaru: r.nomor_bukti_terbaru,
        statusBayarTerbaru: r.status_bayar_terbaru,
        nomorVisaTerbaru: r.nomor_visa_terbaru
      })),
      total,
      page,
      pageSize,
      totalPages
    };
  }

  ambilDetailPemohon(
    idPemohon: number,
    lang: SupportedLanguage = 'id'
  ): AdminApplicantDetail | null {
    const row = this.db
      .prepare(
        `SELECT u.id_pengguna, u.nama, u.email, u.created_at,
                ap.kewarganegaraan, ap.no_paspor, ap.tgl_lahir, ap.status_aktif
         FROM users u
         INNER JOIN applicants ap ON ap.id_pengguna = u.id_pengguna
         WHERE u.id_pengguna = ? AND u.peran = 'PEMOHON'`
      )
      .get(idPemohon) as
      | {
          id_pengguna: number;
          nama: string;
          email: string;
          created_at: string;
          kewarganegaraan: string;
          no_paspor: string;
          tgl_lahir: string;
          status_aktif: number;
        }
      | undefined;

    if (!row) {
      return null;
    }

    const appIds = this.db
      .prepare('SELECT id_permohonan FROM applications WHERE id_pemohon = ? ORDER BY id_permohonan DESC')
      .all(idPemohon) as Array<{ id_permohonan: number }>;

    const daftarPengajuan: AdminApplicantApplicationDetail[] = [];
    for (const appRow of appIds) {
      const detail = this.kontrolPermohonan.ambilDetailLengkap(appRow.id_permohonan, lang);
      if (!detail) {
        continue;
      }
      const urlVerifikasi = detail.visa ? `/verifikasi-evisa/${detail.visa.kodeQr}` : null;
      const qrSvg =
        detail.visa && urlVerifikasi
          ? renderQrSvg(urlVerifikasi, {
              size: 140,
              label: translate(lang, 'evisa.qrAriaLabel', { visa: detail.visa.nomorVisa })
            })
          : null;
      daftarPengajuan.push({ detail, qrSvg, urlVerifikasi });
    }

    return {
      pemohon: {
        idPengguna: row.id_pengguna,
        nama: row.nama,
        email: row.email,
        kewarganegaraan: row.kewarganegaraan,
        noPaspor: row.no_paspor,
        tglLahir: row.tgl_lahir,
        statusAktif: row.status_aktif === 1,
        createdAt: row.created_at
      },
      daftarPengajuan
    };
  }

  daftarPengajuan(options: {
    q?: string;
    status?: string;
    kodeJenis?: string;
    page?: number;
    pageSize?: number;
  } = {}): PaginatedResult<AdminApplicationListItem> {
    const q = (options.q ?? '').trim();
    const status = (options.status ?? 'SEMUA').trim();
    const kodeJenis = (options.kodeJenis ?? 'SEMUA').trim();
    const rawPageSize = Number(options.pageSize ?? 50);
    const pageSize = [25, 50, 100, 1000].includes(rawPageSize) ? rawPageSize : 50;

    const conditions: string[] = ['1 = 1'];
    const params: Array<string | number> = [];

    if (status && status !== 'SEMUA') {
      conditions.push('a.status = ?');
      params.push(status);
    }
    if (kodeJenis && kodeJenis !== 'SEMUA') {
      conditions.push('vt.kode_jenis = ?');
      params.push(kodeJenis);
    }
    if (q) {
      const pattern = `%${q.toLowerCase()}%`;
      conditions.push(
        `(LOWER(a.nomor_permohonan) LIKE ? OR LOWER(a.nama_sesuai_paspor) LIKE ? OR LOWER(a.no_paspor) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(COALESCE(v.nomor_visa, '')) LIKE ?)`
      );
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.join(' AND ');
    const total = (
      this.db
        .prepare(
          `SELECT COUNT(*) AS c
           FROM applications a
           INNER JOIN visa_types vt ON vt.id_jenis = a.id_jenis
           INNER JOIN users u ON u.id_pengguna = a.id_pemohon
           LEFT JOIN visas v ON v.id_permohonan = a.id_permohonan
           WHERE ${whereClause}`
        )
        .get(...params) as { c: number }
    ).c;

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const requestedPage = Number(options.page ?? 1);
    const page = Number.isFinite(requestedPage)
      ? Math.min(totalPages, Math.max(1, Math.trunc(requestedPage)))
      : 1;
    const offset = (page - 1) * pageSize;

    const rows = this.db
      .prepare(
        `SELECT
           a.id_permohonan,
           a.nomor_permohonan,
           a.id_pemohon,
           a.nama_sesuai_paspor,
           u.email AS email_pemohon,
           a.no_paspor,
           ap.kewarganegaraan,
           vt.kode_jenis,
           vt.nama_jenis,
           vt.biaya,
           a.tgl_kedatangan,
           a.status,
           a.tgl_pengajuan,
           p.nomor_bukti,
           p.status_bayar,
           v.nomor_visa
         FROM applications a
         INNER JOIN visa_types vt ON vt.id_jenis = a.id_jenis
         INNER JOIN applicants ap ON ap.id_pengguna = a.id_pemohon
         INNER JOIN users u ON u.id_pengguna = a.id_pemohon
         LEFT JOIN payments p ON p.id_permohonan = a.id_permohonan
         LEFT JOIN visas v ON v.id_permohonan = a.id_permohonan
         WHERE ${whereClause}
         ORDER BY a.id_permohonan DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, pageSize, offset) as Array<{
      id_permohonan: number;
      nomor_permohonan: string;
      id_pemohon: number;
      nama_sesuai_paspor: string;
      email_pemohon: string;
      no_paspor: string;
      kewarganegaraan: string;
      kode_jenis: string;
      nama_jenis: string;
      biaya: number;
      tgl_kedatangan: string;
      status: string;
      tgl_pengajuan: string;
      nomor_bukti: string | null;
      status_bayar: string | null;
      nomor_visa: string | null;
    }>;

    return {
      items: rows.map((r) => ({
        idPermohonan: r.id_permohonan,
        nomorPermohonan: r.nomor_permohonan,
        idPemohon: r.id_pemohon,
        namaSesuaiPaspor: r.nama_sesuai_paspor,
        emailPemohon: r.email_pemohon,
        noPaspor: r.no_paspor,
        kewarganegaraan: r.kewarganegaraan,
        kodeJenis: r.kode_jenis,
        namaJenis: r.nama_jenis,
        biaya: r.biaya,
        tglKedatangan: r.tgl_kedatangan,
        status: r.status,
        tglPengajuan: r.tgl_pengajuan,
        nomorBukti: r.nomor_bukti,
        statusBayar: r.status_bayar,
        nomorVisa: r.nomor_visa
      })),
      total,
      page,
      pageSize,
      totalPages
    };
  }

  ambilDetailPengajuan(
    idPermohonan: number,
    lang: SupportedLanguage = 'id'
  ): { detail: DetailPermohonanLengkap; qrSvg: string | null; urlVerifikasi: string | null } | null {
    const detail = this.kontrolPermohonan.ambilDetailLengkap(idPermohonan, lang);
    if (!detail) {
      return null;
    }
    const urlVerifikasi = detail.visa ? `/verifikasi-evisa/${detail.visa.kodeQr}` : null;
    const qrSvg =
      detail.visa && urlVerifikasi
        ? renderQrSvg(urlVerifikasi, {
            size: 160,
            label: translate(lang, 'evisa.qrAriaLabel', { visa: detail.visa.nomorVisa })
          })
        : null;
    return { detail, qrSvg, urlVerifikasi };
  }

  eksporLaporanCsv(lang: SupportedLanguage = 'id'): string {
    const report = this.ambilRingkasan();
    const lines: string[] = [
      'Kode Jenis,Nama Jenis Visa,Total Pengajuan,Disetujui,Menunggu Verifikasi,Perlu Perbaikan,Menunggu Pembayaran,Draf,Ditolak,Total Pembayaran Lunas (Rp)'
    ];
    for (const row of report.rekapPerJenisVisa) {
      const visaName = translateVisaName(lang, row.kodeJenis, row.namaJenis).replace(/"/g, '""');
      lines.push(
        `"${row.kodeJenis}","${visaName}",${row.totalPengajuan},${row.disetujui},${row.menungguVerifikasi},${row.perluPerbaikan},${row.menungguPembayaran},${row.draf},${row.ditolak},${row.totalBayar}`
      );
    }
    lines.push('');
    lines.push(`"Total Pemohon",${report.counts.totalPemohon}`);
    lines.push(`"Total Akun Pemohon",${report.counts.totalAkunPemohon}`);
    lines.push(`"Total Pengajuan",${report.counts.totalPengajuan}`);
    lines.push(`"Total Disetujui",${report.counts.disetujui}`);
    lines.push(`"Total Pembayaran Lunas",${report.counts.totalPembayaranLunas}`);
    lines.push(`"Total Verifikasi",${report.counts.totalVerifikasi}`);
    lines.push(`"Total e-Visa",${report.counts.totalEvisa}`);
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }
}
