// Script to run schema.sql against the Neon PostgreSQL database
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sql = readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

try {
  await pool.query(sql);
  console.log('✅ Schema applied successfully!');
  console.log('   Tables created: users, footprint_entries, completed_actions');
} catch (err) {
  console.error('❌ Schema migration failed:', err.message);
  process.exit(1);
} finally {
  await pool.end();
}
