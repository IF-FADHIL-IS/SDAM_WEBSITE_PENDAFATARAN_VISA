# Rencana Konstruksi Aplikasi
**Proyek:** Sistem Informasi Pengajuan dan Verifikasi Visa Indonesia (Prototipe Berbasis Web)  
**Stack Teknologi Disetujui:** TypeScript + Node.js `v26.14.0` + Express.js + EJS + HTML5/CSS3/JS + SQLite (`node:sqlite`) — Arsitektur Monolith Layered MVC (selaras Boundary–Control–Entity `Tugas 10R`)  
**Rujukan Dokumen:**  
- [rancangan-terpadu-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/rancangan-terpadu-sdam-visa.md)  
- [desain-input-output-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-input-output-sdam-visa.md)  
- [arsitektur-teknologi-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/arsitektur-teknologi-sdam-visa.md)  
- [planning/desain-visual/](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/index.html) (`I-1`–`I-7`, `O-1`–`O-6`)  
**Status:** Rencana Konstruksi *(Belum Ada Kode/DB Dibuat — Menunggu Persetujuan Sebelum Mulai Coding)*

---

## 0. Hasil Verifikasi Kompatibilitas `node:sqlite` pada Node.js `v26.14.0`
Sebelum menetapkan `node:sqlite` sebagai modul database final, telah dilakukan uji kompatibilitas langsung secara *in-memory* pada runtime lokal:
- **Runtime teruji:** Node.js `v26.14.0`.
- **Hasil pengujian:** `require('node:sqlite')` tersedia secara bawaan dengan ekspor `Database`, `DatabaseSync`, `Statement`, `StatementSync`, `Session`, `constants`, dan `backup`.
- **Dukungan fitur:** `PRAGMA foreign_keys = ON`, `db.exec()`, dan `db.prepare(...).run()/get()` berjalan normal tanpa error atau kebutuhan kompilasi C++ (`node-gyp`).
- **Catatan teknis untuk konstruksi:** Baris hasil kueri `node:sqlite` bertipe `[Object: null prototype]`. Oleh karena itu, lapisan repository/entity akan memetakan hasil kueri ke objek TypeScript biasa (`{ ...row }`) agar aman digunakan pada template EJS dan serialisasi JSON.

> **Penegasan Batasan Prototipe:** Seluruh biaya visa, masa berlaku, persyaratan dokumen, pembayaran simulasi (`UC-2.4`), tautan aktivasi/notifikasi simulasi, dan pembuatan dokumen e-Visa PDF beserta kode QR (`UC-3.2`, `UC-4.2`) adalah **simulasi prototipe untuk demonstrasi proyek UAS SDAM**, bukan transaksi keuangan maupun layanan/dokumen resmi Direktorat Jenderal Imigrasi RI.

---

## 1. Struktur Direktori Proyek Final

```text
C:\PROJECT_AI\SDAM_VISA\
├── .git\                           # Repository Git lokal (branch main, tanpa remote/push)
├── .gitignore                      # Mengabaikan node_modules/, dist/, storage/database/*.sqlite*, storage/uploads/*, .env
├── package.json                    # Konfigurasi proyek Node.js, dependensi, dan skrip npm (dev, build, db:seed, test)
├── tsconfig.json                   # Konfigurasi TypeScript (strict, target Node 26 / CommonJS atau NodeNext)
├── docs\                           # Dokumentasi teknis, panduan pengguna, & laporan pengujian UAS
├── planning\                       # Dokumen perencanaan, pemetaan, desain I/O, arsitektur, & desain-visual (tetap utuh)
├── reference\                      # Arsip sumber SDAM & PDF dosen (read-only, tidak diubah)
├── storage\                        # Penyimpanan runtime lokal
│   ├── database\                   # Lokasi file SQLite lokal (sdam_visa.sqlite)
│   └── uploads\                    # Direktori penyimpanan berkas dokumen persyaratan (maks 2 MB/file)
├── src\
│   ├── app.ts                      # Setup Express, session, middleware global, EJS, static public, & routing
│   ├── server.ts                   # Bootstrap DB, pastikan folder storage ada, jalankan HTTP server (port 3000)
│   ├── config\
│   │   ├── env.ts                  # Konfigurasi port, session secret lokal, path DB & uploads
│   │   └── constants.ts            # Konstanta status permohonan, batas upload 2 MB, format MIME, data 4 jenis visa simulasi
│   ├── db\
│   │   ├── connection.ts           # Singleton koneksi DatabaseSync (node:sqlite) + PRAGMA foreign_keys = ON
│   │   ├── schema.sql              # DDL 11 tabel SQLite + index + constraint
│   │   └── seed.ts                 # Skrip inisialisasi skema + 4 jenis visa simulasi + syarat + akun Petugas awal
│   ├── types\
│   │   └── domain.ts               # Interface TypeScript untuk seluruh entitas, status, dan session user
│   ├── entities\                   # Pemetaan 10 Entity Class Tugas 10R (Model + Repository SQLite)
│   │   ├── PenggunaEntity.ts       # (Pengguna + Pemohon + Petugas repository)
│   │   ├── JenisVisaEntity.ts      # (JenisVisa + syarat dokumen)
│   │   ├── PermohonanEntity.ts     # (Permohonan)
│   │   ├── BerkasEntity.ts         # (Berkas)
│   │   ├── PembayaranEntity.ts     # (Pembayaran simulasi)
│   │   ├── VerifikasiEntity.ts     # (Verifikasi)
│   │   ├── VisaEntity.ts           # (Visa elektronik simulasi)
│   │   └── NotifikasiEntity.ts     # (Notifikasi simulasi)
│   ├── middlewares\
│   │   ├── authMiddleware.ts       # requireAuth, requireRole('PEMOHON' | 'PETUGAS'), inject user ke res.locals
│   │   └── uploadMiddleware.ts     # Konfigurasi Multer (2 MB, filter PDF/JPG/JPEG/PNG, sanitasi nama file)
│   ├── services\
│   │   ├── PasswordService.ts      # Hashing & verifikasi kata sandi (bcryptjs)
│   │   ├── PdfService.ts           # Generator PDF untuk O-2 (Bukti Bayar), O-3 (e-Visa + QR), dan O-6 (Laporan)
│   │   ├── QrService.ts            # Pembangkit kode QR verifikasi simulasi (qrcode)
│   │   └── CsvService.ts           # Generator ekspor CSV/Excel sederhana ber-BOM UTF-8 untuk O-6 (K-01)
│   ├── controllers\                # Pemetaan 7 Control Class Tugas 10R
│   │   ├── KontrolAkun.ts
│   │   ├── KontrolPermohonan.ts
│   │   ├── KontrolPembayaran.ts
│   │   ├── KontrolVerifikasi.ts
│   │   ├── KontrolData.ts
│   │   ├── KontrolStatus.ts
│   │   └── KontrolNotifikasi.ts
│   ├── routes\
│   │   ├── akunRoutes.ts           # Modul 1.0 (I-1, I-2, aktivasi simulasi, logout)
│   │   ├── pengajuanRoutes.ts      # Modul 2.0 (I-3, I-4, I-5, O-2)
│   │   ├── petugasRoutes.ts        # Modul 3.0 (O-5, I-6, I-7, O-6, pratinjau berkas)
│   │   └── statusRoutes.ts         # Modul 4.0 (O-1, O-3, O-4)
│   ├── public\
│   │   ├── css\style.css           # Stylesheet utama selaras tema #1e3a5f dari planning/desain-visual/
│   │   └── js\app.js               # Interaksi minimal sisi klien (ringkasan jenis visa I-3, toggle alasan I-7)
│   └── views\                      # Template EJS selaras 13 layar desain
│       ├── partials\               # header.ejs, footer.ejs, sim-banner.ejs, flash.ejs
│       ├── auth\                   # registrasi.ejs (I-1), login.ejs (I-2)
│       ├── pengajuan\              # permohonan.ejs (I-3), unggah-berkas.ejs (I-4), pembayaran.ejs (I-5), bukti-pembayaran.ejs (O-2)
│       ├── petugas\                # antrean.ejs (O-5), verifikasi.ejs (I-6), keputusan.ejs (I-7), laporan.ejs (O-6)
│       └── status\                 # status.ejs (O-1), visa-elektronik.ejs (O-3), notifikasi.ejs (O-4)
└── tests\
    ├── helpers\                    # Pembantu test DB :memory: / temp DB terisolasi
    ├── unit\                       # Uji validasi paspor 6 bln, format/ukuran berkas, aturan status, CSV/PDF
    └── integration\                # Uji Black Box end-to-end 10 Use Case (UC-1.1..UC-4.2) via Supertest
```

---

## 2. Rancangan Database SQLite (`node:sqlite`)

Database menggunakan `PRAGMA foreign_keys = ON;`. Berikut rancangan 11 tabel yang memetakan seluruh 10 Entity Class `Tugas 10R`, syarat dinamis 4 jenis visa (`P-09`), dan atribut formulir `I-1`–`I-7`:

### 2.1 Daftar Tabel, Kolom, Primary Key, & Foreign Key

1. **`users`** *(Entity: `Pengguna` abstrak)*
   - `id_pengguna` `INTEGER PRIMARY KEY AUTOINCREMENT`
   - `nama` `TEXT NOT NULL`
   - `email` `TEXT NOT NULL UNIQUE`
   - `kata_sandi` `TEXT NOT NULL` *(hash bcrypt)*
   - `peran` `TEXT NOT NULL CHECK (peran IN ('PEMOHON', 'PETUGAS'))`
   - `gagal_login` `INTEGER NOT NULL DEFAULT 0`
   - `terkunci_sampai` `TEXT NULL` *(ISO-8601 datetime, 15 menit saat gagal 3x)*
   - `created_at` `TEXT NOT NULL`

2. **`applicants`** *(Entity: `Pemohon` — generalisasi 1:1 dari `users`)*
   - `id_pengguna` `INTEGER PRIMARY KEY` (`FOREIGN KEY (id_pengguna) REFERENCES users(id_pengguna) ON DELETE CASCADE`)
   - `kewarganegaraan` `TEXT NOT NULL`
   - `no_paspor` `TEXT NOT NULL UNIQUE`
   - `tgl_lahir` `TEXT NOT NULL`
   - `status_aktif` `INTEGER NOT NULL DEFAULT 0 CHECK (status_aktif IN (0, 1))`
   - `token_aktivasi` `TEXT NULL`
   - `token_kadaluarsa` `TEXT NULL`

3. **`officers`** *(Entity: `Petugas` — generalisasi 1:1 dari `users`, seeded)*
   - `id_pengguna` `INTEGER PRIMARY KEY` (`FOREIGN KEY (id_pengguna) REFERENCES users(id_pengguna) ON DELETE CASCADE`)
   - `nip` `TEXT NOT NULL UNIQUE`
   - `jabatan` `TEXT NOT NULL`

4. **`visa_types`** *(Entity: `JenisVisa` — 4 jenis visa simulasi)*
   - `id_jenis` `INTEGER PRIMARY KEY AUTOINCREMENT`
   - `kode_jenis` `TEXT NOT NULL UNIQUE` (`V-WSB`, `V-BIS`, `V-KRJ`, `V-STD`)
   - `nama_jenis` `TEXT NOT NULL`
   - `biaya` `REAL NOT NULL` *(simulasi)*
   - `masa_berlaku` `INTEGER NOT NULL` *(hari, simulasi)*
   - `negara_dikecualikan_json` `TEXT NOT NULL DEFAULT '[]'` *(untuk uji `UC-2.1` alt `3b`)*

5. **`visa_requirements`** *(Daftar syarat dokumen dinamis per `JenisVisa.getPersyaratan()`)*
   - `id_syarat` `INTEGER PRIMARY KEY AUTOINCREMENT`
   - `id_jenis` `INTEGER NOT NULL` (`FOREIGN KEY (id_jenis) REFERENCES visa_types(id_jenis) ON DELETE CASCADE`)
   - `kode_dokumen` `TEXT NOT NULL`
   - `nama_dokumen` `TEXT NOT NULL`
   - `format_diizinkan` `TEXT NOT NULL` *(mis. `'JPG,JPEG,PNG'` atau `'PDF,JPG,JPEG,PNG'`)*
   - `maks_ukuran_byte` `INTEGER NOT NULL DEFAULT 2097152` *(2 MB)*
   - `wajib` `INTEGER NOT NULL DEFAULT 1`
   - `urutan` `INTEGER NOT NULL DEFAULT 1`

6. **`applications`** *(Entity: `Permohonan`)*
   - `id_permohonan` `INTEGER PRIMARY KEY AUTOINCREMENT`
   - `nomor_permohonan` `TEXT NOT NULL UNIQUE` *(mis. `VSA-2026-000001`)*
   - `id_pemohon` `INTEGER NOT NULL` (`FOREIGN KEY (id_pemohon) REFERENCES applicants(id_pengguna)`)
   - `id_jenis` `INTEGER NOT NULL` (`FOREIGN KEY (id_jenis) REFERENCES visa_types(id_jenis)`)
   - `nama_sesuai_paspor` `TEXT NOT NULL`
   - `no_paspor` `TEXT NOT NULL`
   - `tgl_lahir` `TEXT NOT NULL`
   - `tgl_berlaku_paspor` `TEXT NOT NULL`
   - `tgl_kedatangan` `TEXT NOT NULL`
   - `tujuan` `TEXT NOT NULL`
   - `alamat_tinggal` `TEXT NOT NULL`
   - `status` `TEXT NOT NULL CHECK (status IN ('Draf','Menunggu Pembayaran','Menunggu Verifikasi','Perlu Perbaikan','Disetujui','Ditolak'))`
   - `tgl_pengajuan` `TEXT NOT NULL`
   - `updated_at` `TEXT NOT NULL`

7. **`documents`** *(Entity: `Berkas` — komposisi 1 ke 0..* saat Draf / 1..* saat kirim)*
   - `id_berkas` `INTEGER PRIMARY KEY AUTOINCREMENT`
   - `id_permohonan` `INTEGER NOT NULL` (`FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE`)
   - `id_syarat` `INTEGER NOT NULL` (`FOREIGN KEY (id_syarat) REFERENCES visa_requirements(id_syarat)`)
   - `jenis_berkas` `TEXT NOT NULL`
   - `nama_file` `TEXT NOT NULL` *(nama asli file)*
   - `path_file` `TEXT NOT NULL` *(nama file acak aman di `storage/uploads/`)*
   - `mime_type` `TEXT NOT NULL`
   - `ukuran` `INTEGER NOT NULL` *(byte, `1..2097152`)*
   - `status_berkas` `TEXT NOT NULL DEFAULT 'Terunggah' CHECK (status_berkas IN ('Terunggah','Sesuai','Tidak Sesuai'))`
   - `uploaded_at` `TEXT NOT NULL`

8. **`payments`** *(Entity: `Pembayaran` — asosiasi `1` ke `0..1` pada `Permohonan`)*
   - `id_pembayaran` `INTEGER PRIMARY KEY AUTOINCREMENT`
   - `nomor_bukti` `TEXT NOT NULL UNIQUE` *(mis. `BYR-2026-000001`)*
   - `id_permohonan` `INTEGER NOT NULL UNIQUE` (`FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE`)
   - `jumlah` `REAL NOT NULL`
   - `metode` `TEXT NOT NULL`
   - `tgl_bayar` `TEXT NOT NULL`
   - `status_bayar` `TEXT NOT NULL CHECK (status_bayar IN ('Lunas Simulasi','Gagal Simulasi'))`

9. **`verifications`** *(Entity: `Verifikasi` — asosiasi `1` ke `0..*` pada `Permohonan` & `Petugas`)*
   - `id_verifikasi` `INTEGER PRIMARY KEY AUTOINCREMENT`
   - `id_permohonan` `INTEGER NOT NULL` (`FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE`)
   - `id_petugas` `INTEGER NOT NULL` (`FOREIGN KEY (id_petugas) REFERENCES officers(id_pengguna)`)
   - `tgl_verifikasi` `TEXT NOT NULL`
   - `hasil` `TEXT NOT NULL CHECK (hasil IN ('Lengkap','Perlu Perbaikan','Disetujui','Ditolak'))`
   - `catatan` `TEXT NULL`

10. **`visas`** *(Entity: `Visa` — asosiasi `1` ke `0..1` pada `Permohonan`)*
    - `id_visa` `INTEGER PRIMARY KEY AUTOINCREMENT`
    - `nomor_visa` `TEXT NOT NULL UNIQUE` *(mis. `EV-2026-000001`)*
    - `id_permohonan` `INTEGER NOT NULL UNIQUE` (`FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE`)
    - `id_jenis` `INTEGER NOT NULL` (`FOREIGN KEY (id_jenis) REFERENCES visa_types(id_jenis)`)
    - `tgl_terbit` `TEXT NOT NULL`
    - `masa_berlaku` `TEXT NOT NULL` *(tanggal berakhir masa berlaku simulasi)*
    - `kode_qr` `TEXT NOT NULL` *(payload verifikasi simulasi prototipe)*
    - `waktu_unduh_pertama` `TEXT NULL` *(terisi saat `UC-4.2`)*
    - `waktu_unduh_terakhir` `TEXT NULL`
    - `jumlah_unduh` `INTEGER NOT NULL DEFAULT 0`

11. **`notifications`** *(Entity: `Notifikasi` — simulasi dalam aplikasi)*
    - `id_notifikasi` `INTEGER PRIMARY KEY AUTOINCREMENT`
    - `id_pengguna` `INTEGER NOT NULL` (`FOREIGN KEY (id_pengguna) REFERENCES users(id_pengguna) ON DELETE CASCADE`)
    - `id_permohonan` `INTEGER NULL` (`FOREIGN KEY (id_permohonan) REFERENCES applications(id_permohonan) ON DELETE CASCADE`)
    - `subjek` `TEXT NOT NULL`
    - `pesan` `TEXT NOT NULL`
    - `saluran` `TEXT NOT NULL CHECK (saluran IN ('dashboard','email_simulasi'))`
    - `tautan_aksi` `TEXT NULL` *(mis. link aktivasi akun simulasi `UC-1.1`)*
    - `sudah_dibaca` `INTEGER NOT NULL DEFAULT 0`
    - `waktu_kirim` `TEXT NOT NULL`

### 2.2 Ringkasan Relasi Database
- `users (1) ── (0..1) applicants` dan `users (1) ── (0..1) officers` *(Generalisasi `Pengguna`)*
- `applicants (1) ── (0..*) applications` *(Agregasi)*
- `visa_types (1) ── (0..*) applications` dan `visa_types (1) ── (1..*) visa_requirements`
- `applications (1) ── (0..*) documents` *(Komposisi `ON DELETE CASCADE`; wajib `1..*` lengkap sebelum ke `Menunggu Pembayaran`)*
- `applications (1) ── (0..1) payments` *(UNIQUE `id_permohonan`, dibayar sekali; `Gagal Simulasi` memperbolehkan percobaan ulang dengan memperbarui/menimpa baris sebelum lunas)*
- `applications (1) ── (0..*) verifications` dan `officers (1) ── (0..*) verifications`
- `applications (1) ── (0..1) visas` *(hanya terbit bila `Disetujui`)*
- `users (1) ── (0..*) notifications` dan `applications (0..1) ── (0..*) notifications`

---

## 3. Pemetaan 10 Entity Class & 7 Control Class (`Tugas 10R` Terpadu)

### 3.1 Pemetaan 10 Entity Class
| Entity Class (`Tugas 10R`) | File Implementasi (`src/entities/`) | Tabel SQLite | Method Utama |
|---|---|---|---|
| `Pengguna` *(abstrak)* | `PenggunaEntity.ts` | `users` | `findByEmail()`, `recordFailedLogin()`, `resetFailedLogin()`, `isLocked()` |
| `Pemohon` | `PenggunaEntity.ts` | `users` + `applicants` | `registrasi()`, `findByPassport()`, `findByActivationToken()`, `setAktif()` |
| `Petugas` | `PenggunaEntity.ts` | `users` + `officers` | `findOfficerById()`, `listSeededOfficers()` |
| `JenisVisa` | `JenisVisaEntity.ts` | `visa_types` + `visa_requirements` | `getDaftarJenis()`, `findById()`, `getPersyaratan(idJenis)` |
| `Permohonan` | `PermohonanEntity.ts` | `applications` | `simpan()`, `updateDraf()`, `kirim()`, `ubahStatus(id, status)`, `findById()`, `findByPemohon()` |
| `Berkas` | `BerkasEntity.ts` | `documents` | `unggah()`, `findByPermohonan()`, `updateStatusBerkas()`, `validasiFormat()` |
| `Pembayaran` | `PembayaranEntity.ts` | `payments` | `prosesBayar()`, `cetakBukti()`, `findByPermohonan()` |
| `Verifikasi` | `VerifikasiEntity.ts` | `verifications` | `simpanHasil()`, `putuskan()`, `findByPermohonan()` |
| `Visa` | `VisaEntity.ts` | `visas` | `terbitkan()`, `unduh()` *(catat waktu unduh)*, `findByPermohonan()` |
| `Notifikasi` | `NotifikasiEntity.ts` | `notifications` | `kirim()`, `findByUser()`, `markRead()` |

### 3.2 Pemetaan 7 Control Class
| Control Class (`Tugas 10R`) | File Implementasi (`src/controllers/`) | Use Case Terpadu | Tanggung Jawab Utama |
|---|---|---|---|
| `KontrolAkun` | `KontrolAkun.ts` | `UC-1.1`, `UC-1.2` | Validasi registrasi, buat token aktivasi simulasi + notifikasi `O-4`, aktivasi akun, login & penguncian 15 menit, logout. |
| `KontrolPermohonan` | `KontrolPermohonan.ts` | `UC-2.1`, `UC-2.2`, `UC-2.3` | Menampilkan 4 jenis visa simulasi (`UC-2.1`), validasi paspor >= 6 bln & simpan draf/permohonan (`UC-2.2`), kelola unggah berkas <= 2 MB, cek kelengkapan & transisi ke `Menunggu Pembayaran` atau langsung `Menunggu Verifikasi` (saat perbaikan `P-05(a)`). |
| `KontrolPembayaran` | `KontrolPembayaran.ts` | `UC-2.4` | Tampilkan rincian biaya simulasi, proses skenario simulasi (`Berhasil`/`Gagal`), simpan `Pembayaran`, ubah status ke `Menunggu Verifikasi`, panggil `KontrolNotifikasi`, tampilkan `O-2`. |
| `KontrolVerifikasi` | `KontrolVerifikasi.ts` | `UC-3.1`, `UC-3.2` | Ambil detail & berkas (`UC-3.1`), simpan hasil `Sesuai`/`Tidak Sesuai` & catatan wajib bila `Perlu Perbaikan`, lanjut ke `I-7` bila `Lengkap` (`P-04(a)`), proses keputusan `Setujui`/`Tolak` (`UC-3.2`), terbitkan `Visa` simulasi + QR, panggil `KontrolNotifikasi`. |
| `KontrolData` | `KontrolData.ts` | `UC-3.1` *(antrean & rekap)* | Ambil antrean default `Menunggu Verifikasi`, pencarian/filter status & jenis visa (`O-5`), hitung rekapitulasi matriks & ekspor PDF/CSV (`O-6`, `K-01`). |
| `KontrolStatus` | `KontrolStatus.ts` | `UC-4.1`, `UC-4.2` | Susun ringkasan, status terkini, riwayat verifikasi & pembayaran untuk `O-1`, siapkan & unduh PDF e-Visa simulasi ber-QR (`O-3`) serta catat waktu unduh. |
| `KontrolNotifikasi` | `KontrolNotifikasi.ts` | Lintas `UC-1.1`, `UC-2.4`, `UC-3.1`, `UC-3.2` | Membuat & menyimpan pesan simulasi ke `notifications` serta menampilkan panel `O-4`. |

---

## 4. Pemetaan 13 Layar Desain (`planning/desain-visual/`) ke Halaman EJS

| Kode | Layar Desain Visual Statis | Template EJS (`src/views/`) | Rute HTTP Utama | Boundary & Control |
|---|---|---|---|---|
| `I-1` | `I-1-form-registrasi-akun.html` | `auth/registrasi.ejs` | `GET /registrasi`, `POST /registrasi` | `FormRegistrasi` / `KontrolAkun` |
| `I-2` | `I-2-form-login.html` | `auth/login.ejs` | `GET /login`, `POST /login`, `POST /logout` | `FormLogin` / `KontrolAkun` |
| `I-3` | `I-3-form-permohonan-visa.html` | `pengajuan/permohonan.ejs` | `GET /permohonan/baru`, `POST /permohonan`, `GET /permohonan/:id/edit` | `FormPermohonan` / `KontrolPermohonan` |
| `I-4` | `I-4-form-unggah-dokumen.html` | `pengajuan/unggah-berkas.ejs` | `GET /permohonan/:id/berkas`, `POST /permohonan/:id/berkas`, `POST /permohonan/:id/kirim` | `FormUnggahBerkas` / `KontrolPermohonan` |
| `I-5` | `I-5-form-pembayaran-simulasi.html` | `pengajuan/pembayaran.ejs` | `GET /permohonan/:id/pembayaran`, `POST /permohonan/:id/pembayaran` | `FormPembayaran` / `KontrolPembayaran` |
| `I-6` | `I-6-form-verifikasi-berkas.html` | `petugas/verifikasi.ejs` | `GET /petugas/permohonan/:id/verifikasi`, `POST /petugas/permohonan/:id/verifikasi` | `HalamanVerifikasi` / `KontrolVerifikasi` |
| `I-7` | `I-7-form-keputusan-persetujuan.html` | `petugas/keputusan.ejs` | `GET /petugas/permohonan/:id/keputusan`, `POST /petugas/permohonan/:id/keputusan` | `HalamanVerifikasi` / `KontrolVerifikasi` |
| `O-1` | `O-1-halaman-status-permohonan.html` | `status/status.ejs` | `GET /status`, `GET /status/:id` | `HalamanStatus` / `KontrolStatus` |
| `O-2` | `O-2-bukti-pembayaran-simulasi.html` | `pengajuan/bukti-pembayaran.ejs` | `GET /permohonan/:id/bukti-pembayaran`, `GET /permohonan/:id/bukti-pembayaran/pdf` | `FormPembayaran` / `KontrolPembayaran` |
| `O-3` | `O-3-visa-elektronik-simulasi.html` | `status/visa-elektronik.ejs` | `GET /status/:id/visa`, `GET /status/:id/visa/pdf` | `HalamanStatus` / `KontrolStatus` |
| `O-4` | `O-4-notifikasi-aktivasi-simulasi.html` | `status/notifikasi.ejs` | `GET /notifikasi`, `GET /aktivasi/:token`, `GET /simulasi-kotak-pesan` | Panel Notifikasi / `KontrolNotifikasi` |
| `O-5` | `O-5-daftar-antrean-petugas.html` | `petugas/antrean.ejs` | `GET /petugas/antrean` | `HalamanDataPengajuan` / `KontrolData` |
| `O-6` | `O-6-laporan-rekapitulasi-pengajuan.html` | `petugas/laporan.ejs` | `GET /petugas/laporan`, `GET /petugas/laporan/pdf`, `GET /petugas/laporan/csv` | `HalamanDataPengajuan` / `KontrolData` |

---

## 5. Pembagian Modul Konstruksi Sesuai 4 Modul & 10 Use Case

1. **Modul `1.0 Pengelolaan Akun` (`UC-1.1`, `UC-1.2`):**
   - `I-1` registrasi Pemohon (termasuk `no_paspor` & `tgl_lahir` sesuai `K-02`), token aktivasi simulasi di panel `O-4`, `I-2` login kedua aktor (tanpa 2FA `P-07(a)`), penguncian 15 menit setelah 3x gagal login, dan proteksi sesi/otorisasi.
2. **Modul `2.0 Pengajuan Visa` (`UC-2.1`, `UC-2.2`, `UC-2.3`, `UC-2.4`):**
   - `I-3` pilih dari 4 jenis visa simulasi (`V-WSB`, `V-BIS`, `V-KRJ`, `V-STD`), cek pengecualian negara contoh, isi data & validasi paspor >= 6 bln, simpan `Draf`.
   - `I-4` unggah berkas dinamis maks `2 MB`, tombol `Simpan Dokumen & Lanjut ke Pembayaran` (`Menunggu Pembayaran`) atau `Kirim Perbaikan Dokumen` (`Menunggu Verifikasi`).
   - `I-5` & `O-2` pembayaran simulasi dan penerbitan bukti bayar simulasi (`Menunggu Verifikasi`).
3. **Modul `3.0 Verifikasi Permohonan` (`UC-3.1`, `UC-3.2`):**
   - `O-5` antrean Petugas (default `Menunggu Verifikasi`) + pencarian/filter (`P-01(a)`).
   - `I-6` pemeriksaan berkas & pratinjau file, penetapan `Perlu Perbaikan` (+ catatan & notifikasi `O-4`) atau `Lengkap` (`P-04(a)`).
   - `I-7` keputusan `Setujui` (buat `Visa` simulasi + kode QR + notifikasi) atau `Tolak` (+ alasan + notifikasi).
   - `O-6` laporan rekapitulasi 4 jenis visa x status + ekspor PDF & CSV/Excel sederhana (`K-01`).
4. **Modul `4.0 Status dan Penerbitan Visa` (`UC-4.1`, `UC-4.2`):**
   - `O-1` pantau daftar & detail status permohonan, riwayat tahapan, catatan Petugas, serta tombol aksi kontekstual.
   - `O-3` pratinjau dan unduh PDF e-Visa simulasi ber-QR (khusus `Disetujui`) + pencatatan waktu unduh.
   - `O-4` panel notifikasi & riwayat pesan simulasi Pemohon.

---

## 6. Urutan Implementasi Bertahap (Tahap 1 s.d. Tahap 7)

1. **Tahap 1 — Fondasi Proyek & Database SQLite:**
   - Setup `.gitignore`, `package.json`, `tsconfig.json`, instal dependensi yang disetujui, buat `src/config/`, `src/db/connection.ts`, `schema.sql`, `seed.ts` (4 jenis visa simulasi + syarat + 1–2 akun `Petugas` demo), serta kerangka Express + EJS + `style.css`.
2. **Tahap 2 — Modul `1.0 Pengelolaan Akun` (`I-1`, `I-2`, `O-4` aktivasi, & Keamanan):**
   - Implementasi `PenggunaEntity`, `PasswordService`, `KontrolAkun`, `KontrolNotifikasi` (panel pesan simulasi `O-4`), `authMiddleware`, rute & view `I-1` dan `I-2`.
3. **Tahap 3 — Modul `2.0 Pengajuan & Pembayaran Simulasi` (`I-3`, `I-4`, `I-5`, `O-2`):**
   - Implementasi `JenisVisaEntity`, `PermohonanEntity`, `BerkasEntity`, `PembayaranEntity`, `uploadMiddleware` (2 MB), `KontrolPermohonan`, `KontrolPembayaran`, `PdfService` (bukti bayar `O-2`), serta rute & view `I-3`, `I-4`, `I-5`, `O-2`.
4. **Tahap 4 — Modul `3.0 Verifikasi, Keputusan, Antrean & Laporan` (`O-5`, `I-6`, `I-7`, `O-6`):**
   - Implementasi `VerifikasiEntity`, `VisaEntity`, `KontrolData`, `KontrolVerifikasi`, rute pratinjau file aman, rute & view `O-5`, `I-6`, `I-7`, serta `O-6` (PDF + CSV sederhana).
5. **Tahap 5 — Modul `4.0 Status, Notifikasi & e-Visa Simulasi` (`O-1`, `O-3`, `O-4`):**
   - Implementasi `KontrolStatus`, `QrService`, `PdfService` (e-Visa PDF ber-QR `O-3` + catat waktu unduh), serta rute & view `O-1`, `O-3`, `O-4`.
6. **Tahap 6 — Penyelarasan UI 13 Layar & Pengujian Otomatis (`tests/`):**
   - Verifikasi visual 13 layar terhadap `planning/desain-visual/`, tulis & jalankan unit test dan integration/Black Box test untuk seluruh 10 Use Case + kasus alternatif.
7. **Tahap 7 — Dokumentasi Akhir & Persiapan Demo UAS (`docs/`):**
   - Susun panduan instalasi & penggunaan lokal Windows 11, laporan hasil Black Box Testing, dan verifikasi akhir sebelum demonstrasi.

---

## 7. Rencana Autentikasi, Otorisasi, dan Pengamanan Session
1. **Penyimpanan Kata Sandi:** Seluruh kata sandi di-hash dengan `bcryptjs` (salt rounds 10) sebelum disimpan di `users.kata_sandi`.
2. **Session Management:** Menggunakan `express-session` dengan cookie `httpOnly: true`, `sameSite: 'lax'`, dan `maxAge` sesi wajar (mis. 2 jam).
3. **Proteksi Brute Force (`UC-1.2` alt `4b`):** Setiap gagal login menambah `users.gagal_login`; pada kegagalan ke-3, `terkunci_sampai` diisi `now + 15 menit` dan login ditolak hingga masa kunci berakhir (lalu reset ke 0 setelah login sukses).
4. **Otorisasi Berbasis Peran & Kepemilikan (Anti-IDOR):**
   - Rute `/permohonan/*`, `/status/*`, `/notifikasi/*` hanya boleh diakses oleh `PETUGAS`? **Tidak** — khusus `PEMOHON`, dan setiap akses `:id` memverifikasi `application.id_pemohon === session.user.id`.
   - Rute `/petugas/*` hanya boleh diakses oleh `PETUGAS`.
   - Berkas di `storage/uploads/` **tidak pernah** diekspos sebagai folder statis publik; unduh/pratinjau berkas melewati endpoint terproteksi yang memeriksa peran `Petugas` atau kepemilikan `Pemohon`.

---

## 8. Rencana Unggah Dokumen (Batas Maksimal `2 MB`)
1. **Middleware `Multer`:** Menyimpan berkas ke `storage/uploads/` dengan nama file acak (`UUID`/timestamp + ekstensi tervalidasi) agar tidak menimpa file dan mencegah *path traversal*.
2. **Validasi Ukuran:** `limits: { fileSize: 2 * 1024 * 1024 }` (`2.097.152 byte`) dan penolakan eksplisit jika `file.size === 0`. Error `LIMIT_FILE_SIZE` ditangani ramah di `FormUnggahBerkas` (`I-4`).
3. **Validasi Format (`P-09`):**
   - Pas Foto Berwarna: ekstensi & MIME `image/jpeg`, `image/png`.
   - Dokumen lainnya: `application/pdf`, `image/jpeg`, `image/png`.
4. **Mode Pengajuan Awal vs Perbaikan (`P-05(a)`, `P-06(a)`):**
   - Saat awal (`Draf`): seluruh dokumen wajib `visa_requirements` harus terunggah sebelum status pindah ke `Menunggu Pembayaran`.
   - Saat perbaikan (`Perlu Perbaikan`): Pemohon mengunggah ulang berkas yang berstatus `Tidak Sesuai` (file lama dapat diganti/diarsip rapi), lalu menekan `Kirim Perbaikan Dokumen` untuk kembali ke `Menunggu Verifikasi` tanpa bayar ulang.

---

## 9. Rencana Pembayaran Simulasi, Notifikasi, PDF, QR, & Laporan CSV
1. **Pembayaran Simulasi (`UC-2.4` / `I-5` / `O-2`):** Mengambil tarif dari `visa_types.biaya` (`Rp 500.000`–`Rp 2.500.000`), menerima metode simulasi dan skenario uji (`Berhasil`/`Gagal`). Jika `Berhasil`, simpan `payments` (`Lunas Simulasi`), ubah `applications.status = 'Menunggu Verifikasi'`, kirim notifikasi `O-4`, dan tampilkan `O-2` (layar & unduh PDF via `pdfkit`).
2. **Notifikasi Simulasi (`O-4` / `P-08(a)`):** Setiap kejadian (`UC-1.1` tautan aktivasi, `UC-2.4` bayar berhasil, `UC-3.1` perlu perbaikan + catatan, `UC-3.2` disetujui/ditolak) menulis baris ke `notifications`. Panel `O-4` dan halaman simulasi kotak pesan menampilkan tautan aktivasi agar `UC-1.1` dapat diuji penuh tanpa SMTP.
3. **e-Visa PDF & Kode QR (`O-3` / `UC-4.2`):**
   - Hanya dapat diakses bila `applications.status === 'Disetujui'`.
   - `QrService` membuat gambar QR data URL/PNG buffer berisi payload verifikasi simulasi (Nomor Visa, Nomor Permohonan, Nomor Paspor, Status Simulasi).
   - `PdfService` (`pdfkit`) merender PDF 1 halaman rapi dengan banner/watermark jelas **`DOKUMEN SIMULASI PROTOTIPE — BUKAN VISA RESMI DIREKTORAT JENDERAL IMIGRASI RI`**, tabel biodata visa, dan gambar QR tertanam. Setiap pengunduhan mencatat `waktu_unduh_pertama`, `waktu_unduh_terakhir`, dan menambah `jumlah_unduh`.
4. **Laporan Rekapitulasi (`O-6` / `K-01`):**
   - `KontrolData` mengagregasi `applications` + `visa_types` + `payments` menurut filter periode opsional menjadi tabel matriks 4 jenis visa x status + total biaya lunas simulasi.
   - Ekspor **PDF** dirender lewat `pdfkit` dengan keterangan *Data Simulasi Prototipe*.
   - Ekspor **CSV/Excel sederhana** dihasilkan dengan prefix UTF-8 BOM (`\uFEFF`) dan pemisah koma/titik koma standar agar langsung terbuka rapi di Microsoft Excel Windows 11.

---

## 10. Rencana Pengujian Fitur & Pengujian Black Box (`tests/`)
Menggunakan `node:test` + `node:assert/strict` + `supertest` (berjalan di atas database SQLite uji terisolasi per suite test):
1. **Unit Test:**
   - Validasi masa berlaku paspor `>= 6 bulan` setelah `tgl_kedatangan` (`UC-2.2` alt `6b`).
   - Validasi ekstensi, MIME, ukuran `> 0` dan `<= 2 MB` (`UC-2.3` alt `4a`).
   - Validasi transisi status permohonan yang sah & terlarang, serta penghasil format CSV BOM (`O-6`).
2. **Integration & Black Box Test (Cakupan Penuh 10 Use Case):**
   - `UC-1.1`: Registrasi valid, email/paspor duplikat (`4a`), sandi lemah (`4b`), aktivasi token valid & kadaluarsa (`6a`).
   - `UC-1.2`: Login akun belum aktif (`4c`), gagal 3x kunci 15 menit (`4b`), login Pemohon & login Petugas *seeded* berhasil.
   - `UC-2.1` & `UC-2.2`: Pilih 4 jenis visa, cek kewarganegaraan dikecualikan (`3b`), simpan `Draf`, validasi paspor `< 6 bln` (`6b`), lanjut buat nomor permohonan.
   - `UC-2.3`: Tolak file > 2 MB / format salah (`4a`), tolak kirim jika dokumen wajib kurang (`5a`), kirim lengkap -> status **`Menunggu Pembayaran`**.
   - `UC-2.4`: Simulasi bayar gagal -> tetap `Menunggu Pembayaran`; simulasi bayar berhasil -> status **`Menunggu Verifikasi`** + bukti `O-2` PDF.
   - `UC-3.1`: Antrean `O-5` hanya menampilkan `Menunggu Verifikasi` (filter & cari berfungsi), `Perlu Perbaikan` wajib catatan -> notifikasi `O-4`, unggah ulang perbaikan -> langsung kembali ke `Menunggu Verifikasi` tanpa bayar ulang; verifikasi `Lengkap` -> lanjut `I-7`.
   - `UC-3.2`: Tolak wajib alasan -> `Ditolak` + tanpa `Visa`; Setujui -> `Disetujui` + `Visa` simulasi + notifikasi `O-4`.
   - `UC-4.1` & `UC-4.2`: Pantau status `O-1` (dan proteksi akses lintas user / anti-IDOR), tombol unduh disembunyikan jika belum `Disetujui` (`2a`), unduh PDF e-Visa `O-3` berhasil & `jumlah_unduh` / waktu unduh tercatat.
   - `O-6`: Laporan rekapitulasi menampilkan total per 4 jenis visa & ekspor PDF/CSV mengembalikan respons valid.

---

## 11. Kriteria Keberhasilan Setiap Tahap Konstruksi
| Tahap | Kriteria Keberhasilan (*Definition of Done*) |
|---|---|
| **Tahap 1 (Fondasi & DB)** | `tsc --noEmit` nol error; `npm run db:seed` sukses membuat tabel SQLite, 4 jenis visa simulasi, syaratnya, & akun Petugas; server hidup di `http://localhost:3000`. |
| **Tahap 2 (Modul 1.0)** | Registrasi `I-1`, aktivasi simulasi `O-4`, login `I-2` Pemohon & Petugas, kunci 3x salah sandi, serta proteksi role route berjalan dan lolos uji. |
| **Tahap 3 (Modul 2.0)** | Alur `I-3` -> `I-4` (upload <= 2 MB) -> `I-5` (simulasi berhasil/gagal) -> `O-2` PDF berfungsi end-to-end dengan transisi status `Draf` -> `Menunggu Pembayaran` -> `Menunggu Verifikasi`. |
| **Tahap 4 (Modul 3.0)** | Antrean & filter `O-5`, verifikasi `I-6` (`Perlu Perbaikan` & `Lengkap`), keputusan `I-7` (`Disetujui` / `Ditolak`), dan laporan `O-6` (layar, PDF, CSV) berjalan penuh. |
| **Tahap 5 (Modul 4.0)** | `O-1` menampilkan status, riwayat & aksi kontekstual; `O-4` menampilkan seluruh notifikasi; `O-3` mengunduh PDF e-Visa simulasi ber-QR dan mencatat waktu unduh. |
| **Tahap 6 (UI & Test)** | Seluruh 13 layar EJS sesuai tata letak `desain-visual/` dan seluruh suite unit + Black Box test di `npm test` lulus 100%. |
| **Tahap 7 (Dokumentasi)** | Panduan lokal Windows 11 dan ringkasan hasil uji tersedia di `docs/`. |

---

## 12. Strategi Git untuk Menyimpan Perkembangan Setiap Tahap
Repository lokal sudah aktif di `C:\PROJECT_AI\SDAM_VISA` pada branch `main` (tetap **tanpa remote GitHub** dan **tanpa push**, kecuali Anda meminta sebaliknya di kemudian hari).
1. **Persiapan `.gitignore` di Tahap 1:** Pastikan `node_modules/`, `dist/`, `storage/database/*.sqlite*`, `storage/uploads/*`, dan `.env` tidak ikut ter-commit.
2. **Commit Terpisah per Tahap (Atomic Milestones):**
   - Commit awal dokumentasi/perencanaan (bila diminta sebelum atau awal Tahap 1): `docs(planning): finalize integrated SDAM design, IO mockups, and construction plan`
   - Tahap 1: `chore(setup): initialize TypeScript, Express, EJS, and SQLite schema/seed`
   - Tahap 2: `feat(auth): implement UC-1.1 registration, simulated activation, and UC-1.2 login`
   - Tahap 3: `feat(application): implement UC-2.1 to UC-2.4 visa form, 2MB upload, and simulated payment`
   - Tahap 4: `feat(officer): implement UC-3.1 to UC-3.2 queue filter, verification, decision, and O-6 report`
   - Tahap 5: `feat(status): implement UC-4.1 status tracking, O-4 notifications, and UC-4.2 simulated e-visa PDF`
   - Tahap 6: `test(blackbox): add unit and integration tests for all 10 use cases`
   - Tahap 7: `docs(uas): add local Windows 11 runbook and testing report`
3. **Verifikasi Sebelum Setiap Commit:** Jalankan `tsc --noEmit`, `npm test`, dan `git status` sebelum membuat commit tiap tahap.
