
import { Request, Response, NextFunction } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  SUPPORTED_LANGUAGES,
  SupportedLanguage,
  getRoleThemeMeta,
  normalizeLanguage,
  translate,
  translateCountry,
  translateDocName,
  translatePaymentMethod,
  translateStatus,
  translateVisaName
} from '../i18n/translations';

export const LANG_COOKIE_NAME = 'sdam_lang';

export function readCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) {
      continue;
    }
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function sanitizeRedirectPath(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}

export function isAjaxRequest(req: Request): boolean {
  const accept = (req.headers.accept ?? '').toLowerCase();
  const xrw = (req.headers['x-requested-with'] ?? '').toString().toLowerCase();
  return xrw === 'xmlhttprequest' || accept.includes('application/json');
}

export function resolveRequestLanguage(req: Request, res: Response): SupportedLanguage {
  const rawQueryLang = typeof req.query?.lang === 'string' ? req.query.lang.trim().toLowerCase() : '';
  if (SUPPORTED_LANGUAGES.includes(rawQueryLang as SupportedLanguage)) {
    const lang = rawQueryLang as SupportedLanguage;
    if (req.session) {
      req.session.lang = lang;
    }
    res.cookie(LANG_COOKIE_NAME, lang, {
      maxAge: 1000 * 60 * 60 * 24 * 30,
      sameSite: 'lax',
      path: '/'
    });
    return lang;
  }

  if (req.session?.lang) {
    return normalizeLanguage(req.session.lang);
  }

  const cookieLang = readCookieValue(req.headers.cookie, LANG_COOKIE_NAME);
  if (cookieLang && SUPPORTED_LANGUAGES.includes(cookieLang.toLowerCase() as SupportedLanguage)) {
    const lang = normalizeLanguage(cookieLang);
    if (req.session) {
      req.session.lang = lang;
    }
    return lang;
  }

  return 'id';
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'Menunggu Pembayaran':
      return 'badge-menunggu-bayar';
    case 'Menunggu Verifikasi':
    case 'Terunggah':
    case 'Lengkap':
      return 'badge-menunggu-verifikasi';
    case 'Perlu Perbaikan':
      return 'badge-perlu-perbaikan';
    case 'Disetujui':
    case 'Lunas Simulasi':
    case 'Sesuai':
      return 'badge-disetujui';
    case 'Ditolak':
    case 'Gagal Simulasi':
    case 'Tidak Sesuai':
      return 'badge-ditolak';
    default:
      return 'badge-draf';
  }
}

export function pasangUserLocals(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const lang = resolveRequestLanguage(req, res);
  const roleTheme = getRoleThemeMeta(req.session.userRole ?? 'PEMOHON');

  res.locals.lang = lang;
  res.locals.t = (key: string, params?: Record<string, string | number>) =>
    translate(lang, key, params);
  res.locals.tStatus = (rawStatus: string) => translateStatus(lang, rawStatus);
  res.locals.tVisa = (kodeJenis: string, fallback: string) =>
    translateVisaName(lang, kodeJenis, fallback);
  res.locals.tDoc = (kodeDokumen: string, fallback: string) =>
    translateDocName(lang, kodeDokumen, fallback);
  res.locals.tPayMethod = (metode: string) => translatePaymentMethod(lang, metode);
  res.locals.tCountry = (rawCountry: string) => translateCountry(lang, rawCountry);
  res.locals.roleTheme = roleTheme;
  res.locals.currentPath = sanitizeRedirectPath(req.originalUrl, '/');

  res.locals.currentUser = req.session.userId
    ? {
        id: req.session.userId,
        nama: req.session.userName ?? '',
        email: req.session.userEmail ?? '',
        peran: req.session.userRole ?? 'PEMOHON'
      }
    : null;

  res.locals.badgeClass = statusBadgeClass;

  if (req.session.flash) {
    res.locals.pesan = req.session.flash.pesan;
    res.locals.sukses = req.session.flash.sukses;
    delete req.session.flash;
  }

  next();
}

export function wajibLogin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.session.userId) {
    if (isAjaxRequest(req)) {
      const lang: SupportedLanguage = res.locals.lang ?? 'id';
      res.status(401).json({ sukses: false, pesan: translate(lang, 'err.forbiddenPage') });
      return;
    }
    res.redirect('/login');
    return;
  }

  next();
}

export function wajibRole(
  ...roles: Array<'PEMOHON' | 'PETUGAS' | 'ADMIN'>
) {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    if (!req.session.userId) {
      if (isAjaxRequest(req)) {
        res.status(401).json({ sukses: false, pesan: translate(lang, 'err.forbiddenPage') });
        return;
      }
      res.redirect('/login');
      return;
    }

    if (!req.session.userRole || !roles.includes(req.session.userRole)) {
      if (isAjaxRequest(req)) {
        res.status(403).json({ sukses: false, pesan: translate(lang, 'err.forbiddenPage') });
        return;
      }
      res.status(403).render('errors/403', {
        judul: translate(lang, 'title.403'),
        pesan: translate(lang, 'err.forbiddenPage')
      });
      return;
    }

    next();
  };
}

export function cekAkunAktif(db: DatabaseSync) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.session.userId) {
      next();
      return;
    }

    const row = db.prepare(`
      SELECT u.peran, u.status_aktif, u.deleted_at, ap.status_aktif AS status_pemohon
      FROM users u
      LEFT JOIN applicants ap ON ap.id_pengguna = u.id_pengguna
      WHERE u.id_pengguna = ?
    `).get(req.session.userId) as
      | {
          peran: 'PEMOHON' | 'PETUGAS' | 'ADMIN';
          status_aktif: number;
          deleted_at: string | null;
          status_pemohon: number | null;
        }
      | undefined;

    const tidakAktif =
      !row ||
      row.deleted_at !== null ||
      row.status_aktif !== 1 ||
      row.peran !== req.session.userRole ||
      (row.peran === 'PEMOHON' && row.status_pemohon !== 1);

    if (!tidakAktif) {
      next();
      return;
    }

    req.session.destroy(() => {
      if (isAjaxRequest(req)) {
        res.status(401).json({ sukses: false, pesan: 'Akun tidak aktif atau telah dihapus.' });
        return;
      }
      res.redirect('/login');
    });
  };
}

export const requireAuth = wajibLogin;
export const requireRole = wajibRole;
