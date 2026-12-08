import { Router, Request, Response } from 'express';
import { KontrolEVisa } from '../controllers/KontrolEVisa';
import { KontrolPembayaran } from '../controllers/KontrolPembayaran';
import { KontrolPermohonan } from '../controllers/KontrolPermohonan';
import { KontrolVisa } from '../controllers/KontrolVisa';
import { PenggunaEntity } from '../entities/PenggunaEntity';
import { SupportedLanguage, translate, translateStatus, translateVisaName } from '../i18n/translations';
import { isAjaxRequest, wajibLogin, wajibRole } from '../middlewares/authMiddleware';
import { MAX_MULTIPART_REQUEST_BYTES, readAndParseMultipart } from '../services/MultipartService';

function parsePositiveId(raw: unknown): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    return null;
  }
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function redirectWithFlash(
  req: Request,
  res: Response,
  targetUrl: string,
  pesan: string,
  sukses: boolean
): void {
  req.session.flash = { pesan, sukses };
  req.session.save(() => {
    res.redirect(targetUrl);
  });
}

export function buatPengajuanRoutes(
  kontrolVisa: KontrolVisa,
  kontrolPermohonan: KontrolPermohonan,
  kontrolPembayaran: KontrolPembayaran,
  kontrolEVisa: KontrolEVisa,
  penggunaEntity: PenggunaEntity
): Router {
  const router = Router();

  router.get('/visa', wajibRole('PEMOHON'), (_req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const daftarVisa = kontrolVisa.daftarJenisVisa();
    res.render('pengajuan/katalog', {
      judul: translate(lang, 'title.catalog'),
      daftarVisa
    });
  });

  router.get('/visa/:kode', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const kode = typeof req.params.kode === 'string' ? req.params.kode : '';
    const visa = kontrolVisa.detailJenisVisa(kode);
    if (!visa) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'val.visaTypeInvalid')
      });
      return;
    }

    res.render('pengajuan/visa-detail', {
      judul: translate(lang, 'title.visaDetail', {
        name: translateVisaName(lang, visa.kodeJenis, visa.namaJenis)
      }),
      visa
    });
  });

  router.get('/pengajuan', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const daftarPermohonan = kontrolPermohonan.daftarUntukPemohon(req.session.userId!);
    res.render('pengajuan/riwayat', {
      judul: translate(lang, 'title.history'),
      daftarPermohonan
    });
  });

  router.get('/pengajuan/baru', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const daftarVisa = kontrolVisa.daftarJenisVisa();
    const kodeQuery = typeof req.query.kode === 'string' ? req.query.kode.toUpperCase() : '';
    const pemohon = penggunaEntity.cariPemohonBerdasarkanId(req.session.userId!);
    const user = penggunaEntity.cariBerdasarkanId(req.session.userId!);

    res.render('pengajuan/formulir', {
      judul: translate(lang, 'title.formNew'),
      modeEdit: false,
      actionUrl: '/pengajuan/baru',
      idPermohonan: null,
      namaJenisTerpilih: '',
      daftarVisa,
      pesan: null,
      sukses: false,
      nilaiForm: {
        kode_jenis: kodeQuery,
        nama_sesuai_paspor: user?.nama ?? '',
        no_paspor: pemohon?.no_paspor ?? '',
        tgl_lahir: pemohon?.tgl_lahir ?? '',
        tgl_berlaku_paspor: '',
        tgl_kedatangan: '',
        tujuan: '',
        alamat_tinggal: ''
      }
    });
  });

  router.post('/pengajuan/baru', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const daftarVisa = kontrolVisa.daftarJenisVisa();
    const body = req.body ?? {};
    const nilaiForm = {
      kode_jenis: typeof body.kode_jenis === 'string' ? body.kode_jenis : '',
      nama_sesuai_paspor:
        typeof body.nama_sesuai_paspor === 'string' ? body.nama_sesuai_paspor : '',
      no_paspor: typeof body.no_paspor === 'string' ? body.no_paspor : '',
      tgl_lahir: typeof body.tgl_lahir === 'string' ? body.tgl_lahir : '',
      tgl_berlaku_paspor:
        typeof body.tgl_berlaku_paspor === 'string' ? body.tgl_berlaku_paspor : '',
      tgl_kedatangan: typeof body.tgl_kedatangan === 'string' ? body.tgl_kedatangan : '',
      tujuan: typeof body.tujuan === 'string' ? body.tujuan : '',
      alamat_tinggal: typeof body.alamat_tinggal === 'string' ? body.alamat_tinggal : ''
    };

    const hasil = kontrolPermohonan.buatDraf(
      req.session.userId!,
      {
        kodeJenis: nilaiForm.kode_jenis,
        namaSesuaiPaspor: nilaiForm.nama_sesuai_paspor,
        noPaspor: nilaiForm.no_paspor,
        tglLahir: nilaiForm.tgl_lahir,
        tglBerlakuPaspor: nilaiForm.tgl_berlaku_paspor,
        tglKedatangan: nilaiForm.tgl_kedatangan,
        tujuan: nilaiForm.tujuan,
        alamatTinggal: nilaiForm.alamat_tinggal
      },
      lang
    );

    if (!hasil.sukses) {
      res.status(400).render('pengajuan/formulir', {
        judul: translate(lang, 'title.formNew'),
        modeEdit: false,
        actionUrl: '/pengajuan/baru',
        idPermohonan: null,
        namaJenisTerpilih: '',
        daftarVisa,
        pesan: hasil.pesan,
        sukses: false,
        nilaiForm
      });
      return;
    }

    redirectWithFlash(
      req,
      res,
      `/pengajuan/${hasil.idPermohonan}/berkas`,
      translate(lang, 'msg.draftSaved', { number: hasil.nomorPermohonan }),
      true
    );
  });

  router.get('/pengajuan/:id/edit', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const akses = kontrolPermohonan.ambilDetailUntukPemohon(
      idPermohonan,
      req.session.userId!,
      lang
    );
    if (akses.status === 'NOT_FOUND') {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }
    if (akses.status === 'FORBIDDEN') {
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenApp')
      });
      return;
    }

    const p = akses.detail.permohonan;
    if (p.status !== 'Draf' && p.status !== 'Perlu Perbaikan') {
      redirectWithFlash(
        req,
        res,
        `/pengajuan/${idPermohonan}`,
        translate(lang, 'err.invalidStatusEdit'),
        false
      );
      return;
    }

    res.render('pengajuan/formulir', {
      judul: translate(lang, 'title.formEdit', { number: p.nomorPermohonan }),
      modeEdit: true,
      actionUrl: `/pengajuan/${idPermohonan}/edit`,
      idPermohonan,
      namaJenisTerpilih: p.namaJenis,
      daftarVisa: kontrolVisa.daftarJenisVisa(),
      pesan: null,
      sukses: false,
      nilaiForm: {
        kode_jenis: p.kodeJenis,
        nama_sesuai_paspor: p.namaSesuaiPaspor,
        no_paspor: p.noPaspor,
        tgl_lahir: p.tglLahir,
        tgl_berlaku_paspor: p.tglBerlakuPaspor,
        tgl_kedatangan: p.tglKedatangan,
        tujuan: p.tujuan,
        alamat_tinggal: p.alamatTinggal
      }
    });
  });

  router.post('/pengajuan/:id/edit', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const body = req.body ?? {};
    const nilaiForm = {
      kode_jenis: typeof body.kode_jenis === 'string' ? body.kode_jenis : '',
      nama_sesuai_paspor:
        typeof body.nama_sesuai_paspor === 'string' ? body.nama_sesuai_paspor : '',
      no_paspor: typeof body.no_paspor === 'string' ? body.no_paspor : '',
      tgl_lahir: typeof body.tgl_lahir === 'string' ? body.tgl_lahir : '',
      tgl_berlaku_paspor:
        typeof body.tgl_berlaku_paspor === 'string' ? body.tgl_berlaku_paspor : '',
      tgl_kedatangan: typeof body.tgl_kedatangan === 'string' ? body.tgl_kedatangan : '',
      tujuan: typeof body.tujuan === 'string' ? body.tujuan : '',
      alamat_tinggal: typeof body.alamat_tinggal === 'string' ? body.alamat_tinggal : ''
    };

    const hasil = kontrolPermohonan.perbaruiDataDraf(
      idPermohonan,
      req.session.userId!,
      {
        kodeJenis: nilaiForm.kode_jenis,
        namaSesuaiPaspor: nilaiForm.nama_sesuai_paspor,
        noPaspor: nilaiForm.no_paspor,
        tglLahir: nilaiForm.tgl_lahir,
        tglBerlakuPaspor: nilaiForm.tgl_berlaku_paspor,
        tglKedatangan: nilaiForm.tgl_kedatangan,
        tujuan: nilaiForm.tujuan,
        alamatTinggal: nilaiForm.alamat_tinggal
      },
      lang
    );

    if (!hasil.sukses) {
      if (hasil.statusCode === 403) {
        res.status(403).render('errors/403', {
          judul: translate(lang, 'title.403'),
          pesan: hasil.pesan
        });
        return;
      }
      if (hasil.statusCode === 404) {
        res.status(404).render('errors/404', {
          judul: translate(lang, 'title.404'),
          pesan: hasil.pesan
        });
        return;
      }
      const akses = kontrolPermohonan.ambilDetailUntukPemohon(
        idPermohonan,
        req.session.userId!,
        lang
      );
      res.status(400).render('pengajuan/formulir', {
        judul: translate(lang, 'title.formEdit', {
          number: akses.status === 'OK' ? akses.detail.permohonan.nomorPermohonan : ''
        }),
        modeEdit: true,
        actionUrl: `/pengajuan/${idPermohonan}/edit`,
        idPermohonan,
        namaJenisTerpilih: akses.status === 'OK' ? akses.detail.permohonan.namaJenis : '',
        daftarVisa: kontrolVisa.daftarJenisVisa(),
        pesan: hasil.pesan,
        sukses: false,
        nilaiForm
      });
      return;
    }

    redirectWithFlash(
      req,
      res,
      `/pengajuan/${idPermohonan}/berkas`,
      translate(lang, 'msg.editSaved'),
      true
    );
  });

  router.get('/pengajuan/:id/berkas', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const akses = kontrolPermohonan.ambilDetailUntukPemohon(
      idPermohonan,
      req.session.userId!,
      lang
    );
    if (akses.status === 'NOT_FOUND') {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }
    if (akses.status === 'FORBIDDEN') {
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenApp')
      });
      return;
    }

    res.render('pengajuan/berkas', {
      judul: translate(lang, 'title.docs', { number: akses.detail.permohonan.nomorPermohonan }),
      detail: akses.detail
    });
  });

  router.post('/pengajuan/:id/berkas', wajibRole('PEMOHON'), async (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const ajax = isAjaxRequest(req);
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      if (ajax) {
        res.status(404).json({ sukses: false, pesan: translate(lang, 'err.notFoundApp') });
        return;
      }
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const akses = kontrolPermohonan.ambilDetailUntukPemohon(
      idPermohonan,
      req.session.userId!,
      lang
    );
    if (akses.status === 'NOT_FOUND') {
      if (ajax) {
        res.status(404).json({ sukses: false, pesan: translate(lang, 'err.notFoundApp') });
        return;
      }
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }
    if (akses.status === 'FORBIDDEN') {
      if (ajax) {
        res.status(403).json({ sukses: false, pesan: translate(lang, 'val.forbiddenUploadApp') });
        return;
      }
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'val.forbiddenUploadApp')
      });
      return;
    }

    try {
      const parsed = await readAndParseMultipart(req, MAX_MULTIPART_REQUEST_BYTES, lang);
      const idSyarat = parsePositiveId(parsed.fields.id_syarat);
      if (!idSyarat) {
        const msg = translate(lang, 'err.invalidDocReq');
        if (ajax) {
          res.status(400).json({ sukses: false, pesan: msg });
          return;
        }
        res.status(400).render('pengajuan/berkas', {
          judul: translate(lang, 'title.docs', { number: akses.detail.permohonan.nomorPermohonan }),
          detail: akses.detail,
          pesan: msg,
          sukses: false
        });
        return;
      }

      const file =
        parsed.files[`syarat_${idSyarat}`] ?? Object.values(parsed.files)[0];

      if (!file) {
        const msg = translate(lang, 'err.noFileUploaded');
        if (ajax) {
          res.status(400).json({ sukses: false, pesan: msg });
          return;
        }
        res.status(400).render('pengajuan/berkas', {
          judul: translate(lang, 'title.docs', { number: akses.detail.permohonan.nomorPermohonan }),
          detail: akses.detail,
          pesan: msg,
          sukses: false
        });
        return;
      }

      const uploadRes = kontrolPermohonan.unggahBerkas(
        idPermohonan,
        req.session.userId!,
        idSyarat,
        file,
        lang
      );

      if (!uploadRes.sukses) {
        if (ajax) {
          res.status(uploadRes.statusCode ?? 400).json({
            sukses: false,
            pesan: uploadRes.pesan
          });
          return;
        }
        const refreshed = kontrolPermohonan.ambilDetailUntukPemohon(
          idPermohonan,
          req.session.userId!,
          lang
        );
        res.status(uploadRes.statusCode ?? 400).render('pengajuan/berkas', {
          judul: translate(lang, 'title.docs', { number: akses.detail.permohonan.nomorPermohonan }),
          detail: refreshed.status === 'OK' ? refreshed.detail : akses.detail,
          pesan: uploadRes.pesan,
          sukses: false
        });
        return;
      }

      const successMsg = translate(lang, 'msg.uploadSuccess', { filename: uploadRes.namaFile });

      if (ajax) {
        const refreshed = kontrolPermohonan.ambilDetailUntukPemohon(
          idPermohonan,
          req.session.userId!,
          lang
        );
        const mandatoryItems =
          refreshed.status === 'OK'
            ? refreshed.detail.checklistDokumen.filter((c) => c.syarat.wajib)
            : [];
        const uploadedMandatory = mandatoryItems.filter((c) => c.berkas !== null).length;

        res.status(200).json({
          sukses: true,
          pesan: successMsg,
          berkas: {
            idBerkas: uploadRes.idBerkas,
            idSyarat,
            namaFile: uploadRes.namaFile,
            mimeType: uploadRes.mimeType,
            ukuran: uploadRes.ukuran,
            ukuranKb: Math.max(1, Math.round(uploadRes.ukuran / 1024)),
            statusBerkas: 'Terunggah',
            statusLabel: translateStatus(lang, 'Terunggah'),
            viewUrl: `/berkas/${uploadRes.idBerkas}`
          },
          checklistSummary: {
            totalMandatory: mandatoryItems.length,
            uploadedMandatory,
            readyForPreview:
              refreshed.status === 'OK' ? refreshed.detail.semuaSyaratWajibTerunggah : false
          }
        });
        return;
      }

      redirectWithFlash(
        req,
        res,
        `/pengajuan/${idPermohonan}/berkas`,
        successMsg,
        true
      );
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : translate(lang, 'err.uploadProcessFail');
      if (ajax) {
        res.status(400).json({ sukses: false, pesan: msg });
        return;
      }
      res.status(400).render('pengajuan/berkas', {
        judul: translate(lang, 'title.docs', { number: akses.detail.permohonan.nomorPermohonan }),
        detail: akses.detail,
        pesan: msg,
        sukses: false
      });
    }
  });

  router.get('/pengajuan/:id/pratinjau', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const akses = kontrolPermohonan.ambilDetailUntukPemohon(
      idPermohonan,
      req.session.userId!,
      lang
    );
    if (akses.status === 'NOT_FOUND') {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }
    if (akses.status === 'FORBIDDEN') {
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenApp')
      });
      return;
    }

    res.render('pengajuan/pratinjau', {
      judul: translate(lang, 'title.preview', { number: akses.detail.permohonan.nomorPermohonan }),
      detail: akses.detail
    });
  });

  router.post('/pengajuan/:id/kirim', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const hasil = kontrolPermohonan.kirimPermohonan(
      idPermohonan,
      req.session.userId!,
      lang
    );
    if (!hasil.sukses) {
      if (hasil.statusCode === 403) {
        res.status(403).render('errors/403', {
          judul: translate(lang, 'title.403'),
          pesan: hasil.pesan
        });
        return;
      }
      if (hasil.statusCode === 404) {
        res.status(404).render('errors/404', {
          judul: translate(lang, 'title.404'),
          pesan: hasil.pesan
        });
        return;
      }
      const akses = kontrolPermohonan.ambilDetailUntukPemohon(
        idPermohonan,
        req.session.userId!,
        lang
      );
      if (akses.status === 'OK') {
        res.status(400).render('pengajuan/pratinjau', {
          judul: translate(lang, 'title.preview', { number: akses.detail.permohonan.nomorPermohonan }),
          detail: akses.detail,
          pesan: hasil.pesan,
          sukses: false
        });
        return;
      }
      res.status(400).send(hasil.pesan);
      return;
    }

    if (hasil.statusBaru === 'Menunggu Pembayaran') {
      redirectWithFlash(
        req,
        res,
        `/pengajuan/${idPermohonan}/pembayaran`,
        translate(lang, 'msg.appSentPayment', { number: hasil.nomorPermohonan }),
        true
      );
      return;
    }

    redirectWithFlash(
      req,
      res,
      `/pengajuan/${idPermohonan}`,
      translate(lang, 'msg.revisionSent', { number: hasil.nomorPermohonan }),
      true
    );
  });

  router.get('/pengajuan/:id/pembayaran', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const akses = kontrolPembayaran.ambilHalamanPembayaran(idPermohonan, req.session.userId!);
    if (akses.status === 'NOT_FOUND') {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }
    if (akses.status === 'FORBIDDEN') {
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenApp')
      });
      return;
    }

    res.render('pengajuan/pembayaran', {
      judul: translate(lang, 'title.payment', { number: akses.permohonan.nomorPermohonan }),
      permohonan: akses.permohonan,
      pembayaran: akses.pembayaran,
      metodeTersedia: akses.metodeTersedia,
      channelDetails: akses.channelDetails
    });
  });

  router.get(
    '/pengajuan/:id/pembayaran/status',
    wajibRole('PEMOHON'),
    (req: Request, res: Response) => {
      const lang: SupportedLanguage = res.locals.lang ?? 'id';
      const idPermohonan = parsePositiveId(req.params.id);
      if (!idPermohonan) {
        res.status(404).json({ sukses: false, pesan: translate(lang, 'err.notFoundApp') });
        return;
      }

      const akses = kontrolPembayaran.ambilHalamanPembayaran(idPermohonan, req.session.userId!);
      if (akses.status === 'NOT_FOUND') {
        res.status(404).json({ sukses: false, pesan: translate(lang, 'err.notFoundApp') });
        return;
      }
      if (akses.status === 'FORBIDDEN') {
        res.status(403).json({ sukses: false, pesan: translate(lang, 'err.forbiddenApp') });
        return;
      }

      const paid = akses.pembayaran?.statusBayar === 'Lunas Simulasi';
      const failed = akses.pembayaran?.statusBayar === 'Gagal Simulasi';
      const statusLabel = akses.pembayaran
        ? translateStatus(lang, akses.pembayaran.statusBayar)
        : translate(lang, 'pay.statusPendingLabel');
      const pesan = paid
        ? translate(lang, 'pay.statusPaidMessage')
        : failed
          ? translate(lang, 'pay.statusFailedMessage')
          : translate(lang, 'pay.statusWaitingMessage');

      res.json({
        sukses: true,
        paid,
        statusBayar: akses.pembayaran?.statusBayar ?? null,
        statusLabel,
        nomorBukti: akses.pembayaran?.nomorBukti ?? akses.channelDetails.internalRef,
        statusPermohonan: akses.permohonan.status,
        pesan
      });
    }
  );

  router.post('/pengajuan/:id/pembayaran', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const metode = typeof req.body?.metode === 'string' ? req.body.metode : '';
    const simulasiHasil = req.body?.simulasi_hasil === 'gagal' ? 'gagal' : 'berhasil';

    const hasil = kontrolPembayaran.prosesSimulasi(
      idPermohonan,
      req.session.userId!,
      metode,
      simulasiHasil,
      lang
    );

    if (!hasil.sukses) {
      if (hasil.statusCode === 403) {
        res.status(403).render('errors/403', {
          judul: translate(lang, 'title.403'),
          pesan: hasil.pesan
        });
        return;
      }
      if (hasil.statusCode === 404) {
        res.status(404).render('errors/404', {
          judul: translate(lang, 'title.404'),
          pesan: hasil.pesan
        });
        return;
      }
      const akses = kontrolPembayaran.ambilHalamanPembayaran(idPermohonan, req.session.userId!);
      if (akses.status === 'OK') {
        res.status(400).render('pengajuan/pembayaran', {
          judul: translate(lang, 'title.payment', { number: akses.permohonan.nomorPermohonan }),
          permohonan: akses.permohonan,
          pembayaran: akses.pembayaran,
          metodeTersedia: akses.metodeTersedia,
          channelDetails: akses.channelDetails,
          pesan: hasil.pesan,
          sukses: false
        });
        return;
      }
      res.status(400).send(hasil.pesan);
      return;
    }

    if (hasil.statusBayar === 'Lunas Simulasi') {
      redirectWithFlash(
        req,
        res,
        `/pengajuan/${idPermohonan}/bukti-pembayaran`,
        translate(lang, 'msg.paySuccess', { receipt: hasil.nomorBukti }),
        true
      );
      return;
    }

    redirectWithFlash(
      req,
      res,
      `/pengajuan/${idPermohonan}/pembayaran`,
      translate(lang, 'msg.payFail', { receipt: hasil.nomorBukti }),
      false
    );
  });

  router.get(
    '/pengajuan/:id/bukti-pembayaran',
    wajibRole('PEMOHON'),
    (req: Request, res: Response) => {
      const lang: SupportedLanguage = res.locals.lang ?? 'id';
      const idPermohonan = parsePositiveId(req.params.id);
      if (!idPermohonan) {
        res.status(404).render('errors/404', {
          judul: translate(lang, 'title.404'),
          pesan: translate(lang, 'err.notFoundApp')
        });
        return;
      }

      const akses = kontrolPembayaran.ambilHalamanPembayaran(idPermohonan, req.session.userId!);
      if (akses.status === 'NOT_FOUND') {
        res.status(404).render('errors/404', {
          judul: translate(lang, 'title.404'),
          pesan: translate(lang, 'err.notFoundApp')
        });
        return;
      }
      if (akses.status === 'FORBIDDEN') {
        res.status(403).render('errors/403', {
          judul: translate(lang, 'title.403'),
          pesan: translate(lang, 'err.forbiddenApp')
        });
        return;
      }

      res.render('pengajuan/bukti-pembayaran', {
        judul: translate(lang, 'title.receipt', { number: akses.permohonan.nomorPermohonan }),
        permohonan: akses.permohonan,
        pembayaran: akses.pembayaran
      });
    }
  );

  router.get('/pengajuan/:id', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.id);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const akses = kontrolPermohonan.ambilDetailUntukPemohon(
      idPermohonan,
      req.session.userId!,
      lang
    );
    if (akses.status === 'NOT_FOUND') {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }
    if (akses.status === 'FORBIDDEN') {
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenApp')
      });
      return;
    }

    res.render('pengajuan/detail', {
      judul: translate(lang, 'title.detail', { number: akses.detail.permohonan.nomorPermohonan }),
      detail: akses.detail
    });
  });

  router.get('/berkas/:idBerkas', wajibLogin, (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idBerkas = parsePositiveId(req.params.idBerkas);
    if (!idBerkas) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.docNotFound')
      });
      return;
    }

    const hasil = kontrolPermohonan.ambilBerkasUntukPemilikAtauPetugas(
      idBerkas,
      req.session.userId!,
      req.session.userRole!
    );

    if (hasil.status === 'NOT_FOUND') {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.docNotFound')
      });
      return;
    }
    if (hasil.status === 'FORBIDDEN') {
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenDoc')
      });
      return;
    }

    res.setHeader('Content-Type', hasil.berkas.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${hasil.berkas.namaFile.replace(/"/g, '')}"`
    );
    res.send(hasil.buffer);
  });

  router.get('/evisa/:idPermohonan', wajibRole('PEMOHON'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.idPermohonan);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.evisaNotFound')
      });
      return;
    }

    const hasil = kontrolEVisa.ambilUntukPemohon(idPermohonan, req.session.userId!, lang);
    if (hasil.status === 'NOT_FOUND') {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.evisaNotFound')
      });
      return;
    }
    if (hasil.status === 'FORBIDDEN') {
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenEvisa')
      });
      return;
    }

    res.render('status/evisa', {
      judul: translate(lang, 'title.evisa', { visa: hasil.data.visa.nomorVisa }),
      data: hasil.data
    });
  });

  router.get('/evisa/:idPermohonan/pdf', wajibLogin, (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveId(req.params.idPermohonan);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.evisaNotFound')
      });
      return;
    }

    const hasil = kontrolEVisa.unduhPdf(
      idPermohonan,
      req.session.userId!,
      req.session.userRole!,
      lang
    );

    if (hasil.status === 'NOT_FOUND') {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.evisaNotFound')
      });
      return;
    }
    if (hasil.status === 'FORBIDDEN') {
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenEvisaPdf')
      });
      return;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${hasil.filename}"`);
    res.send(hasil.pdfBuffer);
  });

  return router;
}
