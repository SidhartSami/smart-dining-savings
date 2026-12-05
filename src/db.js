import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { schema } from './schema.js';
import { seedDemo } from './seed.js';

async function connect() {
  const url = process.env.DATABASE_URL;
  let db;
  if (url) {
    const { Pool } = await import('pg');
    const pool = new Pool({ connectionString: url, max: 8, connectionTimeoutMillis: 5000 });
    db = {
      query: (sql, args) => pool.query(sql, args),
      exec: (sql) => pool.query(sql),
      async transaction(work) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await work(client);
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      },
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (process.env.DINING_DATA_DIR === 'memory://') {
      db = await PGlite.create('memory://');
    } else {
      const directory = path.resolve(/* turbopackIgnore: true */ process.env.DINING_DATA_DIR || '.data');
      await mkdir(directory, { recursive: true });
      db = await PGlite.create(path.join(directory, 'postgres'));
    }
  }

  await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(815710)');
    if (typeof tx.exec === 'function') await tx.exec(schema);
    else await tx.query(schema);
    if (process.env.DEMO_DATA === '1' || (!url && process.env.DEMO_DATA !== '0')) {
      await seedDemo(tx);
    }
  });
  return db;
}

const connection = Symbol.for('smart-dining.database');

export function database() {
  globalThis[connection] ??= connect().catch((error) => {
    delete globalThis[connection];
    throw error;
  });
  return globalThis[connection];
}

export async function rows(sql, args) {
  return (await (await database()).query(sql, args)).rows;
}
