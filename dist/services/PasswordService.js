"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PasswordService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const env_1 = require("../config/env");
class PasswordService {
    saltRounds;
    constructor(saltRounds = env_1.envConfig.bcryptSaltRounds) {
        this.saltRounds = saltRounds;
    }
    async hash(plainPassword) {
        return bcryptjs_1.default.hash(plainPassword, this.saltRounds);
    }
    async verify(plainPassword, passwordHash) {
        return bcryptjs_1.default.compare(plainPassword, passwordHash);
    }
}
exports.PasswordService = PasswordService;
