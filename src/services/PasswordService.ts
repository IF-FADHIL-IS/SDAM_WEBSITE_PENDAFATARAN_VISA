import bcrypt from 'bcryptjs';
import { envConfig } from '../config/env';

export class PasswordService {
  constructor(private readonly saltRounds: number = envConfig.bcryptSaltRounds) {}

  async hash(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, this.saltRounds);
  }

  async verify(plainPassword: string, passwordHash: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, passwordHash);
  }
}
