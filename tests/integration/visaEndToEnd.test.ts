import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../src/app';
import { createTestDb } from '../helpers/testDb';
import { TestHttpClient } from '../helpers/httpClient';

async function daftarDanAktifkan(
  client: TestHttpClient,
  data: { nama: string; noPaspor: string; email: string; kewarganegaraan?: string }
) {
  const reg = await client.postForm('/registrasi', {
    nama: data.nama,
    no_paspor: data.noPaspor,
    tgl_lahir: '1994-06-15',
    kewarganegaraan: data.kewarganegaraan ?? 'Australia',
    email: data.email,
    kata_sandi: 'VisaAman123',
    konfirmasi_kata_sandi: 'VisaAman123',
    persetujuan: 'on'
  });
  assert.equal(reg.status, 302);

  const inbox = await client.get('/simulasi-kotak-pesan');
  const tokenMatch = inbox.body.match(/\/aktivasi\/([a-f0-9]{64})/i);
  assert.ok(tokenMatch, 'Token aktivasi harus tersedia di kotak pesan');
  const akt = await client.get(`/aktivasi/${tokenMatch[1]}`);
  assert.equal(akt.status, 200);

  const login = await client.postForm('/login', {
    email: data.email,
    kata_sandi: 'VisaAman123'
  });
  assert.equal(login.status, 302);
  assert.equal(login.headers.get('location'), '/pemohon');
}

function assertCleanUiCopy(html: string, routeLabel: string): void {
  assert.doesNotMatch(
    html,
    /\bUC-\d|\bMODUL\s+\d|PROTOTIPE/i,
    `UI pada ${routeLabel} tidak boleh memuat kode UC/MODUL/PROTOTIPE`
  );
  const htmlTanpaFooter = html.replace(/<footer[\s\S]*?<\/footer>/i, '');
  assert.doesNotMatch(
    htmlTanpaFooter,
    /—/,
    `UI pada ${routeLabel} tidak boleh memuat karakter em dash (—) di luar footer resmi`
  );
}

test('Alur end-to-end penuh Stage 3-5: Katalog -> Pengajuan -> Upload -> Pembayaran -> Verifikasi -> Perbaikan -> e-Visa PDF & Verifikasi Publik', async () => {
  const db = createTestDb({ seed: true });
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdam-e2e-uploads-'));
  const app = createApp(db, { uploadsDir });
  const client = new TestHttpClient(app);
  await client.start();

  try {
    await daftarDanAktifkan(client, {
      nama: 'Alice Johnson',
      noPaspor: 'A7766554',
      email: 'alice@example.com'
    });

    // 1. Katalog & Detail Visa
    const katalog = await client.get('/visa');
    assert.equal(katalog.status, 200);
    assert.match(katalog.body, /Visa Kunjungan Wisata\/Sosial Budaya/);
    assertCleanUiCopy(katalog.body, '/visa');

    const visaDetail = await client.get('/visa/V-WSB');
    assert.equal(visaDetail.status, 200);
    assert.match(visaDetail.body, /Scan Halaman Biodata Paspor/);
    assertCleanUiCopy(visaDetail.body, '/visa/V-WSB');

    // 2. Buat Pengajuan Baru
    const formBaru = await client.get('/pengajuan/baru?kode=V-WSB');
    assert.equal(formBaru.status, 200);
    assertCleanUiCopy(formBaru.body, '/pengajuan/baru');

    const buatDraf = await client.postForm('/pengajuan/baru', {
      kode_jenis: 'V-WSB',
      nama_sesuai_paspor: 'Alice Johnson',
      no_paspor: 'A7766554',
      tgl_lahir: '1994-06-15',
      tgl_berlaku_paspor: '2030-06-15',
      tgl_kedatangan: '2027-03-10',
      tujuan: 'Liburan budaya dan kunjungan museum di Bali',
      alamat_tinggal: 'Jl. Pantai Kuta No. 22, Bali'
    });
    assert.equal(buatDraf.status, 302);
    const berkasLocation = buatDraf.headers.get('location') ?? '';
    const appIdMatch = berkasLocation.match(/^\/pengajuan\/(\d+)\/berkas$/);
    assert.ok(appIdMatch, 'Harus diarahkan ke halaman unggah berkas');
    const appId = appIdMatch[1];

    const halBerkas = await client.get(`/pengajuan/${appId}/berkas`);
    assert.equal(halBerkas.status, 200);
    assertCleanUiCopy(halBerkas.body, `/pengajuan/${appId}/berkas`);

    // Ekstrak semua id_syarat dari form unggah berkas
    const syaratIds = Array.from(
      halBerkas.body.matchAll(/name="id_syarat"\s+value="(\d+)"/g)
    ).map((m) => m[1]);
    assert.equal(syaratIds.length, 3);

    // 3. Tolak file spoofing sebelum mengunggah file asli
    const uploadSpoof = await client.postMultipart(`/pengajuan/${appId}/berkas`, {
      fields: { id_syarat: syaratIds[0] },
      files: [
        {
          fieldName: `syarat_${syaratIds[0]}`,
          filename: 'palsu.pdf',
          contentType: 'application/pdf',
          content: Buffer.from('<script>alert(1)</script>')
        }
      ]
    });
    assert.equal(uploadSpoof.status, 400);
    assert.match(uploadSpoof.body, /tidak valid|rusak/i);

    // Unggah semua berkas valid (syarat 1 & 3 PDF, syarat 2 PNG)
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);

    for (let i = 0; i < syaratIds.length; i += 1) {
      const idSyarat = syaratIds[i];
      const isFoto = i === 1;
      const up = await client.postMultipart(`/pengajuan/${appId}/berkas`, {
        fields: { id_syarat: idSyarat },
        files: [
          {
            fieldName: `syarat_${idSyarat}`,
            filename: isFoto ? 'pasfoto.png' : `dokumen_${i + 1}.pdf`,
            contentType: isFoto ? 'image/png' : 'application/pdf',
            content: isFoto ? validPng : validPdf
          }
        ]
      });
      assert.equal(up.status, 302);
    }

    // 4. Pratinjau dan kirim permohonan
    const pratinjau = await client.get(`/pengajuan/${appId}/pratinjau`);
    assert.equal(pratinjau.status, 200);
    assert.match(pratinjau.body, /Konfirmasi &amp; Kirim Permohonan|Konfirmasi & Kirim Permohonan/);
    assertCleanUiCopy(pratinjau.body, `/pengajuan/${appId}/pratinjau`);

    const kirim = await client.postForm(`/pengajuan/${appId}/kirim`, {});
    assert.equal(kirim.status, 302);
    assert.equal(kirim.headers.get('location'), `/pengajuan/${appId}/pembayaran`);

    // 5. Pembayaran simulasi (gagal dulu lalu berhasil)
    const halBayar = await client.get(`/pengajuan/${appId}/pembayaran`);
    assert.equal(halBayar.status, 200);
    assert.match(halBayar.body, /Rp 500\.000/);
    assertCleanUiCopy(halBayar.body, `/pengajuan/${appId}/pembayaran`);

    const bayarGagal = await client.postForm(`/pengajuan/${appId}/pembayaran`, {
      metode: 'QRIS Simulasi',
      simulasi_hasil: 'gagal'
    });
    assert.equal(bayarGagal.status, 302);

    const bayarSukses = await client.postForm(`/pengajuan/${appId}/pembayaran`, {
      metode: 'Virtual Account Simulasi',
      simulasi_hasil: 'berhasil'
    });
    assert.equal(bayarSukses.status, 302);
    assert.equal(bayarSukses.headers.get('location'), `/pengajuan/${appId}/bukti-pembayaran`);

    const buktiBayar = await client.get(`/pengajuan/${appId}/bukti-pembayaran`);
    assert.equal(buktiBayar.status, 200);
    assert.match(buktiBayar.body, /Lunas Simulasi/);
    assert.match(buktiBayar.body, /PAY-\d{8}-[A-Z0-9]{6}/);
    assertCleanUiCopy(buktiBayar.body, `/pengajuan/${appId}/bukti-pembayaran`);

    // 6. Anti-IDOR oleh pemohon kedua
    const clientPemohon2 = new TestHttpClient(app);
    await clientPemohon2.start();
    try {
      await daftarDanAktifkan(clientPemohon2, {
        nama: 'Bob Lee',
        noPaspor: 'B1122334',
        email: 'bob@example.com'
      });

      assert.equal((await clientPemohon2.get(`/pengajuan/${appId}`)).status, 403);
      assert.equal((await clientPemohon2.get(`/pengajuan/${appId}/berkas`)).status, 403);
      assert.equal((await clientPemohon2.get(`/pengajuan/${appId}/pembayaran`)).status, 403);
      assert.equal((await clientPemohon2.get('/petugas/antrean')).status, 403);
    } finally {
      await clientPemohon2.stop();
    }

    // 7. Petugas Verifikasi: antrean -> tandai Tidak Sesuai -> Perlu Perbaikan -> Pemohon unggah ulang -> Disetujui
    const clientPetugas = new TestHttpClient(app);
    await clientPetugas.start();
    try {
      const loginPetugas = await clientPetugas.postForm('/login', {
        email: 'petugas1@sdam-visa.local',
        kata_sandi: 'Petugas123!'
      });
      assert.equal(loginPetugas.status, 302);
      assert.equal(loginPetugas.headers.get('location'), '/petugas');

      // Petugas dilarang mengakses rute pemohon
      assert.equal((await clientPetugas.get('/visa')).status, 403);
      assert.equal((await clientPetugas.get('/pengajuan/baru')).status, 403);

      const antrean = await clientPetugas.get('/petugas/antrean?q=Alice&status=Menunggu+Verifikasi');
      assert.equal(antrean.status, 200);
      assert.match(antrean.body, /Alice Johnson/);
      assertCleanUiCopy(antrean.body, '/petugas/antrean');

      const detailPetugas = await clientPetugas.get(`/petugas/permohonan/${appId}`);
      assert.equal(detailPetugas.status, 200);
      assertCleanUiCopy(detailPetugas.body, `/petugas/permohonan/${appId}`);

      const berkasIds = Array.from(
        detailPetugas.body.matchAll(/href="\/berkas\/(\d+)"/g)
      ).map((m) => m[1]);
      assert.equal(berkasIds.length, 3);

      // Petugas dapat melihat berkas unggahan
      const unduhBerkasPetugas = await clientPetugas.get(`/berkas/${berkasIds[0]}`);
      assert.equal(unduhBerkasPetugas.status, 200);

      // Tandai berkas 1 Tidak Sesuai & kembalikan
      const markBad = await clientPetugas.postForm(
        `/petugas/permohonan/${appId}/berkas/${berkasIds[0]}`,
        { status_berkas: 'Tidak Sesuai' }
      );
      assert.equal(markBad.status, 302);

      const kembalikan = await clientPetugas.postForm(`/petugas/permohonan/${appId}/keputusan`, {
        hasil: 'Perlu Perbaikan',
        catatan: 'Halaman biodata paspor terpotong, silakan unggah ulang.'
      });
      assert.equal(kembalikan.status, 302);

      // Pemohon melihat catatan & mengunggah ulang berkas 1, lalu kirim perbaikan
      const notifPemohon = await client.get('/notifikasi');
      assert.equal(notifPemohon.status, 200);
      assert.match(notifPemohon.body, /Perlu Perbaikan/);

      const upUlang = await client.postMultipart(`/pengajuan/${appId}/berkas`, {
        fields: { id_syarat: syaratIds[0] },
        files: [
          {
            fieldName: `syarat_${syaratIds[0]}`,
            filename: 'paspor_lengkap.pdf',
            contentType: 'application/pdf',
            content: Buffer.from('%PDF-1.4\n1 0 obj\n<< /Title (Lengkap) >>\nendobj\n%%EOF')
          }
        ]
      });
      assert.equal(upUlang.status, 302);

      const kirimPerbaikan = await client.postForm(`/pengajuan/${appId}/kirim`, {});
      assert.equal(kirimPerbaikan.status, 302);
      assert.equal(kirimPerbaikan.headers.get('location'), `/pengajuan/${appId}`);

      // Petugas menyetujui semua berkas dan menerbitkan e-Visa simulasi
      for (const bId of berkasIds) {
        const okDoc = await clientPetugas.postForm(
          `/petugas/permohonan/${appId}/berkas/${bId}`,
          { status_berkas: 'Sesuai' }
        );
        assert.equal(okDoc.status, 302);
      }

      const setujui = await clientPetugas.postForm(`/petugas/permohonan/${appId}/keputusan`, {
        hasil: 'Disetujui',
        catatan: 'Dokumen lengkap dan sesuai ketentuan simulasi.'
      });
      assert.equal(setujui.status, 302);
    } finally {
      await clientPetugas.stop();
    }

    // 8. Pemohon memantau detail riwayat status, melihat e-Visa, dan mengunduh PDF ber-watermark
    const detailAkhir = await client.get(`/pengajuan/${appId}`);
    assert.equal(detailAkhir.status, 200);
    assert.match(detailAkhir.body, /Disetujui/);
    assert.match(detailAkhir.body, /Riwayat Perubahan Status/);
    assertCleanUiCopy(detailAkhir.body, `/pengajuan/${appId}`);

    const evisaPage = await client.get(`/evisa/${appId}`);
    assert.equal(evisaPage.status, 200);
    assert.match(evisaPage.body, /BUKAN VISA RESMI IMIGRASI/);
    assert.match(evisaPage.body, /<svg /);
    assertCleanUiCopy(evisaPage.body, `/evisa/${appId}`);

    const qrMatch = evisaPage.body.match(/\/verifikasi-evisa\/(QR-[A-Z0-9]+)/);
    assert.ok(qrMatch, 'Tautan verifikasi QR harus tampil pada halaman e-Visa');

    const pdfDownload = await client.get(`/evisa/${appId}/pdf`);
    assert.equal(pdfDownload.status, 200);
    assert.equal(pdfDownload.headers.get('content-type'), 'application/pdf');
    const pdfRaw = (pdfDownload.bodyBuffer ?? Buffer.from(pdfDownload.body, 'latin1')).toString('latin1');
    assert.ok(pdfRaw.startsWith('%PDF-1.4'));
    assert.ok(pdfRaw.includes('BUKAN VISA RESMI IMIGRASI'));

    // 9. Halaman publik pemeriksaan keaslian dokumen simulasi
    const cekValid = await client.get(`/verifikasi-evisa/${qrMatch[1]}`);
    assert.equal(cekValid.status, 200);
    assert.match(cekValid.body, /Dokumen Simulasi Terverifikasi/);
    assert.match(cekValid.body, /Alice Johnson/);
    assert.match(cekValid.body, /BUKAN VISA RESMI IMIGRASI/);
    assertCleanUiCopy(cekValid.body, '/verifikasi-evisa/:kode');

    const cekPalsu = await client.get('/verifikasi-evisa/QR-TIDAKADA0000');
    assert.equal(cekPalsu.status, 200);
    assert.match(cekPalsu.body, /Dokumen Tidak Ditemukan/);
  } finally {
    await client.stop();
    fs.rmSync(uploadsDir, { recursive: true, force: true });
    db.close();
  }
});

test('Alur edit draf, penolakan petugas dengan alasan wajib, dan dashboard Pemohon/Petugas', async () => {
  const db = createTestDb({ seed: true });
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdam-e2e-reject-'));
  const app = createApp(db, { uploadsDir });
  const clientPemohon = new TestHttpClient(app);
  const clientPetugas = new TestHttpClient(app);
  await clientPemohon.start();
  await clientPetugas.start();

  try {
    await daftarDanAktifkan(clientPemohon, {
      nama: 'Charlie Tan',
      noPaspor: 'C5544332',
      email: 'charlie@example.com'
    });

    const buatDraf = await clientPemohon.postForm('/pengajuan/baru', {
      kode_jenis: 'V-STD',
      nama_sesuai_paspor: 'Charlie Tan',
      no_paspor: 'C5544332',
      tgl_lahir: '1994-06-15',
      tgl_berlaku_paspor: '2030-06-15',
      tgl_kedatangan: '2027-04-01',
      tujuan: 'Studi program pertukaran',
      alamat_tinggal: 'Asrama Mahasiswa Depok'
    });
    assert.equal(buatDraf.status, 302);
    const appId = buatDraf.headers.get('location')!.match(/\/pengajuan\/(\d+)\/berkas/)![1];

    // Edit data draf
    const editPage = await clientPemohon.get(`/pengajuan/${appId}/edit`);
    assert.equal(editPage.status, 200);
    assertCleanUiCopy(editPage.body, `/pengajuan/${appId}/edit`);

    const editPost = await clientPemohon.postForm(`/pengajuan/${appId}/edit`, {
      kode_jenis: 'V-STD',
      nama_sesuai_paspor: 'Charlie Tan',
      no_paspor: 'C5544332',
      tgl_lahir: '1994-06-15',
      tgl_berlaku_paspor: '2030-06-15',
      tgl_kedatangan: '2027-04-05',
      tujuan: 'Studi program pertukaran semester ganjil',
      alamat_tinggal: 'Asrama Mahasiswa UI Depok'
    });
    assert.equal(editPost.status, 302);

    const halBerkas = await clientPemohon.get(`/pengajuan/${appId}/berkas`);
    const syaratIds = Array.from(
      halBerkas.body.matchAll(/name="id_syarat"\s+value="(\d+)"/g)
    ).map((m) => m[1]);
    assert.equal(syaratIds.length, 4);

    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);
    for (let i = 0; i < syaratIds.length; i += 1) {
      const isFoto = i === 1;
      const up = await clientPemohon.postMultipart(`/pengajuan/${appId}/berkas`, {
        fields: { id_syarat: syaratIds[i] },
        files: [
          {
            fieldName: `syarat_${syaratIds[i]}`,
            filename: isFoto ? 'foto.png' : `dok_${i + 1}.pdf`,
            contentType: isFoto ? 'image/png' : 'application/pdf',
            content: isFoto ? validPng : validPdf
          }
        ]
      });
      assert.equal(up.status, 302);
    }

    assert.equal((await clientPemohon.postForm(`/pengajuan/${appId}/kirim`, {})).status, 302);
    assert.equal(
      (
        await clientPemohon.postForm(`/pengajuan/${appId}/pembayaran`, {
          metode: 'Transfer Bank Simulasi',
          simulasi_hasil: 'berhasil'
        })
      ).status,
      302
    );

    // Dashboard Pemohon & Riwayat menampilkan pengajuan nyata
    const dashPemohon = await clientPemohon.get('/pemohon');
    assert.equal(dashPemohon.status, 200);
    assert.match(dashPemohon.body, /Menunggu Verifikasi/);
    assertCleanUiCopy(dashPemohon.body, '/pemohon');

    const riwayat = await clientPemohon.get('/pengajuan');
    assert.equal(riwayat.status, 200);
    assert.match(riwayat.body, /Visa Tinggal Terbatas untuk Studi/);
    assertCleanUiCopy(riwayat.body, '/pengajuan');

    // Petugas menolak permohonan dengan alasan
    await clientPetugas.postForm('/login', {
      email: 'petugas1@sdam-visa.local',
      kata_sandi: 'Petugas123!'
    });
    const dashPetugas = await clientPetugas.get('/petugas');
    assert.equal(dashPetugas.status, 200);
    assert.match(dashPetugas.body, /Charlie Tan/);
    assertCleanUiCopy(dashPetugas.body, '/petugas');

    const tolak = await clientPetugas.postForm(`/petugas/permohonan/${appId}/keputusan`, {
      hasil: 'Ditolak',
      catatan: 'Surat penerimaan institusi pendidikan tidak mencantumkan tahun akademik.'
    });
    assert.equal(tolak.status, 302);

    const detailDitolak = await clientPemohon.get(`/pengajuan/${appId}`);
    assert.equal(detailDitolak.status, 200);
    assert.match(detailDitolak.body, /Ditolak/);
    assert.match(detailDitolak.body, /tahun akademik/);
  } finally {
    await clientPetugas.stop();
    await clientPemohon.stop();
    fs.rmSync(uploadsDir, { recursive: true, force: true });
    db.close();
  }
});
