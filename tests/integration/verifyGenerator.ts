import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from '../../src/app';
import { createConnection } from '../../src/db/connection';
import { envConfig } from '../../src/config/env';
import { TestHttpClient } from '../helpers/httpClient';

const MARKER_LIKE = '%@gen.sdam-visa.local';
const GEN_AUTHORS =
  "SELECT a.id_permohonan FROM applications a JOIN users u ON u.id_pengguna = a.id_pemohon WHERE u.email LIKE ?";

function pass(label: string): void {
  console.log('PASS  ' + label);
}

function count(db: ReturnType<typeof createConnection>, sql: string, ...params: Array<string | number>): number {
  const row = db.prepare(sql).get(...params) as unknown as { c: number };
  return row.c;
}

function readCsv(): Array<{ email: string; password: string; role: string; nama: string }> {
  const csvPath = path.join(process.cwd(), 'storage', 'credentials', 'credentials_generator.csv');
  const raw = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.length > 0);
  assert.equal(lines[0], 'email,password,role,nama', 'Header CSV tidak sesuai');
  return lines.slice(1).map((line) => {
    const [email, password, role, ...rest] = line.split(',');
    return { email, password, role, nama: rest.join(',') };
  });
}

async function main(): Promise<void> {
  const db = createConnection(envConfig.dbPath);

  try {
    // --- Jumlah total ---
    assert.equal(count(db, 'SELECT COUNT(*) c FROM applicants'), 1004, 'Total applicants harus 1004');
    pass('Total applicants = 1004');

    assert.equal(count(db, "SELECT COUNT(*) c FROM users WHERE peran='PEMOHON'"), 1004);
    assert.equal(count(db, "SELECT COUNT(*) c FROM users WHERE peran='PETUGAS'"), 2);
    assert.equal(count(db, "SELECT COUNT(*) c FROM users WHERE peran='ADMIN'"), 1);
    assert.equal(count(db, 'SELECT COUNT(*) c FROM users'), 1007);
    pass('Users: 1004 PEMOHON + 2 PETUGAS + 1 ADMIN = 1007');

    const genUsers = count(db, "SELECT COUNT(*) c FROM users WHERE peran='PEMOHON' AND email LIKE ?", MARKER_LIKE);
    assert.equal(genUsers, 1000, 'Pemohon generator harus 1000');
    pass('Pemohon generator (email @gen.sdam-visa.local) = 1000');

    const admin = db
      .prepare("SELECT id_pengguna, email, peran FROM users WHERE peran='ADMIN'")
      .get() as unknown as { id_pengguna: number; email: string; peran: string };
    assert.equal(admin.email, 'admin@sdam-visa.local');
    pass('Akun ADMIN tersedia: ' + admin.email);

    const usersSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get() as unknown as { sql: string }).sql;
    assert.match(usersSql, /'ADMIN'/, 'Skema users belum mendukung ADMIN');
    pass('CHECK peran users mendukung ADMIN');

    // --- Data lama tetap utuh ---
    const oldEmails: Record<number, string> = {
      1: 'petugas1@sdam-visa.local',
      2: 'petugas2@sdam-visa.local',
      3: 'elmyputra@gmail.com',
      4: 'jhonatan@gmail.com',
      5: 'alfa@gmail.com',
      6: 'nana@gmail.com'
    };
    for (const [id, email] of Object.entries(oldEmails)) {
      const row = db.prepare('SELECT email FROM users WHERE id_pengguna = ?').get(Number(id)) as unknown as { email: string } | undefined;
      assert.ok(row, 'User lama id ' + id + ' hilang');
      assert.equal(row!.email, email);
    }
    pass('6 akun lama (2 Petugas + Elmy/Jhon/Alfarabi/Nana) tetap utuh');

    const oldApps = db
      .prepare('SELECT id_permohonan, status, id_pemohon FROM applications WHERE id_permohonan IN (1,2,3) ORDER BY id_permohonan')
      .all() as unknown as Array<{ id_permohonan: number; status: string; id_pemohon: number }>;
    assert.equal(oldApps.length, 3);
    assert.equal(oldApps[0].status, 'Disetujui');
    assert.equal(oldApps[1].status, 'Disetujui');
    assert.equal(oldApps[2].status, 'Menunggu Verifikasi');
    pass('3 permohonan lama utuh (App #3 Nana tetap Menunggu Verifikasi)');

    assert.equal(count(db, 'SELECT COUNT(*) c FROM documents WHERE id_permohonan IN (1,2,3)'), 11);
    assert.equal(count(db, 'SELECT COUNT(*) c FROM verifications WHERE id_permohonan IN (1,2,3)'), 2);
    assert.equal(count(db, 'SELECT COUNT(*) c FROM visas WHERE id_permohonan IN (1,2,3)'), 2);
    assert.equal(count(db, 'SELECT COUNT(*) c FROM payments WHERE id_permohonan IN (1,2,3)'), 3);
    pass('Dokumen/verifikasi/e-Visa/pembayaran lama utuh (11/2/2/3)');

    assert.equal(count(db, 'SELECT COUNT(*) c FROM officers'), 2);
    assert.equal(count(db, 'SELECT COUNT(*) c FROM visa_types'), 4);
    assert.equal(count(db, 'SELECT COUNT(*) c FROM visa_requirements'), 15);
    pass('Petugas (2), jenis visa (4), persyaratan (15) tetap utuh');

    // --- Kelengkapan 1000 pemohon generator ---
    assert.equal(count(db, "SELECT COUNT(*) c FROM applicants ap JOIN users u ON u.id_pengguna=ap.id_pengguna WHERE u.email LIKE ? AND ap.status_aktif=1", MARKER_LIKE), 1000);
    pass('Semua 1000 pemohon generator aktif');

    assert.equal(count(db, 'SELECT COUNT(*) c FROM applications WHERE id_permohonan IN (' + GEN_AUTHORS + ')', MARKER_LIKE), 1000);
    assert.equal(count(db, "SELECT COUNT(*) c FROM applications WHERE status <> 'Disetujui' AND id_permohonan IN (" + GEN_AUTHORS + ')', MARKER_LIKE), 0);
    assert.equal(count(db, "SELECT COUNT(*) c FROM applications WHERE status = 'Menunggu Verifikasi' AND id_permohonan IN (" + GEN_AUTHORS + ')', MARKER_LIKE), 0);
    pass('Semua 1000 permohonan generator berstatus Disetujui');

    const payStats = db.prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN p.status_bayar='Lunas Simulasi' AND ABS(p.jumlah - vt.biaya) < 0.001 THEN 1 ELSE 0 END) AS ok
       FROM payments p
       JOIN applications a ON a.id_permohonan = p.id_permohonan
       JOIN visa_types vt ON vt.id_jenis = a.id_jenis
       WHERE a.id_permohonan IN (${GEN_AUTHORS})`
    ).get(MARKER_LIKE) as unknown as { total: number; ok: number };
    assert.equal(payStats.total, 1000);
    assert.equal(payStats.ok, 1000);
    assert.equal(count(db, `SELECT COUNT(*) c FROM (SELECT id_permohonan FROM payments WHERE id_permohonan IN (${GEN_AUTHORS}) GROUP BY id_permohonan HAVING COUNT(*) <> 1)`, MARKER_LIKE), 0);
    pass('Setiap permohonan generator punya 1 pembayaran Lunas sesuai tarif');

    assert.equal(count(db, `SELECT COUNT(*) c FROM documents WHERE id_permohonan IN (${GEN_AUTHORS})`, MARKER_LIKE), 3750);
    assert.equal(count(db, `SELECT COUNT(*) c FROM documents WHERE status_berkas='Sesuai' AND id_permohonan IN (${GEN_AUTHORS})`, MARKER_LIKE), 3750);
    const docMismatch = count(
      db,
      `SELECT COUNT(*) c FROM (
         SELECT a.id_permohonan
         FROM applications a
         JOIN (SELECT id_jenis, COUNT(*) n FROM visa_requirements GROUP BY id_jenis) rq ON rq.id_jenis = a.id_jenis
         WHERE a.id_permohonan IN (${GEN_AUTHORS})
           AND (SELECT COUNT(*) FROM documents d WHERE d.id_permohonan = a.id_permohonan AND d.status_berkas='Sesuai') <> rq.n
       )`,
      MARKER_LIKE
    );
    assert.equal(docMismatch, 0);
    pass('Dokumen tiap permohonan lengkap sesuai persyaratan & berstatus Sesuai');

    assert.equal(count(db, `SELECT COUNT(*) c FROM (SELECT a.id_permohonan FROM applications a WHERE a.id_permohonan IN (${GEN_AUTHORS}) AND (SELECT COUNT(*) FROM verifications v WHERE v.id_permohonan=a.id_permohonan AND v.hasil='Disetujui') <> 1)`, MARKER_LIKE), 0);
    assert.equal(count(db, `SELECT COUNT(*) c FROM verifications WHERE hasil='Disetujui' AND id_permohonan IN (${GEN_AUTHORS})`, MARKER_LIKE), 1000);
    pass('Setiap permohonan generator punya 1 verifikasi Disetujui');

    assert.equal(count(db, `SELECT COUNT(*) c FROM (SELECT a.id_permohonan FROM applications a WHERE a.id_permohonan IN (${GEN_AUTHORS}) AND (SELECT COUNT(*) FROM visas v WHERE v.id_permohonan=a.id_permohonan AND v.id_jenis=a.id_jenis) <> 1)`, MARKER_LIKE), 0);
    assert.equal(count(db, `SELECT COUNT(*) c FROM visas WHERE id_permohonan IN (${GEN_AUTHORS})`, MARKER_LIKE), 1000);
    pass('Setiap permohonan generator punya 1 e-Visa terhubung');

    // --- Unik & integritas ---
    const uniques: Array<[string, string]> = [
      ['email users', 'SELECT COUNT(*) c FROM (SELECT email FROM users GROUP BY email HAVING COUNT(*)>1)'],
      ['no_paspor applicants', 'SELECT COUNT(*) c FROM (SELECT no_paspor FROM applicants GROUP BY no_paspor HAVING COUNT(*)>1)'],
      ['nomor_permohonan', 'SELECT COUNT(*) c FROM (SELECT nomor_permohonan FROM applications GROUP BY nomor_permohonan HAVING COUNT(*)>1)'],
      ['nomor_bukti', 'SELECT COUNT(*) c FROM (SELECT nomor_bukti FROM payments GROUP BY nomor_bukti HAVING COUNT(*)>1)'],
      ['nomor_visa', 'SELECT COUNT(*) c FROM (SELECT nomor_visa FROM visas GROUP BY nomor_visa HAVING COUNT(*)>1)'],
      ['kode_qr', 'SELECT COUNT(*) c FROM (SELECT kode_qr FROM visas GROUP BY kode_qr HAVING COUNT(*)>1)']
    ];
    for (const [label, sql] of uniques) {
      assert.equal(count(db, sql), 0, 'Duplikasi pada ' + label);
    }
    pass('Tidak ada duplikasi email/paspor/nomor permohonan/bukti/visa/QR');

    const fkViolations = db.prepare('PRAGMA foreign_key_check').all();
    assert.equal(fkViolations.length, 0, 'Foreign key rusak');
    pass('PRAGMA foreign_key_check bersih (0 pelanggaran)');

    // --- CSV kredensial ---
    const rows = readCsv();
    assert.equal(rows.length, 1001, 'CSV harus berisi 1000 pemohon + 1 admin');
    assert.equal(rows.filter((r) => r.role === 'PEMOHON').length, 1000);
    assert.equal(rows.filter((r) => r.role === 'ADMIN').length, 1);
    const adminRow = rows.find((r) => r.role === 'ADMIN')!;
    const pemohonRow = rows.find((r) => r.role === 'PEMOHON')!;
    assert.ok(adminRow && pemohonRow);
    assert.ok(!/^\$2[aby]\$/.test(adminRow.password), 'CSV tidak boleh berisi hash');
    pass('CSV kredensial valid (1000 pemohon + 1 admin, password plaintext demo)');

    // --- Uji HTTP: login Admin + dashboard/detail/laporan ---
    const sample = db
      .prepare(
        `SELECT u.id_pengguna AS userId, a.id_permohonan AS appId
         FROM users u
         JOIN applications a ON a.id_pemohon = u.id_pengguna
         WHERE u.email LIKE ?
         ORDER BY u.id_pengguna LIMIT 1`
      )
      .get(MARKER_LIKE) as unknown as { userId: number; appId: number };
    assert.ok(sample);

    const client = new TestHttpClient(createApp(db));
    await client.start();
    try {
      const adminLogin = await client.postForm('/login', {
        email: adminRow.email,
        kata_sandi: adminRow.password
      });
      assert.equal(adminLogin.status, 302);
      assert.equal(adminLogin.headers.get('location'), '/admin');
      pass('Login ADMIN berhasil -> redirect /admin');

      const dash = await client.get('/admin');
      assert.equal(dash.status, 200);
      assert.match(dash.body, /1004/);
      pass('Dashboard Admin tampil (total pemohon 1004)');

      const list = await client.get('/admin/pemohon?pageSize=1000');
      assert.equal(list.status, 200);
      const listPage2 = await client.get('/admin/pemohon?pageSize=1000&page=2');
      assert.equal(listPage2.status, 200);
      pass('Daftar pemohon + paginasi 1000/halaman berfungsi');

      const detail = await client.get('/admin/pemohon/' + sample.userId);
      assert.equal(detail.status, 200);
      assert.match(detail.body, /Data Generator/);
      pass('Detail Pemohon generator terbuka dan bertanda "Data Generator"');

      const apps = await client.get('/admin/pengajuan');
      assert.equal(apps.status, 200);
      const appDetail = await client.get('/admin/pengajuan/' + sample.appId);
      assert.equal(appDetail.status, 200);
      pass('Daftar & detail pengajuan Admin berfungsi');

      const report = await client.get('/admin/laporan');
      assert.equal(report.status, 200);
      const reportCsv = await client.get('/admin/laporan/csv');
      assert.equal(reportCsv.status, 200);
      assert.match(reportCsv.headers.get('content-type') ?? '', /text\/csv/);
      pass('Laporan Admin + ekspor CSV berfungsi');

      client.clearCookies();
      const pemohonLogin = await client.postForm('/login', {
        email: pemohonRow.email,
        kata_sandi: pemohonRow.password
      });
      assert.equal(pemohonLogin.status, 302);
      assert.equal(pemohonLogin.headers.get('location'), '/pemohon');
      const pemohonHome = await client.get('/pemohon');
      assert.equal(pemohonHome.status, 200);
      pass('Login salah satu Pemohon generator berhasil -> /pemohon');
    } finally {
      await client.stop();
    }

    console.log('\nSEMUA PEMERIKSAAN LULUS');
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error('VERIFIKASI GAGAL:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
