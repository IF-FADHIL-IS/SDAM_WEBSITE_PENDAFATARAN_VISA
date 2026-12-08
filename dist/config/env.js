"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.envConfig = void 0;
const path_1 = __importDefault(require("path"));
const projectRoot = path_1.default.resolve(__dirname, '..', '..');
exports.envConfig = {
    port: Number(process.env.PORT ?? 3000),
    sessionSecret: process.env.SESSION_SECRET ?? 'sdam-visa-local-prototype-secret',
    dbPath: process.env.DB_PATH ?? path_1.default.join(projectRoot, 'storage', 'database', 'sdam_visa.sqlite'),
    uploadsDir: process.env.UPLOADS_DIR ?? path_1.default.join(projectRoot, 'storage', 'uploads'),
    bcryptSaltRounds: 10
};
