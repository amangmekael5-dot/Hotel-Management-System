const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function initDb() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = Number(process.env.DB_PORT || 3306);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'hotel_management_system';

  console.log(`Connecting to MySQL at ${host}:${port} as ${user}...`);
  const connection = await mysql.createConnection({ host, port, user, password, multipleStatements: true });

  try {
    const schemaSql = fs.readFileSync(path.resolve(__dirname, '../../database/schema.sql'), 'utf8');
    console.log('Executing schema.sql...');
    await connection.query(schemaSql);

    const seedSql = fs.readFileSync(path.resolve(__dirname, '../../database/seed.sql'), 'utf8');
    console.log('Executing seed.sql...');
    await connection.query(seedSql);

    const freshHash = await bcrypt.hash('Admin@123', 10);
    await connection.query(`USE \`${dbName}\``);
    await connection.query('UPDATE users SET password_hash = ?', [freshHash]);

    const migrationPath = path.resolve(__dirname, '../../database/migration_v2.sql');
    if (fs.existsSync(migrationPath)) {
      console.log('Executing migration_v2.sql...');
      await connection.query(fs.readFileSync(migrationPath, 'utf8'));
    }

    console.log('Database initialized successfully with Phase 2 extensions!');
  } finally {
    await connection.end();
  }
}

initDb().catch((err) => {
  console.error('Failed to initialize database:', err.message);
  process.exit(1);
});
