"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const app_1 = require("./app");
const env_1 = require("./config/env");
const connection_1 = require("./db/connection");
node_fs_1.default.mkdirSync(node_path_1.default.dirname(env_1.envConfig.dbPath), { recursive: true });
node_fs_1.default.mkdirSync(env_1.envConfig.uploadsDir, { recursive: true });
const db = (0, connection_1.getDb)();
const app = (0, app_1.createApp)(db);
const server = app.listen(env_1.envConfig.port, () => {
    console.log(`SDAM VISA berjalan di http://localhost:${env_1.envConfig.port}`);
});
function shutdown() {
    console.log('\nMenutup server SDAM VISA...');
    server.close(() => {
        (0, connection_1.closeDb)();
        console.log('Server dan database berhasil ditutup.');
        process.exit(0);
    });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
