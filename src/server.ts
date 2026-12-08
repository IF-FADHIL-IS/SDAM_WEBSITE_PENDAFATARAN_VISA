
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app';
import { envConfig } from './config/env';
import { closeDb, getDb } from './db/connection';

fs.mkdirSync(path.dirname(envConfig.dbPath), { recursive: true });
fs.mkdirSync(envConfig.uploadsDir, { recursive: true });

const db = getDb();
const app = createApp(db);

const server = app.listen(envConfig.port, () => {
  console.log(`SDAM VISA berjalan di http://localhost:${envConfig.port}`);
});

function shutdown(): void {
  console.log('\nMenutup server SDAM VISA...');

  server.close(() => {
    closeDb();
    console.log('Server dan database berhasil ditutup.');
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
