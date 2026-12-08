import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { envConfig } from '../config/env';
import { sanitizeFilename } from './MultipartService';

export interface SavedFileInfo {
  relativePath: string;
  storedFileName: string;
}

export class FileStorageService {
  private readonly rootDir: string;

  constructor(uploadsRootDir: string = envConfig.uploadsDir) {
    this.rootDir = path.resolve(uploadsRootDir);
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  resolveSafePath(relativePath: string): string {
    if (!relativePath || path.isAbsolute(relativePath)) {
      throw new Error('Path berkas tidak valid.');
    }

    const normalized = relativePath.replace(/\\/g, '/');
    if (normalized.includes('..') || normalized.includes('\0')) {
      throw new Error('Akses path berkas ditolak.');
    }

    const fullPath = path.resolve(this.rootDir, normalized);
    const rootWithSep = this.rootDir.endsWith(path.sep) ? this.rootDir : `${this.rootDir}${path.sep}`;
    if (!fullPath.startsWith(rootWithSep)) {
      throw new Error('Path berkas berada di luar direktori unggahan.');
    }

    return fullPath;
  }

  saveFile(applicationId: number, originalName: string, buffer: Buffer): SavedFileInfo {
    const safeName = sanitizeFilename(originalName);
    const storedFileName = `${randomUUID()}-${safeName}`;
    const relativePath = `${applicationId}/${storedFileName}`;
    const fullPath = this.resolveSafePath(relativePath);

    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, buffer);

    return { relativePath, storedFileName };
  }

  readFile(relativePath: string): Buffer {
    const fullPath = this.resolveSafePath(relativePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error('Berkas fisik tidak ditemukan.');
    }
    return fs.readFileSync(fullPath);
  }

  deleteFile(relativePath: string): void {
    try {
      const fullPath = this.resolveSafePath(relativePath);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    } catch {
      // Abaikan jika path tidak ada atau sudah terhapus
    }
  }
}
