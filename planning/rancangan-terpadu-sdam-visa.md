# Dokumen Rancangan Terpadu
**Proyek:** Sistem Pengajuan dan Verifikasi Visa Indonesia (Prototipe Berbasis Web)  
**Sumber Rujukan:** Arsip `C:/PROJECT_AI/SDAM_VISA/reference/tugaas sdam.zip` (Proposal, Tugas 5, Tugas 6, Tugas 7R, Tugas 8, Tugas 9R, Tugas 10R)  
**Status:** Diselaraskan Penuh Berdasarkan Keputusan Rancangan 1–13 dan `P-01` s.d. `P-11` *(Siap Disahkan Sebelum Implementasi)*

---

## 0. Keterlacakan Sumber & Klasifikasi Keputusan
Untuk menjaga transparansi terhadap dokumen asli kuliah SDAM, seluruh isi dokumen ini dibedakan menjadi tiga kategori:
1. **`[ASLI TUGAS]`** — Ketentuan yang tertulis langsung pada Proposal, Tugas 5, Tugas 6, Tugas 7R, Tugas 8, Tugas 9R, atau Tugas 10R.
2. **`[PENYELARASAN]`** — Keputusan penyatuan rancangan untuk menghilangkan konflik antar dokumen (Keputusan 1–13 dan `P-01` s.d. `P-11`; rincian di [pemetaan-perbedaan-rancangan.md](file:///C:/PROJECT_AI/SDAM_VISA/planning/pemetaan-perbedaan-rancangan.md)).
3. **`[SIMULASI PROTOTIPE]`** — Asumsi teknis, data uji, dan mekanisme simulasi lokal yang dibuat khusus agar prototipe dapat berjalan dan didemonstrasikan secara utuh tanpa integrasi sistem resmi/eksternal.

---

## 1. Ruang Lingkup
1. **`[ASLI TUGAS: Proposal, Tugas 5]`** Sistem dirancang sebagai prototipe aplikasi berbasis web untuk mengelola pengajuan visa, pemeriksaan data & dokumen persyaratan oleh petugas, dan penyampaian status pengajuan visa Indonesia.
2. **`[ASLI TUGAS: Tugas 7R]`** Ruang lingkup fungsional disusun dalam **4 modul utama**:
   - `1.0 Pengelolaan Akun`
   - `2.0 Pengajuan Visa`
   - `3.0 Verifikasi Permohonan`
   - `4.0 Status dan Penerbitan Visa`
3. **`[PENYELARASAN: Tugas 6, 7R–10R, Keputusan #1–#13]`** Alur penuh mencakup registrasi & login, pemilihan jenis visa, pengisian formulir, pengunggahan dokumen persyaratan, pembayaran biaya visa (simulasi), verifikasi & perbaikan berkas, keputusan persetujuan/penolakan, notifikasi, pemantauan status, serta pengunduhan e-Visa PDF berkode QR (simulasi).
4. **`[SIMULASI PROTOTIPE: Keputusan #11, #12, P-07(a), P-08(a), P-09]`**
   - Pembayaran biaya visa adalah **simulasi prototipe** (bukan transaksi keuangan sungguhan).
   - Penerbitan dan pengunduhan dokumen e-Visa PDF beserta kode QR adalah **simulasi prototipe untuk demonstrasi**, bukan penerbitan visa resmi oleh Direktorat Jenderal Imigrasi Republik Indonesia.
   - Aktivasi email dan notifikasi disimulasikan di dalam aplikasi (tanpa SMTP eksternal).
   - Peran `Admin` (Tugas 5), 2FA petugas, dan backup otomatis infrastruktur (Tugas 6) berada di luar cakupan prototipe web ini.

---

## 2. Aktor
Sesuai **`[ASLI TUGAS: Proposal, Tugas 7R–10R]`** dan **Keputusan #13 & `P-07(a)`**, sistem memiliki **2 aktor utama**:

| Aktor | Jenis Aktor (Tugas 7R) | Peran dalam Rancangan Terpadu |
|---|---|---|
| **Pemohon** | *Primary Business Actor* | Warga negara asing yang mendaftarkan akun (`UC-1.1`), login (`UC-1.2`), memilih jenis visa (`UC-2.1`), mengisi formulir (`UC-2.2`), mengunggah dokumen (`UC-2.3`), melakukan simulasi pembayaran (`UC-2.4`), memantau status & mengunggah perbaikan berkas bila `Perlu Perbaikan` (`UC-4.1`), serta mengunduh e-Visa PDF simulasi bila `Disetujui` (`UC-4.2`). |
| **Petugas** | *Primary System Actor* | Petugas imigrasi (menggunakan *seeded account* awal pada prototipe) yang login (`UC-1.2`), membuka & memfilter antrean permohonan berstatus `Menunggu Verifikasi`, memeriksa formulir & berkas (`UC-3.1`), menetapkan hasil `Lengkap` atau `Perlu Perbaikan`, serta memutuskan `Disetujui` atau `Ditolak` (`UC-3.2`). |

---

## 3. Modul dan Use Case
Mempertahankan **4 modul** dan **9 Use Case dari Tugas 7R**, ditambah **`UC-2.4 Pembayaran Biaya Visa`** (`[PENYELARASAN: Keputusan #1–#3, P-01(a), P-06(a)]`):

| Modul | ID Use Case | Nama Use Case | Aktor | Asal & Penyelarasan |
|---|---|---|---|---|
| **1.0 Pengelolaan Akun** | `UC-1.1` | Registrasi Akun Pemohon | Pemohon | `[ASLI: Tugas 7R]` + `[SIMULASI: P-08(a)]` Tautan aktivasi ditampilkan pada panel simulasi pesan dalam aplikasi. |
| **1.0 Pengelolaan Akun** | `UC-1.2` | Login Autentikasi | Pemohon, Petugas | `[ASLI: Tugas 7R]` Prasyarat semua UC kecuali `UC-1.1` & `UC-1.2`. Akun `Petugas` tersedia lewat *seed data* (`P-07(a)`). |
| **2.0 Pengajuan Visa** | `UC-2.1` | Pilih Jenis Visa | Pemohon | `[ASLI: Tugas 7R]` Di-`include` oleh `UC-2.2`. Memilih dari 4 jenis visa simulasi (`P-09`) dan menentukan syarat dokumen + biaya simulasi. |
| **2.0 Pengajuan Visa** | `UC-2.2` | Isi Formulir Permohonan Visa | Pemohon | `[ASLI: Tugas 7R]` Meng-`include` `UC-2.1`. Validasi paspor >= 6 bulan; mendukung `Simpan sebagai Draf` (status `Draf`) atau `Simpan dan Lanjutkan`. |
| **2.0 Pengajuan Visa** | `UC-2.3` | Unggah Dokumen Persyaratan | Pemohon | `[ASLI: Tugas 7R]` + `[PENYELARASAN: Keputusan #7, P-05(a), P-06(a), P-09]`. Validasi format/ukuran berkas simulasi. Pengajuan awal berakhiran tombol `Simpan Dokumen & Lanjut ke Pembayaran` -> status **`Menunggu Pembayaran`**. Unggah ulang saat `Perlu Perbaikan` berakhiran tombol `Kirim Perbaikan Dokumen` -> status langsung kembali ke **`Menunggu Verifikasi`** tanpa bayar ulang. |
| **2.0 Pengajuan Visa** | `UC-2.4` | Pembayaran Biaya Visa | Pemohon | `[PENYELARASAN + SIMULASI: Tugas 6, 8 (AD-3), 10R, Keputusan #2, #8, #11]`. Prasyarat status `Menunggu Pembayaran`. Menampilkan rincian biaya simulasi, memilih metode pembayaran simulasi, memproses simulasi (`Berhasil`/`Gagal`), mencatat `:Pembayaran` & bukti bayar simulasi, dan mengubah status ke **`Menunggu Verifikasi`**. |
| **3.0 Verifikasi Permohonan** | `UC-3.1` | Verifikasi Berkas Permohonan | Petugas | `[ASLI: Tugas 7R]` + `[PENYELARASAN: P-01(a), P-04(a), P-06(a)]`. Antrean hanya menampilkan permohonan berstatus `Menunggu Verifikasi` dan dilengkapi fitur pencarian/filter data (`HalamanDataPengajuan`/`KontrolData`). Bila berkas tidak lengkap/tidak terbaca -> status **`Perlu Perbaikan`** + catatan + notifikasi ke Pemohon. Bila `Lengkap` -> hasil dicatat di `Verifikasi.hasil` (tanpa status publik `BerkasLengkap`) dan langsung lanjut ke `UC-3.2`. |
| **3.0 Verifikasi Permohonan** | `UC-3.2` | Putuskan Persetujuan Visa | Petugas | `[ASLI: Tugas 7R]` `extend` `UC-3.1` saat berkas `Lengkap`. Petugas memilih `Setujui` (konfirmasi jenis & masa berlaku -> buat `:Visa` simulasi + kode QR, ubah status ke **`Disetujui`**, kirim notifikasi) atau `Tolak` (wajib alasan penolakan -> ubah status ke **`Ditolak`**, kirim notifikasi). |
| **4.0 Status dan Penerbitan Visa** | `UC-4.1` | Pantau Status Permohonan | Pemohon | `[ASLI: Tugas 7R]` Menampilkan daftar permohonan, status terbaru, riwayat proses, riwayat verifikasi/catatan Petugas, tombol ke `UC-2.4` jika `Menunggu Pembayaran`, serta tombol unggah ulang (`UC-2.3`) jika `Perlu Perbaikan`. |
| **4.0 Status dan Penerbitan Visa** | `UC-4.2` | Unduh Visa Elektronik | Pemohon | `[ASLI: Tugas 7R]` + `[SIMULASI: Keputusan #12]`. Tombol unduh hanya aktif jika status **`Disetujui`**. Menghasilkan berkas PDF e-Visa **simulasi** dengan kode QR verifikasi & keterangan prototipe, serta mencatat waktu pengunduhan. |

---

## 4. Alur Proses Terpadu (End-to-End)

```text
[1] Pemohon Registrasi (UC-1.1) -> Aktivasi Simulasi di UI -> Login (UC-1.2)
       │
       ▼
[2] Pengajuan Baru:
    - Pilih Jenis Visa (UC-2.1, include dari UC-2.2) -> 4 jenis visa simulasi
    - Isi Formulir & Validasi Masa Berlaku Paspor >= 6 bulan (UC-2.2)
      ├─ Simpan sebagai Draf -> Status: "Draf" (Berkas boleh 0..*)
      └─ Simpan dan Lanjutkan -> Nomor Permohonan dibuat
       │
       ▼
[3] Unggah Dokumen Persyaratan (UC-2.3):
    - Validasi format & ukuran file (PDF/JPG/JPEG/PNG, maks 2 MB - simulasi teknis)
    - Seluruh dokumen wajib jenis visa terunggah (1..*)
    - Klik "Simpan Dokumen & Lanjut ke Pembayaran" -> Status: "Menunggu Pembayaran"
       │
       ▼
[4] Pembayaran Biaya Visa Simulasi (UC-2.4):
    - Tampil rincian biaya simulasi sesuai JenisVisa
    - Pilih metode pembayaran simulasi & jalankan simulasi transaksi:
      ├─ Simulasi Gagal -> Status tetap "Menunggu Pembayaran", Pemohon dapat coba lagi
      └─ Simulasi Berhasil -> Simpan Pembayaran & bukti bayar simulasi
                           -> Status: "Menunggu Verifikasi" (+ Notifikasi simulasi)
       │
       ▼
[5] Verifikasi Berkas oleh Petugas (UC-1.2 -> UC-3.1):
    - Petugas buka & filter antrean (hanya permohonan berstatus "Menunggu Verifikasi")
    - Periksa formulir dan seluruh dokumen persyaratan:
      ├─ Tidak Lengkap / Tidak Terbaca:
      │    -> Simpan Verifikasi(hasil="Perlu Perbaikan", catatan)
      │    -> Status: "Perlu Perbaikan" + KontrolNotifikasi kirim notifikasi
      │    -> Pemohon pantau (UC-4.1) -> Unggah ulang perbaikan (UC-2.3)
      │       -> Klik "Kirim Perbaikan Dokumen"
      │       -> Status langsung kembali ke "Menunggu Verifikasi" (tanpa bayar ulang)
      └─ Lengkap:
           -> Simpan Verifikasi(hasil="Lengkap", catatan) (status tetap "Menunggu Verifikasi")
           -> Lanjut ke Putuskan Persetujuan Visa (UC-3.2, extend UC-3.1)
       │
       ▼
[6] Keputusan Persetujuan Visa (UC-3.2):
    ├─ Pilih "Tolak" (+ wajib alasan penolakan):
    │    -> Status: "Ditolak" + KontrolNotifikasi kirim notifikasi penolakan
    └─ Pilih "Setujui" (konfirmasi jenis & masa berlaku visa):
         -> Paralel (fork/join): terbitkan :Visa simulasi (kode QR) & KontrolNotifikasi kirim notifikasi
         -> Status: "Disetujui"
       │
       ▼
[7] Pemohon Pantau Status (UC-4.1) & Unduh e-Visa PDF Simulasi (UC-4.2):
    - Tombol "Unduh Visa" hanya aktif saat status "Disetujui"
    - Sistem membuat PDF e-Visa simulasi ber-QR & mencatat waktu pengunduhan
```

---

## 5. Penyelarasan Activity Diagram (`AD-1` s.d. `AD-5`)
Mempertahankan 5 Activity Diagram dari **`[ASLI: Tugas 8]`** dan menyelaraskannya dengan 10 UC acuan & keputusan `P-01`–`P-11`:

| ID | Nama Activity Diagram | Acuan UC Asli (Tugas 8) | Acuan UC Terpadu | Swimlane | Alur Terpadu |
|---|---|---|---|---|---|
| `AD-1` | Registrasi Akun dan Login | `UC-1.1, UC-1.2` | `UC-1.1, UC-1.2` | Pemohon, Sistem | Pemohon isi registrasi -> Sistem validasi (jika tidak valid, ulang) -> kirim tautan aktivasi (simulasi UI `P-08(a)`) -> Pemohon klik aktivasi -> Sistem aktifkan akun -> Pemohon login (Pemohon/Petugas) -> Sistem validasi & kunci 15 menit jika salah 3x -> tampilkan dashboard. |
| `AD-2` | Pengajuan Permohonan Visa | `UC-1.3, UC-1.4, UC-1.5` | `UC-2.1, UC-2.2, UC-2.3` | Pemohon, Sistem | Pemohon pilih Ajukan Visa Baru -> Sistem tampilkan daftar 4 jenis visa (`include`) & formulir -> Pemohon isi data & validasi paspor >= 6 bulan -> Pemohon unggah berkas wajib -> Sistem validasi format/ukuran & kelengkapan -> Pemohon klik `Simpan Dokumen & Lanjut ke Pembayaran` -> Sistem ubah status menjadi **`Menunggu Pembayaran`**. |
| `AD-3` | Pembayaran Biaya Visa | `UC-2.1` | `UC-2.4` | Pemohon, Sistem | Pemohon tekan Bayar Sekarang -> Sistem tampilkan rincian biaya simulasi -> Pemohon pilih metode & konfirmasi simulasi bayar -> Sistem cek hasil simulasi: jika gagal, batalkan transaksi & kembali pilih metode; jika berhasil, terbitkan bukti bayar simulasi dan ubah status menjadi **`Menunggu Verifikasi`**. |
| `AD-4` | Verifikasi Berkas | `UC-3.2, UC-4.2` | `UC-3.1` | Pemohon, Sistem, Petugas | Petugas filter/pilih permohonan dari antrean `Menunggu Verifikasi` -> Sistem tampilkan data & berkas -> Petugas periksa & tandai hasil -> Sistem simpan `Verifikasi`. Jika ada berkas tidak sesuai -> Sistem ubah status menjadi **`Perlu Perbaikan`** dan kirim notifikasi -> Pemohon unggah ulang dokumen perbaikan -> klik `Kirim Perbaikan Dokumen` -> status kembali ke **`Menunggu Verifikasi`**. Jika semua berkas sesuai (`Lengkap`) -> lanjut ke `AD-5`. |
| `AD-5` | Keputusan Persetujuan Visa | `UC-3.3, UC-4.2` | `UC-3.2` | Petugas, Sistem | Sistem tampilkan ringkasan permohonan -> Petugas pilih keputusan. Jika `Ditolak` -> wajib alasan -> ubah status **`Ditolak`** & kirim notifikasi. Jika `Setujui` -> *fork* paralel: terbitkan data `:Visa` simulasi (QR) dan kirim notifikasi -> *join* -> ubah status menjadi **`Disetujui`**. |

---

## 6. Penyelarasan Sequence Diagram (`SD-1` s.d. `SD-7`)
Mempertahankan 6 Sequence Diagram dari **`[ASLI: Tugas 9R]`** (`SD-1`–`SD-6`), menambahkan **`SD-7`** (`P-03(a)`), serta menyelaraskan Control Class (`P-02(a)`) dan nama method (`P-11(a)`).

**Urutan eksekusi alur bisnis:** `SD-1` -> `SD-2` -> `SD-3` -> `SD-7` -> `SD-4` -> `SD-5` -> `SD-6`.

| ID | Nama Sequence Diagram | UC Terpadu | Participant (Boundary, Control, Entity) | Ringkasan Alur Pesan Terpadu |
|---|---|---|---|---|
| `SD-1` | Registrasi Akun | `UC-1.1` | `Pemohon`, `FormRegistrasi`, `KontrolAkun`, `:Pemohon`, `:Notifikasi` | `daftar(data)` -> `KontrolAkun.registrasi(data)` -> `validasiData()` -> `«create» :Pemohon` -> buat tautan aktivasi simulasi (simpan/tampilkan di UI `P-08(a)`) -> `klikTautan(token)` -> `aktivasiAkun(token)` -> `setAktif()` -> akun aktif. |
| `SD-2` | Mengisi Formulir dan Memilih Jenis Visa | `UC-2.1, UC-2.2` | `Pemohon`, `FormPermohonan`, `KontrolPermohonan`, `:JenisVisa`, `:Permohonan` | `ajukanVisaBaru()` -> `bukaFormulir()` -> `getDaftarJenis()` dari `:JenisVisa` -> tampil formulir + 4 jenis visa simulasi -> `pilihJenis(idJenis)` -> `getPersyaratan()` -> `isiData(data, idJenis)` -> `validasiPaspor()` -> `«create» :Permohonan` (`simpan()` -> status `Draf` / nomor permohonan). |
| `SD-3` | Mengunggah Dokumen Persyaratan | `UC-2.3` | `Pemohon`, `FormUnggahBerkas`, `KontrolPermohonan`, `:Berkas`, `:Permohonan` | `unggahBerkas(file)` -> `validasiFormat()` & ukuran (`<= 2 MB`) -> `«create» :Berkas` (`unggah()`) -> saat tombol aksi akhir ditekan: `cekKelengkapan()` -> bila pengajuan baru: `ubahStatus("Menunggu Pembayaran")`; bila perbaikan dari `Perlu Perbaikan`: `ubahStatus("Menunggu Verifikasi")`. |
| `SD-7` | **Pembayaran Biaya Visa (Simulasi)** `[PENYELARASAN + SIMULASI]` | `UC-2.4` | `Pemohon`, `FormPembayaran`, `KontrolPembayaran`, `:Permohonan`, `:Pembayaran`, `KontrolNotifikasi`, `:Notifikasi` | `bukaPembayaran(idPermohonan)` -> `getRincianBiaya()` (dari `:Permohonan` & `:JenisVisa`) -> tampil rincian & pilihan metode simulasi -> `bayarSimulasi(idPermohonan, metode, hasilSimulasi)` -> `«create» :Pembayaran` (`prosesBayar()`) -> jika gagal: kembalikan pesan gagal (status tetap `Menunggu Pembayaran`); jika berhasil: `cetakBukti()` -> `:Permohonan.ubahStatus("Menunggu Verifikasi")` -> `KontrolNotifikasi.kirimNotifikasi()` -> tampil bukti bayar simulasi. |
| `SD-4` | Memverifikasi Berkas | `UC-3.1` | `Petugas`, `HalamanVerifikasi` *(+ filter `HalamanDataPengajuan`)*, `KontrolVerifikasi` *(+ `KontrolData`)*, `:Permohonan`, `:Verifikasi`, `KontrolNotifikasi`, `:Notifikasi` | `cariFilterAntrean(kriteria)` (`status = "Menunggu Verifikasi"`) -> `pilihPermohonan(id)` -> `ambilDataDanBerkas(id)` -> Petugas periksa & tandai berkas -> `simpanVerifikasi(id, hasil, catatan)` -> `«create» :Verifikasi` (`simpanHasil()`). Jika `Perlu Perbaikan`: `:Permohonan.ubahStatus("Perlu Perbaikan")` -> `KontrolNotifikasi.kirimNotifikasi()`. Jika `Lengkap`: status tetap `Menunggu Verifikasi` & UI lanjut ke `SD-5`. |
| `SD-5` | Keputusan Persetujuan dan Notifikasi | `UC-3.2` | `Petugas`, `HalamanVerifikasi`, `KontrolVerifikasi`, `:Permohonan`, `:Verifikasi`, `:Visa`, `KontrolNotifikasi`, `:Notifikasi` | `pilihKeputusan(keputusan, detail)` -> `cekHasilVerifikasi()` (pastikan `Lengkap`). Jika `Setujui`: `«create» :Visa` (`terbitkan()` simulasi QR) -> `:Permohonan.ubahStatus("Disetujui")` -> `KontrolNotifikasi.kirimNotifikasi()`. Jika `Tolak` (+ alasan wajib): `:Permohonan.ubahStatus("Ditolak")` -> `KontrolNotifikasi.kirimNotifikasi()`. |
| `SD-6` | Memantau Status dan Mengunduh Visa Elektronik | `UC-4.1, UC-4.2` | `Pemohon`, `HalamanStatus`, `KontrolStatus`, `:Permohonan`, `:Verifikasi`, `:Notifikasi`, `:Visa` | `pilihMenuStatus()` -> `KontrolStatus.ambilStatus(idPemohon)` -> ambil daftar `:Permohonan`, riwayat `:Verifikasi`, dan `:Notifikasi` -> tampil di `HalamanStatus`. Jika status `Disetujui`, tombol unduh aktif -> `unduhVisa(idPermohonan)` -> `KontrolStatus.siapkanVisa(id)` -> cek `status == "Disetujui"` -> `:Visa.unduh()` (buat PDF simulasi ber-QR + catat waktu unduh) -> kirim berkas PDF simulasi ke Pemohon. |

---

## 7. Rancangan Class: Entity, Boundary, dan Control (`Tugas 10R` Diselaraskan)

### 7.1 Entity Class (10 Class dari `Tugas 10R` + Penyelarasan Method `P-11(a)`)

| Entity Class | Atribut (`Tugas 10R`) | Method Terpadu (`Tugas 10R` + Penyelarasan `SD-1`..`SD-7`) |
|---|---|---|
| `Pengguna` *(abstrak)* | `-idPengguna: int`, `-nama: String`, `-email: String`, `-kataSandi: String` | `+login(): boolean`, `+logout(): void` |
| `Pemohon` | `-kewarganegaraan: String`, `-noPaspor: String`, `-tglLahir: Date` *(+ status aktivasi akun & kunci gagal login 3x)* | `+registrasi(): void`, `+setAktif(): void`, `+ajukanPermohonan(): void`, `+lihatStatus(): String` |
| `Petugas` | `-nip: String`, `-jabatan: String` | `+verifikasiBerkas(): void`, `+putuskanPermohonan(): void`, `+kelolaData(): void` *(dipakai pada filter antrean `UC-3.1`)* |
| `JenisVisa` | `-idJenis: int`, `-namaJenis: String`, `-biaya: double`, `-masaBerlaku: int` | `+getDaftarJenis(): List`, `+getPersyaratan(): List` |
| `Permohonan` | `-idPermohonan: int`, `-tglPengajuan: Date`, `-tujuan: String`, `-tglKedatangan: Date`, `-status: String` | `+simpan(): void`, `+kirim(): void`, `+ubahStatus(s: String): void`, `+getPermohonan(): Permohonan` |
| `Berkas` | `-idBerkas: int`, `-jenisBerkas: String`, `-namaFile: String`, `-ukuran: int`, `-statusBerkas: String` | `+unggah(): void`, `+validasiFormat(): boolean`, `+getBerkas(): List` |
| `Pembayaran` | `-idPembayaran: int`, `-jumlah: double`, `-metode: String`, `-tglBayar: Date`, `-statusBayar: String` | `+prosesBayar(): void`, `+cetakBukti(): void` *(mode simulasi)* |
| `Verifikasi` | `-idVerifikasi: int`, `-tglVerifikasi: Date`, `-hasil: String`, `-catatan: String` | `+simpanHasil(): void`, `+putuskan(): void` |
| `Visa` | `-nomorVisa: String`, `-tglTerbit: Date`, `-masaBerlaku: Date`, `-kodeQR: String` | `+terbitkan(): void`, `+unduh(): void` *(simulasi PDF + QR + catat waktu unduh)* |
| `Notifikasi` | `-idNotifikasi: int`, `-pesan: String`, `-saluran: String`, `-waktuKirim: Date` | `+kirim(): void` *(simulasi dalam aplikasi)* |

### 7.2 Relasi Antar Entity Class (`Tugas 10R` + Penyelarasan `P-10(a)`)
1. `Pengguna` — `Pemohon`, `Petugas`: **Generalisasi** (`Pengguna` abstrak).
2. `Pemohon` — `Permohonan` (*mengajukan*): **Agregasi** `1` ke `0..*`.
3. `Permohonan` — `JenisVisa` (*memilih*): **Asosiasi** `0..*` ke `1`.
4. `Permohonan` — `Berkas` (*memiliki*): **Komposisi** `1` ke `0..*` saat berstatus `Draf`, dan wajib `1..*` (lengkap sesuai `JenisVisa.getPersyaratan()`) saat melanjutkan dari `UC-2.3` ke `Menunggu Pembayaran` (`[PENYELARASAN: P-10(a)]`).
5. `Permohonan` — `Pembayaran` (*dibayar*): **Asosiasi** `1` ke `0..1`.
6. `Permohonan` — `Verifikasi` (*diperiksa*): **Asosiasi** `1` ke `0..*`.
7. `Petugas` — `Verifikasi` (*melakukan*): **Asosiasi** `1` ke `0..*`.
8. `Permohonan` — `Visa` (*menghasilkan*): **Asosiasi** `1` ke `0..1`.
9. `Permohonan` — `Notifikasi` (*memicu*): **Asosiasi** `1` ke `0..*`.

### 7.3 Boundary Class (8 Class dari `Tugas 10R`)

| Boundary Class | ID UC Asli (`10R`) | ID UC Terpadu | Fungsi Terpadu |
|---|---|---|---|
| `FormRegistrasi` | `UC-1.1` | `UC-1.1` | Menerima data registrasi (termasuk nomor paspor & tanggal lahir sesuai `K-02`) dan menampilkan tautan aktivasi simulasi (`P-08(a)`). |
| `FormLogin` | `UC-1.2, UC-3.1` | `UC-1.2` | Menerima email & kata sandi untuk Pemohon dan Petugas. |
| `FormPermohonan` | `UC-1.3, UC-1.4` | `UC-2.1, UC-2.2` | Menampilkan 4 pilihan jenis visa simulasi dan formulir permohonan. |
| `FormUnggahBerkas` | `UC-1.5` | `UC-2.3` | Menampilkan daftar dokumen wajib sesuai jenis visa, validasi upload, tombol `Simpan Dokumen & Lanjut ke Pembayaran` / `Kirim Perbaikan Dokumen`. |
| `FormPembayaran` | `UC-2.1` | `UC-2.4` | Menampilkan rincian biaya simulasi, metode pembayaran simulasi, hasil transaksi & bukti bayar simulasi. |
| `HalamanStatus` | `UC-2.2, UC-2.3` | `UC-4.1, UC-4.2` | Menampilkan status permohonan, riwayat proses, notifikasi/catatan Petugas, tombol perbaikan (`UC-2.3`), tombol bayar (`UC-2.4`), dan tombol unduh e-Visa PDF simulasi (`UC-4.2`). |
| `HalamanVerifikasi` | `UC-3.2, UC-3.3` | `UC-3.1, UC-3.2` | Menampilkan detail formulir, berkas, form verifikasi, dan form keputusan persetujuan/penolakan. |
| `HalamanDataPengajuan` | `UC-4.1` | `UC-3.1` *(antrean & rekap)* | `[PENYELARASAN: P-01(a), K-01]` Menampilkan dan memfilter daftar antrean pengajuan (`Menunggu Verifikasi`) untuk Petugas sebelum membuka `HalamanVerifikasi`, serta menampilkan & mengekspor laporan rekapitulasi `O-6` (PDF & CSV/Excel sederhana). |

### 7.4 Control Class (7 Class dari `Tugas 10R` + Method Terpadu `P-11(a)`)

| Control Class | ID UC Terpadu | Entity yang Dikelola | Method Utama Terpadu |
|---|---|---|---|
| `KontrolAkun` | `UC-1.1, UC-1.2` | `Pengguna`, `Pemohon`, `Petugas` | `registrasi(data)`, `validasiData()`, `aktivasiAkun(token)`, `autentikasi(email, sandi)` |
| `KontrolPermohonan` | `UC-2.1, UC-2.2, UC-2.3` | `Permohonan`, `JenisVisa`, `Berkas` | `bukaFormulir()`, `validasiPaspor()`, `buatPermohonan(data)`, `unggahBerkas(file)`, `cekKelengkapan()`, `kirimPermohonan()` |
| `KontrolPembayaran` | `UC-2.4` | `Pembayaran`, `Permohonan`, `JenisVisa` | `getRincianBiaya(idPermohonan)`, `bayarSimulasi(idPermohonan, metode, hasil)` |
| `KontrolVerifikasi` | `UC-3.1, UC-3.2` | `Verifikasi`, `Permohonan`, `Visa` | `ambilDataDanBerkas(id)`, `simpanVerifikasi(id, hasil, catatan)`, `cekHasilVerifikasi()`, `putuskan(id, keputusan, detail)` |
| `KontrolData` | `UC-3.1` *(filter antrean & rekap)* | `Permohonan`, `JenisVisa`, `Pembayaran` | `ambilAntreanMenungguVerifikasi()`, `filterDataPengajuan(kriteria)`, `susunRekapitulasi()`, `eksporLaporanPdfCsv()` *(selaras `P-01(a)` & `K-01`)* |
| `KontrolStatus` | `UC-4.1, UC-4.2` | `Permohonan`, `Verifikasi`, `Visa`, `Notifikasi` | `ambilStatus(idPemohon)`, `siapkanVisa(idPermohonan)` *(selaras `P-02(a)`)* |
| `KontrolNotifikasi` | Terpicu di `UC-1.1, UC-2.4, UC-3.1, UC-3.2` | `Notifikasi` | `kirimNotifikasi(idPermohonan, pesan, saluran)`, `ambilNotifikasi(idPemohon)` *(selaras `P-02(a)`, `P-08(a)`)* |

---

## 8. Data Master Jenis Visa & Aturan Validasi Unggahan (`P-09`)

> [!IMPORTANT]
> **KETERANGAN SIMULASI PROTOTIPE (`P-09`):** Seluruh daftar 4 jenis visa, biaya simulasi, masa berlaku simulasi, persyaratan dokumen, serta format dan batas ukuran unggahan di bawah ini adalah **DATA SIMULASI PROTOTIPE & KEPUTUSAN TEKNIS SIMULASI** khusus untuk demonstrasi sistem SDAM, dan **bukan tarif, aturan keimigrasian, maupun ketentuan resmi Direktorat Jenderal Imigrasi RI**.

### 8.1 Daftar 4 Jenis Visa Representatif (Data Simulasi)

| Kode | Nama Jenis Visa (`JenisVisa.namaJenis`) | Biaya Simulasi (`biaya`) | Masa Berlaku Simulasi (`masaBerlaku`) | Dokumen Wajib Simulasi (`getPersyaratan()`) — Berbeda per Jenis Visa |
|---|---|---|---|---|
| `V-WSB` | **Visa Kunjungan Wisata/Sosial Budaya** | `Rp 500.000` | `60 hari` | 1. Scan Halaman Biodata Paspor<br>2. Pas Foto Berwarna Terbaru<br>3. Bukti Tiket Pulang-Pergi & Reservasi Akomodasi / Surat Undangan Sosial Budaya |
| `V-BIS` | **Visa Kunjungan Bisnis** | `Rp 1.000.000` | `60 hari` | 1. Scan Halaman Biodata Paspor<br>2. Pas Foto Berwarna Terbaru<br>3. Surat Undangan dari Perusahaan/Mitra di Indonesia<br>4. Surat Tugas / Keterangan dari Perusahaan Asal |
| `V-KRJ` | **Visa Tinggal Terbatas untuk Kerja** | `Rp 2.500.000` | `365 hari` (1 tahun) | 1. Scan Halaman Biodata Paspor<br>2. Pas Foto Berwarna Terbaru<br>3. Kontrak Kerja / Surat Penawaran Kerja dari Perusahaan di Indonesia<br>4. Surat Rekomendasi / Izin Penjamin Kerja (Simulasi) |
| `V-STD` | **Visa Tinggal Terbatas untuk Studi** | `Rp 1.500.000` | `365 hari` (1 tahun) | 1. Scan Halaman Biodata Paspor<br>2. Pas Foto Berwarna Terbaru<br>3. Letter of Acceptance (LoA) / Surat Penerimaan Institusi Pendidikan di Indonesia<br>4. Bukti Kemampuan Finansial / Surat Keterangan Beasiswa |

*(Catatan demonstrasi `UC-2.1` alt `3b`: Pada data simulasi, jenis visa tertentu dapat diberi daftar kode negara contoh yang dikecualikan agar alur alternatif "Jenis visa tidak tersedia bagi kewarganegaraan Pemohon" dapat diuji — murni data uji prototipe).*

### 8.2 Aturan Validasi Unggahan Dokumen (Keputusan Teknis Simulasi, Bukan Ketentuan Resmi)
1. **Format File yang Diizinkan (`Berkas.validasiFormat()`):**
   - Kategori **Pas Foto Berwarna Terbaru**: `JPG`, `JPEG`, `PNG`.
   - Kategori **Dokumen Identitas & Surat Pendukung** (Paspor, Tiket/Akomodasi, Surat Undangan, Surat Tugas, Kontrak Kerja, Rekomendasi Penjamin, LoA, Bukti Finansial): `PDF`, `JPG`, `JPEG`, `PNG`.
2. **Batas Ukuran File:** Maksimal **`2 MB`** (`2.097.152 byte`) per berkas dan ukuran harus **`> 0 byte`**.
3. **Validasi Kelengkapan (`KontrolPermohonan.cekKelengkapan()`):**
   - Selama status `Draf`, berkas boleh `0..*`.
   - Untuk melangkah dari `UC-2.3` ke `Menunggu Pembayaran`, seluruh item dokumen wajib milik `JenisVisa` terkait harus sudah terunggah dan lolos validasi format/ukuran.
   - Saat memperbaiki permohonan berstatus `Perlu Perbaikan`, seluruh berkas yang ditandai tidak sesuai/tidak terbaca oleh Petugas wajib diunggah ulang sebelum dapat menekan `Kirim Perbaikan Dokumen`.

---

## 9. Status Permohonan dan Transisinya (`P-04(a)`, `P-05(a)`, `P-10(a)`)
Standar nilai status tunggal memakai **ejaan ber-spasi** (tanpa status publik `BerkasLengkap`):

| Status | Pemicu Masuk | Status Tujuan Berikutnya |
|---|---|---|
| `Draf` *(opsional)* | Pemohon memilih `Simpan sebagai Draf` pada `UC-2.2`. | `Menunggu Pembayaran` (setelah `UC-2.3` selesai). |
| `Menunggu Pembayaran` | Pemohon mengunggah seluruh dokumen wajib dan menekan `Simpan Dokumen & Lanjut ke Pembayaran` (`UC-2.3`). | `Menunggu Verifikasi` (setelah `UC-2.4` simulasi berhasil). |
| `Menunggu Verifikasi` | (1) Simulasi pembayaran berhasil (`UC-2.4`), **atau** (2) Pemohon mengunggah ulang perbaikan pada `Perlu Perbaikan` dan menekan `Kirim Perbaikan Dokumen` (`UC-2.3`). | `Perlu Perbaikan` (jika berkas tidak lengkap/tidak terbaca) atau `Disetujui` / `Ditolak` (jika berkas lengkap dan diputuskan di `UC-3.2`). |
| `Perlu Perbaikan` | Petugas menetapkan hasil tidak lengkap / tidak terbaca pada `UC-3.1` disertai catatan. | `Menunggu Verifikasi` (langsung setelah unggah ulang dokumen perbaikan tanpa bayar ulang). |
| `Disetujui` | Petugas memilih `Setujui` dan mengonfirmasi jenis & masa berlaku pada `UC-3.2`. | *(Status akhir; Pemohon dapat menjalankan `UC-4.2` Unduh e-Visa PDF simulasi).* |
| `Ditolak` | Petugas memilih `Tolak` dan mengisi alasan penolakan pada `UC-3.2`. | *(Status akhir).* |

---

## 10. Kebutuhan Fungsional dan Nonfungsional

### 10.1 Kebutuhan Fungsional (`[ASLI: Tugas 5, 7R, 8, 10R]` + `[PENYELARASAN]`)
1. **Modul `1.0 Pengelolaan Akun`:** Registrasi Pemohon dengan validasi keunikan email/paspor & aktivasi simulasi (`UC-1.1`); login berbasis peran (`Pemohon`, `Petugas`) dengan penguncian akun 15 menit setelah 3x salah kata sandi (`UC-1.2`).
2. **Modul `2.0 Pengajuan Visa`:** Pemilihan dari 4 jenis visa simulasi (`UC-2.1`); pengisian formulir dengan validasi masa berlaku paspor >= 6 bulan & opsi draf (`UC-2.2`); unggah dokumen sesuai syarat jenis visa beserta validasi format/ukuran simulasi (`UC-2.3`); simulasi pembayaran biaya visa & bukti bayar simulasi (`UC-2.4`).
3. **Modul `3.0 Verifikasi Permohonan`:** Tampilan & filter antrean permohonan berstatus `Menunggu Verifikasi`, pemeriksaan dokumen, pencatatan `Verifikasi`, pengembalian ke `Perlu Perbaikan` + notifikasi (`UC-3.1`); penetapan keputusan `Disetujui` (penerbitan e-Visa simulasi) atau `Ditolak` (wajib alasan) + notifikasi (`UC-3.2`).
4. **Modul `4.0 Status dan Penerbitan Visa`:** Pemantauan daftar permohonan, status, riwayat verifikasi, notifikasi, aksi lanjut bayar/perbaikan (`UC-4.1`); pembuatan & pengunduhan e-Visa PDF simulasi berkode QR khusus status `Disetujui` beserta pencatatan waktu unduh (`UC-4.2`).

### 10.2 Kebutuhan Nonfungsional (`[ASLI: Proposal, Tugas 5, Tugas 6]`)
1. **Usability & Responsivitas:** Antarmuka sederhana, mudah dipahami, dan responsif untuk desktop maupun perangkat mobile.
2. **Keamanan Data:** Perlindungan data pribadi pemohon (UU No. 27/2022), hash kata sandi, kontrol akses berbasis peran (`Pemohon` tidak dapat membuka halaman `Petugas` dan sebaliknya), serta penguncian akun 15 menit saat gagal login 3x.
3. **Integritas & Validasi:** Validasi input formulir, tipe/ukuran berkas, serta konsistensi transisi status permohonan.
4. **Transparansi Simulasi:** Penandaan jelas pada antarmuka pembayaran, email/notifikasi simulasi, dan dokumen e-Visa PDF bahwa seluruhnya adalah **simulasi prototipe**.

---

## 11. Batasan Sistem
1. Sistem adalah **prototipe aplikasi web** untuk proyek mata kuliah SDAM (Proposal, Tugas 5).
2. Aktor sistem dibatasi hanya **Pemohon** dan **Petugas** (Keputusan #13 & `P-07(a)`).
3. Pembayaran biaya visa (`UC-2.4`), tautan aktivasi & notifikasi (`P-08(a)`), data 4 jenis visa beserta tarif & aturan upload (`P-09`), dan pembuatan e-Visa PDF + kode QR (`UC-3.2`, `UC-4.2`) seluruhnya merupakan **simulasi prototipe**, **bukan** transaksi keuangan nyata dan **bukan** layanan/dokumen visa resmi Direktorat Jenderal Imigrasi.
4. Tidak ada pembuatan kode aplikasi, database, migration, konfigurasi aplikasi, maupun pemasangan framework sebelum rancangan ini disahkan.
