"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FileStorageService = void 0;
const node_crypto_1 = require("node:crypto");
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const env_1 = require("../config/env");
const MultipartService_1 = require("./MultipartService");
class FileStorageService {
    rootDir;
    constructor(uploadsRootDir = env_1.envConfig.uploadsDir) {
        this.rootDir = node_path_1.default.resolve(uploadsRootDir);
        node_fs_1.default.mkdirSync(this.rootDir, { recursive: true });
    }
    resolveSafePath(relativePath) {
        if (!relativePath || node_path_1.default.isAbsolute(relativePath)) {
            throw new Error('Path berkas tidak valid.');
        }
        const normalized = relativePath.replace(/\\/g, '/');
        if (normalized.includes('..') || normalized.includes('\0')) {
            throw new Error('Akses path berkas ditolak.');
        }
        const fullPath = node_path_1.default.resolve(this.rootDir, normalized);
        const rootWithSep = this.rootDir.endsWith(node_path_1.default.sep) ? this.rootDir : `${this.rootDir}${node_path_1.default.sep}`;
        if (!fullPath.startsWith(rootWithSep)) {
            throw new Error('Path berkas berada di luar direktori unggahan.');
        }
        return fullPath;
    }
    saveFile(applicationId, originalName, buffer) {
        const safeName = (0, MultipartService_1.sanitizeFilename)(originalName);
        const storedFileName = `${(0, node_crypto_1.randomUUID)()}-${safeName}`;
        const relativePath = `${applicationId}/${storedFileName}`;
        const fullPath = this.resolveSafePath(relativePath);
        node_fs_1.default.mkdirSync(node_path_1.default.dirname(fullPath), { recursive: true });
        node_fs_1.default.writeFileSync(fullPath, buffer);
        return { relativePath, storedFileName };
    }
    readFile(relativePath) {
        const fullPath = this.resolveSafePath(relativePath);
        if (!node_fs_1.default.existsSync(fullPath)) {
            throw new Error('Berkas fisik tidak ditemukan.');
        }
        return node_fs_1.default.readFileSync(fullPath);
    }
    deleteFile(relativePath) {
        try {
            const fullPath = this.resolveSafePath(relativePath);
            if (node_fs_1.default.existsSync(fullPath)) {
                node_fs_1.default.unlinkSync(fullPath);
            }
        }
        catch {
            // Abaikan jika path tidak ada atau sudah terhapus
        }
    }
}
exports.FileStorageService = FileStorageService;
