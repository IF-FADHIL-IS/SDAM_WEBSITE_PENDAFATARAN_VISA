# Analisis dan Rekomendasi Arsitektur Teknologi
**Proyek:** Sistem Pengajuan dan Verifikasi Visa Indonesia (Prototipe Berbasis Web)  
**Rujukan Rancangan:**  
- [rancangan-terpadu-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/rancangan-terpadu-sdam-visa.md)  
- [desain-input-output-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-input-output-sdam-visa.md)  
- [planning/desain-visual/](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/index.html) (`I-1`–`I-7`, `O-1`–`O-6`)  
**Status:** Dokumen Rekomendasi Teknologi *(Menunggu Persetujuan Sebelum Tahap Konstruksi)*

---

## 1. Dasar Pertimbangan Analisis

### 1.1 Kebutuhan Teknis dari Rancangan Terpadu & 13 Layar (`I-1`–`I-7`, `O-1`–`O-6`)
Berdasarkan rancangan yang sudah disahkan (`4 Modul`, `10 Use Case`, `P-01`–`P-11`, `K-01`–`K-02`):
1. **Autentikasi & Otorisasi Berbasis Peran:** Registrasi `Pemohon` dengan aktivasi simulasi (`I-1`), login `Pemohon` & `Petugas` (`I-2`), penguncian akun 15 menit setelah 3x gagal login (`UC-1.2`), serta pembatasan rute sesuai peran (tanpa 2FA petugas, akun `Petugas` via *seed data*).
2. **Formulir Multi-Tahap & Validasi Aturan Bisnis:** Validasi email/paspor unik, masa berlaku paspor >= 6 bulan, simpan `Draf`, 4 jenis visa simulasi (`V-WSB`, `V-BIS`, `V-KRJ`, `V-STD`), serta slot berkas dinamis (`I-3`, `I-4`).
3. **Unggah Berkas Lokal:** Validasi format (`PDF/JPG/JPEG/PNG` dan `JPG/JPEG/PNG` untuk pas foto) serta batas ukuran maksimal `2 MB` per berkas (`I-4`), dan pratinjau berkas oleh `Petugas` (`I-6`).
4. **Simulasi Transaksi & Notifikasi:** Simulasi pembayaran biaya visa (`I-5`, `O-2`), log/panel notifikasi & tautan aktivasi dalam aplikasi (`O-4`), serta pembaruan status real-time (`Draf`, `Menunggu Pembayaran`, `Menunggu Verifikasi`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`).
5. **Generasi Dokumen Output (`PDF`, `QR Code`, `CSV/Excel Sederhana`):** Pembuatan PDF bukti pembayaran simulasi (`O-2`), PDF e-Visa simulasi dengan QR code & pencatatan waktu unduh (`O-3`), antrean & filter Petugas (`O-5`), dan laporan rekapitulasi PDF serta CSV/Excel sederhana (`O-6`).
6. **Kesesuaian Arsitektur Kelas Tugas 10R:** Pemisahan yang bersih antara **Boundary** (8 halaman/form), **Control** (7 controller), dan **Entity** (10 model/entitas) agar keterlacakan dengan dokumentasi SDAM tetap kuat.

### 1.2 Kondisi Lingkungan Laptop Pengembangan (Hasil Pemeriksaan Aktual)
Pemeriksaan read-only pada lingkungan lokal menunjukkan:
- **Sistem Operasi:** Windows 11 (`win32`, build `10.0.26300`).
- **Prosesor & RAM:** Intel Core i7-1255U (12 *logical processors*) dengan RAM `15,70 GB` (~16 GB) — sangat memadai untuk pengembangan web lokal.
- **Runtime & Tool Sudah Terpasang:**
  - `Node.js v26.14.0` beserta `npm` dan `npx`
  - `.NET SDK 11.0.100`
  - `Java 1.8.0_202` (JRE versi lama)
  - `Git 2.56.1.windows.1` (repository lokal sudah aktif pada branch `main`)
- **Runtime Belum Terpasang di PATH:** PHP / Composer, Python, server database MySQL / PostgreSQL, dan `sqlite3` CLI.

---

## 2. Perbandingan Alternatif Teknologi

| Kriteria | Alternatif A *(Rekomendasi Utama)*: **TypeScript + Node.js (`Express.js` + `EJS`) + `SQLite`** | Alternatif B: **Next.js (`React` + `TypeScript`) + `SQLite`** | Alternatif C: **Laravel (`PHP` + `Blade`) + `MySQL`** | Alternatif D: **ASP.NET Core MVC (`C#` / `.NET 11`) + `SQLite`** |
|---|---|---|---|---|
| **Kesiapan di Laptop Saat Ini** | **Langsung siap** (`Node.js v26.14.0` sudah terpasang). | Langsung siap (`Node.js v26.14.0` terpasang), tetapi butuh *build/bundler* lebih berat. | **Belum siap** (harus instal PHP, Composer, Laragon/XAMPP/MySQL terlebih dahulu). | Siap (`.NET 11.0` terpasang), tetapi ekosistem PDF/QR ringan untuk prototipe kampus lebih banyak setup. |
| **Kesesuaian dengan 13 Layar `desain-visual/*.html`** | **Sangat tinggi.** HTML/CSS statis di `planning/desain-visual/` dapat langsung dikonversi ke template `EJS` hampir 1:1. | Sedang. Perlu menulis ulang seluruh HTML statis ke komponen JSX/React dan state management client-server. | Tinggi (`Blade` mirip `EJS`), namun terkendala instalasi stack baru. | Sedang (`Razor Views` mirip, tetapi struktur C# lebih verbose untuk UAS). |
| **Kesesuaian Arsitektur BCE (`Tugas 10R`)** | **Sangat jelas.** `views/` = Boundary, `controllers/` = Control, `entities/` = Entity. | Kurang langsung; pola App Router & React hooks mengaburkan batas Boundary–Control–Entity Tugas 10R. | Sangat jelas (MVC), namun butuh stack PHP + MySQL. | Jelas (MVC), namun lebih kaku untuk prototipe cepat. |
| **Database & Demo UAS** | **Nol instalasi server DB** (`SQLite` 1 file `.db`, bawaan `node:sqlite` di Node v26 tanpa kompilasi native C++). | Bisa pakai SQLite, tetapi sering butuh Prisma/ORM & *build* tambahan. | Butuh service MySQL/MariaDB aktif terpisah saat demo. | Butuh EF Core migrations & tooling tambahan. |
| **Konsumsi Resource & Kemudahan Pemeliharaan** | **Sangat ringan** (~60–100 MB RAM, 1 proses, startup < 1 detik), mudah dipahami dan diuji (`node:test`/`vitest`). | Sedang–berat (bundler + SSR dev server, RAM lebih besar, *debugging* hydration/API terpisah). | Sedang (butuh web server + DB daemon). | Sedang. |

---

## 3. Rekomendasi Utama & Alasan Pemilihan

**Rekomendasi Utama:**  
**Monolith Modular MVC berbasis TypeScript + Node.js (`Express.js` + `EJS` + `HTML5/CSS3`) dengan Database `SQLite` (menggunakan modul bawaan `node:sqlite`).**

### Alasan Utama
1. **Memanfaatkan Runtime yang Sudah Tersedia:** `Node.js v26.14.0` dan `Git` sudah terpasang di Windows 11, sehingga tahap konstruksi tidak terhambat instalasi PHP/XAMPP/Python/MySQL.
2. **Tanpa Masalah Kompilasi Native di Windows:** Node.js `v26.14.0` sudah menyediakan modul `node:sqlite` secara bawaan (*built-in*). Ini menghilangkan risiko kegagalan kompilasi C++ (`node-gyp`) yang sering terjadi di Windows saat memasang driver SQLite pihak ketiga, sekaligus menghilangkan kebutuhan instalasi server database terpisah.
3. **Keterlacakan Langsung ke Rancangan SDAM (Tugas 10R & `desain-visual/`):**
   - Ke-13 desain visual statis (`I-1`–`I-7`, `O-1`–`O-6`) menggunakan HTML + CSS bersih yang dapat langsung dipindahkan menjadi template `EJS` pada folder `views/` tanpa mengubah tata letak yang sudah disetujui.
   - Ke-7 Control Class (`KontrolAkun`, `KontrolPermohonan`, `KontrolPembayaran`, `KontrolVerifikasi`, `KontrolData`, `KontrolStatus`, `KontrolNotifikasi`) dan ke-10 Entity Class (`Tugas 10R`) dapat dipetakan 1:1 ke modul controller dan repository/entity TypeScript.
4. **Dukungan Penuh Seluruh Fitur Output & Upload:**
   - Upload berkas <= 2 MB & validasi MIME ditangani langsung oleh `multer`.
   - Pembuatan PDF untuk `O-2` (Bukti Bayar Simulasi), `O-3` (e-Visa Simulasi), dan `O-6` (Laporan Rekapitulasi) ditangani bersih oleh `pdfkit` + kode QR oleh `qrcode`.
   - Ekspor CSV/Excel sederhana pada `O-6` (`K-01`) dapat dibuat langsung dengan teks CSV ber-BOM UTF-8 agar langsung terbaca rapi di Microsoft Excel Windows tanpa dependensi berat.
5. **Ideal untuk Pengujian & Demonstrasi UAS:** Cukup satu perintah untuk menyalakan server lokal (`http://localhost:3000`), mudah di-*reset* melalui file database `SQLite` lokal + skrip *seed* otomatis (4 jenis visa simulasi & akun `Petugas`), dan mudah diuji otomatis untuk *Black Box Testing* (Tugas 6).

---

## 4. Rincian Rekomendasi Teknologi (7 Aspek)

### 4.1 Bahasa Pemrograman
- **Utama:** **TypeScript** (target Node.js `v26.14.0`).
- **Pendukung:** HTML5 & CSS3 (untuk tampilan `EJS`), serta JavaScript sisi klien minimal (*vanilla JS*) hanya bila dibutuhkan untuk UX kecil (misalnya menampilkan ringkasan biaya/syarat saat dropdown jenis visa berubah di `I-3` atau menandai kolom alasan saat memilih `Tolak` di `I-7`).
- **Manfaat:** Menjaga kesesuaian tipe data (`int`, `string`, `number`, `Date`, `boolean`) antara formulir input (`I-1`–`I-7`), logika bisnis, dan entitas `Tugas 10R`.

### 4.2 Framework Frontend dan Backend
- **Backend Framework:** **Express.js** — ringan, stabil, dokumentasi melimpah, mudah dipahami untuk proyek UAS, dan cocok dengan pola rute per modul (`1.0`–`4.0`).
- **Frontend Templating & Styling:** **EJS (Embedded JavaScript)** + **Vanilla CSS terstruktur** (mengikuti tema warna dan komponen desain statis `planning/desain-visual/`). Tidak memakai framework SPA berat (seperti Angular/Next.js) agar pengembangan fokus pada ketepatan alur dan stabilitas demonstrasi.
- **Paket Pendukung Inti (Rencana untuk Tahap Konstruksi):**
  - `express-session` (manajemen sesi login `Pemohon` & `Petugas`, serta mekanisme penguncian gagal login 3x).
  - `bcryptjs` (hashing kata sandi yang aman tanpa dependensi C++ native).
  - `multer` (penanganan *multipart upload* + batas ukuran `2 MB` dan filter tipe file pada `UC-2.3`).
  - `pdfkit` & `qrcode` (pembuatan file PDF lokal untuk `O-2`, `O-3` beserta QR verifikasi simulasi, dan `O-6`).

### 4.3 Database
- **Database:** **SQLite** (1 file lokal, misalnya `storage/database/sdam_visa.sqlite`), diakses melalui modul bawaan **`node:sqlite`** (`DatabaseSync`) dengan skema SQL terstruktur dan *foreign key constraints* aktif (`PRAGMA foreign_keys = ON`).
- **Pemetaan ke 10 Entity Class (`Tugas 10R`) + Tabel Pendukung:**
  - `users` (`Pengguna` abstrak) + tabel/kolom spesialisasi `applicants` (`Pemohon`) dan `officers` (`Petugas`)
  - `visa_types` (`JenisVisa`: 4 jenis visa simulasi) & `visa_requirements` (syarat dokumen wajib per jenis visa agar dinamis di `I-4`)
  - `applications` (`Permohonan`)
  - `documents` (`Berkas`)
  - `payments` (`Pembayaran` simulasi)
  - `verifications` (`Verifikasi`)
  - `visas` (`Visa` simulasi + waktu unduh)
  - `notifications` (`Notifikasi` simulasi dalam aplikasi)
- *(Catatan: Skema SQL detail hanya akan dibuat setelah tahap konstruksi disetujui).*

### 4.4 Arsitektur Aplikasi
**Monolith Layered MVC (Selaras Boundary–Control–Entity Tugas 10R):**

```text
[Browser: Pemohon / Petugas]
         │  HTTP Request / Form / Upload
         ▼
┌───────────────────────────────────────────────────────────┐
│ LAYER 1: BOUNDARY (Express Routes + EJS Views)            │
│ - routes/ (akun, pengajuan, verifikasi, status, laporan)  │
│ - views/  (adaptasi langsung 13 layar I-1..I-7 & O-1..O-6)│
│ - middlewares/ (authGuard, roleGuard, uploadValidator)    │
└────────────────────────────┬──────────────────────────────┘
                             │
                             ▼
┌───────────────────────────────────────────────────────────┐
│ LAYER 2: CONTROL (Controllers & Services)                 │
│ - controllers/: KontrolAkun, KontrolPermohonan,           │
│   KontrolPembayaran, KontrolVerifikasi, KontrolData,      │
│   KontrolStatus, KontrolNotifikasi                        │
│ - services/: PdfVisaService (PDF+QR), CsvReportService    │
└────────────────────────────┬──────────────────────────────┘
                             │
                             ▼
┌───────────────────────────────────────────────────────────┐
│ LAYER 3: ENTITY & STORAGE (Repositories + SQLite + Files) │
│ - entities/repositories/: akses data 10 Entity Tugas 10R  │
│ - SQLite (.sqlite) + storage/uploads/ (berkas <= 2 MB)    │
└───────────────────────────────────────────────────────────┘
```

### 4.5 Struktur Direktori Proyek
Mengikuti struktur folder yang sudah tersedia di `C:\PROJECT_AI\SDAM_VISA` (`docs/`, `planning/`, `reference/`, `src/`, `tests/`):

```text
C:\PROJECT_AI\SDAM_VISA\
├── docs\                         # Panduan pengguna & dokumentasi teknis UAS (Tugas 6)
├── planning\                     # Dokumen perencanaan, desain I/O, & arsitektur (sudah ada)
│   └── desain-visual\            # 13 rancangan layar statis + index.html (sudah ada)
├── reference\                    # Dokumen sumber kuliah SDAM & PDF dosen (read-only)
├── src\                          # Kode sumber aplikasi (belum dibuat saat ini)
│   ├── config\                   # Konfigurasi aplikasi, konstanta 4 jenis visa & batas upload 2 MB
│   ├── db\                       # Koneksi SQLite, skrip skema tabel (schema.sql), & seed data awal
│   ├── entities\                 # Representasi model & repository untuk 10 Entity Tugas 10R
│   ├── middlewares\              # Pemeriksaan sesi login, role Pemohon/Petugas, upload multer
│   ├── services\                 # Pembangkit PDF + QR simulasi (O-2, O-3, O-6) & CSV (K-01)
│   ├── controllers\              # 7 Control Class Tugas 10R
│   ├── routes\                   # Pemetaan URL per modul (1.0–4.0)
│   ├── views\                    # Template EJS: layouts/, auth/, permohonan/, petugas/, status/
│   ├── public\                   # CSS statis (dari desain-visual) & skrip UI minimal
│   ├── app.ts                    # Inisialisasi Express app
│   └── server.ts                 # Entry point HTTP server lokal
├── storage\                      # Data runtime lokal (diabaikan di .gitignore)
│   ├── database\                 # File SQLite lokal
│   └── uploads\                  # Berkas persyaratan yang diunggah Pemohon
├── tests\                        # Pengujian otomatis (unit & Black Box per Use Case UC-1.1..UC-4.2)
├── package.json                  # (Akan dibuat pada tahap konstruksi)
├── tsconfig.json                 # (Akan dibuat pada tahap konstruksi)
└── .gitignore                    # Mengabaikan node_modules/, storage/, dist/, .env
```

### 4.6 Tools Pengembangan yang Diperlukan
| Kategori | Tool | Status di Laptop Saat Ini | Kegunaan |
|---|---|---|---|
| **Runtime** | Node.js `v26.14.0` + `npm` | **Sudah Terpasang** | Menjalankan aplikasi TypeScript/Express, `node:sqlite`, dan `node:test`. |
| **Version Control** | Git `2.56.1` | **Sudah Terpasang** | Pengelolaan versi kode lokal pada repository `SDAM_VISA` (branch `main`). |
| **Code Editor** | Visual Studio Code | Disarankan digunakan | Penulisan kode TypeScript/EJS, terminal terintegrasi, dan inspeksi SQLite. |
| **Browser Pengujian** | Microsoft Edge / Google Chrome | Tersedia di Windows 11 | Demonstrasi alur `Pemohon` & `Petugas`, uji responsif desktop/ponsel, pratinjau PDF. |
| **Dev & Test Tooling** *(saat konstruksi)* | `typescript`, `tsx`, `supertest`, `eslint` | Belum dipasang *(menunggu izin konstruksi)* | Kompilasi/eksekusi TypeScript cepat (`tsx`), uji tipe (`tsc --noEmit`), dan uji endpoint Black Box. |

### 4.7 Cara Menjalankan Aplikasi Secara Lokal di Windows 11 *(Panduan Rencana Tahap Konstruksi)*
Setelah tahap konstruksi disetujui dan kode selesai dibangun, aplikasi dijalankan di Windows 11 melalui PowerShell atau Terminal VS Code di direktori `C:\PROJECT_AI\SDAM_VISA` dengan langkah berikut:

1. **Verifikasi prasyarat runtime:**
   ```powershell
   node -v
   npm -v
   ```
2. **Instalasi dependensi proyek** *(dilakukan sekali saat konstruksi)*:
   ```powershell
   npm install
   ```
3. **Inisialisasi database SQLite & data awal (*seeding*):**
   - Menjalankan skrip pembentuk tabel SQLite serta mengisi data awal: **4 jenis visa simulasi** (`V-WSB`, `V-BIS`, `V-KRJ`, `V-STD`), syarat dokumen masing-masing, dan **akun demo `Petugas`** (`P-07(a)`):
   ```powershell
   npm run db:seed
   ```
4. **Menjalankan server lokal:**
   ```powershell
   npm run dev
   ```
5. **Mengakses aplikasi di browser Windows 11:**
   - Buka `http://localhost:3000` pada Microsoft Edge atau Google Chrome.
   - Uji alur `Pemohon` (registrasi `I-1` -> aktivasi simulasi `O-4` -> login `I-2` -> isi & pilih visa `I-3` -> unggah dokumen `I-4` -> bayar simulasi `I-5` -> cek bukti `O-2` & status `O-1`), lalu login `Petugas` (antrean `O-5` -> verifikasi `I-6` -> keputusan `I-7` -> rekap `O-6`), dan unduh e-Visa PDF simulasi ber-QR (`O-3`).
6. **Menjalankan pengujian otomatis:**
   ```powershell
   npm test
   ```

---

## 5. Kepatuhan Terhadap Batasan Proyek
- Dokumen ini hanya berisi analisis dan rekomendasi teknologi; **tidak ada** kode aplikasi, skema database, migrasi, `package.json`, ataupun instalasi framework/dependensi yang dibuat.
- Seluruh rancangan pada [pemetaan-perbedaan-rancangan.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/pemetaan-perbedaan-rancangan.md), [rancangan-terpadu-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/rancangan-terpadu-sdam-visa.md), [desain-input-output-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-input-output-sdam-visa.md), serta artefak visual di [planning/desain-visual/](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/index.html) tetap utuh dan tidak diubah.
- Tahap konstruksi **belum dimulai** dan menunggu persetujuan Anda terhadap rekomendasi arsitektur teknologi ini.
