# Pemetaan Perbedaan Rancangan Asli vs Rancangan Terpadu
**Proyek:** Sistem Pengajuan dan Verifikasi Visa Indonesia (Prototipe Berbasis Web)  
**Sumber Referensi:** `C:/PROJECT_AI/SDAM_VISA/reference/tugaas sdam.zip`  
**Status:** Diselaraskan berdasarkan Keputusan Rancangan 1–13 dan Penyelesaian `P-01` s.d. `P-11` *(Menunggu Persetujuan Akhir Sebelum Implementasi Kode)*

---

## 1. Inventaris & Keterlacakan Dokumen Sumber

| Kode Sumber | Nama File di Arsip ZIP | Cakupan Utama yang Dilacak |
|---|---|---|
| **Proposal** | `2Rv_J_proposalpenelitian_2924019_FadhilIskandar.docx` | Latar belakang hukum (UU No. 6/2011, UU No. 27/2022), 2 aktor (`Pemohon`, `Petugas`), batasan non-penerbitan resmi Imigrasi. |
| **Tugas 5** | `TUGAS 5 SDAN FDHIL (2).docx` | Project Initiation, kebutuhan fungsional & nonfungsional dasar, stakeholder (`Pemohon`, `Petugas`, `Admin`, `Pengembang Sistem`). |
| **Tugas 6** | `Tugas_6_Jadwal_Risiko_SDM_Anggaran.pdf` | Waterfall 12 minggu (37 tugas), termasuk `Tugas 23` modul pembayaran biaya visa, risiko `R1`–`R15` (`R8` gateway pembayaran), SDM, anggaran. |
| **Tugas 7R** | `Tugas7R_UseCase_Diagram_dan_Narrative_Visa_Indonesia (1).pdf` | 4 Modul (`1.0`–`4.0`), 9 Use Case (`UC-1.1`–`UC-4.2`), 2 aktor (`Pemohon`, `Petugas`), dialog normal & alternatif Use Case. |
| **Tugas 8** | `Tugas_8_Activity_Diagram (1).docx` | 5 Activity Diagram (`AD-1`–`AD-5`), status `Menunggu Pembayaran`, `Menunggu Verifikasi`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`. |
| **Tugas 9R** | `Tugas_9R_Sequence_Diagram_Visa_Indonesia (1).docx` | 6 Sequence Diagram (`SD-1`–`SD-6`), struktur interaksi `Actor -> Boundary -> Control -> Entity`. |
| **Tugas 10R** | `Tugas_10R_Class_Diagram_sdam (1).docx` | 10 Entity Class, 8 Boundary Class, 7 Control Class, 9 relasi antar Entity, rincian atribut & method Entity. |

> **Catatan Sumber:** Tidak terdapat dokumen Data Flow Diagram (DFD) di dalam arsip sumber. Penomoran `1.0` sampai `4.0` pada rancangan terpadu berasal dari pembagian modul pada **Tugas 7R**.

---

## 2. Pemetaan Perbedaan Rancangan Asli vs Rancangan Terpadu

| Aspek | Ketentuan Asli pada Dokumen Tugas | Rancangan Terpadu (Diselaraskan P-01 s.d. P-11) | Sumber Acuan & Keputusan |
|---|---|---|---|
| **Struktur Modul Utama** | Hanya tertulis eksplisit di **Tugas 7R** (`1.0`–`4.0`). Proposal, Tugas 5, 6, 8, dan 10R tidak memakai penomoran modul yang seragam. | Menetapkan 4 modul utama:<br>- `1.0 Pengelolaan Akun`<br>- `2.0 Pengajuan Visa`<br>- `3.0 Verifikasi Permohonan`<br>- `4.0 Status dan Penerbitan Visa` | **Tugas 7R** + Keputusan #1. |
| **Aktor Sistem** | - **Tugas 5:** `Pemohon`, `Petugas`, `Admin`, `Pengembang Sistem`.<br>- **Proposal, Tugas 7R, 8, 9R, 10R:** `Pemohon` dan `Petugas`. | Menggunakan **2 aktor utama**: `Pemohon` (*Primary Business Actor*) dan `Petugas` (*Primary System Actor*). Akun `Petugas` disediakan sebagai *seeded account*; fitur `Admin`, 2FA petugas, dan backup otomatis dikeluarkan dari prototipe. | **Proposal, Tugas 7R–10R** + Keputusan #13 & **`P-07(a)`**. |
| **Daftar & Penomoran Use Case** | - **Tugas 7R & 9R:** 9 UC (`UC-1.1`–`UC-4.2`), tanpa pembayaran.<br>- **Tugas 8 & 10R:** memakai ID berbeda (`UC-1.3..1.5`, `UC-2.1` bayar, `UC-2.2..2.3` status, `UC-3.1` login di 10R, `UC-3.2..3.3` verifikasi, `UC-4.1` kelola data di 10R, `UC-4.2` notifikasi). | Menggunakan **10 Use Case acuan**: 9 UC dari **Tugas 7R** + **`UC-2.4 Pembayaran Biaya Visa`** (`UC-1.1`, `UC-1.2`, `UC-2.1`, `UC-2.2`, `UC-2.3`, `UC-2.4`, `UC-3.1`, `UC-3.2`, `UC-4.1`, `UC-4.2`). | **Tugas 7R** + Keputusan #2, #3. |
| **Fitur Pembayaran Biaya Visa** | - **Ada** di Tugas 6, Tugas 8 (`AD-2`, `AD-3`), Tugas 10R (`Pembayaran`, `FormPembayaran`, `KontrolPembayaran`).<br>- **Tidak ada** di Proposal, Tugas 5, Tugas 7R, Tugas 9R. | Dimasukkan sebagai `UC-2.4 Pembayaran Biaya Visa` pada Modul `2.0` menggunakan **simulasi prototipe** (bukan transaksi uang sungguhan). Tombol akhir `UC-2.3` diubah menjadi `Simpan Dokumen & Lanjut ke Pembayaran` (atau `Kirim Perbaikan Dokumen` saat perbaikan). | **Tugas 6, 8, 10R** + Keputusan #2, #7, #8, #11 & **`P-06(a)`**. |
| **Penerbitan Visa Elektronik** | - **Proposal:** membatasi penerbitan resmi Imigrasi.<br>- **Tugas 7R–10R:** memodelkan penerbitan e-Visa PDF + kode QR. | Penerbitan e-Visa PDF ber-QR pada `UC-3.2` dan `UC-4.2` tetap ada, namun ditegaskan sebagai **simulasi prototipe** dan bukan dokumen visa resmi Imigrasi. | **Proposal, Tugas 7R–10R** + Keputusan #12. |
| **Activity Diagram (`AD-1` s.d. `AD-5`)** | Acuan UC tertulis di **Tugas 8** memakai skema lama (`UC-1.3..1.5`, `UC-2.1`, `UC-3.2..3.3`, `UC-4.2`). | 5 Activity Diagram dipertahankan dan diselaraskan:<br>`AD-1` -> `UC-1.1, UC-1.2`; `AD-2` -> `UC-2.1, UC-2.2, UC-2.3`; `AD-3` -> `UC-2.4`; `AD-4` -> `UC-3.1`; `AD-5` -> `UC-3.2`. Notifikasi menjadi aksi sistem internal di `AD-4` & `AD-5`. | **Tugas 8** + Keputusan #4, #7–#10. |
| **Sequence Diagram (`SD-1` s.d. `SD-7`)** | **Tugas 9R** punya `SD-1`..`SD-6` tanpa pembayaran; `SD-3` ubah status ke `"MenungguVerifikasi"`; `SD-4` pakai `"BerkasLengkap"`; `SD-5` & `SD-6` berbeda Control Class dengan Tugas 10R. | `SD-1`..`SD-6` dipertahankan + **`SD-7 Pembayaran Biaya Visa (Simulasi)`** (`UC-2.4`), urutan alur eksekusi: `SD-1 -> SD-2 -> SD-3 -> SD-7 -> SD-4 -> SD-5 -> SD-6`. `SD-3` ubah status ke `Menunggu Pembayaran`; `SD-4` tanpa status publik `BerkasLengkap`; `SD-5` memakai `KontrolNotifikasi` & `SD-6` memakai `KontrolStatus`; penamaan method diselaraskan. | **Tugas 9R, 10R** + Keputusan #5 & **`P-02(a), P-03(a), P-04(a), P-11(a)`**. |
| **Class Diagram (`Tugas 10R`)** | `HalamanDataPengajuan` & `KontrolData` dipetakan ke `UC-4.1` (untuk Petugas); `FormLogin` & `KontrolAkun` menyertakan `UC-3.1`; komposisi `Berkas` tertulis `1..*`. | Seluruh Entity (10), Boundary (8), dan Control (7) dipertahankan. `HalamanDataPengajuan` & `KontrolData` (serta `Petugas.kelolaData()`) digabung ke tampilan filter antrean Petugas pada `UC-3.1`. `Berkas` dilonggarkan `0..*` saat `Draf` dan wajib `1..*` sesuai syarat `JenisVisa` saat menuju `Menunggu Pembayaran`. | **Tugas 10R** + Keputusan #6 & **`P-01(a), P-10(a)`**. |
| **Status Permohonan** | Tugas 7R/8 memakai spasi; Tugas 9R memakai CamelCase (`"MenungguVerifikasi"`, `"BerkasLengkap"`, `"PerluPerbaikan"`), plus `Draf`. | Standar tunggal ber-spasi: `Draf` *(opsional)*, `Menunggu Pembayaran`, `Menunggu Verifikasi`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`. Unggah ulang `Perlu Perbaikan` langsung kembali ke `Menunggu Verifikasi` tanpa bayar ulang. | **Tugas 7R–9R** + Keputusan #7–#10 & **`P-04(a), P-05(a), P-10(a)`**. |
| **Data Master Visa, Validasi Berkas & Notifikasi** | Tidak dirinci di dokumen asli (hanya contoh jenis visa, format/ukuran berkas, aktivasi email & notifikasi email/dashboard). | Ditetapkan **4 jenis visa simulasi** beserta tarif, masa berlaku, dan syarat dokumen berbeda; batas upload `PDF/JPG/JPEG/PNG` maks `2 MB`; aktivasi akun & notifikasi disimulasikan di dalam aplikasi. | **Asumsi Simulasi Prototipe** + **`P-08(a), P-09`**. |

---

## 3. Pembedaan: Ketentuan Asli Tugas, Keputusan Penyelarasan, dan Asumsi Simulasi Prototipe

### 3.1 Ketentuan Asli Tugas (Langsung Tertulis di Dokumen Sumber)
1. **Proposal:** Latar belakang UU No. 6/2011 dan UU No. 27/2022; dua aktor pengguna (`Pemohon`, `Petugas`); batasan tidak melakukan penerbitan visa resmi Imigrasi.
2. **Tugas 5:** Kebutuhan fungsional pengisian data, formulir visa, unggah dokumen, verifikasi petugas, pemantauan status; kebutuhan nonfungsional tampilan mudah, responsif desktop/smartphone, keamanan data pribadi.
3. **Tugas 6:** Keberadaan modul pembayaran biaya visa (`Tugas 23`) dan risiko pembayaran (`R8`).
4. **Tugas 7R:** Empat modul (`1.0`–`4.0`), 9 Use Case (`UC-1.1`..`UC-4.2`), peran aktor, validasi email/paspor unik & penguncian login 3x salah selama 15 menit (`UC-1.2`), relasi `include` (`UC-2.2 -> UC-2.1`) & validasi paspor >= 6 bulan (`UC-2.2`), `Draf`, `extend` (`UC-3.2 -> UC-3.1`), unduh PDF + QR + catat waktu unduh (`UC-4.2`).
5. **Tugas 8:** 5 Activity Diagram (`AD-1`..`AD-5`), status `Menunggu Pembayaran`, `Menunggu Verifikasi`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`, serta alur *fork/join* penerbitan & notifikasi pada `AD-5`.
6. **Tugas 9R:** 6 Sequence Diagram (`SD-1`..`SD-6`) dan pola komunikasi `Actor -> Boundary -> Control -> Entity`.
7. **Tugas 10R:** 10 Entity (`Pengguna` abstrak, `Pemohon`, `Petugas`, `JenisVisa`, `Permohonan`, `Berkas`, `Pembayaran`, `Verifikasi`, `Visa`, `Notifikasi`), 8 Boundary, 7 Control, beserta relasi dan atribut dasarnya.

### 3.2 Keputusan Penyelarasan (Keputusan #1–#13 dan `P-01` s.d. `P-11`)
1. Penyatuan skema Use Case menjadi **10 Use Case** (`9 UC Tugas 7R + UC-2.4 Pembayaran Biaya Visa`).
2. Penyelarasan ID Use Case pada **Tugas 8** (`AD-1`..`AD-5`) dan **Tugas 10R** (Boundary & Control) terhadap 10 UC acuan.
3. Penetapan penomoran `SD-7` untuk pembayaran (`P-03(a)`) dengan alur `SD-1 -> SD-2 -> SD-3 -> SD-7 -> SD-4 -> SD-5 -> SD-6`.
4. Penyelarasan Control Class pada `SD-5` (`KontrolNotifikasi`) dan `SD-6` (`KontrolStatus`) agar konsisten dengan **Tugas 10R** (`P-02(a)`), serta penyelarasan nama method (`P-11(a)`).
5. Penggabungan `HalamanDataPengajuan` dan `KontrolData` sebagai filter antrean Petugas pada `UC-3.1` (`P-01(a)`).
6. Penghapusan status publik `BerkasLengkap` (`P-04(a)`), penegasan transisi langsung `Perlu Perbaikan -> Menunggu Verifikasi` tanpa bayar ulang (`P-05(a)`), penyesuaian label aksi `UC-2.3` (`P-06(a)`), pembakuan string status ber-spasi & kelonggaran `Berkas` `0..*` saat `Draf` (`P-10(a)`).
7. Pengecualian aktor `Admin` (Tugas 5), 2FA petugas, dan backup otomatis infrastruktur (Tugas 6) dari prototipe (`P-07(a)`).

### 3.3 Asumsi Simulasi Prototipe (Keputusan Teknis di Luar Teks Sumber)
1. **Simulasi Pembayaran (`UC-2.4` / `SD-7`):** Tidak terhubung ke payment gateway nyata maupun uang sungguhan; menyediakan pemilihan metode pembayaran simulasi dan tombol simulasi hasil transaksi (`Berhasil` / `Gagal`) untuk demonstrasi alur.
2. **Simulasi e-Visa PDF + Kode QR (`UC-3.2`, `UC-4.2`):** Dokumen PDF dan kode QR dihasilkan secara lokal sebagai simulasi prototipe, bertanda jelas sebagai dokumen prototipe demonstrasi dan **bukan visa resmi Direktorat Jenderal Imigrasi**.
3. **Simulasi Aktivasi Email & Notifikasi (`P-08(a)`):** Tautan aktivasi akun (`UC-1.1`) dan notifikasi (`Notifikasi`) disimulasikan di dalam UI aplikasi (kotak pesan/notifikasi simulasi dan dashboard Pemohon) tanpa server SMTP eksternal.
4. **Akun Petugas Awal (`P-07(a)`):** Akun `Petugas` disediakan sebagai *seeded account* (data awal prototipe) karena tidak ada Use Case registrasi Petugas.
5. **Data Master 4 Jenis Visa & Aturan Validasi Unggahan (`P-09`):** Seluruh daftar 4 jenis visa, tarif simulasi, masa berlaku simulasi, daftar syarat dokumen wajib, aturan pembatasan negara contoh (untuk uji `UC-2.1` alt `3b`), serta format/batas ukuran upload (`PDF/JPG/JPEG/PNG`, maks `2 MB`) adalah **data & keputusan teknis simulasi prototipe**, bukan ketentuan resmi Imigrasi.

---

## 4. Rekap Keputusan Penyelesaian Ketidaksesuaian (`P-01` s.d. `P-11`)

| Kode | Pokok Ketidaksesuaian | Keputusan Ditetapkan | Status |
|---|---|---|---|
| **P-01** | `HalamanDataPengajuan` & `KontrolData` (`Tugas 10R`) | **Opsi (a):** Digabung sebagai fitur pencarian & filter antrean Petugas pada `UC-3.1`. | **Disepakati** |
| **P-02** | Control Class `Tugas 9R` vs `Tugas 10R` | **Opsi (a):** Mengikuti pembagian **Tugas 10R** (`KontrolStatus` pada `SD-6` dan `KontrolNotifikasi` pada `SD-5`). | **Disepakati** |
| **P-03** | Penomoran Sequence Diagram Pembayaran | **Opsi (a):** Diberi nomor **`SD-7 Pembayaran Biaya Visa (Simulasi)`** (mempertahankan nomor `SD-1`..`SD-6` Tugas 9R), dieksekusi setelah `SD-3`. | **Disepakati** |
| **P-04** | Status perantara `BerkasLengkap` (`SD-4`) | **Opsi (a):** Tidak dipakai sebagai status permohonan publik; hasil `Lengkap` dicatat di `Verifikasi.hasil`, status tetap `Menunggu Verifikasi` sampai `UC-3.2`. | **Disepakati** |
| **P-05** | Transisi setelah unggah ulang `Perlu Perbaikan` | **Opsi (a):** Langsung kembali ke **`Menunggu Verifikasi`** tanpa mengulang pembayaran (`UC-2.4`). | **Disepakati** |
| **P-06** | Label aksi akhir `UC-2.3` & filter antrean Petugas | **Opsi (a):** Label `Simpan Dokumen & Lanjut ke Pembayaran` (atau `Kirim Perbaikan Dokumen` saat perbaikan); antrean Petugas hanya mengambil `Menunggu Verifikasi`. | **Disepakati** |
| **P-07** | Akun `Petugas` & fitur `Admin`/2FA/backup | **Opsi (a):** Akun `Petugas` disediakan lewat *seed data*; `Admin`, 2FA petugas, dan backup otomatis di luar cakupan prototipe. | **Disepakati** |
| **P-08** | Mekanisme email aktivasi & notifikasi | **Opsi (a):** Disimulasikan di dalam aplikasi (tautan aktivasi simulasi di UI + riwayat `Notifikasi` di dashboard, tanpa SMTP eksternal). | **Disepakati** |
| **P-09** | Data master jenis visa, syarat dokumen, & validasi upload | **4 Jenis Visa Representatif Simulasi** + aturan validasi file `PDF/JPG/JPEG/PNG` maks `2 MB` (rincian lengkap pada [rancangan-terpadu-sdam-visa.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/rancangan-terpadu-sdam-visa.md) Bagian 8). | **Disepakati** |
| **P-10** | Standar penulisan status & multiplicity `Berkas` | **Opsi (a):** Standar ejaan ber-spasi (`Draf`, `Menunggu Pembayaran`, `Menunggu Verifikasi`, `Perlu Perbaikan`, `Disetujui`, `Ditolak`) dan multiplicity `Berkas` `0..*` saat `Draf`, wajib lengkap `1..*` saat menuju `Menunggu Pembayaran`. | **Disepakati** |
| **P-11** | Perbedaan nama method `Tugas 9R` vs `Tugas 10R` | **Opsi (a):** Penamaan method pada Control & Entity diselaraskan di rancangan terpadu agar seluruh pesan `SD-1`..`SD-7` konsisten dengan tabel method `Tugas 10R`. | **Disepakati** |

### Catatan Keputusan yang Belum Terselesaikan
Seluruh ketidaksesuaian rancangan konseptual **`P-01` s.d. `P-11` telah diselesaikan**. Hal yang sengaja **belum ditetapkan** (karena berada di tahap implementasi teknis setelah rancangan disahkan) adalah pemilihan stack teknologi/framework aplikasi dan struktur skema database fisik — yang akan ditentukan setelah Anda menyetujui pengesahan dokumen rancangan ini.
