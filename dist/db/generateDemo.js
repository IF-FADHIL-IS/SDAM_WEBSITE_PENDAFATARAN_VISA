"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runGenerator = runGenerator;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const env_1 = require("../config/env");
const PasswordService_1 = require("../services/PasswordService");
const connection_1 = require("./connection");
/**
 * Generator data demo 1.000 Pemohon baru + 1 akun ADMIN.
 *
 * Prinsip keamanan:
 * - Idempoten: setiap pemohon generator punya email deterministik. Jika email
 *   sudah ada, langkahnya dilewati sehingga aman dijalankan ulang / dilanjutkan.
 * - Transaksi per pemohon: proses yang terhenti tidak meninggalkan data setengah jadi.
 * - Data lama tidak disentuh: hanya baris baru dengan penanda khusus yang dibuat.
 * - Password di-hash dengan mekanisme yang sama (bcryptjs via PasswordService).
 */
const TARGET_PEMOHON = 1000;
const MARKER_DOMAIN = 'gen.sdam-visa.local';
const MARKER_EMAIL_SUFFIX = `@${MARKER_DOMAIN}`;
const ADMIN_EMAIL = 'admin@sdam-visa.local';
const ADMIN_NAME = 'Administrator SDAM Visa';
const ADMIN_DEMO_PASSWORD = 'Admin#SDAM2026';
const FIRST_NAMES = [
    'Aisyah', 'Budi', 'Citra', 'Dimas', 'Eka', 'Fajar', 'Gita', 'Hendra',
    'Indah', 'Joko', 'Kartika', 'Lukman', 'Maya', 'Nanda', 'Oki', 'Putri',
    'Rizky', 'Sari', 'Taufik', 'Umi', 'Vina', 'Wahyu', 'Yusuf', 'Zahra',
    'Arif', 'Bella', 'Candra', 'Dewi', 'Eko', 'Fitri', 'Galih', 'Hana',
    'Iwan', 'Jihan', 'Kurnia', 'Lestari', 'Mira', 'Nabil', 'Oscar', 'Prita'
];
const LAST_NAMES = [
    'Pratama', 'Saputra', 'Wijaya', 'Nugroho', 'Kusuma', 'Halim', 'Rahman',
    'Santoso', 'Hidayat', 'Permana', 'Anggraini', 'Syahputra', 'Maulana',
    'Situmorang', 'Hakim', 'Gunawan', 'Purnama', 'Firdaus', 'Susanto', 'Rahayu',
    'Siregar', 'Wibowo', 'Suryadi', 'Ramadhan', 'Hutapea', 'Simbolon', 'Hartono',
    'Pangestu', 'Oktavia', 'Prasetyo', 'Aditya', 'Chandra', 'Wulandari',
    'Setiawan', 'Kurniawan', 'Mandasari', 'Prabowo', 'Tanjung', 'Nasution', 'Safitri'
];
const NATIONALITIES = [
    'Australia', 'Jepang', 'Malaysia', 'Singapura', 'India', 'Inggris',
    'Jerman', 'Prancis', 'Belanda', 'Kanada', 'Korea Selatan', 'Thailand',
    'Amerika Serikat', 'Tiongkok'
];
const PAYMENT_METHODS = ['QRIS Simulasi', 'Virtual Account Simulasi', 'Transfer Bank Simulasi'];
function pad(n, width = 6) {
    return String(n).padStart(width, '0');
}
function buildEmail(n) {
    return `pemohon${pad(n, 4)}${MARKER_EMAIL_SUFFIX}`;
}
function buildPassword(n) {
    return `Gen${pad(n, 4)}Visa#2026`;
}
function buildPassport(n) {
    return `GEN${pad(n)}`;
}
function buildName(n) {
    const first = FIRST_NAMES[(n * 7) % FIRST_NAMES.length];
    const last = LAST_NAMES[(n * 13) % LAST_NAMES.length];
    return `${first} ${last}`;
}
function buildBirthDate(n) {
    const year = 1985 + (n % 20);
    const month = (n % 12) + 1;
    const day = (n % 28) + 1;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
function purposeFor(kodeJenis) {
    switch (kodeJenis) {
        case 'V-BIS':
            return 'Kunjungan bisnis fiktif';
        case 'V-KRJ':
            return 'Kunjungan kerja fiktif';
        case 'V-STD':
            return 'Kunjungan studi fiktif';
        default:
            return 'Kunjungan wisata fiktif';
    }
}
function documentMeta(kodeDokumen, n, appId) {
    const isPhoto = kodeDokumen.includes('FOTO');
    const ext = isPhoto ? 'jpg' : 'pdf';
    const base = `DEMO-${pad(n)}-${kodeDokumen}`;
    return {
        namaFile: `${base}.${ext}`,
        pathFile: `${appId}/${base}.${ext}`,
        mimeType: isPhoto ? 'image/jpeg' : 'application/pdf',
        ukuran: 50000 + (n % 1000) * 100
    };
}
function fingerprintOldData(db) {
    const oldUserFilter = 'email NOT LIKE ? AND email <> ?';
    const params = [`%${MARKER_EMAIL_SUFFIX}`, ADMIN_EMAIL];
    const oldUserIds = `SELECT id_pengguna FROM users WHERE ${oldUserFilter}`;
    const oldAppIds = `SELECT a.id_permohonan FROM applications a JOIN users u ON u.id_pengguna = a.id_pemohon WHERE u.${oldUserFilter}`;
    const snapshot = {
        users: db.prepare(`SELECT * FROM users WHERE ${oldUserFilter} ORDER BY id_pengguna`).all(...params),
        applicants: db.prepare(`SELECT * FROM applicants WHERE id_pengguna IN (${oldUserIds}) ORDER BY id_pengguna`).all(...params),
        applications: db.prepare(`SELECT * FROM applications WHERE id_pemohon IN (${oldUserIds}) ORDER BY id_permohonan`).all(...params),
        payments: db.prepare(`SELECT * FROM payments WHERE id_permohonan IN (${oldAppIds}) ORDER BY id_pembayaran`).all(...params),
        documents: db.prepare(`SELECT * FROM documents WHERE id_permohonan IN (${oldAppIds}) ORDER BY id_berkas`).all(...params),
        verifications: db.prepare(`SELECT * FROM verifications WHERE id_permohonan IN (${oldAppIds}) ORDER BY id_verifikasi`).all(...params),
        visas: db.prepare(`SELECT * FROM visas WHERE id_permohonan IN (${oldAppIds}) ORDER BY id_visa`).all(...params),
        notifications: db.prepare('SELECT * FROM notifications ORDER BY id_notifikasi').all(),
        officers: db.prepare('SELECT * FROM officers ORDER BY id_pengguna').all(),
        visa_types: db.prepare('SELECT * FROM visa_types ORDER BY id_jenis').all(),
        visa_requirements: db.prepare('SELECT * FROM visa_requirements ORDER BY id_syarat').all()
    };
    return JSON.stringify(snapshot);
}
function writeCredentialsCsv(includeAdmin) {
    const credentialsDir = node_path_1.default.join(node_path_1.default.resolve(__dirname, '..', '..'), 'storage', 'credentials');
    node_fs_1.default.mkdirSync(credentialsDir, { recursive: true });
    const csvPath = node_path_1.default.join(credentialsDir, 'credentials_generator.csv');
    const lines = ['email,password,role,nama'];
    for (let n = 1; n <= TARGET_PEMOHON; n += 1) {
        lines.push(`${buildEmail(n)},${buildPassword(n)},PEMOHON,${buildName(n)}`);
    }
    if (includeAdmin) {
        lines.push(`${ADMIN_EMAIL},${ADMIN_DEMO_PASSWORD},ADMIN,${ADMIN_NAME}`);
    }
    lines.push('');
    node_fs_1.default.writeFileSync(csvPath, '\uFEFF' + lines.join('\r\n'), 'utf8');
    return csvPath;
}
async function runGenerator() {
    const dbPath = env_1.envConfig.dbPath;
    if (!node_fs_1.default.existsSync(dbPath)) {
        throw new Error(`Database tidak ditemukan: ${dbPath}`);
    }
    const db = (0, connection_1.createConnection)(dbPath);
    // Terapkan DDL idempoten + pastikan role ADMIN didukung (migrasi non-destruktif).
    (0, connection_1.applySchema)(db);
    db.exec('PRAGMA foreign_keys = ON;');
    try {
        const before = fingerprintOldData(db);
        const visaTypes = db
            .prepare('SELECT id_jenis, kode_jenis, biaya, masa_berlaku FROM visa_types ORDER BY id_jenis')
            .all();
        if (visaTypes.length === 0) {
            throw new Error('Tabel visa_types kosong. Hentikan generator.');
        }
        const requirements = db
            .prepare('SELECT id_syarat, id_jenis, kode_dokumen FROM visa_requirements ORDER BY id_jenis, urutan')
            .all();
        const reqByJenis = new Map();
        for (const req of requirements) {
            const list = reqByJenis.get(req.id_jenis) ?? [];
            list.push(req);
            reqByJenis.set(req.id_jenis, list);
        }
        const officers = db
            .prepare('SELECT id_pengguna FROM officers ORDER BY id_pengguna')
            .all();
        if (officers.length === 0) {
            throw new Error('Tidak ada Petugas untuk verifikasi. Hentikan generator.');
        }
        const password = new PasswordService_1.PasswordService();
        const findUser = db.prepare('SELECT id_pengguna, peran FROM users WHERE email = ?');
        const insertUser = db.prepare(`INSERT INTO users (nama, email, kata_sandi, peran, gagal_login, terkunci_sampai, created_at)
       VALUES (?, ?, ?, ?, 0, NULL, ?)`);
        const insertApplicant = db.prepare(`INSERT INTO applicants
        (id_pengguna, kewarganegaraan, no_paspor, tgl_lahir, status_aktif, token_aktivasi, token_kadaluarsa)
       VALUES (?, ?, ?, ?, 1, NULL, NULL)`);
        const insertApplication = db.prepare(`INSERT INTO applications (
        nomor_permohonan, id_pemohon, id_jenis, nama_sesuai_paspor, no_paspor, tgl_lahir,
        tgl_berlaku_paspor, tgl_kedatangan, tujuan, alamat_tinggal, status, tgl_pengajuan, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Disetujui', ?, ?)`);
        const insertPayment = db.prepare(`INSERT INTO payments (nomor_bukti, id_permohonan, jumlah, metode, tgl_bayar, status_bayar)
       VALUES (?, ?, ?, ?, ?, 'Lunas Simulasi')`);
        const insertDocument = db.prepare(`INSERT INTO documents (
        id_permohonan, id_syarat, jenis_berkas, nama_file, path_file, mime_type, ukuran, status_berkas, uploaded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Sesuai', ?)`);
        const insertVerification = db.prepare(`INSERT INTO verifications (id_permohonan, id_petugas, tgl_verifikasi, hasil, catatan)
       VALUES (?, ?, ?, 'Disetujui', NULL)`);
        const insertVisa = db.prepare(`INSERT INTO visas (nomor_visa, id_permohonan, id_jenis, tgl_terbit, masa_berlaku, kode_qr, jumlah_unduh)
       VALUES (?, ?, ?, ?, ?, ?, 0)`);
        const now = new Date();
        const nowIso = now.toISOString();
        const passportExpiry = new Date(now.getTime() + 5 * 365 * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10);
        const arrival = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
            .toISOString()
            .slice(0, 10);
        const year = nowIso.slice(0, 4);
        let created = 0;
        let skipped = 0;
        for (let n = 1; n <= TARGET_PEMOHON; n += 1) {
            const email = buildEmail(n);
            if (findUser.get(email)) {
                skipped += 1;
                continue;
            }
            const nama = buildName(n);
            const passport = buildPassport(n);
            const birthDate = buildBirthDate(n);
            const nationality = NATIONALITIES[(n - 1) % NATIONALITIES.length];
            const vt = visaTypes[(n - 1) % visaTypes.length];
            const plainPassword = buildPassword(n);
            const passwordHash = await password.hash(plainPassword);
            const officerId = officers[(n - 1) % officers.length].id_pengguna;
            const metode = PAYMENT_METHODS[(n - 1) % PAYMENT_METHODS.length];
            const nomorPermohonan = `VISA-GEN-${pad(n)}`;
            const nomorBukti = `PAY-GEN-${pad(n)}`;
            const nomorVisa = `EVISA-${year}-GEN${pad(n)}`;
            const kodeQr = `QR-GEN-${pad(n)}`;
            const masaBerlaku = new Date(now.getTime() + vt.masa_berlaku * 24 * 60 * 60 * 1000).toISOString();
            const alamat = `Jl. Contoh Fiktif No. ${(n % 200) + 1}, Jakarta`;
            db.exec('BEGIN IMMEDIATE;');
            try {
                const userResult = insertUser.run(nama, email, passwordHash, 'PEMOHON', nowIso);
                const userId = Number(userResult.lastInsertRowid);
                insertApplicant.run(userId, nationality, passport, birthDate);
                const appResult = insertApplication.run(nomorPermohonan, userId, vt.id_jenis, nama, passport, birthDate, passportExpiry, arrival, purposeFor(vt.kode_jenis), alamat, nowIso, nowIso);
                const appId = Number(appResult.lastInsertRowid);
                insertPayment.run(nomorBukti, appId, vt.biaya, metode, nowIso);
                for (const req of reqByJenis.get(vt.id_jenis) ?? []) {
                    const meta = documentMeta(req.kode_dokumen, n, appId);
                    insertDocument.run(appId, req.id_syarat, req.kode_dokumen, meta.namaFile, meta.pathFile, meta.mimeType, meta.ukuran, nowIso);
                }
                insertVerification.run(appId, officerId, nowIso);
                insertVisa.run(nomorVisa, appId, vt.id_jenis, nowIso, masaBerlaku, kodeQr);
                db.exec('COMMIT;');
                created += 1;
            }
            catch (error) {
                db.exec('ROLLBACK;');
                throw error;
            }
        }
        // Akun ADMIN: dibuat hanya jika belum ada akun ADMIN sama sekali.
        let adminCreated = false;
        const existingAdmin = db
            .prepare('SELECT id_pengguna, peran FROM users WHERE email = ?')
            .get(ADMIN_EMAIL);
        const adminCount = db.prepare("SELECT COUNT(*) AS c FROM users WHERE peran = 'ADMIN'").get().c;
        if (existingAdmin) {
            if (existingAdmin.peran !== 'ADMIN') {
                throw new Error('Email admin sudah dipakai oleh peran lain. Hentikan generator.');
            }
        }
        else if (adminCount === 0) {
            const adminHash = await password.hash(ADMIN_DEMO_PASSWORD);
            db.exec('BEGIN IMMEDIATE;');
            try {
                insertUser.run(ADMIN_NAME, ADMIN_EMAIL, adminHash, 'ADMIN', nowIso);
                db.exec('COMMIT;');
                adminCreated = true;
            }
            catch (error) {
                db.exec('ROLLBACK;');
                throw error;
            }
        }
        const after = fingerprintOldData(db);
        if (before !== after) {
            throw new Error('Deteksi perubahan pada data lama! Generator dihentikan.');
        }
        const totalApplicants = db.prepare('SELECT COUNT(*) AS c FROM applicants').get().c;
        const generatedApplicants = db
            .prepare('SELECT COUNT(*) AS c FROM users WHERE peran = ? AND email LIKE ?')
            .get('PEMOHON', `%${MARKER_EMAIL_SUFFIX}`).c;
        if (generatedApplicants !== TARGET_PEMOHON) {
            throw new Error(`Jumlah Pemohon generator tidak tepat. Diharapkan ${TARGET_PEMOHON}, ditemukan ${generatedApplicants}.`);
        }
        if (totalApplicants !== 1004) {
            throw new Error(`Total applicants tidak tepat 1.004 (ditemukan ${totalApplicants}).`);
        }
        const csvPath = writeCredentialsCsv(existingAdmin !== undefined || adminCreated);
        return { created, skipped, adminCreated, totalApplicants, generatedApplicants, csvPath };
    }
    finally {
        db.close();
    }
}
if (require.main === module) {
    runGenerator()
        .then((summary) => {
        // Jangan pernah mencetak password / isi CSV ke log.
        console.log('[generate-demo] Selesai:', JSON.stringify({
            created: summary.created,
            skipped: summary.skipped,
            adminCreated: summary.adminCreated,
            totalApplicants: summary.totalApplicants,
            generatedApplicants: summary.generatedApplicants,
            csvPath: summary.csvPath
        }));
    })
        .catch((error) => {
        console.error('[generate-demo] GAGAL:', error instanceof Error ? error.message : error);
        process.exitCode = 1;
    });
}
