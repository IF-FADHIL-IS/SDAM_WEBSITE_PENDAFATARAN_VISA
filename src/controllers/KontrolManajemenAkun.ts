import { DatabaseSync } from 'node:sqlite';
import { PasswordService } from '../services/PasswordService';

export type PeranAkun = 'PEMOHON' | 'PETUGAS' | 'ADMIN';
export type StatusAkunFilter = 'SEMUA' | 'AKTIF' | 'NONAKTIF' | 'DIHAPUS';

export interface AkunListItem {
  idPengguna: number;
  nama: string;
  email: string;
  peran: PeranAkun;
  aktif: boolean;
  dihapus: boolean;
  deletedAt: string | null;
  createdAt: string;
  noPaspor: string | null;
  nip: string | null;
  jabatan: string | null;
}

export interface AkunDetail extends AkunListItem {
  kewarganegaraan: string | null;
  tglLahir: string | null;
  statusLabel: string;
}

export interface DaftarAkunResult {
  items: AkunListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface InputAkun {
  nama?: string;
  email?: string;
  peran?: string;
  kata_sandi?: string;
  kewarganegaraan?: string;
  no_paspor?: string;
  tgl_lahir?: string;
  nip?: string;
  jabatan?: string;
}

export interface OpsiBatasAkun {
  batasPeran?: PeranAkun;
}

export type HasilAksiAkun =
  | { sukses: true; pesan: string; idPengguna: number }
  | { sukses: false; pesan: string };

interface BarisAkun {
  id_pengguna: number;
  nama: string;
  email: string;
  peran: PeranAkun;
  status_aktif: number;
  deleted_at: string | null;
  created_at: string;
  kewarganegaraan: string | null;
  no_paspor: string | null;
  tgl_lahir: string | null;
  status_pemohon: number | null;
  nip: string | null;
  jabatan: string | null;
}

function teks(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : '';
}

function validasiTanggalLahir(tglLahir: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tglLahir);
  if (!match) {
    return false;
  }
  const tahun = Number(match[1]);
  const bulan = Number(match[2]);
  const hari = Number(match[3]);
  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (
    tanggal.getUTCFullYear() !== tahun ||
    tanggal.getUTCMonth() + 1 !== bulan ||
    tanggal.getUTCDate() !== hari
  ) {
    return false;
  }
  return tglLahir <= new Date().toISOString().slice(0, 10);
}

function validasiKataSandi(kataSandi: string): string | null {
  if (kataSandi.length < 8 || kataSandi.length > 50) {
    return 'Kata sandi harus 8 sampai 50 karakter.';
  }
  if (!/[A-Za-z]/.test(kataSandi) || !/\d/.test(kataSandi)) {
    return 'Kata sandi harus mengandung huruf dan angka.';
  }
  return null;
}

function validasiNama(nama: string): string | null {
  if (!nama) {
    return 'Nama wajib diisi.';
  }
  if (nama.length > 100 || !/^[\p{L}\s.'-]+$/u.test(nama)) {
    return 'Nama hanya boleh berisi huruf, spasi, titik, apostrof, atau tanda hubung.';
  }
  return null;
}

function validasiEmail(email: string): string | null {
  if (!email) {
    return 'Email wajib diisi.';
  }
  if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Format email tidak valid.';
  }
  return null;
}

export class KontrolManajemenAkun {
  private readonly passwordService: PasswordService;

  constructor(private readonly db: DatabaseSync) {
    this.passwordService = new PasswordService();
  }

  private bacaBaris(id: number): BarisAkun | undefined {
    const row = this.db.prepare(`
      SELECT u.id_pengguna, u.nama, u.email, u.peran, u.status_aktif, u.deleted_at,
             u.created_at, ap.kewarganegaraan, ap.no_paspor, ap.tgl_lahir,
             ap.status_aktif AS status_pemohon, o.nip, o.jabatan
      FROM users u
      LEFT JOIN applicants ap ON ap.id_pengguna = u.id_pengguna
      LEFT JOIN officers o ON o.id_pengguna = u.id_pengguna
      WHERE u.id_pengguna = ?
    `).get(id) as BarisAkun | undefined;
    return row ? { ...row } : undefined;
  }

  private keListItem(row: BarisAkun): AkunListItem {
    const dihapus = row.deleted_at !== null;
    const aktif =
      !dihapus &&
      row.status_aktif === 1 &&
      (row.peran !== 'PEMOHON' || row.status_pemohon === 1);
    return {
      idPengguna: row.id_pengguna,
      nama: row.nama,
      email: row.email,
      peran: row.peran,
      aktif,
      dihapus,
      deletedAt: row.deleted_at,
      createdAt: row.created_at,
      noPaspor: row.no_paspor,
      nip: row.nip,
      jabatan: row.jabatan
    };
  }

  private keDetail(row: BarisAkun): AkunDetail {
    const item = this.keListItem(row);
    return {
      ...item,
      kewarganegaraan: row.kewarganegaraan,
      tglLahir: row.tgl_lahir,
      statusLabel: item.dihapus ? 'Dihapus' : item.aktif ? 'Aktif' : 'Nonaktif'
    };
  }

  daftarAkun(options: {
    q?: string;
    peran?: string;
    status?: string;
    page?: number;
    pageSize?: number;
    batasPeran?: PeranAkun;
  } = {}): DaftarAkunResult {
    const q = teks(options.q);
    const status = (options.status ?? 'SEMUA').toUpperCase() as StatusAkunFilter;
    const statusValid: StatusAkunFilter[] = ['SEMUA', 'AKTIF', 'NONAKTIF', 'DIHAPUS'];
    const statusFilter = statusValid.includes(status) ? status : 'SEMUA';
    const rawPageSize = Number(options.pageSize ?? 25);
    const pageSize = [10, 25, 50, 100, 200].includes(rawPageSize) ? rawPageSize : 25;

    let peranFilter: PeranAkun | null = options.batasPeran ?? null;
    if (!peranFilter) {
      const rawPeran = (options.peran ?? 'SEMUA').toUpperCase();
      if (rawPeran === 'ADMIN' || rawPeran === 'PETUGAS' || rawPeran === 'PEMOHON') {
        peranFilter = rawPeran;
      }
    }

    const aktifExpr = `(CASE
      WHEN u.deleted_at IS NOT NULL THEN 0
      WHEN u.status_aktif = 0 THEN 0
      WHEN u.peran = 'PEMOHON' AND COALESCE(ap.status_aktif, 0) = 0 THEN 0
      ELSE 1 END)`;

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (peranFilter) {
      conditions.push('u.peran = ?');
      params.push(peranFilter);
    }

    if (statusFilter === 'AKTIF') {
      conditions.push(`${aktifExpr} = 1`);
    } else if (statusFilter === 'NONAKTIF') {
      conditions.push('u.deleted_at IS NULL');
      conditions.push(`${aktifExpr} = 0`);
    } else if (statusFilter === 'DIHAPUS') {
      conditions.push('u.deleted_at IS NOT NULL');
    } else {
      conditions.push('u.deleted_at IS NULL');
    }

    if (q) {
      const pattern = `%${q.toLowerCase()}%`;
      conditions.push(`(
        LOWER(u.nama) LIKE ? OR LOWER(u.email) LIKE ? OR
        LOWER(COALESCE(ap.no_paspor, '')) LIKE ? OR
        LOWER(COALESCE(o.nip, '')) LIKE ?
      )`);
      params.push(pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromClause = `
      FROM users u
      LEFT JOIN applicants ap ON ap.id_pengguna = u.id_pengguna
      LEFT JOIN officers o ON o.id_pengguna = u.id_pengguna
      ${whereClause}
    `;

    const total = (
      this.db.prepare(`SELECT COUNT(*) AS c ${fromClause}`).get(...params) as { c: number }
    ).c;

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const requestedPage = Number(options.page ?? 1);
    const page = Number.isFinite(requestedPage)
      ? Math.min(totalPages, Math.max(1, Math.trunc(requestedPage)))
      : 1;
    const offset = (page - 1) * pageSize;

    const rows = this.db.prepare(`
      SELECT u.id_pengguna, u.nama, u.email, u.peran, u.status_aktif, u.deleted_at,
             u.created_at, ap.kewarganegaraan, ap.no_paspor, ap.tgl_lahir,
             ap.status_aktif AS status_pemohon, o.nip, o.jabatan
      ${fromClause}
      ORDER BY
        CASE u.peran WHEN 'ADMIN' THEN 1 WHEN 'PETUGAS' THEN 2 ELSE 3 END,
        u.id_pengguna ASC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset) as unknown as BarisAkun[];

    return {
      items: rows.map((row) => this.keListItem({ ...row })),
      total,
      page,
      pageSize,
      totalPages
    };
  }

  ambilDetail(id: number, batasPeran?: PeranAkun): AkunDetail | null {
    const row = this.bacaBaris(id);
    if (!row) {
      return null;
    }
    if (batasPeran && row.peran !== batasPeran) {
      return null;
    }
    return this.keDetail(row);
  }

  private validasiInputUmum(data: InputAkun): { nama: string; email: string; pesan?: string } {
    const nama = teks(data.nama);
    const email = teks(data.email).toLowerCase();
    const pesanNama = validasiNama(nama);
    if (pesanNama) {
      return { nama, email, pesan: pesanNama };
    }
    const pesanEmail = validasiEmail(email);
    if (pesanEmail) {
      return { nama, email, pesan: pesanEmail };
    }
    return { nama, email };
  }

  private validasiInputPeran(
    peran: PeranAkun,
    data: InputAkun
  ): { kewarganegaraan: string; noPaspor: string; tglLahir: string; nip: string; jabatan: string; pesan?: string } {
    const kewarganegaraan = teks(data.kewarganegaraan);
    const noPaspor = teks(data.no_paspor).toUpperCase();
    const tglLahir = teks(data.tgl_lahir);
    const nip = teks(data.nip).toUpperCase();
    const jabatan = teks(data.jabatan);

    if (peran === 'PEMOHON') {
      if (!kewarganegaraan) {
        return { kewarganegaraan, noPaspor, tglLahir, nip, jabatan, pesan: 'Kewarganegaraan wajib diisi.' };
      }
      if (!/^[A-Z0-9]{6,9}$/.test(noPaspor)) {
        return { kewarganegaraan, noPaspor, tglLahir, nip, jabatan, pesan: 'Nomor paspor harus 6 sampai 9 karakter huruf/angka.' };
      }
      if (!validasiTanggalLahir(tglLahir)) {
        return { kewarganegaraan, noPaspor, tglLahir, nip, jabatan, pesan: 'Tanggal lahir tidak valid.' };
      }
    }

    if (peran === 'PETUGAS') {
      if (!/^[A-Z0-9-]{8,30}$/.test(nip)) {
        return { kewarganegaraan, noPaspor, tglLahir, nip, jabatan, pesan: 'NIP harus 8 sampai 30 karakter huruf, angka, atau tanda hubung.' };
      }
      if (!jabatan || jabatan.length > 100) {
        return { kewarganegaraan, noPaspor, tglLahir, nip, jabatan, pesan: 'Jabatan wajib diisi maksimal 100 karakter.' };
      }
    }

    return { kewarganegaraan, noPaspor, tglLahir, nip, jabatan };
  }

  async buatAkun(data: InputAkun, opsi: OpsiBatasAkun = {}): Promise<HasilAksiAkun> {
    const rawPeran = (data.peran ?? 'PEMOHON').toUpperCase();
    let peran: PeranAkun;
    if (opsi.batasPeran) {
      peran = opsi.batasPeran;
    } else if (rawPeran === 'ADMIN' || rawPeran === 'PETUGAS' || rawPeran === 'PEMOHON') {
      peran = rawPeran;
    } else {
      return { sukses: false, pesan: 'Peran akun tidak valid.' };
    }

    const umum = this.validasiInputUmum(data);
    if (umum.pesan) {
      return { sukses: false, pesan: umum.pesan };
    }

    const kataSandi = teks(data.kata_sandi);
    const pesanSandi = validasiKataSandi(kataSandi);
    if (pesanSandi) {
      return { sukses: false, pesan: pesanSandi };
    }

    const detailPeran = this.validasiInputPeran(peran, data);
    if (detailPeran.pesan) {
      return { sukses: false, pesan: detailPeran.pesan };
    }

    const emailDipakai = this.db.prepare(
      'SELECT 1 AS ada FROM users WHERE LOWER(email) = LOWER(?)'
    ).get(umum.email);
    if (emailDipakai) {
      return { sukses: false, pesan: 'Email sudah terdaftar.' };
    }

    if (peran === 'PEMOHON') {
      const pasporDipakai = this.db.prepare(
        'SELECT 1 AS ada FROM applicants WHERE no_paspor = ?'
      ).get(detailPeran.noPaspor);
      if (pasporDipakai) {
        return { sukses: false, pesan: 'Nomor paspor sudah terdaftar.' };
      }
    }

    if (peran === 'PETUGAS') {
      const nipDipakai = this.db.prepare(
        'SELECT 1 AS ada FROM officers WHERE nip = ?'
      ).get(detailPeran.nip);
      if (nipDipakai) {
        return { sukses: false, pesan: 'NIP sudah terdaftar.' };
      }
    }

    const hash = await this.passwordService.hash(kataSandi);
    const sekarang = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const hasil = this.db.prepare(`
        INSERT INTO users (nama, email, kata_sandi, peran, status_aktif, deleted_at, created_at)
        VALUES (?, ?, ?, ?, 1, NULL, ?)
      `).run(umum.nama, umum.email, hash, peran, sekarang);

      const idPengguna = Number(hasil.lastInsertRowid);

      if (peran === 'PEMOHON') {
        this.db.prepare(`
          INSERT INTO applicants
            (id_pengguna, kewarganegaraan, no_paspor, tgl_lahir, status_aktif, token_aktivasi, token_kadaluarsa)
          VALUES (?, ?, ?, ?, 1, NULL, NULL)
        `).run(
          idPengguna,
          detailPeran.kewarganegaraan,
          detailPeran.noPaspor,
          detailPeran.tglLahir
        );
      } else if (peran === 'PETUGAS') {
        this.db.prepare(`
          INSERT INTO officers (id_pengguna, nip, jabatan)
          VALUES (?, ?, ?)
        `).run(idPengguna, detailPeran.nip, detailPeran.jabatan);
      }

      this.db.exec('COMMIT');
      return { sukses: true, pesan: 'Akun berhasil dibuat.', idPengguna };
    } catch (error) {
      this.db.exec('ROLLBACK');
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        return { sukses: false, pesan: 'Email, paspor, atau NIP sudah terdaftar.' };
      }
      throw error;
    }
  }

  async ubahAkun(
    id: number,
    data: InputAkun,
    opsi: OpsiBatasAkun = {}
  ): Promise<HasilAksiAkun> {
    const row = this.bacaBaris(id);
    if (!row) {
      return { sukses: false, pesan: 'Akun tidak ditemukan.' };
    }
    if (opsi.batasPeran && row.peran !== opsi.batasPeran) {
      return { sukses: false, pesan: 'Anda tidak berwenang mengubah akun ini.' };
    }
    if (row.deleted_at !== null) {
      return { sukses: false, pesan: 'Akun yang sudah dihapus tidak dapat diubah.' };
    }

    const umum = this.validasiInputUmum(data);
    if (umum.pesan) {
      return { sukses: false, pesan: umum.pesan };
    }

    const detailPeran = this.validasiInputPeran(row.peran, data);
    if (detailPeran.pesan) {
      return { sukses: false, pesan: detailPeran.pesan };
    }

    const emailDipakai = this.db.prepare(
      'SELECT 1 AS ada FROM users WHERE LOWER(email) = LOWER(?) AND id_pengguna <> ?'
    ).get(umum.email, id);
    if (emailDipakai) {
      return { sukses: false, pesan: 'Email sudah digunakan akun lain.' };
    }

    if (row.peran === 'PEMOHON') {
      const pasporDipakai = this.db.prepare(
        'SELECT 1 AS ada FROM applicants WHERE no_paspor = ? AND id_pengguna <> ?'
      ).get(detailPeran.noPaspor, id);
      if (pasporDipakai) {
        return { sukses: false, pesan: 'Nomor paspor sudah digunakan akun lain.' };
      }
    }

    if (row.peran === 'PETUGAS') {
      const nipDipakai = this.db.prepare(
        'SELECT 1 AS ada FROM officers WHERE nip = ? AND id_pengguna <> ?'
      ).get(detailPeran.nip, id);
      if (nipDipakai) {
        return { sukses: false, pesan: 'NIP sudah digunakan akun lain.' };
      }
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('UPDATE users SET nama = ?, email = ? WHERE id_pengguna = ?')
        .run(umum.nama, umum.email, id);

      if (row.peran === 'PEMOHON') {
        this.db.prepare(`
          UPDATE applicants
          SET kewarganegaraan = ?, no_paspor = ?, tgl_lahir = ?
          WHERE id_pengguna = ?
        `).run(
          detailPeran.kewarganegaraan,
          detailPeran.noPaspor,
          detailPeran.tglLahir,
          id
        );
      } else if (row.peran === 'PETUGAS') {
        this.db.prepare('UPDATE officers SET nip = ?, jabatan = ? WHERE id_pengguna = ?')
          .run(detailPeran.nip, detailPeran.jabatan, id);
      }

      this.db.exec('COMMIT');
      return { sukses: true, pesan: 'Data akun berhasil diperbarui.', idPengguna: id };
    } catch (error) {
      this.db.exec('ROLLBACK');
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        return { sukses: false, pesan: 'Email, paspor, atau NIP sudah terdaftar.' };
      }
      throw error;
    }
  }

  private jumlahAdminAktif(kecualiId?: number): number {
    const row = kecualiId
      ? this.db.prepare(`
          SELECT COUNT(*) AS c FROM users
          WHERE peran = 'ADMIN' AND status_aktif = 1 AND deleted_at IS NULL AND id_pengguna <> ?
        `).get(kecualiId) as { c: number }
      : this.db.prepare(`
          SELECT COUNT(*) AS c FROM users
          WHERE peran = 'ADMIN' AND status_aktif = 1 AND deleted_at IS NULL
        `).get() as { c: number };
    return row.c;
  }

  ubahStatus(
    id: number,
    aktif: boolean,
    opsi: OpsiBatasAkun = {}
  ): HasilAksiAkun {
    const row = this.bacaBaris(id);
    if (!row) {
      return { sukses: false, pesan: 'Akun tidak ditemukan.' };
    }
    if (opsi.batasPeran && row.peran !== opsi.batasPeran) {
      return { sukses: false, pesan: 'Anda tidak berwenang mengubah akun ini.' };
    }
    if (row.deleted_at !== null) {
      return { sukses: false, pesan: 'Akun yang sudah dihapus tidak dapat diaktifkan kembali.' };
    }

    const item = this.keListItem(row);
    if (!aktif && row.peran === 'ADMIN' && item.aktif && this.jumlahAdminAktif(id) === 0) {
      return { sukses: false, pesan: 'Minimal harus ada satu admin aktif.' };
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('UPDATE users SET status_aktif = ? WHERE id_pengguna = ?')
        .run(aktif ? 1 : 0, id);
      if (row.peran === 'PEMOHON') {
        this.db.prepare('UPDATE applicants SET status_aktif = ? WHERE id_pengguna = ?')
          .run(aktif ? 1 : 0, id);
      }
      this.db.exec('COMMIT');
      return {
        sukses: true,
        pesan: aktif ? 'Akun berhasil diaktifkan.' : 'Akun berhasil dinonaktifkan.',
        idPengguna: id
      };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  async resetKataSandi(
    id: number,
    kataSandiBaru: string,
    opsi: OpsiBatasAkun = {}
  ): Promise<HasilAksiAkun> {
    const row = this.bacaBaris(id);
    if (!row) {
      return { sukses: false, pesan: 'Akun tidak ditemukan.' };
    }
    if (opsi.batasPeran && row.peran !== opsi.batasPeran) {
      return { sukses: false, pesan: 'Anda tidak berwenang mengubah akun ini.' };
    }
    if (row.deleted_at !== null) {
      return { sukses: false, pesan: 'Akun yang sudah dihapus tidak dapat diubah.' };
    }

    const pesanSandi = validasiKataSandi(kataSandiBaru);
    if (pesanSandi) {
      return { sukses: false, pesan: pesanSandi };
    }

    const hash = await this.passwordService.hash(kataSandiBaru);
    this.db.prepare(`
      UPDATE users
      SET kata_sandi = ?, gagal_login = 0, terkunci_sampai = NULL
      WHERE id_pengguna = ?
    `).run(hash, id);

    return { sukses: true, pesan: 'Kata sandi berhasil direset.', idPengguna: id };
  }

  hapusAkun(id: number, opsi: OpsiBatasAkun = {}): HasilAksiAkun {
    const row = this.bacaBaris(id);
    if (!row) {
      return { sukses: false, pesan: 'Akun tidak ditemukan.' };
    }
    if (opsi.batasPeran && row.peran !== opsi.batasPeran) {
      return { sukses: false, pesan: 'Anda tidak berwenang menghapus akun ini.' };
    }
    if (row.deleted_at !== null) {
      return { sukses: false, pesan: 'Akun sudah dihapus.' };
    }

    const item = this.keListItem(row);
    if (row.peran === 'ADMIN' && item.aktif && this.jumlahAdminAktif(id) === 0) {
      return { sukses: false, pesan: 'Minimal harus ada satu admin aktif.' };
    }

    const sekarang = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare(`
        UPDATE users
        SET deleted_at = ?, status_aktif = 0
        WHERE id_pengguna = ?
      `).run(sekarang, id);
      if (row.peran === 'PEMOHON') {
        this.db.prepare('UPDATE applicants SET status_aktif = 0 WHERE id_pengguna = ?')
          .run(id);
      }
      this.db.exec('COMMIT');
      return { sukses: true, pesan: 'Akun berhasil dihapus (data riwayat tetap tersimpan).', idPengguna: id };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  private adaProfilPemohon(id: number): boolean {
    return Boolean(
      this.db.prepare('SELECT 1 AS ada FROM applicants WHERE id_pengguna = ?').get(id)
    );
  }

  private adaProfilPetugas(id: number): boolean {
    return Boolean(
      this.db.prepare('SELECT 1 AS ada FROM officers WHERE id_pengguna = ?').get(id)
    );
  }

  private hitungRelasiData(
    id: number,
    peran: PeranAkun
  ): { total: number; rincian: string } {
    const pengajuan =
      peran === 'PEMOHON'
        ? (
            this.db
              .prepare('SELECT COUNT(*) AS c FROM applications WHERE id_pemohon = ?')
              .get(id) as { c: number }
          ).c
        : 0;
    const verifikasi =
      peran === 'PETUGAS'
        ? (
            this.db
              .prepare('SELECT COUNT(*) AS c FROM verifications WHERE id_petugas = ?')
              .get(id) as { c: number }
          ).c
        : 0;
    const notifikasi = (
      this.db
        .prepare('SELECT COUNT(*) AS c FROM notifications WHERE id_pengguna = ?')
        .get(id) as { c: number }
    ).c;

    const bagian: string[] = [];
    if (pengajuan > 0) {
      bagian.push(`${pengajuan} pengajuan`);
    }
    if (verifikasi > 0) {
      bagian.push(`${verifikasi} verifikasi`);
    }
    if (notifikasi > 0) {
      bagian.push(`${notifikasi} notifikasi`);
    }

    return {
      total: pengajuan + verifikasi + notifikasi,
      rincian: bagian.join(', ')
    };
  }

  pulihkanAkun(id: number, opsi: OpsiBatasAkun = {}): HasilAksiAkun {
    const row = this.bacaBaris(id);
    if (!row) {
      return { sukses: false, pesan: 'Akun tidak ditemukan.' };
    }
    if (opsi.batasPeran && row.peran !== opsi.batasPeran) {
      return { sukses: false, pesan: 'Anda tidak berwenang memulihkan akun ini.' };
    }
    if (row.deleted_at === null) {
      return { sukses: false, pesan: 'Akun ini tidak dalam status terhapus.' };
    }

    if (row.peran === 'PEMOHON' && !this.adaProfilPemohon(id)) {
      return {
        sukses: false,
        pesan: 'Data profil pemohon tidak ditemukan; akun tidak dapat dipulihkan.'
      };
    }
    if (row.peran === 'PETUGAS' && !this.adaProfilPetugas(id)) {
      return {
        sukses: false,
        pesan: 'Data profil petugas tidak ditemukan; akun tidak dapat dipulihkan.'
      };
    }

    const konflikEmail = this.db
      .prepare(`
        SELECT 1 AS ada FROM users
        WHERE LOWER(email) = LOWER(?) AND id_pengguna <> ? AND deleted_at IS NULL
      `)
      .get(row.email, id);
    if (konflikEmail) {
      return {
        sukses: false,
        pesan: 'Email akun ini sudah dipakai akun aktif lain; pemulihan dibatalkan.'
      };
    }

    if (row.peran === 'PEMOHON') {
      const konflikPaspor = this.db
        .prepare('SELECT 1 AS ada FROM applicants WHERE no_paspor = ? AND id_pengguna <> ?')
        .get(row.no_paspor ?? '', id);
      if (konflikPaspor) {
        return {
          sukses: false,
          pesan: 'Nomor paspor akun ini sudah dipakai akun lain; pemulihan dibatalkan.'
        };
      }
    }

    if (row.peran === 'PETUGAS') {
      const konflikNip = this.db
        .prepare('SELECT 1 AS ada FROM officers WHERE nip = ? AND id_pengguna <> ?')
        .get(row.nip ?? '', id);
      if (konflikNip) {
        return {
          sukses: false,
          pesan: 'NIP akun ini sudah dipakai akun lain; pemulihan dibatalkan.'
        };
      }
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('UPDATE users SET deleted_at = NULL, status_aktif = 1 WHERE id_pengguna = ?')
        .run(id);
      if (row.peran === 'PEMOHON') {
        this.db.prepare('UPDATE applicants SET status_aktif = 1 WHERE id_pengguna = ?').run(id);
      }
      this.db.exec('COMMIT');
      return { sukses: true, pesan: 'Akun berhasil dipulihkan.', idPengguna: id };
    } catch (error) {
      this.db.exec('ROLLBACK');
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        return { sukses: false, pesan: 'Pemulihan dibatalkan karena ada konflik data unik.' };
      }
      throw error;
    }
  }

  hapusPermanen(id: number, opsi: OpsiBatasAkun = {}): HasilAksiAkun {
    const row = this.bacaBaris(id);
    if (!row) {
      return { sukses: false, pesan: 'Akun tidak ditemukan.' };
    }
    if (opsi.batasPeran && row.peran !== opsi.batasPeran) {
      return { sukses: false, pesan: 'Anda tidak berwenang menghapus permanen akun ini.' };
    }
    if (row.deleted_at === null) {
      return {
        sukses: false,
        pesan: 'Akun harus dihapus terlebih dahulu sebelum dihapus permanen.'
      };
    }

    const relasi = this.hitungRelasiData(id, row.peran);
    if (relasi.total > 0) {
      return {
        sukses: false,
        pesan: `Penghapusan permanen ditolak karena akun masih memiliki data terkait (${relasi.rincian}). Riwayat harus dipertahankan.`
      };
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('DELETE FROM users WHERE id_pengguna = ?').run(id);
      this.db.exec('COMMIT');
      return { sukses: true, pesan: 'Akun dihapus permanen.', idPengguna: id };
    } catch (error) {
      this.db.exec('ROLLBACK');
      if (error instanceof Error && error.message.includes('FOREIGN KEY')) {
        return {
          sukses: false,
          pesan: 'Penghapusan permanen ditolak karena masih ada relasi data terkait.'
        };
      }
      throw error;
    }
  }

  ubahProfilSendiri(id: number, data: InputAkun): HasilAksiAkun {
    const row = this.bacaBaris(id);
    if (!row || row.peran !== 'PEMOHON') {
      return { sukses: false, pesan: 'Profil pemohon tidak ditemukan.' };
    }
    if (row.deleted_at !== null || row.status_aktif !== 1) {
      return { sukses: false, pesan: 'Akun tidak aktif atau telah dihapus.' };
    }

    const umum = this.validasiInputUmum(data);
    if (umum.pesan) {
      return { sukses: false, pesan: umum.pesan };
    }

    const detailPeran = this.validasiInputPeran('PEMOHON', data);
    if (detailPeran.pesan) {
      return { sukses: false, pesan: detailPeran.pesan };
    }

    const emailDipakai = this.db.prepare(
      'SELECT 1 AS ada FROM users WHERE LOWER(email) = LOWER(?) AND id_pengguna <> ?'
    ).get(umum.email, id);
    if (emailDipakai) {
      return { sukses: false, pesan: 'Email sudah digunakan akun lain.' };
    }

    const pasporDipakai = this.db.prepare(
      'SELECT 1 AS ada FROM applicants WHERE no_paspor = ? AND id_pengguna <> ?'
    ).get(detailPeran.noPaspor, id);
    if (pasporDipakai) {
      return { sukses: false, pesan: 'Nomor paspor sudah digunakan akun lain.' };
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('UPDATE users SET nama = ?, email = ? WHERE id_pengguna = ?')
        .run(umum.nama, umum.email, id);
      this.db.prepare(`
        UPDATE applicants
        SET kewarganegaraan = ?, no_paspor = ?, tgl_lahir = ?
        WHERE id_pengguna = ?
      `).run(
        detailPeran.kewarganegaraan,
        detailPeran.noPaspor,
        detailPeran.tglLahir,
        id
      );
      this.db.exec('COMMIT');
      return { sukses: true, pesan: 'Profil berhasil diperbarui.', idPengguna: id };
    } catch (error) {
      this.db.exec('ROLLBACK');
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        return { sukses: false, pesan: 'Email atau nomor paspor sudah terdaftar.' };
      }
      throw error;
    }
  }

  async ubahKataSandiSendiri(
    id: number,
    kataSandiSaatIni: string,
    kataSandiBaru: string
  ): Promise<HasilAksiAkun> {
    const row = this.db.prepare(
      'SELECT * FROM users WHERE id_pengguna = ? AND peran = ?'
    ).get(id, 'PEMOHON') as
      | { kata_sandi: string; status_aktif: number; deleted_at: string | null }
      | undefined;

    if (!row || row.deleted_at !== null || row.status_aktif !== 1) {
      return { sukses: false, pesan: 'Akun tidak aktif atau tidak ditemukan.' };
    }

    const cocok = await this.passwordService.verify(kataSandiSaatIni, row.kata_sandi);
    if (!cocok) {
      return { sukses: false, pesan: 'Kata sandi saat ini tidak sesuai.' };
    }

    const pesanSandi = validasiKataSandi(kataSandiBaru);
    if (pesanSandi) {
      return { sukses: false, pesan: pesanSandi };
    }

    const hash = await this.passwordService.hash(kataSandiBaru);
    this.db.prepare(`
      UPDATE users
      SET kata_sandi = ?, gagal_login = 0, terkunci_sampai = NULL
      WHERE id_pengguna = ?
    `).run(hash, id);

    return { sukses: true, pesan: 'Kata sandi berhasil diubah.', idPengguna: id };
  }
}
