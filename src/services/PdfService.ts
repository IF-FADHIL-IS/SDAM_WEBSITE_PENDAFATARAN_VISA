import { generateQrMatrix } from './QrCodeService';

export interface EVisaPdfData {
  nomorVisa: string;
  nomorPermohonan: string;
  namaJenisVisa: string;
  kodeJenisVisa: string;
  namaSesuaiPaspor: string;
  noPaspor: string;
  kewarganegaraan: string;
  tglLahir: string;
  tglKedatangan: string;
  tujuan: string;
  tglTerbit: string;
  masaBerlakuHingga: string;
  kodeQr: string;
  urlVerifikasi: string;
}

function sanitizePdfText(value: string): string {
  return value
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function drawText(
  fontAlias: 'F1' | 'F2',
  fontSize: number,
  x: number,
  y: number,
  text: string,
  rgb: [number, number, number] = [0.06, 0.09, 0.16]
): string {
  return [
    'BT',
    `/${fontAlias} ${fontSize} Tf`,
    `${rgb[0]} ${rgb[1]} ${rgb[2]} rg`,
    `1 0 0 1 ${x} ${y} Tm`,
    `(${sanitizePdfText(text)}) Tj`,
    'ET'
  ].join('\n');
}

function drawRotatedWatermark(
  fontSize: number,
  x: number,
  y: number,
  text: string
): string {
  // Rotasi 35 derajat (cos=0.819, sin=0.574) dengan warna abu-abu muda transparan visual
  return [
    'BT',
    `/F2 ${fontSize} Tf`,
    '0.86 0.88 0.91 rg',
    `0.819 0.574 -0.574 0.819 ${x} ${y} Tm`,
    `(${sanitizePdfText(text)}) Tj`,
    'ET'
  ].join('\n');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : ['-'];
}

/**
 * Menghasilkan dokumen PDF 1.4 e-Visa simulasi dengan QR vektor dan watermark wajib:
 * BUKAN VISA RESMI IMIGRASI.
 */
export function generateEVisaPdf(data: EVisaPdfData): Buffer {
  const commands: string[] = [];

  // Latar putih halaman A4 (595 x 842 pt)
  commands.push('1 1 1 rg 0 0 595 842 re f');

  // Watermark miring berulang di latar belakang agar selalu terbaca namun tidak menutupi teks
  commands.push(drawRotatedWatermark(30, 80, 210, 'BUKAN VISA RESMI IMIGRASI'));
  commands.push(drawRotatedWatermark(30, 80, 440, 'BUKAN VISA RESMI IMIGRASI'));
  commands.push(drawRotatedWatermark(24, 110, 650, 'BUKAN VISA RESMI IMIGRASI'));

  // Bingkai luar dokumen
  commands.push('0.12 0.23 0.37 RG 1.5 w 32 32 531 778 re S');

  // Header biru navy
  commands.push('0.12 0.23 0.37 rg 32 732 531 78 re f');
  commands.push(drawText('F2', 16, 48, 780, 'PORTAL LAYANAN VISA - DOKUMEN SIMULASI', [1, 1, 1]));
  commands.push(drawText('F1', 10, 48, 760, 'SURAT PERSETUJUAN E-VISA (SIMULASI AKADEMIK)', [0.89, 0.93, 0.98]));
  commands.push(drawText('F2', 10, 48, 744, 'WATERMARK: BUKAN VISA RESMI IMIGRASI', [0.99, 0.9, 0.54]));

  // Banner peringatan atas
  commands.push('1 0.98 0.92 rg 48 684 499 36 re f');
  commands.push('0.85 0.65 0.13 RG 0.8 w 48 684 499 36 re S');
  commands.push(
    drawText(
      'F2',
      9.5,
      58,
      705,
      'PERINGATAN: BUKAN VISA RESMI IMIGRASI. Dokumen simulasi ini tidak berlaku untuk perjalanan.',
      [0.47, 0.21, 0.06]
    )
  );
  commands.push(
    drawText(
      'F1',
      8.5,
      58,
      692,
      'Keaslian simulasi dapat diperiksa pada halaman /verifikasi-evisa menggunakan kode QR di bawah.',
      [0.47, 0.21, 0.06]
    )
  );

  // Kartu ringkasan nomor visa
  commands.push('0.96 0.97 0.99 rg 48 614 499 56 re f');
  commands.push('0.79 0.84 0.89 RG 0.8 w 48 614 499 56 re S');
  commands.push(drawText('F1', 9, 60, 652, 'Nomor e-Visa Simulasi', [0.28, 0.33, 0.41]));
  commands.push(drawText('F2', 14, 60, 632, data.nomorVisa, [0.06, 0.09, 0.16]));
  commands.push(drawText('F1', 9, 320, 652, 'Nomor Permohonan', [0.28, 0.33, 0.41]));
  commands.push(drawText('F2', 12, 320, 632, data.nomorPermohonan, [0.06, 0.09, 0.16]));

  // Tabel rincian pemegang & visa
  const rows: Array<[string, string]> = [
    ['Jenis Visa', `${data.namaJenisVisa} (${data.kodeJenisVisa})`],
    ['Nama Pemegang (Sesuai Paspor)', data.namaSesuaiPaspor],
    ['Nomor Paspor', data.noPaspor],
    ['Kewarganegaraan', data.kewarganegaraan],
    ['Tanggal Lahir', data.tglLahir],
    ['Rencana Tanggal Kedatangan', data.tglKedatangan],
    ['Tanggal Terbit Simulasi', data.tglTerbit],
    ['Masa Berlaku Hingga', data.masaBerlakuHingga],
    ['Status Dokumen', 'DISETUJUI (SIMULASI)']
  ];

  let yPos = 584;
  for (const [label, value] of rows) {
    commands.push(drawText('F1', 9.5, 52, yPos, label, [0.28, 0.33, 0.41]));
    commands.push(drawText('F2', 10, 235, yPos, value, [0.06, 0.09, 0.16]));
    commands.push(`0.88 0.91 0.94 RG 0.5 w 48 ${yPos - 8} m 547 ${yPos - 8} l S`);
    yPos -= 24;
  }

  // Tujuan kunjungan (multi-baris jika panjang)
  commands.push(drawText('F1', 9.5, 52, yPos, 'Tujuan Kunjungan', [0.28, 0.33, 0.41]));
  const tujuanLines = wrapText(data.tujuan, 48).slice(0, 3);
  tujuanLines.forEach((line, idx) => {
    commands.push(drawText('F2', 9.5, 235, yPos - idx * 14, line, [0.06, 0.09, 0.16]));
  });

  // Kotak QR Verifikasi
  const qrBoxY = 136;
  commands.push('0.97 0.98 0.99 rg 48 128 499 154 re f');
  commands.push('0.79 0.84 0.89 RG 0.8 w 48 128 499 154 re S');

  const matrix = generateQrMatrix(data.urlVerifikasi);
  const qrSizePt = 122;
  const modulePt = qrSizePt / matrix.length;
  const qrOriginX = 64;
  const qrOriginY = qrBoxY + 8;

  // Latar putih di bawah QR
  commands.push(`1 1 1 rg ${qrOriginX - 4} ${qrOriginY - 4} ${qrSizePt + 8} ${qrSizePt + 8} re f`);
  commands.push('0.06 0.09 0.16 rg');
  for (let r = 0; r < matrix.length; r += 1) {
    for (let c = 0; c < matrix.length; c += 1) {
      if (matrix[r][c]) {
        const x = (qrOriginX + c * modulePt).toFixed(2);
        const y = (qrOriginY + (matrix.length - 1 - r) * modulePt).toFixed(2);
        const w = (modulePt + 0.05).toFixed(2);
        commands.push(`${x} ${y} ${w} ${w} re f`);
      }
    }
  }

  commands.push(drawText('F2', 11, 206, 250, 'Verifikasi Keaslian Dokumen Simulasi', [0.12, 0.23, 0.37]));
  commands.push(drawText('F1', 9.5, 206, 230, `Kode QR: ${data.kodeQr}`, [0.06, 0.09, 0.16]));
  commands.push(drawText('F1', 9, 206, 212, `Tautan Verifikasi: ${data.urlVerifikasi}`, [0.28, 0.33, 0.41]));
  commands.push(
    drawText(
      'F1',
      8.5,
      206,
      190,
      'Pindai kode QR atau masukkan nomor visa di halaman pemeriksaan keaslian aplikasi.',
      [0.28, 0.33, 0.41]
    )
  );
  commands.push(
    drawText(
      'F2',
      9,
      206,
      166,
      'STATUS WATERMARK: BUKAN VISA RESMI IMIGRASI',
      [0.6, 0.11, 0.11]
    )
  );

  // Footer resmi simulasi
  commands.push(
    drawText(
      'F2',
      9,
      48,
      78,
      'BUKAN VISA RESMI IMIGRASI - DOKUMEN SIMULASI PORTAL LAYANAN VISA',
      [0.47, 0.21, 0.06]
    )
  );
  commands.push(
    drawText(
      'F1',
      8,
      48,
      60,
      'Dokumen ini dihasilkan secara otomatis oleh sistem simulasi dan tidak memiliki kekuatan hukum keimigrasian.',
      [0.28, 0.33, 0.41]
    )
  );

  const streamContent = commands.join('\n');
  const streamLength = Buffer.byteLength(streamContent, 'latin1');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream\nendobj\n`
  ];

  const chunks: string[] = ['%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'];
  const offsets: number[] = [0];
  let currentOffset = Buffer.byteLength(chunks[0], 'latin1');

  for (const obj of objects) {
    offsets.push(currentOffset);
    chunks.push(obj);
    currentOffset += Buffer.byteLength(obj, 'latin1');
  }

  const xrefOffset = currentOffset;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
  for (let i = 1; i <= objects.length; i += 1) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(chunks.join('') + xrefLines.join('') + trailer, 'latin1');
}
