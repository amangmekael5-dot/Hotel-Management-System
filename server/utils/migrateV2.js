const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function migrateV2() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });
  try {
    const sql = fs.readFileSync(path.resolve(__dirname, '../../database/migration_v2.sql'), 'utf8');
    console.log('Applying database/migration_v2.sql...');
    await connection.query(sql);
    console.log('Migration v2 applied successfully! All new tables and seed data are ready.');
  } finally {
    await connection.end();
  }
}

migrateV2().catch((err) => {
  console.error('Migration failed:', err.code, err.message);
  process.exit(1);
});
