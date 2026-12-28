const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = require('./app');
const { testConnection } = require('./config/database');

const PORT = Number(process.env.PORT || 5000);

async function start() {
  try {
    await testConnection();
    console.log('MySQL database connection established.');
  } catch (err) {
    console.warn(`Warning: Could not verify MySQL connection on startup (${err.message}).`);
    console.warn('Make sure MySQL/MariaDB is running and run `npm run db:init` if needed.');
  }

  app.listen(PORT, () => {
    console.log(`Aurelia Grand HMS API listening on http://localhost:${PORT}`);
  });
}

start();
