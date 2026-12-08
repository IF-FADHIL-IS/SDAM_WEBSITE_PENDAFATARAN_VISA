import path from 'path';

export interface AppEnvConfig {
  port: number;
  sessionSecret: string;
  dbPath: string;
  uploadsDir: string;
  bcryptSaltRounds: number;
}

const projectRoot = path.resolve(__dirname, '..', '..');

export const envConfig: AppEnvConfig = {
  port: Number(process.env.PORT ?? 3000),
  sessionSecret: process.env.SESSION_SECRET ?? 'sdam-visa-local-prototype-secret',
  dbPath: process.env.DB_PATH ?? path.join(projectRoot, 'storage', 'database', 'sdam_visa.sqlite'),
  uploadsDir: process.env.UPLOADS_DIR ?? path.join(projectRoot, 'storage', 'uploads'),
  bcryptSaltRounds: 10
};
