PRAGMA foreign_keys = ON;

-- 1. Entity Pengguna (abstrak)
CREATE TABLE IF NOT EXISTS users (
  id_pengguna     INTEGER PRIMARY KEY AUTOINCREMENT,
  nama            TEXT    NOT NULL,
  email           TEXT    NOT NULL UNIQUE,
  kata_sandi      TEXT    NOT NULL,
  peran           TEXT    NOT NULL CHECK (peran IN ('PEMOHON', 'PETUGAS', 'ADMIN')),
  status_aktif    INTEGER NOT NULL DEFAULT 1 CHECK (status_aktif IN (0, 1)),
  deleted_at      TEXT    NULL,
  gagal_login     INTEGER NOT NULL DEFAULT 0,
  terkunci_sampai TEXT    NULL,
  created_at      TEXT    NOT NULL
);

-- 2. Entity Pemohon (generalisasi dari Pengguna)
CREATE TABLE IF NOT EXISTS applicants (
  id_pengguna     INTEGER PRIMARY KEY,
  kewarganegaraan TEXT    NOT NULL,
  no_paspor       TEXT    NOT NULL UNIQUE,
  tgl_lahir       TEXT    NOT NULL,
  status_aktif    INTEGER NOT NULL DEFAULT 0 CHECK (status_aktif IN (0, 1)),
  token_aktivasi  TEXT    NULL,
  token_kadaluarsa TEXT   NULL,
  FOREIGN KEY (id_pengguna) REFERENCES users(id_pengguna) ON DELETE CASCADE
);

-- 3. Entity Petugas (generalisasi dari Pengguna, seeded)
CREATE TABLE IF NOT EXISTS officers (
  id_pengguna INTEGER PRIMARY KEY,
  nip         TEXT    NOT NULL UNIQUE,
  jabatan     TEXT    NOT NULL,
  FOREIGN KEY (id_pengguna) REFERENCES users(id_pengguna) ON DELETE CASCADE
);

-- 4. Entity JenisVisa (4 jenis visa simulasi prototipe)
CREATE TABLE IF NOT EXISTS visa_types (
  id_jenis                 INTEGER PRIMARY KEY AUTOINCREMENT,
  kode_jenis               TEXT    NOT NULL UNIQUE,
  nama_jenis               TEXT    NOT NULL,
  biaya                    REAL    NOT NULL,
  masa_berlaku             INTEGER NOT NULL,
  negara_dikecualikan_json TEXT    NOT NULL DEFAULT '[]'
);

-- 5. Daftar Persyaratan Dokumen per JenisVisa (mendukung JenisVisa.getPersyaratan())
CREATE TABLE IF NOT EXISTS visa_requirements (
  id_syarat        INTEGER PRIMARY KEY AUTOINCREMENT,
  id_jenis         INTEGER NOT NULL,
  kode_dokumen     TEXT    NOT NULL,
  nama_dokumen     TEXT    NOT NULL,
  format_diizinkan TEXT    NOT NULL,
  maks_ukuran_byte INTEGER NOT NULL DEFAULT 2097152,
  wajib            INTEGER NOT NULL DEFAULT 1 CHECK (wajib IN (0, 1)),
  urutan           INTEGER NOT NULL DEFAULT 1,
  UNIQUE (id_jenis, kode_dokumen),
  FOREIGN KEY (id_jenis) REFERENCES visa_types(id_jenis) ON DELETE CASCADE
);

-- 6. Entity Permohonan
CREATE TABLE IF NOT EXISTS applications (
  id_permohonan      INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_permohonan   TEXT    NOT NULL UNIQUE,
  id_pemohon         INTEGER NOT NULL,
  id_jenis           INTEGER NOT NULL,
  nama_sesuai_paspor TEXT    NOT NULL,
  no_paspor          TEXT    NOT NULL,
  tgl_lahir          TEXT    NOT NULL,
  tgl_berlaku_paspor TEXT    NOT NULL,
  tgl_kedatangan     TEXT    NOT NULL,
  tujuan             TEXT    NOT NULL,
  alamat_tinggal     TEXT    NOT NULL,
  status             TEXT    NOT NULL CHECK (
    status IN (
      'Draf',
      'Menunggu Pembayaran',
      'Menunggu Verifikasi',
      'Perlu Perbaikan',
      'Disetujui',
      'Ditolak'
    )
  ),
  tgl_pengajuan      TEXT    NOT NULL,
  updated_at         TEXT    NOT NULL,
  FOREIGN KEY (id_pemohon) REFERENCES applicants(id_pengguna),
  FOREIGN KEY (id_jenis)   REFERENCES visa_types(id_jenis)
);

-- 7. Entity Berkas (komposisi terhadap Permohonan)
CREATE TABLE IF NOT EXISTS documents (
  id_berkas     INTEGER PRIMARY KEY AUTOINCREMENT,
  id_permohonan INTEGER NOT NULL,
  id_syarat     INTEGER NOT NULL,
  jenis_berkas  TEXT    NOT NULL,
  nama_file     TEXT    NOT NULL,
  path_file     TEXT    NOT NULL,
  mime_type     TEXT    NOT NULL,
  ukuran        INTEGER NOT NULL CHECK (ukuran > 0 AND ukuran <= 2097152),
  status_berkas TEXT    NOT NULL DEFAULT 'Terunggah' CHECK (
    status_berkas IN ('Terunggah', 'Sesuai', 'Tidak Sesuai')
  ),
  uploaded_at   TEXT    NOT NULL,
  FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE,
  FOREIGN KEY (id_syarat)     REFERENCES visa_requirements(id_syarat)
);

-- 8. Entity Pembayaran (asosiasi 1 ke 0..1 terhadap Permohonan)
CREATE TABLE IF NOT EXISTS payments (
  id_pembayaran INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_bukti   TEXT    NOT NULL UNIQUE,
  id_permohonan INTEGER NOT NULL UNIQUE,
  jumlah        REAL    NOT NULL,
  metode        TEXT    NOT NULL,
  tgl_bayar     TEXT    NOT NULL,
  status_bayar  TEXT    NOT NULL CHECK (status_bayar IN ('Lunas Simulasi', 'Gagal Simulasi')),
  FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE
);

-- 9. Entity Verifikasi (asosiasi 1 ke 0..* terhadap Permohonan & Petugas)
CREATE TABLE IF NOT EXISTS verifications (
  id_verifikasi  INTEGER PRIMARY KEY AUTOINCREMENT,
  id_permohonan  INTEGER NOT NULL,
  id_petugas     INTEGER NOT NULL,
  tgl_verifikasi TEXT    NOT NULL,
  hasil          TEXT    NOT NULL CHECK (hasil IN ('Lengkap', 'Perlu Perbaikan', 'Disetujui', 'Ditolak')),
  catatan        TEXT    NULL,
  FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE,
  FOREIGN KEY (id_petugas)    REFERENCES officers(id_pengguna)
);

-- 10. Entity Visa (asosiasi 1 ke 0..1 terhadap Permohonan)
CREATE TABLE IF NOT EXISTS visas (
  id_visa              INTEGER PRIMARY KEY AUTOINCREMENT,
  nomor_visa           TEXT    NOT NULL UNIQUE,
  id_permohonan        INTEGER NOT NULL UNIQUE,
  id_jenis             INTEGER NOT NULL,
  tgl_terbit           TEXT    NOT NULL,
  masa_berlaku         TEXT    NOT NULL,
  kode_qr              TEXT    NOT NULL,
  waktu_unduh_pertama  TEXT    NULL,
  waktu_unduh_terakhir TEXT    NULL,
  jumlah_unduh         INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE,
  FOREIGN KEY (id_jenis)      REFERENCES visa_types(id_jenis)
);

-- 11. Entity Notifikasi (simulasi dalam aplikasi)
CREATE TABLE IF NOT EXISTS notifications (
  id_notifikasi INTEGER PRIMARY KEY AUTOINCREMENT,
  id_pengguna   INTEGER NOT NULL,
  id_permohonan INTEGER NULL,
  subjek        TEXT    NOT NULL,
  pesan         TEXT    NOT NULL,
  saluran       TEXT    NOT NULL CHECK (saluran IN ('dashboard', 'email_simulasi')),
  tautan_aksi   TEXT    NULL,
  sudah_dibaca  INTEGER NOT NULL DEFAULT 0 CHECK (sudah_dibaca IN (0, 1)),
  waktu_kirim   TEXT    NOT NULL,
  FOREIGN KEY (id_pengguna)   REFERENCES users(id_pengguna) ON DELETE CASCADE,
  FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE
);

-- Indeks untuk kinerja kueri antrean & filter
CREATE INDEX IF NOT EXISTS idx_applications_pemohon ON applications(id_pemohon);
CREATE INDEX IF NOT EXISTS idx_applications_status  ON applications(status);
CREATE INDEX IF NOT EXISTS idx_documents_permohonan ON documents(id_permohonan);
CREATE INDEX IF NOT EXISTS idx_verifications_perm   ON verifications(id_permohonan);
CREATE INDEX IF NOT EXISTS idx_notifications_user   ON notifications(id_pengguna);
