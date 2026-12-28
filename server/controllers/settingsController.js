const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { isValidEmail, safeJsonParse, parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');

async function getHotelSettings(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM hotel_settings ORDER BY id ASC LIMIT 1');
    res.json({ data: rows[0] || {} });
  } catch (err) {
    next(err);
  }
}

async function getPublicBranding(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT hotel_name, tagline, logo_url, currency_code, currency_symbol,
              secondary_currency_code, secondary_currency_symbol, exchange_rate_to_usd,
              timezone, default_language
       FROM hotel_settings ORDER BY id ASC LIMIT 1`
    );
    res.json({
      data: rows[0] || {
        hotel_name: 'Aurelia Grand Hotel',
        logo_url: '/logo.png',
        currency_code: 'ETB',
        currency_symbol: 'ETB ',
        secondary_currency_code: 'USD',
        secondary_currency_symbol: '$',
        exchange_rate_to_usd: 125,
        timezone: 'Africa/Addis_Ababa',
        default_language: 'en',
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateHotelSettings(req, res, next) {
  try {
    const [existingRows] = await pool.query('SELECT * FROM hotel_settings ORDER BY id ASC LIMIT 1');
    const cur = existingRows[0] || {};
    const {
      hotel_name,
      tagline,
      email,
      phone,
      website,
      address,
      city,
      country,
      tin_number,
      currency_code,
      currency_symbol,
      secondary_currency_code,
      secondary_currency_symbol,
      exchange_rate_to_usd,
      tax_rate,
      service_charge_rate,
      check_in_time,
      check_out_time,
      receipt_footer,
      date_format,
      timezone,
      default_language,
    } = req.body || {};

    const logoUrl = req.file ? `/uploads/branding/${req.file.filename}` : cur.logo_url || '/logo.png';

    if (existingRows.length) {
      await pool.query(
        `UPDATE hotel_settings
         SET hotel_name = ?, tagline = ?, email = ?, phone = ?, website = ?, address = ?, city = ?, country = ?, tin_number = ?,
             logo_url = ?, currency_code = ?, currency_symbol = ?,
             secondary_currency_code = ?, secondary_currency_symbol = ?, exchange_rate_to_usd = ?,
             tax_rate = ?, service_charge_rate = ?,
             check_in_time = ?, check_out_time = ?, receipt_footer = ?, date_format = ?, timezone = ?, default_language = ?
         WHERE id = ?`,
        [
          hotel_name ?? cur.hotel_name,
          tagline ?? cur.tagline,
          email ?? cur.email,
          phone ?? cur.phone,
          website ?? cur.website,
          address ?? cur.address,
          city ?? cur.city,
          country ?? cur.country,
          tin_number ?? cur.tin_number,
          logoUrl,
          currency_code ?? cur.currency_code,
          currency_symbol ?? cur.currency_symbol,
          secondary_currency_code ?? cur.secondary_currency_code ?? 'USD',
          secondary_currency_symbol ?? cur.secondary_currency_symbol ?? '$',
          exchange_rate_to_usd !== undefined ? Number(exchange_rate_to_usd) : (cur.exchange_rate_to_usd ?? 125),
          tax_rate !== undefined ? Number(tax_rate) : cur.tax_rate,
          service_charge_rate !== undefined ? Number(service_charge_rate) : cur.service_charge_rate,
          check_in_time ?? cur.check_in_time,
          check_out_time ?? cur.check_out_time,
          receipt_footer ?? cur.receipt_footer,
          date_format ?? cur.date_format,
          timezone ?? cur.timezone ?? 'Africa/Addis_Ababa',
          default_language ?? cur.default_language ?? 'en',
          cur.id,
        ]
      );
    }

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_SETTINGS',
      entityType: 'hotel_settings',
      entityId: cur.id || 1,
      details: { hotel_name: hotel_name ?? cur.hotel_name, tax_rate, service_charge_rate },
      ipAddress: getClientIp(req),
    });

    const [updated] = await pool.query('SELECT * FROM hotel_settings ORDER BY id ASC LIMIT 1');
    res.json({ message: 'Hotel settings saved successfully.', data: updated[0] });
  } catch (err) {
    next(err);
  }
}

// Users CRUD
async function listUsers(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.last_login, u.created_at,
              u.role_id, r.name AS role_name, r.display_name AS role_display_name
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       ORDER BY u.created_at DESC`
    );
    res.json({ data: rows.map((u) => ({ ...u, is_active: Boolean(u.is_active) })) });
  } catch (err) {
    next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const { full_name, email, phone, password, role_id, is_active = true } = req.body || {};
    if (!full_name || !isValidEmail(email) || !password || String(password).length < 8 || !role_id) {
      return res.status(400).json({ message: 'Valid name, email, role, and password (min 8 chars) are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const hash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [Number(role_id), String(full_name).trim(), cleanEmail, phone || null, hash, is_active ? 1 : 0]
    );

    await logAudit({
      userId: req.user.id,
      action: 'CREATE_USER',
      entityType: 'user',
      entityId: result.insertId,
      details: { email: cleanEmail, role_id },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ message: 'Staff account created successfully.', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const id = req.params.id;
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const cur = rows[0];
    const { full_name, email, phone, role_id, is_active, password } = req.body || {};

    let nextHash = cur.password_hash;
    if (password && String(password).length >= 8) {
      nextHash = await bcrypt.hash(password, 10);
    }

    await pool.query(
      `UPDATE users SET full_name = ?, email = ?, phone = ?, role_id = ?, is_active = ?, password_hash = ?
       WHERE id = ?`,
      [
        full_name !== undefined ? String(full_name).trim() : cur.full_name,
        email !== undefined ? String(email).trim().toLowerCase() : cur.email,
        phone !== undefined ? (phone || null) : cur.phone,
        role_id !== undefined ? Number(role_id) : cur.role_id,
        is_active !== undefined ? (is_active ? 1 : 0) : cur.is_active,
        nextHash,
        id,
      ]
    );

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_USER',
      entityType: 'user',
      entityId: id,
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Staff account updated successfully.' });
  } catch (err) {
    next(err);
  }
}

async function deleteUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own active account.' });
    }
    await pool.query('DELETE FROM users WHERE id = ?', [id]);
    await logAudit({
      userId: req.user.id,
      action: 'DELETE_USER',
      entityType: 'user',
      entityId: id,
      ipAddress: getClientIp(req),
    });
    res.json({ message: 'User account removed.' });
  } catch (err) {
    next(err);
  }
}

// Roles & permissions
async function listRoles(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, COUNT(u.id) AS user_count
       FROM roles r
       LEFT JOIN users u ON u.role_id = r.id
       GROUP BY r.id
       ORDER BY r.id ASC`
    );
    res.json({
      data: rows.map((r) => ({ ...r, is_system: Boolean(r.is_system), permissions: safeJsonParse(r.permissions, {}) })),
    });
  } catch (err) {
    next(err);
  }
}

async function updateRolePermissions(req, res, next) {
  try {
    const id = req.params.id;
    const { display_name, description, permissions } = req.body || {};
    const [rows] = await pool.query('SELECT * FROM roles WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Role not found.' });
    }
    const cur = rows[0];
    await pool.query(
      `UPDATE roles SET display_name = ?, description = ?, permissions = ? WHERE id = ?`,
      [display_name ?? cur.display_name, description ?? cur.description, JSON.stringify(permissions || {}), id]
    );

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_ROLE_PERMISSIONS',
      entityType: 'role',
      entityId: id,
      details: { role: cur.name },
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Role permissions updated successfully.' });
  } catch (err) {
    next(err);
  }
}

// Services catalog
async function listServices(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM services ORDER BY category ASC, name ASC');
    res.json({ data: rows.map((s) => ({ ...s, is_active: Boolean(s.is_active) })) });
  } catch (err) {
    next(err);
  }
}

async function createService(req, res, next) {
  try {
    const { name, category = 'general', price, description, is_active = true } = req.body || {};
    if (!name || Number(price) < 0) {
      return res.status(400).json({ message: 'Service name and non-negative price are required.' });
    }
    const [result] = await pool.query(
      'INSERT INTO services (name, category, price, description, is_active) VALUES (?, ?, ?, ?, ?)',
      [String(name).trim(), category, Number(price), description || null, is_active ? 1 : 0]
    );
    res.status(201).json({ message: 'Service added.', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function deleteService(req, res, next) {
  try {
    await pool.query('DELETE FROM services WHERE id = ?', [req.params.id]);
    res.json({ message: 'Service deleted.' });
  } catch (err) {
    next(err);
  }
}

// Audit logs
async function listAuditLogs(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM audit_logs');
    const [rows] = await pool.query(
      `SELECT al.*, u.full_name AS user_name, u.email AS user_email
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.created_at DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    res.json({
      data: rows.map((r) => ({ ...r, details: safeJsonParse(r.details, null) })),
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getHotelSettings,
  getPublicBranding,
  updateHotelSettings,
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  listRoles,
  updateRolePermissions,
  listServices,
  createService,
  deleteService,
  listAuditLogs,
};
