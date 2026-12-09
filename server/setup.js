require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

async function ensureDatabase() {
  const url = new URL(process.env.DATABASE_URL);
  const dbName = url.pathname.slice(1);
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Unsafe database name: ${dbName}`);
  }

  const adminUrl = new URL(url.toString());
  adminUrl.pathname = '/postgres';

  const adminPool = new Pool({ connectionString: adminUrl.toString() });
  try {
    const existing = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (existing.rowCount === 0) {
      await adminPool.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Created database "${dbName}".`);
    } else {
      console.log(`Database "${dbName}" already exists.`);
    }
  } finally {
    await adminPool.end();
  }
}

async function applySchema() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(sql);
    console.log('Database schema applied successfully.');
  } finally {
    await pool.end();
  }
}

async function setup() {
  await ensureDatabase();
  await applySchema();
}

if (require.main === module) {
  setup()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Database setup error:', err);
      process.exit(1);
    });
}

module.exports = { ensureDatabase, applySchema, setup };
