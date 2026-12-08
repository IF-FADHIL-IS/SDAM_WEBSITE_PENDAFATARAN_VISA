# DESAIN INPUT DAN OUTPUT
**Sistem Pengajuan dan Verifikasi Visa Indonesia (Prototipe Berbasis Web)**  
**Rujukan Struktur:** `reference/Desain_Input_dan_Output.pdf`  
**Rujukan Rancangan Terpadu:** [rancangan-terpadu-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/rancangan-terpadu-sdam-visa.md) & [pemetaan-perbedaan-rancangan.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/pemetaan-perbedaan-rancangan.md)  
**Galeri Visual Statis:** [index.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/index.html)

---

## A. Pendahuluan
Desain input menentukan seluruh data yang dimasukkan pengguna (`Pemohon` dan `Petugas`) ke dalam sistem beserta aturan validasinya. Desain output menentukan informasi yang ditampilkan di layar maupun dihasilkan sebagai dokumen cetak/unduh kepada pengguna.

Perancangan ini mengikuti format dan kedalaman `reference/Desain_Input_dan_Output.pdf`, namun **diselaraskan penuh** dengan rancangan terpadu SDAM VISA hasil penyelesaian `P-01` s.d. `P-11` (**4 modul utama dan 10 Use Case `UC-1.1` s.d. `UC-4.2`**). ID Use Case lama yang sudah tidak berlaku pada PDF contoh dosen tidak digunakan lagi.

Prinsip perancangan yang digunakan:
1. Formulir hanya meminta data yang diperlukan sesuai entitas (`Tugas 10R`) dan skenario Use Case (`Tugas 7R`).
2. Kolom wajib ditandai tanda bintang (`*`) disertai petunjuk format di dalam kolom (*placeholder*).
3. Sistem memvalidasi data sebelum menyimpan dan menampilkan pesan kesalahan yang jelas.
4. Layar `Pemohon` dan layar `Petugas` memakai tata letak seragam agar mudah dipahami.
5. **Penegasan Simulasi Prototipe:** Seluruh data 4 jenis visa, biaya simulasi, masa berlaku simulasi, persyaratan dokumen, aturan validasi unggahan, pembayaran simulasi (`UC-2.4`), tautan aktivasi/notifikasi simulasi, dan pembuatan dokumen e-Visa PDF beserta kode QR (`UC-3.2`, `UC-4.2`) adalah **simulasi prototipe untuk demonstrasi SDAM**, bukan ketentuan, tarif, transaksi keuangan, ataupun dokumen visa resmi Direktorat Jenderal Imigrasi RI.

---

## B. Daftar Rancangan Input dan Output

### 1. Daftar Desain Input (`I-1` s.d. `I-7`)

| Kode | Nama Form Input | Modul | Use Case Terkait | Pengguna | Artefak Visual Statis |
|---|---|---|---|---|---|
| `I-1` | Form Registrasi Akun Pemohon | `1.0 Pengelolaan Akun` | `UC-1.1` | Pemohon | [I-1-form-registrasi-akun.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-1-form-registrasi-akun.html) |
| `I-2` | Form Login Autentikasi | `1.0 Pengelolaan Akun` | `UC-1.2` | Pemohon, Petugas | [I-2-form-login.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-2-form-login.html) |
| `I-3` | Form Permohonan & Pilihan Jenis Visa | `2.0 Pengajuan Visa` | `UC-2.1`, `UC-2.2` | Pemohon | [I-3-form-permohonan-visa.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-3-form-permohonan-visa.html) |
| `I-4` | Form Unggah Dokumen Persyaratan | `2.0 Pengajuan Visa` | `UC-2.3` | Pemohon | [I-4-form-unggah-dokumen.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-4-form-unggah-dokumen.html) |
| `I-5` | Form Pembayaran Biaya Visa (Simulasi) | `2.0 Pengajuan Visa` | `UC-2.4` | Pemohon | [I-5-form-pembayaran-simulasi.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-5-form-pembayaran-simulasi.html) |
| `I-6` | Form Verifikasi Berkas Permohonan | `3.0 Verifikasi Permohonan` | `UC-3.1` | Petugas | [I-6-form-verifikasi-berkas.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-6-form-verifikasi-berkas.html) |
| `I-7` | Form Keputusan Persetujuan Visa | `3.0 Verifikasi Permohonan` | `UC-3.2` | Petugas | [I-7-form-keputusan-persetujuan.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-7-form-keputusan-persetujuan.html) |

### 2. Daftar Desain Output (`O-1` s.d. `O-6`)

| Kode | Nama Output | Modul | Use Case Terkait | Pengguna | Media Output | Artefak Visual Statis |
|---|---|---|---|---|---|---|
| `O-1` | Halaman Status Permohonan | `4.0 Status dan Penerbitan Visa` | `UC-4.1` | Pemohon | Layar | [O-1-halaman-status-permohonan.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-1-halaman-status-permohonan.html) |
| `O-2` | Bukti Pembayaran Visa (Simulasi) | `2.0 Pengajuan Visa` | `UC-2.4` | Pemohon | Layar & PDF Simulasi | [O-2-bukti-pembayaran-simulasi.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-2-bukti-pembayaran-simulasi.html) |
| `O-3` | Visa Elektronik (Simulasi Prototipe) | `4.0 Status dan Penerbitan Visa` | `UC-4.2` | Pemohon | Layar & PDF Simulasi | [O-3-visa-elektronik-simulasi.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-3-visa-elektronik-simulasi.html) |
| `O-4` | Panel Notifikasi & Simulasi Pesan Email | `1.0`, `2.0`, `3.0`, `4.0` | `UC-1.1`, `UC-2.4`, `UC-3.1`, `UC-3.2` | Pemohon | Layar Dashboard & Panel Simulasi | [O-4-notifikasi-aktivasi-simulasi.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-4-notifikasi-aktivasi-simulasi.html) |
| `O-5` | Daftar Antrean dan Data Pengajuan | `3.0 Verifikasi Permohonan` | `UC-3.1` | Petugas | Layar | [O-5-daftar-antrean-petugas.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-5-daftar-antrean-petugas.html) |
| `O-6` | Laporan Rekapitulasi Pengajuan | `3.0 Verifikasi Permohonan` | Pendukung `UC-3.1` *(KontrolData)* | Petugas | Layar, PDF & CSV/Excel Sederhana (Simulasi) | [O-6-laporan-rekapitulasi-pengajuan.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-6-laporan-rekapitulasi-pengajuan.html) |

---

## C. Rincian Desain Input (`I-1` s.d. `I-7`)

### I-1 Form Registrasi Akun Pemohon
- **Modul & Use Case Terkait:** Modul `1.0 Pengelolaan Akun` | `UC-1.1 Registrasi Akun Pemohon` (`Boundary: FormRegistrasi`, `Control: KontrolAkun`, `Entity: Pengguna, Pemohon`).
- **Pengguna:** Pemohon.
- **Gambaran Visual Layout:** Kartu formulir di tengah halaman dengan header biru tua, judul form, kolom bertanda `*`, kotak centang persetujuan, dua tombol sejajar di kiri bawah, serta catatan bahwa aktivasi akun disimulasikan di panel pesan dalam aplikasi (`P-08(a)`). Lihat [I-1-form-registrasi-akun.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-1-form-registrasi-akun.html).

```text
+-------------------------------------------------------------------+
| Sistem Pengajuan dan Verifikasi Visa Indonesia    [PROTOTIPE I-1] |
+-------------------------------------------------------------------+
| Form Registrasi Akun Pemohon                                      |
| Nama Lengkap *          : [ Contoh: John Michael Smith          ] |
| Nomor Paspor *          : [ X1234567   ]  Tgl Lahir * : [dd/mm/yy]|
| Kewarganegaraan *       : [ Pilih negara asal v ]                 |
| Email Aktif *           : [ nama@email.com                      ] |
| Kata Sandi *            : [ ********   ]  Konfirmasi * : [****** ]|
| [ ] Saya menyetujui syarat dan ketentuan layanan prototipe *      |
| [ Daftar ]  [ Batal ]                                             |
+-------------------------------------------------------------------+
```

- **Spesifikasi Kolom & Aturan Validasi:**

| Kolom | Tipe Data | Panjang | Wajib | Aturan Validasi |
|---|---|---|---|---|
| Nama Lengkap | Teks (`String`) | 100 | Ya | Hanya huruf dan spasi, tidak boleh kosong (`UC-1.1`, `Pengguna.nama`). |
| Nomor Paspor | Alfanumerik (`String`) | 6–9 | Ya | Format paspor alfanumerik valid dan unik belum terdaftar (`UC-1.1` alt `4a`, `Pemohon.noPaspor`). |
| Tanggal Lahir | Tanggal (`Date`) | - | Ya | Tanggal valid dan tidak melebihi hari ini (`Pemohon.tglLahir`). |
| Kewarganegaraan | Pilihan (`String`) | - | Ya | Dipilih dari daftar negara (`UC-1.1`, `Pemohon.kewarganegaraan`). |
| Email Aktif | Email (`String`) | 100 | Ya | Format email valid dan unik belum terdaftar (`UC-1.1` alt `4a`, `Pengguna.email`). |
| Kata Sandi | Sandi (`String`) | 8–50 | Ya | Minimal 8 karakter, kombinasi huruf dan angka (`UC-1.1` alt `4b`). |
| Konfirmasi Kata Sandi | Sandi (`String`) | 8–50 | Ya | Harus sama persis dengan Kata Sandi. |
| Persetujuan Layanan | Boolean (Checkbox) | - | Ya | Wajib dicentang sebelum tombol Daftar diproses. |

- **Tombol dan Aksi:**
  - **Daftar:** Memvalidasi seluruh input, membuat objek `:Pemohon` berstatus belum aktif, membuat token aktivasi simulasi, dan mengarahkan ke tautan aktivasi simulasi pada panel `O-4` (`P-08(a)`).
  - **Batal:** Mengosongkan form / kembali ke halaman awal atau `I-2 Form Login`.

---

### I-2 Form Login Autentikasi
- **Modul & Use Case Terkait:** Modul `1.0 Pengelolaan Akun` | `UC-1.2 Login Autentikasi` (`Boundary: FormLogin`, `Control: KontrolAkun`, `Entity: Pengguna, Pemohon, Petugas`).
- **Pengguna:** Pemohon dan Petugas *(akun Petugas tersedia lewat seed data awal sesuai `P-07(a)`, tanpa 2FA)*.
- **Gambaran Visual Layout:** Kartu login ringkas dengan kolom Email, Kata Sandi, tautan ke registrasi Pemohon, tombol `Masuk`, dan catatan aturan penguncian akun. Lihat [I-2-form-login.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-2-form-login.html).

```text
+------------------------------------------------------+
| Sistem Pengajuan dan Verifikasi Visa [PROTOTIPE I-2] |
+------------------------------------------------------+
| Form Login Autentikasi                               |
| Email Terdaftar * : [ nama@email.com               ] |
| Kata Sandi *      : [ ********                     ] |
| Belum punya akun Pemohon? Daftar Akun (UC-1.1)       |
| [ Masuk ]                                            |
+------------------------------------------------------+
```

- **Spesifikasi Kolom & Aturan Validasi:**

| Kolom | Tipe Data | Panjang | Wajib | Aturan Validasi |
|---|---|---|---|---|
| Email Terdaftar | Email / Teks (`String`) | 100 | Ya | Format valid, terdaftar di sistem, dan akun dalam status aktif (`UC-1.2` alt `4c`). |
| Kata Sandi | Sandi (`String`) | 8–50 | Ya | Cocok dengan kata sandi akun; salah 3 kali berturut-turut mengunci akun selama 15 menit (`UC-1.2` alt `4b`). |

- **Tombol dan Aksi:**
  - **Masuk:** Memverifikasi kredensial & peran (`Pemohon` atau `Petugas`). Jika `Pemohon`, diarahkan ke beranda Pemohon (`O-1` / `I-3`). Jika `Petugas`, diarahkan ke antrean verifikasi Petugas (`O-5`).
  - **Daftar Akun (tautan):** Membuka `I-1 Form Registrasi Akun Pemohon` (`UC-1.1`).

---

### I-3 Form Permohonan & Pilihan Jenis Visa
- **Modul & Use Case Terkait:** Modul `2.0 Pengajuan Visa` | `UC-2.1 Pilih Jenis Visa` (di-`include`) dan `UC-2.2 Isi Formulir Permohonan Visa` (`Boundary: FormPermohonan`, `Control: KontrolPermohonan`, `Entity: JenisVisa, Permohonan`).
- **Pengguna:** Pemohon.
- **Gambaran Visual Layout:** Dropdown pemilihan jenis visa di bagian atas yang memicu panel ringkasan **4 jenis visa simulasi** (biaya simulasi & masa berlaku simulasi), diikuti isian data paspor, tanggal kedatangan, tujuan, dan alamat tinggal di Indonesia. Lihat [I-3-form-permohonan-visa.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-3-form-permohonan-visa.html).

```text
+-------------------------------------------------------------------+
| Sistem Pengajuan dan Verifikasi Visa Indonesia    [PROTOTIPE I-3] |
+-------------------------------------------------------------------+
| Form Permohonan & Pilihan Jenis Visa                              |
| Jenis Visa * : [ Pilih dari 4 Jenis Visa Simulasi v ]             |
| [Info Simulasi: Biaya & Masa Berlaku Simulasi - Bukan Tarif Resmi]|
| Nama Lengkap Sesuai Paspor * : [                                ] |
| Nomor Paspor * : [          ]  Tanggal Lahir *   : [ dd/mm/yyyy ] |
| Tgl Berlaku Paspor *:[dd/mm/yy] Tgl Kedatangan * : [ dd/mm/yyyy ] |
| Tujuan Kunjungan *           : [                                ] |
| Alamat Tinggal di Indonesia *: [                                ] |
| [ Simpan dan Lanjutkan ]  [ Simpan sebagai Draf ]                 |
+-------------------------------------------------------------------+
```

- **Pilihan 4 Jenis Visa Simulasi (`UC-2.1`, `P-09` — DATA SIMULASI PROTOTIPE, bukan tarif resmi Imigrasi):**
  1. `Visa Kunjungan Wisata/Sosial Budaya` — Biaya Simulasi: `Rp 500.000`, Masa Berlaku Simulasi: `60 hari`.
  2. `Visa Kunjungan Bisnis` — Biaya Simulasi: `Rp 1.000.000`, Masa Berlaku Simulasi: `60 hari`.
  3. `Visa Tinggal Terbatas untuk Kerja` — Biaya Simulasi: `Rp 2.500.000`, Masa Berlaku Simulasi: `365 hari` (1 tahun).
  4. `Visa Tinggal Terbatas untuk Studi` — Biaya Simulasi: `Rp 1.500.000`, Masa Berlaku Simulasi: `365 hari` (1 tahun).

- **Spesifikasi Kolom & Aturan Validasi:**

| Kolom | Tipe Data | Panjang | Wajib | Aturan Validasi |
|---|---|---|---|---|
| Jenis Visa | Pilihan (`int` / `idJenis`) | - | Ya | Wajib dipilih dari 4 jenis visa simulasi; tidak tersedia bila kewarganegaraan masuk daftar pengecualian uji (`UC-2.1` alt `3b`). |
| Nama Lengkap Sesuai Paspor | Teks (`String`) | 100 | Ya | Tidak kosong, sesuai identitas akun/paspor. |
| Nomor Paspor | Alfanumerik (`String`) | 6–9 | Ya | Format nomor paspor alfanumerik valid. |
| Tanggal Lahir | Tanggal (`Date`) | - | Ya | Tidak melebihi tanggal hari ini. |
| Tanggal Berlaku Paspor | Tanggal (`Date`) | - | Ya | Minimal **6 bulan** setelah Tanggal Rencana Kedatangan (`UC-2.2` alt `6b`). |
| Tanggal Rencana Kedatangan | Tanggal (`Date`) | - | Ya | Tidak lebih awal dari tanggal hari ini. |
| Tujuan Kunjungan | Teks panjang (`String`) | 500 | Ya | Tidak kosong saat `Simpan dan Lanjutkan` (`Permohonan.tujuan`). |
| Alamat Tinggal di Indonesia | Teks panjang (`String`) | 300 | Ya | Tidak kosong saat `Simpan dan Lanjutkan` (`UC-2.2` langkah 5). |

- **Tombol dan Aksi:**
  - **Simpan dan Lanjutkan:** Memvalidasi seluruh kolom wajib & masa berlaku paspor >= 6 bulan, membuat nomor permohonan, menyimpan `Permohonan`, dan melanjutkan ke `I-4 Form Unggah Dokumen Persyaratan` (`UC-2.3`).
  - **Simpan sebagai Draf:** Menyimpan isian sementara dengan status **`Draf`** tanpa mewajibkan berkas (`Berkas` boleh `0..*` sesuai `P-10(a)`), dapat dilanjutkan kembali dari `O-1`.

---

### I-4 Form Unggah Dokumen Persyaratan
- **Modul & Use Case Terkait:** Modul `2.0 Pengajuan Visa` | `UC-2.3 Unggah Dokumen Persyaratan` (`Boundary: FormUnggahBerkas`, `Control: KontrolPermohonan`, `Entity: Permohonan, Berkas, JenisVisa`).
- **Pengguna:** Pemohon.
- **Gambaran Visual Layout:** Panel ringkasan permohonan di atas, diikuti slot unggah dokumen yang **muncul dinamis sesuai jenis visa** yang dipilih pada `I-3`, catatan aturan validasi teknis simulasi (`2 MB`), dan tombol aksi akhir sesuai mode (`pengajuan baru` vs `perbaikan`). Lihat [I-4-form-unggah-dokumen.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-4-form-unggah-dokumen.html).

- **Daftar Kolom Dinamis (Berdasarkan 4 Jenis Visa Simulasi `P-09` — Keputusan Teknis Simulasi, Bukan Ketentuan Resmi):**

| Nama Slot Dokumen | Jenis Visa yang Mewajibkan | Tipe Data | Ukuran Maks. (Simulasi) | Wajib | Format Diizinkan (Simulasi) |
|---|---|---|---|---|---|
| Scan Halaman Biodata Paspor | Semua 4 jenis visa | Berkas (`File`) | 2 MB | Ya | `PDF`, `JPG`, `JPEG`, `PNG` |
| Pas Foto Berwarna Terbaru | Semua 4 jenis visa | Berkas (`File`) | 2 MB | Ya | `JPG`, `JPEG`, `PNG` |
| Bukti Tiket Pulang-Pergi & Reservasi Akomodasi / Surat Undangan Sosial Budaya | `V-WSB` (Wisata/Sosial Budaya) | Berkas (`File`) | 2 MB | Ya (khusus `V-WSB`) | `PDF`, `JPG`, `JPEG`, `PNG` |
| Surat Undangan dari Perusahaan/Mitra di Indonesia | `V-BIS` (Bisnis) | Berkas (`File`) | 2 MB | Ya (khusus `V-BIS`) | `PDF`, `JPG`, `JPEG`, `PNG` |
| Surat Tugas / Keterangan dari Perusahaan Asal | `V-BIS` (Bisnis) | Berkas (`File`) | 2 MB | Ya (khusus `V-BIS`) | `PDF`, `JPG`, `JPEG`, `PNG` |
| Kontrak Kerja / Surat Penawaran Kerja dari Perusahaan di Indonesia | `V-KRJ` (Kerja) | Berkas (`File`) | 2 MB | Ya (khusus `V-KRJ`) | `PDF`, `JPG`, `JPEG`, `PNG` |
| Surat Rekomendasi / Izin Penjamin Kerja (Simulasi) | `V-KRJ` (Kerja) | Berkas (`File`) | 2 MB | Ya (khusus `V-KRJ`) | `PDF`, `JPG`, `JPEG`, `PNG` |
| Letter of Acceptance (LoA) / Surat Penerimaan Institusi Pendidikan di Indonesia | `V-STD` (Studi) | Berkas (`File`) | 2 MB | Ya (khusus `V-STD`) | `PDF`, `JPG`, `JPEG`, `PNG` |
| Bukti Kemampuan Finansial / Surat Keterangan Beasiswa | `V-STD` (Studi) | Berkas (`File`) | 2 MB | Ya (khusus `V-STD`) | `PDF`, `JPG`, `JPEG`, `PNG` |

- **Aturan Validasi Unggahan (`P-09`, Keputusan Teknis Simulasi):**
  - Ukuran file `> 0 byte` dan `<= 2 MB` (`2.097.152 byte`).
  - Ekstensi & MIME file sesuai kategori kolom di atas.
  - Seluruh dokumen wajib jenis visa terpilih harus lengkap (`1..*`) sebelum status dapat berlanjut.
- **Tombol dan Aksi:**
  - **Simpan Dokumen & Lanjut ke Pembayaran** *(mode pengajuan baru, `P-06(a)`)*: Mengecek kelengkapan seluruh berkas wajib, mengubah status menjadi **`Menunggu Pembayaran`**, lalu membuka `I-5 Form Pembayaran Biaya Visa (Simulasi)`.
  - **Kirim Perbaikan Dokumen** *(mode perbaikan dari status `Perlu Perbaikan`, `P-05(a)` & `P-06(a)`)*: Memastikan berkas yang bermasalah telah diganti, lalu mengubah status **langsung kembali menjadi `Menunggu Verifikasi`** tanpa melalui pembayaran ulang.
  - **Kembali:** Kembali ke `I-3` (saat pengajuan baru) atau `O-1` (saat mode perbaikan).

---

### I-5 Form Pembayaran Biaya Visa (Simulasi)
- **Modul & Use Case Terkait:** Modul `2.0 Pengajuan Visa` | `UC-2.4 Pembayaran Biaya Visa` (`Boundary: FormPembayaran`, `Control: KontrolPembayaran`, `Entity: Permohonan, JenisVisa, Pembayaran, Notifikasi`).
- **Pengguna:** Pemohon.
- **Gambaran Visual Layout:** Banner peringatan merah tegas bahwa pembayaran bersifat **simulasi prototipe**, tabel rincian biaya otomatis dari `JenisVisa`, pilihan metode pembayaran simulasi, pilihan skenario hasil simulasi (`Berhasil` / `Gagal` untuk demonstrasi `AD-3`/`SD-7`), dan tombol aksi. Lihat [I-5-form-pembayaran-simulasi.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-5-form-pembayaran-simulasi.html).

- **Spesifikasi Kolom & Aturan Validasi:**

| Kolom | Tipe Data | Panjang | Wajib | Aturan Validasi |
|---|---|---|---|---|
| Rincian Biaya Simulasi (`Nomor Permohonan`, `Jenis Visa`, `Total Biaya Simulasi`) | Tampil saja (`double`) | - | - | Diambil otomatis dari `JenisVisa.biaya` (`Rp 500.000` / `Rp 1.000.000` / `Rp 2.500.000` / `Rp 1.500.000` — data simulasi). |
| Metode Pembayaran Simulasi | Pilihan satu (`String`) | - | Ya | Wajib pilih salah satu: `Virtual Account Bank (Simulasi)`, `QRIS (Simulasi)`, atau `Kartu Kredit / Debit (Simulasi)`. |
| Skenario Hasil Simulasi Transaksi | Pilihan satu (`String`) | - | Ya | `Berhasil` atau `Gagal` (khusus kontrol demonstrasi prototipe alur gagal/berhasil `AD-3`). |

- **Tombol dan Aksi:**
  - **Proses Pembayaran Simulasi:**
    - Jika skenario `Berhasil`: membuat `:Pembayaran` (`statusBayar = "Lunas Simulasi"`), mengubah status `Permohonan` menjadi **`Menunggu Verifikasi`**, memicu `KontrolNotifikasi`, dan menampilkan `O-2 Bukti Pembayaran Visa (Simulasi)`.
    - Jika skenario `Gagal`: mencatat/membatalkan percobaan simulasi, menampilkan pesan gagal, dan mempertahankan status **`Menunggu Pembayaran`** agar Pemohon dapat mencoba ulang.
  - **Batal / Kembali ke Status:** Kembali ke `O-1 Halaman Status Permohonan` (status tetap `Menunggu Pembayaran`).

---

### I-6 Form Verifikasi Berkas Permohonan
- **Modul & Use Case Terkait:** Modul `3.0 Verifikasi Permohonan` | `UC-3.1 Verifikasi Berkas Permohonan` (`Boundary: HalamanVerifikasi`, `Control: KontrolVerifikasi, KontrolNotifikasi`, `Entity: Permohonan, Berkas, Verifikasi, Notifikasi`).
- **Pengguna:** Petugas.
- **Gambaran Visual Layout:** Header detail ringkasan Pemohon & status bayar lunas simulasi, tabel daftar berkas yang diunggah lengkap dengan tautan pratinjau dan dropdown hasil per berkas (`Sesuai` / `Tidak Sesuai`), pilihan keputusan verifikasi (`Lengkap` vs `Perlu Perbaikan`), kolom Catatan Petugas, dan tombol aksi. Lihat [I-6-form-verifikasi-berkas.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-6-form-verifikasi-berkas.html).

- **Spesifikasi Kolom & Aturan Validasi:**

| Kolom | Tipe Data | Panjang | Wajib | Aturan Validasi |
|---|---|---|---|---|
| Data Permohonan & Status Bayar | Tampil saja | - | - | Hanya permohonan berstatus `Menunggu Verifikasi` yang dapat diverifikasi. |
| Hasil Pemeriksaan (per berkas) | Pilihan (`String`) | - | Ya | Wajib dipilih `Sesuai` atau `Tidak Sesuai` untuk setiap berkas terunggah (`Berkas.statusBerkas`). |
| Keputusan Hasil Verifikasi | Pilihan satu (`String`) | - | Ya | `Lengkap` (jika seluruh berkas `Sesuai`) atau `Perlu Perbaikan` (jika ada berkas `Tidak Sesuai`). |
| Catatan Petugas | Teks panjang (`String`) | 500 | Bersyarat | **Wajib diisi** apabila hasil adalah `Perlu Perbaikan` atau ada berkas `Tidak Sesuai` (`Verifikasi.catatan`). |

- **Tombol dan Aksi:**
  - **Simpan Hasil Verifikasi:** Membuat objek `:Verifikasi` (`simpanHasil()`):
    - Jika `Perlu Perbaikan`: mengubah status `Permohonan` menjadi **`Perlu Perbaikan`** dan mengirim notifikasi melalui `KontrolNotifikasi` (`O-4`).
    - Jika `Lengkap`: menyimpan `Verifikasi.hasil = "Lengkap"` (status publik tetap `Menunggu Verifikasi` sesuai `P-04(a)`), lalu mengarahkan langsung ke **`I-7 Form Keputusan Persetujuan Visa`** (`UC-3.2`).
  - **Kembali ke Antrean (`O-5`):** Kembali ke daftar antrean Petugas tanpa menyimpan perubahan.

---

### I-7 Form Keputusan Persetujuan Visa
- **Modul & Use Case Terkait:** Modul `3.0 Verifikasi Permohonan` | `UC-3.2 Putuskan Persetujuan Visa` (`extend` `UC-3.1`) (`Boundary: HalamanVerifikasi`, `Control: KontrolVerifikasi, KontrolNotifikasi`, `Entity: Permohonan, Verifikasi, Visa, Notifikasi`).
- **Pengguna:** Petugas.
- **Gambaran Visual Layout:** Ringkasan permohonan dengan status hasil verifikasi `Lengkap`, radio pilihan keputusan (`Setujui` / `Tolak`), konfirmasi jenis & masa berlaku visa simulasi, kolom alasan penolakan bersyarat, penegasan simulasi e-Visa, dan tombol konfirmasi. Lihat [I-7-form-keputusan-persetujuan.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/I-7-form-keputusan-persetujuan.html).

- **Spesifikasi Kolom & Aturan Validasi:**

| Kolom | Tipe Data | Panjang | Wajib | Aturan Validasi |
|---|---|---|---|---|
| Ringkasan Permohonan | Tampil saja | - | - | Prasyarat: hasil verifikasi `UC-3.1` harus `Lengkap`. |
| Keputusan Akhir | Pilihan satu (`String`) | - | Ya | Wajib pilih `Setujui` atau `Tolak`. |
| Konfirmasi Jenis Visa | Pilihan (`int`) | - | Bersyarat | Wajib dikonfirmasi bila keputusan `Setujui` (`UC-3.2` langkah 4). |
| Konfirmasi Masa Berlaku Simulasi | Tanggal / Angka | - | Bersyarat | Wajib dikonfirmasi bila keputusan `Setujui` (default mengikuti `JenisVisa.masaBerlaku` simulasi). |
| Alasan Penolakan | Teks panjang (`String`) | 500 | Bersyarat | **Wajib diisi** apabila keputusan adalah `Tolak` (`UC-3.2` alt `3a`). |

- **Tombol dan Aksi:**
  - **Konfirmasi & Simpan Keputusan:**
    - Jika `Setujui`: secara paralel (`AD-5`) menerbitkan `:Visa` simulasi (nomor visa simulasi & kode QR simulasi), mengubah status `Permohonan` menjadi **`Disetujui`**, dan mengirim notifikasi (`O-4`).
    - Jika `Tolak`: menyimpan alasan penolakan, tidak membuat `:Visa`, mengubah status menjadi **`Ditolak`**, dan mengirim notifikasi (`O-4`).
  - **Batal:** Menutup konfirmasi tanpa mengubah status permohonan (`UC-3.2` alt `5a`).

---

## D. Rincian Desain Output (`O-1` s.d. `O-6`)

### O-1 Halaman Status Permohonan
- **Modul & Use Case Terkait:** Modul `4.0 Status dan Penerbitan Visa` | `UC-4.1 Pantau Status Permohonan`.
- **Pengguna:** Pemohon.
- **Media Output:** Layar (antarmuka web `HalamanStatus`).
- **Sumber Data:** `KontrolStatus` membaca dari Entity `Permohonan`, `JenisVisa`, `Pembayaran`, `Verifikasi`, `Visa`, dan `Notifikasi`.
- **Gambaran Visual Layout:** Header identik, ringkasan metadata permohonan, badge status terkini (`Draf`, `Menunggu Pembayaran`, `Menunggu Verifikasi`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`), panel catatan Petugas (jika ada), tabel riwayat tahapan kronologis, dan tombol aksi kontekstual. Lihat [O-1-halaman-status-permohonan.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-1-halaman-status-permohonan.html).
- **Informasi yang Ditampilkan:**
  - Daftar seluruh permohonan milik Pemohon serta detail per permohonan: Nomor Permohonan, Jenis Visa (simulasi), Tanggal Pengajuan, Masa Berlaku Simulasi, Status Terkini, Catatan Petugas (bila `Perlu Perbaikan` atau `Ditolak`), serta Riwayat Tahapan.
  - Aksi kontekstual: tombol **Bayar Sekarang (`I-5`)** saat `Menunggu Pembayaran`; tombol **Unggah Perbaikan (`I-4`)** saat `Perlu Perbaikan`; tombol **Lihat Bukti Bayar Simulasi (`O-2`)** setelah dibayar; tombol **Unduh e-Visa Simulasi (`O-3`)** hanya saat `Disetujui`; dan tombol **Ajukan Visa Baru (`I-3`)** (termasuk saat pemohon belum memiliki permohonan, `UC-4.1` alt `2a`).

---

### O-2 Bukti Pembayaran Visa (Simulasi)
- **Modul & Use Case Terkait:** Modul `2.0 Pengajuan Visa` | `UC-2.4 Pembayaran Biaya Visa`.
- **Pengguna:** Pemohon.
- **Media Output:** Layar & PDF Simulasi.
- **Sumber Data:** `KontrolPembayaran` / `KontrolStatus` dari Entity `Pembayaran`, `Permohonan`, `Pemohon`, dan `JenisVisa`.
- **Gambaran Visual Layout:** Kartu kuitansi resmi-gaya prototipe dengan banner merah peringatan simulasi di atas, tabel rincian transaksi, badge hijau `LUNAS (SIMULASI PROTOTIPE)`, dan tombol unduh PDF bukti simulasi. Lihat [O-2-bukti-pembayaran-simulasi.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-2-bukti-pembayaran-simulasi.html).
- **Informasi yang Ditampilkan:**
  - Label tegas **DOKUMEN SIMULASI PROTOTIPE — BUKAN BUKTI TRANSAKSI KEUANGAN ATAU PENERIMAAN NEGARA RESMI**.
  - Nomor Bukti Simulasi, Tanggal & Waktu Bayar, Nomor Permohonan, Nama Pemohon, Jenis Visa (simulasi), Metode Pembayaran Simulasi, Jumlah Dibayar Simulasi, dan Status `LUNAS (SIMULASI PROTOTIPE)`.

---

### O-3 Visa Elektronik (Simulasi Prototipe)
- **Modul & Use Case Terkait:** Modul `4.0 Status dan Penerbitan Visa` | `UC-4.2 Unduh Visa Elektronik`.
- **Pengguna:** Pemohon (khusus permohonan berstatus **`Disetujui`**).
- **Media Output:** Layar & PDF Simulasi.
- **Sumber Data:** `KontrolStatus` dari Entity `Visa`, `Permohonan`, `Pemohon`, dan `JenisVisa`.
- **Gambaran Visual Layout:** Kartu berbingkai dengan watermark/peringatan merah di atas, dua kolom berisi tabel data visa di kiri dan kotak kode QR simulasi di kanan, tombol `Unduh PDF e-Visa Simulasi`, dan catatan pencatatan waktu unduh. Lihat [O-3-visa-elektronik-simulasi.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-3-visa-elektronik-simulasi.html).
- **Informasi yang Ditampilkan:**
  - Watermark wajib: **`DOKUMEN SIMULASI PROTOTIPE — BUKAN VISA RESMI DIREKTORAT JENDERAL IMIGRASI REPUBLIK INDONESIA`**.
  - Nomor Visa Simulasi (`Visa.nomorVisa`), Nomor Permohonan, Nama Pemegang, Nomor Paspor, Kewarganegaraan, Jenis Visa (simulasi), Tanggal Terbit (`Visa.tglTerbit`), Masa Berlaku Simulasi (`Visa.masaBerlaku`), dan Kode QR Verifikasi Simulasi (`Visa.kodeQR`).
  - Sistem mencatat waktu pengunduhan saat Pemohon menekan `Unduh PDF e-Visa Simulasi` (`UC-4.2` langkah 5).

---

### O-4 Panel Notifikasi & Simulasi Pesan Email
- **Modul & Use Case Terkait:** Modul `1.0` (`UC-1.1`), Modul `2.0` (`UC-2.4`), Modul `3.0` (`UC-3.1`, `UC-3.2`), Modul `4.0`.
- **Pengguna:** Pemohon.
- **Media Output:** Layar Dashboard & Panel Simulasi Pesan dalam aplikasi (`P-08(a)`, tanpa SMTP eksternal).
- **Sumber Data:** `KontrolNotifikasi` dari Entity `Notifikasi`, `Permohonan`, `Pemohon`, dan `Visa`.
- **Gambaran Visual Layout:** Banner penjelasan simulasi `P-08(a)`, diikuti daftar kartu pesan kronologis (pesan aktivasi akun simulasi `UC-1.1`, konfirmasi pembayaran simulasi `UC-2.4`, pemberitahuan `Perlu Perbaikan` + catatan `UC-3.1`, dan pemberitahuan `Disetujui`/`Ditolak` `UC-3.2`). Lihat [O-4-notifikasi-aktivasi-simulasi.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-4-notifikasi-aktivasi-simulasi.html).
- **Informasi yang Ditampilkan:**
  - Subjek pesan, label Use Case & waktu kirim (`Notifikasi.waktuKirim`), saluran (`Notifikasi.saluran` = `dashboard` / `email_simulasi`), isi pesan lengkap (`Notifikasi.pesan`) termasuk tautan aktivasi simulasi pada `UC-1.1`, catatan perbaikan pada `UC-3.1`, nomor & masa berlaku visa simulasi pada `Disetujui`, atau alasan penolakan pada `Ditolak`.

---

### O-5 Daftar Antrean dan Data Pengajuan (Petugas)
- **Modul & Use Case Terkait:** Modul `3.0 Verifikasi Permohonan` | `UC-3.1 Verifikasi Berkas Permohonan` (`Boundary: HalamanDataPengajuan`, `Control: KontrolData` — selaras `P-01(a)` & `P-06(a)`).
- **Pengguna:** Petugas.
- **Media Output:** Layar.
- **Sumber Data:** `KontrolData` dari Entity `Permohonan`, `Pemohon`, `JenisVisa`, dan `Pembayaran`.
- **Gambaran Visual Layout:** Baris filter pencarian kata kunci, filter status (default `Menunggu Verifikasi`), filter 4 jenis visa simulasi, tombol akses ke `O-6`, tabel daftar permohonan dengan badge status & tombol aksi `Periksa Berkas (I-6)`, serta paginasi. Lihat [O-5-daftar-antrean-petugas.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-5-daftar-antrean-petugas.html).
- **Informasi yang Ditampilkan:**
  - Nomor Permohonan, Nama Pemohon, Jenis Visa (4 jenis simulasi), Tanggal Pembayaran Simulasi, Status Permohonan, dan tombol aksi (`Periksa Berkas` untuk `Menunggu Verifikasi`; `Lihat Riwayat`/`Detail` untuk status lainnya).
  - Permohonan berstatus `Draf` dan `Menunggu Pembayaran` tidak masuk ke antrean kerja verifikasi Petugas (`P-06(a)`).

---

### O-6 Laporan Rekapitulasi Pengajuan (Simulasi)
- **Modul & Use Case Terkait:** Modul `3.0 Verifikasi Permohonan` | Pendukung `UC-3.1` (`Boundary: HalamanDataPengajuan`, `Control: KontrolData`).
- **Pengguna:** Petugas.
- **Media Output:** Layar, PDF Simulasi & CSV/Excel Sederhana (Simulasi) *(ditetapkan sesuai `K-01`)*.
- **Sumber Data:** `KontrolData` dari agregasi Entity `Permohonan`, `JenisVisa`, dan `Pembayaran`.
- **Gambaran Visual Layout:** Banner pengingat data simulasi, metadata periode & pencetak, tabel rekapitulasi matriks **4 Jenis Visa Simulasi** x **Status** (`Menunggu Pembayaran`, `Menunggu Verifikasi`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`, `Total`), total akumulasi pembayaran simulasi, serta tombol unduh PDF / Excel & kembali ke `O-5`. Lihat [O-6-laporan-rekapitulasi-pengajuan.html](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/O-6-laporan-rekapitulasi-pengajuan.html).
- **Informasi yang Ditampilkan:**
  - Periode laporan, nama Petugas pencetak, tanggal cetak, jumlah pengajuan per masing-masing dari 4 jenis visa simulasi dan per status, total keseluruhan pengajuan, serta total nominal biaya simulasi (`Pembayaran` berstatus `Lunas Simulasi`).

---

## E. Matriks Keterkaitan Desain Input/Output dengan Modul, Use Case, & Class

| Kode I/O | Jenis | Modul | Use Case Terpadu | Boundary (`Tugas 10R`) | Control (`Tugas 10R`) | Entity Terkait (`Tugas 10R`) |
|---|---|---|---|---|---|---|
| `I-1` | Input | `1.0 Pengelolaan Akun` | `UC-1.1` | `FormRegistrasi` | `KontrolAkun` | `Pengguna`, `Pemohon` |
| `I-2` | Input | `1.0 Pengelolaan Akun` | `UC-1.2` | `FormLogin` | `KontrolAkun` | `Pengguna`, `Pemohon`, `Petugas` |
| `I-3` | Input | `2.0 Pengajuan Visa` | `UC-2.1`, `UC-2.2` | `FormPermohonan` | `KontrolPermohonan` | `JenisVisa`, `Permohonan` |
| `I-4` | Input | `2.0 Pengajuan Visa` | `UC-2.3` | `FormUnggahBerkas` | `KontrolPermohonan` | `Permohonan`, `Berkas`, `JenisVisa` |
| `I-5` | Input | `2.0 Pengajuan Visa` | `UC-2.4` | `FormPembayaran` | `KontrolPembayaran` | `Permohonan`, `JenisVisa`, `Pembayaran` |
| `I-6` | Input | `3.0 Verifikasi Permohonan` | `UC-3.1` | `HalamanVerifikasi` | `KontrolVerifikasi` | `Permohonan`, `Berkas`, `Verifikasi` |
| `I-7` | Input | `3.0 Verifikasi Permohonan` | `UC-3.2` | `HalamanVerifikasi` | `KontrolVerifikasi` | `Permohonan`, `Verifikasi`, `Visa` |
| `O-1` | Output | `4.0 Status & Penerbitan Visa` | `UC-4.1` | `HalamanStatus` | `KontrolStatus` | `Permohonan`, `JenisVisa`, `Pembayaran`, `Verifikasi`, `Visa` |
| `O-2` | Output | `2.0 Pengajuan Visa` | `UC-2.4` | `FormPembayaran` / `HalamanStatus` | `KontrolPembayaran` / `KontrolStatus` | `Pembayaran`, `Permohonan`, `Pemohon`, `JenisVisa` |
| `O-3` | Output | `4.0 Status & Penerbitan Visa` | `UC-4.2` | `HalamanStatus` | `KontrolStatus` | `Visa`, `Permohonan`, `Pemohon`, `JenisVisa` |
| `O-4` | Output | `1.0`, `2.0`, `3.0`, `4.0` | `UC-1.1`, `UC-2.4`, `UC-3.1`, `UC-3.2` | Panel Notifikasi / `HalamanStatus` | `KontrolNotifikasi` | `Notifikasi`, `Permohonan`, `Pemohon`, `Visa` |
| `O-5` | Output | `3.0 Verifikasi Permohonan` | `UC-3.1` | `HalamanDataPengajuan` | `KontrolData` | `Permohonan`, `Pemohon`, `JenisVisa`, `Pembayaran` |
| `O-6` | Output | `3.0 Verifikasi Permohonan` | Pendukung `UC-3.1` | `HalamanDataPengajuan` | `KontrolData` | `Permohonan`, `JenisVisa`, `Pembayaran` |

---

## F. Daftar Artefak yang Perlu Didokumentasikan untuk Pengumpulan Tugas

Berikut daftar artefak rancangan yang siap dikompilasi/dilampirkan untuk pengumpulan tugas SDAM sebelum dan sesudah tahap konstruksi:
1. **Dokumen Pemetaan Perbedaan & Penyelarasan:** [pemetaan-perbedaan-rancangan.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/pemetaan-perbedaan-rancangan.md).
2. **Dokumen Rancangan Terpadu (Ruang Lingkup, Modul, UC, AD, SD, Class, Status, Kebutuhan):** [rancangan-terpadu-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/rancangan-terpadu-sdam-visa.md).
3. **Dokumen Desain Input dan Output:** [desain-input-output-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-input-output-sdam-visa.md).
4. **Artefak Visual Statis Layar Input & Output (13 Layar + 1 Indeks):** Seluruh file HTML statis pada [planning/desain-visual/](file:///C:/PROJECT_AI/SDAM_VISA/planning/desain-visual/index.html) (`I-1` s.d. `I-7`, `O-1` s.d. `O-6`) beserta tangkapan layarnya jika dikumpulkan dalam format PDF/DOCX.
5. **Artefak Tahap Berikutnya (Menunggu Persetujuan Konstruksi):**
   - Skema Database / ERD terpadu (mengacu pada 10 Entity Class + tabel syarat dokumen per jenis visa).
   - Kode sumber prototipe web + skrip data awal (*seed*) 4 jenis visa simulasi & akun `Petugas`.
   - Dokumen Pengujian (*Black Box Testing* & *User Acceptance Test* sesuai fase Construction/Deployment di Tugas 6).

---

## G. Pemeriksaan Konsistensi & Poin yang Memerlukan Konfirmasi Sebelum Konstruksi

1. **Konsistensi yang Sudah Terpenuhi:**
   - Seluruh 13 desain (`I-1`–`I-7` dan `O-1`–`O-6`) memakai **4 modul** dan **10 Use Case** (`UC-1.1`–`UC-4.2` termasuk `UC-2.4`) tanpa satu pun ID UC lama dari PDF contoh dosen.
   - 2FA petugas (`I-2` versi PDF dosen) telah dihilangkan sesuai `P-07(a)`.
   - Alur pembayaran simulasi (`I-5`, `O-2`), perbaikan dokumen (`I-4` -> `Menunggu Verifikasi`), keputusan (`I-7`), notifikasi simulasi (`O-4`), dan unduh e-Visa PDF/QR simulasi (`O-3`) konsisten 100% dengan [rancangan-terpadu-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/rancangan-terpadu-sdam-visa.md).
   - 4 jenis visa simulasi (`V-WSB`, `V-BIS`, `V-KRJ`, `V-STD`), tarif simulasi, masa berlaku simulasi, dan aturan upload `2 MB` terhubung langsung ke `I-3`, `I-4`, `I-5`, `O-1`, `O-2`, `O-3`, `O-5`, dan `O-6`.

2. **Keputusan Desain Lanjutan yang Telah Dikonfirmasi (`K-01` & `K-02`):**
   - **K-01 (Format Ekspor Laporan `O-6`) — Disepakati:** Ekspor laporan rekapitulasi `O-6 Laporan Rekapitulasi Pengajuan` menggunakan format **PDF dan CSV/Excel sederhana** (bersifat data simulasi prototipe, bukan statistik resmi Imigrasi).
   - **K-02 (Kelengkapan Kolom pada `I-1 Form Registrasi Akun`) — Disepakati:** Kolom **Nomor Paspor** (`Pemohon.noPaspor`, unik sesuai `UC-1.1`) dan **Tanggal Lahir** (`Pemohon.tglLahir`, sesuai Entity `Pemohon` Tugas 10R) **dipertahankan** pada `I-1 Form Registrasi Akun Pemohon` sehingga data `Pemohon` lengkap sejak registrasi dan siap digunakan untuk *prefill* pada `I-3 Form Permohonan Visa`.

3. **Status Kesiapan Tahap Selanjutnya:**
   - Seluruh poin penyelarasan (`P-01` s.d. `P-11`) dan konfirmasi desain (`K-01` & `K-02`) telah tercatat lengkap. Tahap desain berhenti di sini dan menunggu persetujuan akhir Anda sebelum memulai tahap konstruksi/implementasi.
