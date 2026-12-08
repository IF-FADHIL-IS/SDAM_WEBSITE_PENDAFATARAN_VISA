
import 'express-session';
import type { SupportedLanguage } from '../i18n/translations';

declare module 'express-session' {
  interface SessionData {
    userId?: number;
    userName?: string;
    userEmail?: string;
    userRole?: 'PEMOHON' | 'PETUGAS' | 'ADMIN';
    pendingActivationUserId?: number;
    lang?: SupportedLanguage;
    flash?: {
      pesan: string;
      sukses: boolean;
    };
  }
}
