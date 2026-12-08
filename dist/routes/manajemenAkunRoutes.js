"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buatManajemenAkunRoutes = buatManajemenAkunRoutes;
const express_1 = require("express");
const authMiddleware_1 = require("../middlewares/authMiddleware");
function parsePositiveId(raw) {
    if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
        return null;
    }
    const num = Number(raw);
    return Number.isSafeInteger(num) && num > 0 ? num : null;
}
function teks(raw) {
    return typeof raw === 'string' ? raw.trim() : '';
}
function ambilData(req, peranDefault = 'PEMOHON') {
    return {
        nama: teks(req.body.nama),
        email: teks(req.body.email),
        peran: teks(req.body.peran) || peranDefault,
        kata_sandi: teks(req.body.kata_sandi),
        kewarganegaraan: teks(req.body.kewarganegaraan),
        no_paspor: teks(req.body.no_paspor),
        tgl_lahir: teks(req.body.tgl_lahir),
        nip: teks(req.body.nip),
        jabatan: teks(req.body.jabatan)
    };
}
function dataDariDetail(detail) {
    return {
        nama: detail.nama,
        email: detail.email,
        peran: detail.peran,
        kata_sandi: '',
        kewarganegaraan: detail.kewarganegaraan ?? '',
        no_paspor: detail.noPaspor ?? '',
        tgl_lahir: detail.tglLahir ?? '',
        nip: detail.nip ?? '',
        jabatan: detail.jabatan ?? ''
    };
}
function flashRedirect(req, res, targetUrl, pesan, sukses) {
    req.session.flash = { pesan, sukses };
    req.session.save(() => {
        res.redirect(targetUrl);
    });
}
function renderNotFound(res) {
    res.status(404).render('errors/404', {
        judul: 'Akun tidak ditemukan',
        pesan: 'Akun yang Anda cari tidak tersedia.'
    });
}
function renderForbidden(res) {
    res.status(403).render('errors/403', {
        judul: 'Akses ditolak',
        pesan: 'Anda tidak berwenang mengelola akun ini.'
    });
}
function buatManajemenAkunRoutes(kontrol) {
    const router = (0, express_1.Router)();
    router.get('/admin/akun', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const q = teks(req.query.q);
        const peran = teks(req.query.peran) || 'SEMUA';
        const statusDiminta = teks(req.query.status);
        const status = statusDiminta === 'AKTIF' || statusDiminta === 'NONAKTIF' ? statusDiminta : 'SEMUA';
        const page = parsePositiveId(req.query.page) ?? 1;
        const pageSize = Number(req.query.pageSize ?? 25);
        const hasil = kontrol.daftarAkun({ q, peran, status, page, pageSize });
        res.render('admin/akun-list', {
            judul: 'Manajemen Akun',
            hasil,
            filter: { q, peran, status, pageSize: hasil.pageSize }
        });
    });
    router.get('/admin/akun/terhapus', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const q = teks(req.query.q);
        const peran = teks(req.query.peran) || 'SEMUA';
        const page = parsePositiveId(req.query.page) ?? 1;
        const pageSize = Number(req.query.pageSize ?? 25);
        const hasil = kontrol.daftarAkun({ q, peran, status: 'DIHAPUS', page, pageSize });
        res.render('admin/akun-terhapus', {
            judul: 'Akun Terhapus',
            hasil,
            filter: { q, peran, pageSize: hasil.pageSize }
        });
    });
    router.get('/admin/akun/baru', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const peran = teks(req.query.peran) || 'PEMOHON';
        res.render('admin/akun-form', {
            judul: 'Tambah Akun',
            mode: 'baru',
            basePath: '/admin/akun',
            data: { peran },
            detail: null,
            formError: null
        });
    });
    router.post('/admin/akun', (0, authMiddleware_1.wajibRole)('ADMIN'), async (req, res) => {
        const data = ambilData(req);
        const hasil = await kontrol.buatAkun(data);
        if (!hasil.sukses) {
            res.status(400).render('admin/akun-form', {
                judul: 'Tambah Akun',
                mode: 'baru',
                basePath: '/admin/akun',
                data,
                detail: null,
                formError: hasil.pesan
            });
            return;
        }
        flashRedirect(req, res, `/admin/akun/${hasil.idPengguna}`, hasil.pesan, true);
    });
    router.get('/admin/akun/:id', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const detail = kontrol.ambilDetail(id);
        if (!detail) {
            renderNotFound(res);
            return;
        }
        res.render('admin/akun-form', {
            judul: `Akun: ${detail.nama}`,
            mode: 'edit',
            basePath: '/admin/akun',
            data: dataDariDetail(detail),
            detail,
            formError: null
        });
    });
    router.post('/admin/akun/:id', (0, authMiddleware_1.wajibRole)('ADMIN'), async (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const hasil = await kontrol.ubahAkun(id, ambilData(req));
        if (hasil.sukses && req.session.userId === id) {
            const detail = kontrol.ambilDetail(id);
            if (detail) {
                req.session.userName = detail.nama;
                req.session.userEmail = detail.email;
            }
        }
        flashRedirect(req, res, `/admin/akun/${id}`, hasil.pesan, hasil.sukses);
    });
    router.post('/admin/akun/:id/status', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const aktif = req.body.aktif === '1' || req.body.aktif === 'true';
        const hasil = kontrol.ubahStatus(id, aktif);
        flashRedirect(req, res, `/admin/akun/${id}`, hasil.pesan, hasil.sukses);
    });
    router.post('/admin/akun/:id/reset-password', (0, authMiddleware_1.wajibRole)('ADMIN'), async (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const baru = teks(req.body.kata_sandi_baru);
        const konfirmasi = teks(req.body.konfirmasi_kata_sandi);
        if (baru !== konfirmasi) {
            flashRedirect(req, res, `/admin/akun/${id}`, 'Konfirmasi kata sandi tidak sama.', false);
            return;
        }
        const hasil = await kontrol.resetKataSandi(id, baru);
        flashRedirect(req, res, `/admin/akun/${id}`, hasil.pesan, hasil.sukses);
    });
    router.post('/admin/akun/:id/hapus', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const hasil = kontrol.hapusAkun(id);
        if (hasil.sukses) {
            flashRedirect(req, res, '/admin/akun', hasil.pesan, true);
            return;
        }
        flashRedirect(req, res, `/admin/akun/${id}`, hasil.pesan, false);
    });
    router.post('/admin/akun/:id/pulihkan', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const hasil = kontrol.pulihkanAkun(id);
        if (hasil.sukses) {
            flashRedirect(req, res, '/admin/akun/terhapus', hasil.pesan, true);
            return;
        }
        flashRedirect(req, res, `/admin/akun/${id}`, hasil.pesan, false);
    });
    router.post('/admin/akun/:id/hapus-permanen', (0, authMiddleware_1.wajibRole)('ADMIN'), (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const hasil = kontrol.hapusPermanen(id);
        if (hasil.sukses) {
            flashRedirect(req, res, '/admin/akun/terhapus', hasil.pesan, true);
            return;
        }
        flashRedirect(req, res, `/admin/akun/${id}`, hasil.pesan, false);
    });
    const opsiOperator = { batasPeran: 'PEMOHON' };
    router.get('/petugas/pemohon', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const q = teks(req.query.q);
        const statusDiminta = teks(req.query.status);
        const status = statusDiminta === 'AKTIF' || statusDiminta === 'NONAKTIF' ? statusDiminta : 'SEMUA';
        const page = parsePositiveId(req.query.page) ?? 1;
        const pageSize = Number(req.query.pageSize ?? 25);
        const hasil = kontrol.daftarAkun({
            q,
            status,
            page,
            pageSize,
            batasPeran: 'PEMOHON'
        });
        res.render('petugas/pemohon-list', {
            judul: 'Data Pemohon',
            hasil,
            filter: { q, status, pageSize: hasil.pageSize }
        });
    });
    router.get('/petugas/pemohon/terhapus', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const q = teks(req.query.q);
        const page = parsePositiveId(req.query.page) ?? 1;
        const pageSize = Number(req.query.pageSize ?? 25);
        const hasil = kontrol.daftarAkun({
            q,
            status: 'DIHAPUS',
            page,
            pageSize,
            batasPeran: 'PEMOHON'
        });
        res.render('petugas/pemohon-terhapus', {
            judul: 'Akun Pemohon Terhapus',
            hasil,
            filter: { q, pageSize: hasil.pageSize }
        });
    });
    router.get('/petugas/pemohon/baru', (0, authMiddleware_1.wajibRole)('PETUGAS'), (_req, res) => {
        res.render('petugas/pemohon-form', {
            judul: 'Tambah Pemohon',
            mode: 'baru',
            basePath: '/petugas/pemohon',
            data: { peran: 'PEMOHON' },
            detail: null,
            formError: null
        });
    });
    router.post('/petugas/pemohon', (0, authMiddleware_1.wajibRole)('PETUGAS'), async (req, res) => {
        const data = { ...ambilData(req), peran: 'PEMOHON' };
        const hasil = await kontrol.buatAkun(data, opsiOperator);
        if (!hasil.sukses) {
            res.status(400).render('petugas/pemohon-form', {
                judul: 'Tambah Pemohon',
                mode: 'baru',
                basePath: '/petugas/pemohon',
                data,
                detail: null,
                formError: hasil.pesan
            });
            return;
        }
        flashRedirect(req, res, `/petugas/pemohon/${hasil.idPengguna}`, hasil.pesan, true);
    });
    router.get('/petugas/pemohon/:id', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const detail = kontrol.ambilDetail(id, 'PEMOHON');
        if (!detail) {
            if (kontrol.ambilDetail(id)) {
                renderForbidden(res);
            }
            else {
                renderNotFound(res);
            }
            return;
        }
        res.render('petugas/pemohon-form', {
            judul: `Pemohon: ${detail.nama}`,
            mode: 'edit',
            basePath: '/petugas/pemohon',
            data: dataDariDetail(detail),
            detail,
            formError: null
        });
    });
    router.post('/petugas/pemohon/:id', (0, authMiddleware_1.wajibRole)('PETUGAS'), async (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const hasil = await kontrol.ubahAkun(id, ambilData(req), opsiOperator);
        flashRedirect(req, res, `/petugas/pemohon/${id}`, hasil.pesan, hasil.sukses);
    });
    router.post('/petugas/pemohon/:id/status', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const aktif = req.body.aktif === '1' || req.body.aktif === 'true';
        const hasil = kontrol.ubahStatus(id, aktif, opsiOperator);
        flashRedirect(req, res, `/petugas/pemohon/${id}`, hasil.pesan, hasil.sukses);
    });
    router.post('/petugas/pemohon/:id/reset-password', (0, authMiddleware_1.wajibRole)('PETUGAS'), async (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const baru = teks(req.body.kata_sandi_baru);
        const konfirmasi = teks(req.body.konfirmasi_kata_sandi);
        if (baru !== konfirmasi) {
            flashRedirect(req, res, `/petugas/pemohon/${id}`, 'Konfirmasi kata sandi tidak sama.', false);
            return;
        }
        const hasil = await kontrol.resetKataSandi(id, baru, opsiOperator);
        flashRedirect(req, res, `/petugas/pemohon/${id}`, hasil.pesan, hasil.sukses);
    });
    router.post('/petugas/pemohon/:id/hapus', (0, authMiddleware_1.wajibRole)('PETUGAS'), (req, res) => {
        const id = parsePositiveId(req.params.id);
        if (!id) {
            renderNotFound(res);
            return;
        }
        const hasil = kontrol.hapusAkun(id, opsiOperator);
        if (hasil.sukses) {
            flashRedirect(req, res, '/petugas/pemohon', hasil.pesan, true);
            return;
        }
        flashRedirect(req, res, `/petugas/pemohon/${id}`, hasil.pesan, false);
    });
    router.get('/pemohon/profil', (0, authMiddleware_1.wajibRole)('PEMOHON'), (req, res) => {
        const id = req.session.userId;
        const detail = kontrol.ambilDetail(id, 'PEMOHON');
        if (!detail) {
            renderNotFound(res);
            return;
        }
        res.render('pemohon/profil', {
            judul: 'Profil Saya',
            detail,
            data: dataDariDetail(detail),
            formError: null
        });
    });
    router.post('/pemohon/profil', (0, authMiddleware_1.wajibRole)('PEMOHON'), (req, res) => {
        const id = req.session.userId;
        const data = ambilData(req, 'PEMOHON');
        const hasil = kontrol.ubahProfilSendiri(id, data);
        if (!hasil.sukses) {
            const detail = kontrol.ambilDetail(id, 'PEMOHON');
            res.status(400).render('pemohon/profil', {
                judul: 'Profil Saya',
                detail,
                data,
                formError: hasil.pesan
            });
            return;
        }
        const detail = kontrol.ambilDetail(id, 'PEMOHON');
        if (detail) {
            req.session.userName = detail.nama;
            req.session.userEmail = detail.email;
        }
        flashRedirect(req, res, '/pemohon/profil', hasil.pesan, true);
    });
    router.post('/pemohon/profil/password', (0, authMiddleware_1.wajibRole)('PEMOHON'), async (req, res) => {
        const id = req.session.userId;
        const baru = teks(req.body.kata_sandi_baru);
        const konfirmasi = teks(req.body.konfirmasi_kata_sandi);
        if (baru !== konfirmasi) {
            flashRedirect(req, res, '/pemohon/profil', 'Konfirmasi kata sandi tidak sama.', false);
            return;
        }
        const hasil = await kontrol.ubahKataSandiSendiri(id, teks(req.body.kata_sandi_saat_ini), baru);
        flashRedirect(req, res, '/pemohon/profil', hasil.pesan, hasil.sukses);
    });
    return router;
}
