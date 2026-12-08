import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createTestDb } from '../helpers/testDb';
import { KontrolAkun } from '../../src/controllers/KontrolAkun';
import { KontrolVisa } from '../../src/controllers/KontrolVisa';
import { KontrolPermohonan } from '../../src/controllers/KontrolPermohonan';
import { KontrolPembayaran } from '../../src/controllers/KontrolPembayaran';
import { KontrolVerifikasi } from '../../src/controllers/KontrolVerifikasi';
import { KontrolEVisa } from '../../src/controllers/KontrolEVisa';
import { FileStorageService } from '../../src/services/FileStorageService';

async function siapkanPermohonanSiapBayar(db: ReturnType<typeof createTestDb>, tmpDir: string) {
  const kontrolAkun = new KontrolAkun(db);
  const reg = await kontrolAkun.registrasi({
    nama: 'Pemohon Lengkap',
    no_paspor: 'K9988776',
    tgl_lahir: '1993-08-17',
    kewarganegaraan: 'Jepang',
    email: 'lengkap@example.com',
    kata_sandi: 'VisaAman123',
    konfirmasi_kata_sandi: 'VisaAman123',
    persetujuan: true
  });
  assert.equal(reg.sukses, true);
  if (!reg.sukses) throw new Error(reg.pesan);
  kontrolAkun.aktifkan(reg.tokenAktivasi);

  const loginPetugas = await kontrolAkun.login('petugas1@sdam-visa.local', 'Petugas123!');
  assert.equal(loginPetugas.sukses, true);
  if (!loginPetugas.sukses) throw new Error('Login petugas gagal');

  const storage = new FileStorageService(tmpDir);
  const kontrolVisa = new KontrolVisa(db);
  const kontrolPermohonan = new KontrolPermohonan(db, storage);

  const draf = kontrolPermohonan.buatDraf(reg.idPengguna, {
    kodeJenis: 'V-BIS',
    namaSesuaiPaspor: 'Pemohon Lengkap',
    noPaspor: 'K9988776',
    tglLahir: '1993-08-17',
    tglBerlakuPaspor: '2030-05-01',
    tglKedatangan: '2027-02-01',
    tujuan: 'Pertemuan bisnis dengan mitra lokal',
    alamatTinggal: 'Hotel Indonesia Kempinski, Jakarta'
  });
  assert.equal(draf.sukses, true);
  if (!draf.sukses) throw new Error(draf.pesan);

  const detail = kontrolVisa.detailJenisVisa('V-BIS')!;
  const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);

  for (const s of detail.persyaratan) {
    const isFoto = s.kodeDokumen === 'PAS_FOTO';
    const up = kontrolPermohonan.unggahBerkas(draf.idPermohonan, reg.idPengguna, s.idSyarat, {
      fieldName: `syarat_${s.idSyarat}`,
      originalName: isFoto ? 'pasfoto.png' : `${s.kodeDokumen.toLowerCase()}.pdf`,
      mimeType: isFoto ? 'image/png' : 'application/pdf',
      buffer: isFoto ? pngBuf : pdfBuf,
      size: isFoto ? pngBuf.length : pdfBuf.length
    });
    assert.equal(up.sukses, true);
  }

  const kirim = kontrolPermohonan.kirimPermohonan(draf.idPermohonan, reg.idPengguna);
  assert.equal(kirim.sukses, true);

  return {
    idPemohon: reg.idPengguna,
    idPetugas: loginPetugas.pengguna.id_pengguna,
    idPermohonan: draf.idPermohonan,
    nomorPermohonan: draf.nomorPermohonan,
    storage
  };
}

test('Pembayaran simulasi menangani status gagal lalu berhasil ulang, dan mengunci setelah lunas', async () => {
  const db = createTestDb({ seed: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdam-pay-'));
  try {
    const { idPemohon, idPermohonan } = await siapkanPermohonanSiapBayar(db, tmpDir);
    const kontrolPembayaran = new KontrolPembayaran(db);

    const gagal = kontrolPembayaran.prosesSimulasi(
      idPermohonan,
      idPemohon,
      'QRIS Simulasi',
      'gagal'
    );
    assert.equal(gagal.sukses, true);
    if (gagal.sukses) {
      assert.equal(gagal.statusBayar, 'Gagal Simulasi');
    }

    const appAfterFail = db
      .prepare('SELECT status FROM applications WHERE id_permohonan = ?')
      .get(idPermohonan) as { status: string };
    assert.equal(appAfterFail.status, 'Menunggu Pembayaran');

    const sukses = kontrolPembayaran.prosesSimulasi(
      idPermohonan,
      idPemohon,
      'Virtual Account Simulasi',
      'berhasil'
    );
    assert.equal(sukses.sukses, true);
    if (sukses.sukses) {
      assert.equal(sukses.statusBayar, 'Lunas Simulasi');
      assert.match(sukses.nomorBukti, /^PAY-\d{8}-[A-Z0-9]{6}$/);
    }

    const appAfterSuccess = db
      .prepare('SELECT status FROM applications WHERE id_permohonan = ?')
      .get(idPermohonan) as { status: string };
    assert.equal(appAfterSuccess.status, 'Menunggu Verifikasi');

    const ulang = kontrolPembayaran.prosesSimulasi(
      idPermohonan,
      idPemohon,
      'QRIS Simulasi',
      'berhasil'
    );
    assert.equal(ulang.sukses, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    db.close();
  }
});

test('Verifikasi petugas: Perlu Perbaikan -> unggah ulang -> Disetujui -> e-Visa PDF & verifikasi publik', async () => {
  const db = createTestDb({ seed: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdam-verif-'));
  try {
    const { idPemohon, idPetugas, idPermohonan, storage } = await siapkanPermohonanSiapBayar(
      db,
      tmpDir
    );
    const kontrolPembayaran = new KontrolPembayaran(db);
    const kontrolPermohonan = new KontrolPermohonan(db, storage);
    const kontrolVerifikasi = new KontrolVerifikasi(db, storage);
    const kontrolEVisa = new KontrolEVisa(db);

    kontrolPembayaran.prosesSimulasi(idPermohonan, idPemohon, 'Virtual Account Simulasi', 'berhasil');

    const antrean = kontrolVerifikasi.daftarAntrean({ q: 'Pemohon Lengkap', status: 'Menunggu Verifikasi' });
    assert.equal(antrean.length, 1);

    // Tolak tanpa catatan harus gagal
    const tolakTanpaCatatan = kontrolVerifikasi.ambilKeputusan(
      idPermohonan,
      idPetugas,
      'Ditolak',
      '   '
    );
    assert.equal(tolakTanpaCatatan.sukses, false);

    // Tandai berkas pertama Tidak Sesuai lalu kembalikan berkas
    const detailPetugas = kontrolVerifikasi.ambilDetail(idPermohonan)!;
    const berkasPertama = detailPetugas.checklistDokumen[0].berkas!;
    const cekBerkas = kontrolVerifikasi.periksaBerkas(
      idPermohonan,
      berkasPertama.idBerkas,
      'Tidak Sesuai'
    );
    assert.equal(cekBerkas.sukses, true);

    const kembalikan = kontrolVerifikasi.ambilKeputusan(
      idPermohonan,
      idPetugas,
      'Perlu Perbaikan',
      'Scan paspor kurang jelas, silakan unggah ulang.'
    );
    assert.equal(kembalikan.sukses, true);

    // Pemohon mengunggah ulang berkas tersebut dan mengirim ulang
    const pdfBaru = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Title (Baru) >>\nendobj\n%%EOF');
    const upUlang = kontrolPermohonan.unggahBerkas(idPermohonan, idPemohon, berkasPertama.idSyarat, {
      fieldName: `syarat_${berkasPertama.idSyarat}`,
      originalName: 'paspor_jelas.pdf',
      mimeType: 'application/pdf',
      buffer: pdfBaru,
      size: pdfBaru.length
    });
    assert.equal(upUlang.sukses, true);

    const kirimUlang = kontrolPermohonan.kirimPermohonan(idPermohonan, idPemohon);
    assert.equal(kirimUlang.sukses, true);
    if (kirimUlang.sukses) {
      assert.equal(kirimUlang.statusBaru, 'Menunggu Verifikasi');
    }

    // Petugas menandai seluruh berkas Sesuai lalu menyetujui
    const detailUlang = kontrolVerifikasi.ambilDetail(idPermohonan)!;
    for (const item of detailUlang.checklistDokumen) {
      assert.ok(item.berkas);
      const resDoc = kontrolVerifikasi.periksaBerkas(idPermohonan, item.berkas.idBerkas, 'Sesuai');
      assert.equal(resDoc.sukses, true);
    }

    const setujui = kontrolVerifikasi.ambilKeputusan(
      idPermohonan,
      idPetugas,
      'Disetujui',
      'Seluruh dokumen lengkap dan valid.'
    );
    assert.equal(setujui.sukses, true);
    assert.ok(setujui.sukses && setujui.nomorVisa);

    // Pemohon dapat mengakses e-Visa & mengunduh PDF ber-watermark
    const eVisaRes = kontrolEVisa.ambilUntukPemohon(idPermohonan, idPemohon);
    assert.equal(eVisaRes.status, 'OK');
    if (eVisaRes.status === 'OK') {
      assert.match(eVisaRes.data.visa.nomorVisa, /^EVISA-\d{4}-[A-Z0-9]{6}$/);
      assert.match(eVisaRes.data.qrSvg, /<svg /);

      const pdfRes = kontrolEVisa.unduhPdf(idPermohonan, idPemohon, 'PEMOHON');
      assert.equal(pdfRes.status, 'OK');
      if (pdfRes.status === 'OK') {
        const pdfText = pdfRes.pdfBuffer.toString('latin1');
        assert.ok(pdfText.startsWith('%PDF-1.4'));
        assert.ok(pdfText.includes('BUKAN VISA RESMI IMIGRASI'));
      }

      // Halaman pemeriksaan keaslian publik berdasarkan kode QR dan nomor visa
      const cekQr = kontrolEVisa.verifikasiPublik(eVisaRes.data.visa.kodeQr);
      assert.equal(cekQr.valid, true);
      if (cekQr.valid) {
        assert.equal(cekQr.data.nomorVisa, eVisaRes.data.visa.nomorVisa);
      }

      const cekNomor = kontrolEVisa.verifikasiPublik(eVisaRes.data.visa.nomorVisa);
      assert.equal(cekNomor.valid, true);
    }

    const cekPalsu = kontrolEVisa.verifikasiPublik('EVISA-PALSU-999999');
    assert.equal(cekPalsu.valid, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    db.close();
  }
});
