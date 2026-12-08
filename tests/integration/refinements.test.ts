import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../src/app';
import { createTestDb } from '../helpers/testDb';
import { TestHttpClient } from '../helpers/httpClient';

async function registerAndLoginApplicant(
  client: TestHttpClient,
  data: { nama: string; noPaspor: string; email: string }
) {
  await client.postForm('/registrasi', {
    nama: data.nama,
    no_paspor: data.noPaspor,
    tgl_lahir: '1994-06-15',
    kewarganegaraan: 'Australia',
    email: data.email,
    kata_sandi: 'VisaAman123',
    konfirmasi_kata_sandi: 'VisaAman123',
    persetujuan: 'on'
  });
  const inbox = await client.get('/simulasi-kotak-pesan');
  const token = inbox.body.match(/\/aktivasi\/([a-f0-9]{64})/i)?.[1];
  assert.ok(token);
  await client.get(`/aktivasi/${token}`);
  const login = await client.postForm('/login', {
    email: data.email,
    kata_sandi: 'VisaAman123'
  });
  assert.equal(login.status, 302);
}

test('Multibahasa: preferensi bahasa persisten di session dan saat login untuk ID, EN, MS', async () => {
  const db = createTestDb({ seed: true });
  const client = new TestHttpClient(createApp(db));
  await client.start();

  try {
    // Default Bahasa Indonesia
    const loginId = await client.get('/login');
    assert.equal(loginId.status, 200);
    assert.match(loginId.body, /<html lang="id">/);
    assert.match(loginId.body, /Masuk ke Akun/);

    // Pindah ke English via POST /bahasa
    const setEn = await client.postForm('/bahasa', { lang: 'en', redirectTo: '/login' });
    assert.equal(setEn.status, 302);
    assert.equal(setEn.headers.get('location'), '/login');

    const loginEn = await client.get('/login');
    assert.match(loginEn.body, /<html lang="en">/);
    assert.match(loginEn.body, /Sign In to Your Account/);

    // Validasi login gagal juga berbahasa Inggris
    const badLoginEn = await client.postForm('/login', { email: '', kata_sandi: '' });
    assert.equal(badLoginEn.status, 400);
    assert.match(badLoginEn.body, /Email and password are required/i);

    // Login sukses tetap mempertahankan bahasa English sesudah regenerasi sesi
    await client.postForm('/login', {
      email: 'petugas1@sdam-visa.local',
      kata_sandi: 'Petugas123!'
    });
    const dashEn = await client.get('/petugas');
    assert.equal(dashEn.status, 200);
    assert.match(dashEn.body, /<html lang="en">/);
    assert.match(dashEn.body, /Verification Officer/);
    assert.match(dashEn.body, /class="[^"]*\brole-petugas\b/);

    // Pindah ke Bahasa Melayu via ?lang=ms
    const queueMs = await client.get('/petugas/antrean?lang=ms');
    assert.equal(queueMs.status, 200);
    assert.match(queueMs.body, /<html lang="ms">/);
    assert.match(queueMs.body, /Senarai Permohonan Visa/);
    assert.match(queueMs.body, /Visa Lawatan Pelancongan \/ Sosio-Budaya/);

    // Halaman registrasi menerjemahkan nama negara pada ID, EN, MS sambil menjaga value DB
    const regEn = await client.get('/registrasi?lang=en');
    assert.equal(regEn.status, 200);
    assert.match(regEn.body, /<option\s+value="Amerika Serikat"[^>]*>\s*United States\s*<\/option>/);

    const regMs = await client.get('/registrasi?lang=ms');
    assert.equal(regMs.status, 200);
    assert.match(regMs.body, /<option\s+value="Amerika Serikat"[^>]*>\s*Amerika Syarikat\s*<\/option>/);
  } finally {
    await client.stop();
    db.close();
  }
});

test('Tema warna role dan aset background Raja Ampat tersedia serta terintegrasi', async () => {
  const db = createTestDb({ seed: true });
  const client = new TestHttpClient(createApp(db));
  await client.start();

  try {
    const cssRes = await client.get('/css/style.css');
    assert.equal(cssRes.status, 200);
    assert.match(cssRes.body, /#173B68/i);
    assert.match(cssRes.body, /#68449A/i);
    assert.match(cssRes.body, /#176B55/i);
    assert.match(cssRes.body, /raja-ampat\.jpg/);

    const bgRes = await client.get('/images/background/raja-ampat.jpg');
    assert.equal(bgRes.status, 200);

    const jsRes = await client.get('/js/app.js');
    assert.equal(jsRes.status, 200);

    await registerAndLoginApplicant(client, {
      nama: 'Theme Tester',
      noPaspor: 'T1234567',
      email: 'theme@example.com'
    });
    const dashPemohon = await client.get('/pemohon');
    assert.equal(dashPemohon.status, 200);
    assert.match(dashPemohon.body, /class="[^"]*\brole-pemohon\b/);
  } finally {
    await client.stop();
    db.close();
  }
});

test('AJAX upload dokumen, keputusan petugas interaktif, dan pembayaran terstruktur bekerja tanpa reload penuh', async () => {
  const db = createTestDb({ seed: true });
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdam-refine-'));
  const app = createApp(db, { uploadsDir });
  const clientPemohon = new TestHttpClient(app);
  const clientPetugas = new TestHttpClient(app);
  await clientPemohon.start();
  await clientPetugas.start();

  try {
    await registerAndLoginApplicant(clientPemohon, {
      nama: 'Nadia Putri',
      noPaspor: 'N8899001',
      email: 'nadia@example.com'
    });

    const buatDraf = await clientPemohon.postForm('/pengajuan/baru', {
      kode_jenis: 'V-WSB',
      nama_sesuai_paspor: 'Nadia Putri',
      no_paspor: 'N8899001',
      tgl_lahir: '1994-06-15',
      tgl_berlaku_paspor: '2030-06-15',
      tgl_kedatangan: '2027-06-15',
      tujuan: 'Wisata bahari Raja Ampat',
      alamat_tinggal: 'Resort Waisai, Raja Ampat'
    });
    assert.equal(buatDraf.status, 302);
    const appId = buatDraf.headers.get('location')!.match(/\/pengajuan\/(\d+)\/berkas/)![1];

    const halBerkas = await clientPemohon.get(`/pengajuan/${appId}/berkas`);
    const syaratIds = Array.from(
      halBerkas.body.matchAll(/name="id_syarat"\s+value="(\d+)"/g)
    ).map((m) => m[1]);
    assert.equal(syaratIds.length, 3);

    // AJAX spoof ditolak dengan JSON 400
    const ajaxSpoof = await clientPemohon.postMultipart(
      `/pengajuan/${appId}/berkas`,
      {
        fields: { id_syarat: syaratIds[0] },
        files: [
          {
            fieldName: `syarat_${syaratIds[0]}`,
            filename: 'spoof.pdf',
            contentType: 'application/pdf',
            content: Buffer.from('not-a-pdf')
          }
        ]
      },
      { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    );
    assert.equal(ajaxSpoof.status, 400);
    const spoofJson = JSON.parse(ajaxSpoof.body);
    assert.equal(spoofJson.sukses, false);
    assert.ok(spoofJson.pesan.length > 0);

    // AJAX upload berhasil dengan JSON 200 + metadata file
    const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);

    for (let i = 0; i < syaratIds.length; i += 1) {
      const isFoto = i === 1;
      const upJsonRes = await clientPemohon.postMultipart(
        `/pengajuan/${appId}/berkas`,
        {
          fields: { id_syarat: syaratIds[i] },
          files: [
            {
              fieldName: `syarat_${syaratIds[i]}`,
              filename: isFoto ? 'pasfoto.png' : `dok_${i + 1}.pdf`,
              contentType: isFoto ? 'image/png' : 'application/pdf',
              content: isFoto ? validPng : validPdf
            }
          ]
        },
        { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
      );
      assert.equal(upJsonRes.status, 200);
      const parsed = JSON.parse(upJsonRes.body);
      assert.equal(parsed.sukses, true);
      assert.equal(parsed.berkas.idSyarat, Number(syaratIds[i]));
      assert.equal(parsed.berkas.namaFile, isFoto ? 'pasfoto.png' : `dok_${i + 1}.pdf`);
      assert.ok(parsed.berkas.viewUrl.startsWith('/berkas/'));
    }

    // Kirim permohonan ke pembayaran
    await clientPemohon.postForm(`/pengajuan/${appId}/kirim`, {});

    // Halaman pembayaran menampilkan QR, VA, Transfer Bank dengan tombol salin & tidak otomatis lunas
    const payPage = await clientPemohon.get(`/pengajuan/${appId}/pembayaran`);
    assert.equal(payPage.status, 200);
    assert.match(payPage.body, /<svg /);
    assert.match(payPage.body, /data-copy-target=/);
    assert.match(payPage.body, /Virtual Account/i);
    assert.match(payPage.body, /Transfer Bank/i);

    const statusBefore = await clientPemohon.get(`/pengajuan/${appId}/pembayaran/status`);
    assert.equal(statusBefore.status, 200);
    assert.equal(JSON.parse(statusBefore.body).paid, false);

    // Bayar sukses
    await clientPemohon.postForm(`/pengajuan/${appId}/pembayaran`, {
      metode: 'QRIS Simulasi',
      simulasi_hasil: 'berhasil'
    });
    const statusAfter = await clientPemohon.get(`/pengajuan/${appId}/pembayaran/status`);
    assert.equal(JSON.parse(statusAfter.body).paid, true);

    // Petugas login & periksa dokumen serta ambil keputusan via AJAX JSON
    await clientPetugas.postForm('/login', {
      email: 'petugas1@sdam-visa.local',
      kata_sandi: 'Petugas123!'
    });

    const detailPetugas = await clientPetugas.get(`/petugas/permohonan/${appId}`);
    const berkasIds = Array.from(
      detailPetugas.body.matchAll(/href="\/berkas\/(\d+)"/g)
    ).map((m) => m[1]);
    assert.equal(berkasIds.length, 3);

    const markAjax = await clientPetugas.postForm(
      `/petugas/permohonan/${appId}/berkas/${berkasIds[0]}`,
      { status_berkas: 'Sesuai' },
      { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    );
    assert.equal(markAjax.status, 200);
    assert.equal(JSON.parse(markAjax.body).statusBerkas, 'Sesuai');

    // Keputusan ditolak tanpa catatan gagal dengan JSON 400
    const badDecision = await clientPetugas.postForm(
      `/petugas/permohonan/${appId}/keputusan`,
      { hasil: 'Ditolak', catatan: '' },
      { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    );
    assert.equal(badDecision.status, 400);
    assert.equal(JSON.parse(badDecision.body).sukses, false);

    // Keputusan Disetujui via AJAX JSON menyimpan ke DB & mengembalikan riwayat + nomorVisa
    const approveAjax = await clientPetugas.postForm(
      `/petugas/permohonan/${appId}/keputusan`,
      { hasil: 'Disetujui', catatan: 'Dokumen lengkap dan valid.' },
      { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    );
    assert.equal(approveAjax.status, 200);
    const approveJson = JSON.parse(approveAjax.body);
    assert.equal(approveJson.sukses, true);
    assert.equal(approveJson.status, 'Disetujui');
    assert.match(approveJson.nomorVisa, /^EVISA-/);
    assert.equal(approveJson.riwayatVerifikasi.length, 1);
    assert.equal(approveJson.riwayatVerifikasi[0].catatan, 'Dokumen lengkap dan valid.');

    // Klik ganda / keputusan ulang ditolak (400)
    const duplicateDecision = await clientPetugas.postForm(
      `/petugas/permohonan/${appId}/keputusan`,
      { hasil: 'Ditolak', catatan: 'Coba ubah' },
      { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
    );
    assert.equal(duplicateDecision.status, 400);

    // Unduh e-Visa PDF dalam bahasa Inggris tetap menerjemahkan nama jenis visa & mempertahankan watermark wajib
    const pdfEn = await clientPetugas.get(`/evisa/${appId}/pdf?lang=en`);
    assert.equal(pdfEn.status, 200);
    assert.match(pdfEn.body, /Tourism \/ Socio-Cultural Visit Visa/);
    assert.match(pdfEn.body, /BUKAN VISA RESMI IMIGRASI/);
  } finally {
    await clientPetugas.stop();
    await clientPemohon.stop();
    fs.rmSync(uploadsDir, { recursive: true, force: true });
    db.close();
  }
});
