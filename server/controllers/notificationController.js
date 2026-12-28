const { pool } = require('../config/database');
const { safeJsonParse, parsePagination, buildPaginationMeta } = require('../utils/helpers');

function matchesRole(notif, role) {
  if (role === 'admin') return true;
  const targets = safeJsonParse(notif.target_roles, null);
  if (!targets || !Array.isArray(targets) || !targets.length) return true;
  return targets.includes(role);
}

async function listNotifications(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination({ ...req.query, limit: req.query.limit || 20 });
    const { type, unread_only } = req.query;
    const role = req.user.role;

    const conditions = [];
    const params = [];
    if (type && type !== 'all') {
      conditions.push('type = ?');
      params.push(type);
    }
    if (unread_only === '1' || unread_only === 'true') {
      conditions.push('is_read = 0');
    }
    if (role !== 'admin') {
      conditions.push('(target_roles IS NULL OR JSON_CONTAINS(target_roles, ?))');
      params.push(JSON.stringify(role));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM notifications ${where}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM notifications ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const unreadCond = role !== 'admin' ? 'WHERE is_read = 0 AND (target_roles IS NULL OR JSON_CONTAINS(target_roles, ?))' : 'WHERE is_read = 0';
    const unreadParams = role !== 'admin' ? [JSON.stringify(role)] : [];
    const [[{ unread_count }]] = await pool.query(`SELECT COUNT(*) AS unread_count FROM notifications ${unreadCond}`, unreadParams);

    res.json({
      data: rows.filter((n) => matchesRole(n, role)).map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
      unread_count: Number(unread_count || 0),
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    await pool.query(
      'UPDATE notifications SET is_read = 1, read_by = ?, read_at = NOW() WHERE id = ?',
      [req.user.id, req.params.id]
    );
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    const role = req.user.role;
    if (role === 'admin') {
      await pool.query('UPDATE notifications SET is_read = 1, read_by = ?, read_at = NOW() WHERE is_read = 0', [req.user.id]);
    } else {
      await pool.query(
        'UPDATE notifications SET is_read = 1, read_by = ?, read_at = NOW() WHERE is_read = 0 AND (target_roles IS NULL OR JSON_CONTAINS(target_roles, ?))',
        [req.user.id, JSON.stringify(role)]
      );
    }
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listNotifications, markAsRead, markAllAsRead };
