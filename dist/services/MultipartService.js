"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_MULTIPART_REQUEST_BYTES = void 0;
exports.sanitizeFilename = sanitizeFilename;
exports.parseMultipartBuffer = parseMultipartBuffer;
exports.readAndParseMultipart = readAndParseMultipart;
exports.validateUploadedDocument = validateUploadedDocument;
const node_path_1 = __importDefault(require("node:path"));
const translations_1 = require("../i18n/translations");
exports.MAX_MULTIPART_REQUEST_BYTES = 12 * 1024 * 1024;
/**
 * Membersihkan nama file unggahan dari path traversal dan karakter berbahaya.
 */
function sanitizeFilename(rawName) {
    const baseName = node_path_1.default.basename(rawName.replace(/\\/g, '/')).trim();
    const cleaned = baseName
        .replace(/[\x00-\x1f\x7f]/g, '')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .replace(/^\.+/, '');
    return cleaned || 'dokumen';
}
function extractHeaderParam(headerValue, paramName) {
    const regex = new RegExp(`${paramName}="([^"]*)"`, 'i');
    const match = regex.exec(headerValue);
    return match ? match[1] : null;
}
/**
 * Mem-parsing body multipart/form-data (RFC 7578) dari Buffer mentah.
 */
function parseMultipartBuffer(body, contentTypeHeader) {
    if (!contentTypeHeader || !contentTypeHeader.toLowerCase().includes('multipart/form-data')) {
        throw new Error('Header Content-Type harus multipart/form-data.');
    }
    const boundaryMatch = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentTypeHeader);
    const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2];
    if (!boundary) {
        throw new Error('Boundary multipart tidak ditemukan.');
    }
    const delimiter = Buffer.from(`--${boundary}`, 'latin1');
    const fields = {};
    const files = {};
    let cursor = body.indexOf(delimiter);
    if (cursor === -1) {
        throw new Error('Format multipart tidak valid.');
    }
    while (cursor !== -1) {
        const afterDelimiter = cursor + delimiter.length;
        if (body.subarray(afterDelimiter, afterDelimiter + 2).equals(Buffer.from('--'))) {
            break;
        }
        let partStart = afterDelimiter;
        if (body[partStart] === 0x0d && body[partStart + 1] === 0x0a) {
            partStart += 2;
        }
        else if (body[partStart] === 0x0a) {
            partStart += 1;
        }
        const nextDelimiter = body.indexOf(delimiter, partStart);
        if (nextDelimiter === -1) {
            break;
        }
        let partEnd = nextDelimiter;
        if (partEnd >= 2 && body[partEnd - 2] === 0x0d && body[partEnd - 1] === 0x0a) {
            partEnd -= 2;
        }
        else if (partEnd >= 1 && body[partEnd - 1] === 0x0a) {
            partEnd -= 1;
        }
        const part = body.subarray(partStart, partEnd);
        const headerSepCrlf = part.indexOf('\r\n\r\n');
        const headerSepLf = part.indexOf('\n\n');
        let headerEnd = -1;
        let sepLength = 0;
        if (headerSepCrlf !== -1 && (headerSepLf === -1 || headerSepCrlf < headerSepLf)) {
            headerEnd = headerSepCrlf;
            sepLength = 4;
        }
        else if (headerSepLf !== -1) {
            headerEnd = headerSepLf;
            sepLength = 2;
        }
        if (headerEnd !== -1) {
            const headerText = part.subarray(0, headerEnd).toString('utf8');
            const payload = part.subarray(headerEnd + sepLength);
            const headerLines = headerText.split(/\r?\n/);
            let disposition = '';
            let mimeType = 'application/octet-stream';
            for (const line of headerLines) {
                const colonIdx = line.indexOf(':');
                if (colonIdx === -1) {
                    continue;
                }
                const key = line.slice(0, colonIdx).trim().toLowerCase();
                const value = line.slice(colonIdx + 1).trim();
                if (key === 'content-disposition') {
                    disposition = value;
                }
                else if (key === 'content-type') {
                    mimeType = value.split(';')[0].trim().toLowerCase();
                }
            }
            const fieldName = extractHeaderParam(disposition, 'name');
            const rawFilename = extractHeaderParam(disposition, 'filename');
            if (fieldName) {
                if (rawFilename !== null) {
                    if (rawFilename.trim() !== '' && payload.length > 0) {
                        files[fieldName] = {
                            fieldName,
                            originalName: sanitizeFilename(rawFilename),
                            mimeType,
                            buffer: Buffer.from(payload),
                            size: payload.length
                        };
                    }
                }
                else {
                    fields[fieldName] = payload.toString('utf8');
                }
            }
        }
        cursor = nextDelimiter;
    }
    return { fields, files };
}
/**
 * Membaca request stream dengan batas ukuran aman dan mem-parsing multipart/form-data.
 */
async function readAndParseMultipart(req, maxRequestBytes = exports.MAX_MULTIPART_REQUEST_BYTES, lang = 'id') {
    const chunks = [];
    let totalBytes = 0;
    await new Promise((resolve, reject) => {
        let settled = false;
        req.on('data', (chunk) => {
            if (settled) {
                return;
            }
            const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'binary') : chunk;
            totalBytes += buf.length;
            if (totalBytes > maxRequestBytes) {
                settled = true;
                reject(new Error((0, translations_1.translate)(lang, 'val.multipartTooLarge')));
                return;
            }
            chunks.push(buf);
        });
        req.on('end', () => {
            if (!settled) {
                settled = true;
                resolve();
            }
        });
        req.on('error', (err) => {
            if (!settled) {
                settled = true;
                reject(err);
            }
        });
    });
    return parseMultipartBuffer(Buffer.concat(chunks), req.headers['content-type']);
}
function detectMagicFormat(buffer) {
    if (buffer.length >= 5 &&
        buffer[0] === 0x25 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x44 &&
        buffer[3] === 0x46 &&
        buffer[4] === 0x2d) {
        return 'PDF';
    }
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return 'JPEG';
    }
    if (buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a) {
        return 'PNG';
    }
    return null;
}
/**
 * Memvalidasi ekstensi, tipe konten, magic bytes, dan batas ukuran berkas persyaratan.
 */
function validateUploadedDocument(file, allowedFormatsCsv, maxBytes, lang = 'id') {
    if (!file || file.size <= 0 || file.buffer.length <= 0) {
        return { valid: false, reason: (0, translations_1.translate)(lang, 'val.fileEmpty') };
    }
    if (file.size > maxBytes) {
        const maxMb = (maxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
        return {
            valid: false,
            reason: (0, translations_1.translate)(lang, 'val.fileTooLarge', { filename: file.originalName, maxMb })
        };
    }
    const allowedSet = new Set(allowedFormatsCsv
        .split(',')
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean));
    const ext = node_path_1.default.extname(file.originalName).replace('.', '').toUpperCase();
    if (!ext || !allowedSet.has(ext)) {
        return {
            valid: false,
            reason: (0, translations_1.translate)(lang, 'val.fileBadFormat', {
                filename: file.originalName,
                formats: allowedFormatsCsv
            })
        };
    }
    const detected = detectMagicFormat(file.buffer);
    if (!detected) {
        return {
            valid: false,
            reason: (0, translations_1.translate)(lang, 'val.fileCorrupt', { filename: file.originalName })
        };
    }
    if (ext === 'PDF') {
        if (detected !== 'PDF') {
            return {
                valid: false,
                reason: (0, translations_1.translate)(lang, 'val.fileBadPdf', { filename: file.originalName })
            };
        }
        return { valid: true, normalizedExt: 'PDF', normalizedMime: 'application/pdf' };
    }
    if (ext === 'JPG' || ext === 'JPEG') {
        if (detected !== 'JPEG') {
            return {
                valid: false,
                reason: (0, translations_1.translate)(lang, 'val.fileBadJpg', { filename: file.originalName })
            };
        }
        return { valid: true, normalizedExt: ext, normalizedMime: 'image/jpeg' };
    }
    if (ext === 'PNG') {
        if (detected !== 'PNG') {
            return {
                valid: false,
                reason: (0, translations_1.translate)(lang, 'val.fileBadPng', { filename: file.originalName })
            };
        }
        return { valid: true, normalizedExt: 'PNG', normalizedMime: 'image/png' };
    }
    return { valid: false, reason: (0, translations_1.translate)(lang, 'val.fileUnsupported') };
}
