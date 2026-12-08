import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createTestDb } from '../helpers/testDb';
import { KontrolAkun } from '../../src/controllers/KontrolAkun';
import { KontrolVisa } from '../../src/controllers/KontrolVisa';
import { KontrolPermohonan } from '../../src/controllers/KontrolPermohonan';
import { FileStorageService } from '../../src/services/FileStorageService';

function buatPemohonAktif(
  db: ReturnType<typeof createTestDb>,
  overrides: { email?: string; noPaspor?: string; kewarganegaraan?: string } = {}
): Promise<number> {
  const kontrolAkun = new KontrolAkun(db);
  return kontrolAkun
    .registrasi({
      nama: 'Applicant Test',
      no_paspor: overrides.noPaspor ?? 'A1234567',
      tgl_lahir: '1994-05-12',
      kewarganegaraan: overrides.kewarganegaraan ?? 'Australia',
      email: overrides.email ?? 'applicant@example.com',
      kata_sandi: 'VisaAman123',
      konfirmasi_kata_sandi: 'VisaAman123',
      persetujuan: true
    })
    .then((res) => {
      assert.equal(res.sukses, true);
      if (!res.sukses) throw new Error('Registrasi gagal');
      const akt = kontrolAkun.aktifkan(res.tokenAktivasi);
      assert.equal(akt.sukses, true);
      return res.idPengguna;
    });
}

test('KontrolVisa menampilkan 4 jenis visa dan detail persyaratan masing-masing', () => {
  const db = createTestDb({ seed: true });
  try {
    const kontrolVisa = new KontrolVisa(db);
    const katalog = kontrolVisa.daftarJenisVisa();
    assert.equal(katalog.length, 4);
    assert.ok(katalog.some((v) => v.kodeJenis === 'V-WSB' && v.persyaratan.length === 3));
    assert.ok(katalog.some((v) => v.kodeJenis === 'V-KRJ' && v.persyaratan.length === 4));

    const detail = kontrolVisa.detailJenisVisa('V-BIS');
    assert.ok(detail);
    assert.equal(detail.kodeJenis, 'V-BIS');
    assert.equal(detail.biaya, 1000000);
    assert.equal(detail.persyaratan.length, 4);

    assert.equal(kontrolVisa.detailJenisVisa('TIDAK-ADA'), null);
  } finally {
    db.close();
  }
});

test('KontrolPermohonan menolak negara dikecualikan untuk V-KRJ dan menolak tanggal tidak valid', async () => {
  const db = createTestDb({ seed: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdam-stage3-'));
  try {
    const idRestricted = await buatPemohonAktif(db, {
      email: 'restricted@example.com',
      noPaspor: 'R1112223',
      kewarganegaraan: 'Demo-Restricted'
    });
    const kontrolPermohonan = new KontrolPermohonan(db, new FileStorageService(tmpDir));

    const resRestricted = kontrolPermohonan.buatDraf(idRestricted, {
      kodeJenis: 'V-KRJ',
      namaSesuaiPaspor: 'Applicant Test',
      noPaspor: 'R1112223',
      tglLahir: '1994-05-12',
      tglBerlakuPaspor: '2029-01-01',
      tglKedatangan: '2026-12-25',
      tujuan: 'Kontrak kerja teknologi',
      alamatTinggal: 'Jl. Sudirman No. 10, Jakarta'
    });
    assert.equal(resRestricted.sukses, false);
    if (!resRestricted.sukses) {
      assert.match(resRestricted.pesan, /dikecualikan/i);
    }

    const idNormal = await buatPemohonAktif(db, {
      email: 'normal@example.com',
      noPaspor: 'N1112223',
      kewarganegaraan: 'Singapura'
    });
    const resPastArrival = kontrolPermohonan.buatDraf(idNormal, {
      kodeJenis: 'V-WSB',
      namaSesuaiPaspor: 'Applicant Test',
      noPaspor: 'N1112223',
      tglLahir: '1994-05-12',
      tglBerlakuPaspor: '2029-01-01',
      tglKedatangan: '2020-01-01',
      tujuan: 'Wisata',
      alamatTinggal: 'Hotel Bali'
    });
    assert.equal(resPastArrival.sukses, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    db.close();
  }
});

test('KontrolPermohonan menyimpan draf, memvalidasi unggahan berkas, menolak kirim sebelum lengkap, dan mengirim jika lengkap', async () => {
  const db = createTestDb({ seed: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdam-stage3-full-'));
  try {
    const idPemohon = await buatPemohonAktif(db);
    const kontrolVisa = new KontrolVisa(db);
    const kontrolPermohonan = new KontrolPermohonan(db, new FileStorageService(tmpDir));

    const draf = kontrolPermohonan.buatDraf(idPemohon, {
      kodeJenis: 'V-WSB',
      namaSesuaiPaspor: 'Applicant Test',
      noPaspor: 'A1234567',
      tglLahir: '1994-05-12',
      tglBerlakuPaspor: '2030-01-01',
      tglKedatangan: '2027-01-15',
      tujuan: 'Wisata budaya di Yogyakarta dan Bali',
      alamatTinggal: 'Jl. Malioboro No. 5, Yogyakarta'
    });
    assert.equal(draf.sukses, true);
    if (!draf.sukses) throw new Error(draf.pesan);
    assert.match(draf.nomorPermohonan, /^VISA-\d{8}-[A-Z0-9]{6}$/);

    // Belum unggah dokumen: harus ditolak saat kirim
    const kirimBelumLengkap = kontrolPermohonan.kirimPermohonan(draf.idPermohonan, idPemohon);
    assert.equal(kirimBelumLengkap.sukses, false);

    const visaDetail = kontrolVisa.detailJenisVisa('V-WSB')!;
    const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF');
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02]);

    for (const syarat of visaDetail.persyaratan) {
      const isFoto = syarat.kodeDokumen === 'PAS_FOTO';
      const uploadRes = kontrolPermohonan.unggahBerkas(draf.idPermohonan, idPemohon, syarat.idSyarat, {
        fieldName: `syarat_${syarat.idSyarat}`,
        originalName: isFoto ? 'foto.png' : `${syarat.kodeDokumen.toLowerCase()}.pdf`,
        mimeType: isFoto ? 'image/png' : 'application/pdf',
        buffer: isFoto ? pngBuf : pdfBuf,
        size: isFoto ? pngBuf.length : pdfBuf.length
      });
      assert.equal(uploadRes.sukses, true);
    }

    const kirimLengkap = kontrolPermohonan.kirimPermohonan(draf.idPermohonan, idPemohon);
    assert.equal(kirimLengkap.sukses, true);
    if (kirimLengkap.sukses) {
      assert.equal(kirimLengkap.statusBaru, 'Menunggu Pembayaran');
    }

    // Anti-IDOR: pemohon lain tidak boleh melihat detail permohonan ini
    const idPemohonLain = await buatPemohonAktif(db, {
      email: 'other@example.com',
      noPaspor: 'B7654321'
    });
    const aksesLain = kontrolPermohonan.ambilDetailUntukPemohon(draf.idPermohonan, idPemohonLain);
    assert.equal(aksesLain.status, 'FORBIDDEN');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    db.close();
  }
});
