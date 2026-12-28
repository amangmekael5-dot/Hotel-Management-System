const { pool } = require('../config/database');

async function createNotification({
  type = 'system',
  severity = 'info',
  title,
  message,
  targetRoles = ['admin', 'manager'],
  link = null,
}, conn = pool) {
  try {
    await conn.query(
      `INSERT INTO notifications (type, severity, title, message, target_roles, link, is_read)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [type, severity, String(title).slice(0, 160), String(message), JSON.stringify(targetRoles), link]
    );
  } catch (err) {
    console.error('Notification error:', err.message);
  }
}

module.exports = { createNotification };
