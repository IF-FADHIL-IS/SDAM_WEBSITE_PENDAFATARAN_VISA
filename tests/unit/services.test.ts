import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  parseMultipartBuffer,
  validateUploadedDocument
} from '../../src/services/MultipartService';
import { FileStorageService } from '../../src/services/FileStorageService';
import { generateQrMatrix, renderQrSvg } from '../../src/services/QrCodeService';
import { generateEVisaPdf } from '../../src/services/PdfService';

test('MultipartService mem-parsing field teks dan file PDF dengan aman', () => {
  const boundary = '----TestBoundary12345';
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'latin1');
  const head1 = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="catatan"\r\n\r\nBerkas paspor\r\n`,
    'utf8'
  );
  const head2 = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="dok_1"; filename="../../evil/paspor.pdf"\r\nContent-Type: application/pdf\r\n\r\n`,
    'utf8'
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  const body = Buffer.concat([head1, head2, pdfBytes, tail]);

  const parsed = parseMultipartBuffer(body, `multipart/form-data; boundary=${boundary}`);
  assert.equal(parsed.fields.catatan, 'Berkas paspor');
  assert.ok(parsed.files.dok_1);
  assert.equal(parsed.files.dok_1.originalName, 'paspor.pdf');
  assert.equal(parsed.files.dok_1.buffer.equals(pdfBytes), true);
});

test('MultipartService menolak file spoofing magic bytes, format terlarang, dan melebihi batas ukuran', () => {
  const fakePdf = {
    fieldName: 'dok_1',
    originalName: 'script.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('<script>alert(1)</script>'),
    size: 25
  };
  const resFake = validateUploadedDocument(fakePdf, 'PDF,JPG,JPEG,PNG', 2 * 1024 * 1024);
  assert.equal(resFake.valid, false);

  const realPngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const pngAsPhoto = validateUploadedDocument(
    {
      fieldName: 'dok_2',
      originalName: 'foto.png',
      mimeType: 'image/png',
      buffer: realPngHeader,
      size: realPngHeader.length
    },
    'JPG,JPEG,PNG',
    2 * 1024 * 1024
  );
  assert.equal(pngAsPhoto.valid, true);

  const pdfAsPhotoOnly = validateUploadedDocument(
    {
      fieldName: 'dok_2',
      originalName: 'foto.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n'),
      size: 9
    },
    'JPG,JPEG,PNG',
    2 * 1024 * 1024
  );
  assert.equal(pdfAsPhotoOnly.valid, false);

  const oversized = validateUploadedDocument(
    {
      fieldName: 'dok_2',
      originalName: 'besar.png',
      mimeType: 'image/png',
      buffer: realPngHeader,
      size: 2 * 1024 * 1024 + 1
    },
    'JPG,JPEG,PNG',
    2 * 1024 * 1024
  );
  assert.equal(oversized.valid, false);
});

test('FileStorageService menyimpan, membaca, menghapus, dan mencegah path traversal', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdam-visa-storage-'));
  try {
    const storage = new FileStorageService(tmpDir);
    const sample = Buffer.from('%PDF-1.4\nhello');
    const saved = storage.saveFile(42, 'paspor?.pdf', sample);
    assert.ok(!saved.relativePath.includes('..'));

    const readBack = storage.readFile(saved.relativePath);
    assert.equal(readBack.equals(sample), true);

    assert.throws(() => storage.resolveSafePath('../../etc/passwd'));

    storage.deleteFile(saved.relativePath);
    assert.throws(() => storage.readFile(saved.relativePath));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('QrCodeService menghasilkan matriks QR valid dengan finder patterns dan SVG terukur', () => {
  const matrix = generateQrMatrix('https://sdam-visa.local/verifikasi-evisa/QR-TEST-12345');
  assert.ok(matrix.length >= 25);
  assert.equal(matrix.length, matrix[0].length);

  // Top-left 7x7 finder pattern border must be dark
  for (let i = 0; i < 7; i += 1) {
    assert.equal(matrix[0][i], true);
    assert.equal(matrix[6][i], true);
    assert.equal(matrix[i][0], true);
    assert.equal(matrix[i][6], true);
  }
  // Inner 3x3 finder center is dark
  assert.equal(matrix[3][3], true);

  const svg = renderQrSvg('QR-TEST-12345', { size: 180, label: 'QR Verifikasi' });
  assert.match(svg, /^<svg /);
  assert.match(svg, /width="180"/);
  assert.match(svg, /height="180"/);
  assert.match(svg, /<rect /);
});

test('PdfService menghasilkan dokumen PDF valid dengan watermark BUKAN VISA RESMI IMIGRASI', () => {
  const pdf = generateEVisaPdf({
    nomorVisa: 'EVISA-2026-000001',
    nomorPermohonan: 'VISA-2026-000001',
    namaJenisVisa: 'Visa Kunjungan Wisata/Sosial Budaya',
    kodeJenisVisa: 'V-WSB',
    namaSesuaiPaspor: 'John Michael Smith',
    noPaspor: 'X1234567',
    kewarganegaraan: 'Australia',
    tglLahir: '1995-04-10',
    tglKedatangan: '2026-12-20',
    tujuan: 'Kunjungan wisata di Bali',
    tglTerbit: '2026-12-07',
    masaBerlakuHingga: '2027-02-05',
    kodeQr: 'QR-VERIF-ABCDEF123456',
    urlVerifikasi: '/verifikasi-evisa/QR-VERIF-ABCDEF123456'
  });

  const text = pdf.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('%%EOF'));
  assert.ok(text.includes('BUKAN VISA RESMI IMIGRASI'));
  assert.ok(text.includes('EVISA-2026-000001'));
  assert.ok(text.includes('John Michael Smith'));
});
