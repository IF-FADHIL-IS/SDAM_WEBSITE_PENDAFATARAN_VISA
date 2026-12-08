"use strict";
/**
 * Encoder QR Code ISO/IEC 18004 (Byte mode, Error Correction Level M, Versi 1-6)
 * tanpa ketergantungan paket eksternal.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateQrMatrix = generateQrMatrix;
exports.renderQrSvg = renderQrSvg;
const VERSION_SPECS = [
    { version: 1, size: 21, dataCodewords: 16, ecPerBlock: 10, blocks: 1, alignmentCenters: [] },
    { version: 2, size: 25, dataCodewords: 28, ecPerBlock: 16, blocks: 1, alignmentCenters: [6, 18] },
    { version: 3, size: 29, dataCodewords: 44, ecPerBlock: 26, blocks: 1, alignmentCenters: [6, 22] },
    { version: 4, size: 33, dataCodewords: 64, ecPerBlock: 18, blocks: 2, alignmentCenters: [6, 26] },
    { version: 5, size: 37, dataCodewords: 86, ecPerBlock: 24, blocks: 2, alignmentCenters: [6, 30] },
    { version: 6, size: 41, dataCodewords: 108, ecPerBlock: 16, blocks: 4, alignmentCenters: [6, 34] }
];
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
    let x = 1;
    for (let i = 0; i < 255; i += 1) {
        GF_EXP[i] = x;
        GF_LOG[x] = i;
        x <<= 1;
        if (x & 0x100) {
            x ^= 0x11d;
        }
    }
    for (let i = 255; i < 512; i += 1) {
        GF_EXP[i] = GF_EXP[i - 255];
    }
})();
function gfMul(a, b) {
    if (a === 0 || b === 0) {
        return 0;
    }
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}
function buildGeneratorPoly(ecLength) {
    let poly = [1];
    for (let i = 0; i < ecLength; i += 1) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = GF_EXP[i];
        for (let j = 0; j < poly.length; j += 1) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
    }
    return poly;
}
function computeEcBytes(data, ecLength) {
    const gen = buildGeneratorPoly(ecLength);
    const work = [...data, ...new Array(ecLength).fill(0)];
    for (let i = 0; i < data.length; i += 1) {
        const coef = work[i];
        if (coef !== 0) {
            for (let j = 0; j < gen.length; j += 1) {
                work[i + j] ^= gfMul(gen[j], coef);
            }
        }
    }
    return work.slice(data.length);
}
function selectVersion(byteLength) {
    for (const spec of VERSION_SPECS) {
        const capacityBits = spec.dataCodewords * 8;
        const neededBits = 4 + 8 + byteLength * 8;
        if (neededBits <= capacityBits) {
            return spec;
        }
    }
    throw new Error('Data QR melebihi kapasitas maksimal (106 byte).');
}
function encodeDataBits(bytes, spec) {
    const bits = [];
    const pushBits = (value, count) => {
        for (let i = count - 1; i >= 0; i -= 1) {
            bits.push((value >> i) & 1);
        }
    };
    // Mode Byte (0100) + panjang 8-bit (untuk V1-V9)
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const byte of bytes) {
        pushBits(byte, 8);
    }
    const maxBits = spec.dataCodewords * 8;
    const terminatorLen = Math.min(4, maxBits - bits.length);
    pushBits(0, terminatorLen);
    while (bits.length % 8 !== 0) {
        bits.push(0);
    }
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxBits) {
        pushBits(padBytes[padIdx % 2], 8);
        padIdx += 1;
    }
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
        let val = 0;
        for (let b = 0; b < 8; b += 1) {
            val = (val << 1) | bits[i + b];
        }
        codewords.push(val);
    }
    const blockSize = Math.floor(spec.dataCodewords / spec.blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b += 1) {
        const blockData = codewords.slice(b * blockSize, (b + 1) * blockSize);
        dataBlocks.push(blockData);
        ecBlocks.push(computeEcBytes(blockData, spec.ecPerBlock));
    }
    const interleaved = [];
    for (let i = 0; i < blockSize; i += 1) {
        for (let b = 0; b < spec.blocks; b += 1) {
            interleaved.push(dataBlocks[b][i]);
        }
    }
    for (let i = 0; i < spec.ecPerBlock; i += 1) {
        for (let b = 0; b < spec.blocks; b += 1) {
            interleaved.push(ecBlocks[b][i]);
        }
    }
    const finalBits = [];
    for (const cw of interleaved) {
        for (let i = 7; i >= 0; i -= 1) {
            finalBits.push((cw >> i) & 1);
        }
    }
    return finalBits;
}
function createEmptyGrid(size) {
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => new Array(size).fill(false));
    return { modules, reserved };
}
function placeFinder(modules, reserved, topRow, leftCol) {
    const size = modules.length;
    for (let r = -1; r <= 7; r += 1) {
        for (let c = -1; c <= 7; c += 1) {
            const rr = topRow + r;
            const cc = leftCol + c;
            if (rr < 0 || rr >= size || cc < 0 || cc >= size) {
                continue;
            }
            const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
            const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
            const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
            modules[rr][cc] = inOuter && (onBorder || inInner);
            reserved[rr][cc] = true;
        }
    }
}
function placeAlignment(modules, reserved, centerRow, centerCol) {
    for (let r = -2; r <= 2; r += 1) {
        for (let c = -2; c <= 2; c += 1) {
            const rr = centerRow + r;
            const cc = centerCol + c;
            const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
            modules[rr][cc] = dark;
            reserved[rr][cc] = true;
        }
    }
}
function computeFormatBits(maskPattern) {
    // Error Correction Level M = 00
    const data = (0b00 << 3) | maskPattern;
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i -= 1) {
        if ((rem >> i) & 1) {
            rem ^= poly << (i - 10);
        }
    }
    return ((data << 10) | rem) ^ 0x5412;
}
function applyFormatBits(modules, reserved, maskPattern) {
    const size = modules.length;
    const format = computeFormatBits(maskPattern);
    for (let i = 0; i <= 5; i += 1) {
        const bit = ((format >> i) & 1) === 1;
        modules[8][i] = bit;
        reserved[8][i] = true;
    }
    modules[8][7] = ((format >> 6) & 1) === 1;
    reserved[8][7] = true;
    modules[8][8] = ((format >> 7) & 1) === 1;
    reserved[8][8] = true;
    modules[7][8] = ((format >> 8) & 1) === 1;
    reserved[7][8] = true;
    for (let i = 9; i <= 14; i += 1) {
        const bit = ((format >> i) & 1) === 1;
        modules[14 - i][8] = bit;
        reserved[14 - i][8] = true;
    }
    for (let i = 0; i <= 7; i += 1) {
        const bit = ((format >> i) & 1) === 1;
        modules[size - 1 - i][8] = bit;
        reserved[size - 1 - i][8] = true;
    }
    for (let i = 8; i <= 14; i += 1) {
        const bit = ((format >> i) & 1) === 1;
        modules[8][size - 15 + i] = bit;
        reserved[8][size - 15 + i] = true;
    }
}
function maskCondition(maskPattern, r, c) {
    switch (maskPattern) {
        case 0:
            return (r + c) % 2 === 0;
        case 1:
            return r % 2 === 0;
        case 2:
            return c % 3 === 0;
        case 3:
            return (r + c) % 3 === 0;
        case 4:
            return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5:
            return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6:
            return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        default:
            return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
}
function penaltyScore(modules) {
    const size = modules.length;
    let score = 0;
    // Rule 1: 5+ consecutive same-color modules in row or column
    for (let r = 0; r < size; r += 1) {
        let runColor = modules[r][0];
        let runLen = 1;
        for (let c = 1; c < size; c += 1) {
            if (modules[r][c] === runColor) {
                runLen += 1;
            }
            else {
                if (runLen >= 5)
                    score += 3 + (runLen - 5);
                runColor = modules[r][c];
                runLen = 1;
            }
        }
        if (runLen >= 5)
            score += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c += 1) {
        let runColor = modules[0][c];
        let runLen = 1;
        for (let r = 1; r < size; r += 1) {
            if (modules[r][c] === runColor) {
                runLen += 1;
            }
            else {
                if (runLen >= 5)
                    score += 3 + (runLen - 5);
                runColor = modules[r][c];
                runLen = 1;
            }
        }
        if (runLen >= 5)
            score += 3 + (runLen - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r += 1) {
        for (let c = 0; c < size - 1; c += 1) {
            const v = modules[r][c];
            if (modules[r][c + 1] === v && modules[r + 1][c] === v && modules[r + 1][c + 1] === v) {
                score += 3;
            }
        }
    }
    return score;
}
/**
 * Menghasilkan matriks boolean QR Code untuk string teks pendek (hingga 106 byte UTF-8).
 */
function generateQrMatrix(data) {
    const bytes = Buffer.from(data, 'utf8');
    const spec = selectVersion(bytes.length);
    const bits = encodeDataBits(bytes, spec);
    const size = spec.size;
    const { modules: baseModules, reserved } = createEmptyGrid(size);
    // Finder patterns
    placeFinder(baseModules, reserved, 0, 0);
    placeFinder(baseModules, reserved, 0, size - 7);
    placeFinder(baseModules, reserved, size - 7, 0);
    // Alignment patterns
    for (const r of spec.alignmentCenters) {
        for (const c of spec.alignmentCenters) {
            if (reserved[r][c]) {
                continue;
            }
            placeAlignment(baseModules, reserved, r, c);
        }
    }
    // Timing patterns
    for (let i = 8; i < size - 8; i += 1) {
        const dark = i % 2 === 0;
        baseModules[6][i] = dark;
        reserved[6][i] = true;
        baseModules[i][6] = dark;
        reserved[i][6] = true;
    }
    // Dark module
    baseModules[4 * spec.version + 9][8] = true;
    reserved[4 * spec.version + 9][8] = true;
    // Reserve format info area
    applyFormatBits(baseModules, reserved, 0);
    // Place data bits in zigzag
    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
        if (col === 6) {
            col -= 1;
        }
        for (let step = 0; step < size; step += 1) {
            const row = upward ? size - 1 - step : step;
            for (const offset of [0, -1]) {
                const c = col + offset;
                if (!reserved[row][c]) {
                    baseModules[row][c] = bitIdx < bits.length ? bits[bitIdx] === 1 : false;
                    bitIdx += 1;
                }
            }
        }
        upward = !upward;
    }
    let bestMask = 0;
    let bestScore = Number.POSITIVE_INFINITY;
    let bestGrid = baseModules;
    for (let mask = 0; mask < 8; mask += 1) {
        const candidate = baseModules.map((row, r) => row.map((val, c) => (reserved[r][c] ? val : val !== maskCondition(mask, r, c))));
        applyFormatBits(candidate, reserved, mask);
        const score = penaltyScore(candidate);
        if (score < bestScore) {
            bestScore = score;
            bestMask = mask;
            bestGrid = candidate;
        }
    }
    applyFormatBits(bestGrid, reserved, bestMask);
    return bestGrid;
}
function escapeXml(value) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}
/**
 * Merender matriks QR Code menjadi SVG terukur dan aksesibel.
 */
function renderQrSvg(data, options = {}) {
    const matrix = generateQrMatrix(data);
    const margin = options.margin ?? 2;
    const totalModules = matrix.length + margin * 2;
    const pixelSize = options.size ?? 180;
    const ariaLabel = escapeXml(options.label ?? 'Kode QR Verifikasi e-Visa Simulasi');
    const rects = [];
    for (let r = 0; r < matrix.length; r += 1) {
        for (let c = 0; c < matrix.length; c += 1) {
            if (matrix[r][c]) {
                rects.push(`<rect x="${c + margin}" y="${r + margin}" width="1" height="1" fill="#0f172a"/>`);
            }
        }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${totalModules} ${totalModules}" role="img" aria-label="${ariaLabel}"><rect width="${totalModules}" height="${totalModules}" fill="#ffffff"/>${rects.join('')}</svg>`;
}
