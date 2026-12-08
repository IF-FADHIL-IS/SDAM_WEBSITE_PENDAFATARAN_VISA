import { DatabaseSync } from 'node:sqlite';
import { createConnection, applySchema } from '../../src/db/connection';
import { seedDatabase } from '../../src/db/seed';

export function createTestDb(options: { seed?: boolean } = {}): DatabaseSync {
  const db = createConnection(':memory:');
  applySchema(db);
  if (options.seed) {
    seedDatabase(db);
  }
  return db;
}
