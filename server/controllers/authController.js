const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { pool } = require('../config/database');
const { JWT_SECRET } = require('../middleware/auth');
const { isValidEmail, safeJsonParse, logAudit, getClientIp } = require('../utils/helpers');

function signToken(user, rememberMe = false) {
  const expiresIn = rememberMe
    ? process.env.JWT_REMEMBER_EXPIRES_IN || '30d'
    : process.env.JWT_EXPIRES_IN || '1d';
  return jwt.sign({ id: user.id, role: user.role_name }, JWT_SECRET, { expiresIn });
}

function serializeUser(row) {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    avatar_url: row.avatar_url,
    is_active: Boolean(row.is_active),
    role_id: row.role_id,
    role: row.role_name,
    role_display_name: row.role_display_name,
    permissions: safeJsonParse(row.permissions, {}),
    last_login: row.last_login,
  };
}

async function login(req, res, next) {
  try {
    const { email, password, rememberMe } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const [rows] = await pool.query(
      `SELECT u.*, r.name AS role_name, r.display_name AS role_display_name, r.permissions
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.email = ? LIMIT 1`,
      [String(email).trim().toLowerCase()]
    );

    if (!rows.length) {
      await pool.query(
        'INSERT INTO login_attempts (email, ip_address, user_agent, success, reason) VALUES (?, ?, ?, 0, ?)',
        [String(email).trim().toLowerCase(), getClientIp(req), req.headers['user-agent'] || null, 'User not found']
      ).catch(() => {});
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = rows[0];
    if (!user.is_active) {
      await pool.query(
        'INSERT INTO login_attempts (email, ip_address, user_agent, success, reason) VALUES (?, ?, ?, 0, ?)',
        [user.email, getClientIp(req), req.headers['user-agent'] || null, 'Account deactivated']
      ).catch(() => {});
      return res.status(403).json({ message: 'Account is deactivated. Please contact your administrator.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      await pool.query(
        'INSERT INTO login_attempts (email, ip_address, user_agent, success, reason) VALUES (?, ?, ?, 0, ?)',
        [user.email, getClientIp(req), req.headers['user-agent'] || null, 'Invalid password']
      ).catch(() => {});
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    await pool.query(
      'INSERT INTO login_attempts (email, ip_address, user_agent, success, reason) VALUES (?, ?, ?, 1, ?)',
      [user.email, getClientIp(req), req.headers['user-agent'] || null, 'Success']
    ).catch(() => {});

    await pool.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);
    const token = signToken(user, Boolean(rememberMe));

    await logAudit({
      userId: user.id,
      action: 'LOGIN',
      entityType: 'user',
      entityId: user.id,
      details: { rememberMe: Boolean(rememberMe) },
      ipAddress: getClientIp(req),
    });

    res.json({
      message: 'Signed in successfully.',
      token,
      user: serializeUser({ ...user, last_login: new Date().toISOString() }),
    });
  } catch (err) {
    next(err);
  }
}

async function register(req, res, next) {
  try {
    const { full_name, email, phone, password } = req.body || {};
    if (!full_name || String(full_name).trim().length < 2) {
      return res.status(400).json({ message: 'Full name must be at least 2 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }
    if (!password || String(password).length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters long.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
    if (existing.length) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // Default self-registered users to receptionist role (least privilege)
    const [roleRows] = await pool.query("SELECT id FROM roles WHERE name = 'receptionist' LIMIT 1");
    const roleId = roleRows[0]?.id || 1;
    const hash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      `INSERT INTO users (role_id, full_name, email, phone, password_hash, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [roleId, String(full_name).trim(), cleanEmail, phone ? String(phone).trim() : null, hash]
    );

    const [newRows] = await pool.query(
      `SELECT u.*, r.name AS role_name, r.display_name AS role_display_name, r.permissions
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? LIMIT 1`,
      [result.insertId]
    );

    const user = newRows[0];
    const token = signToken(user, false);

    await logAudit({
      userId: user.id,
      action: 'REGISTER',
      entityType: 'user',
      entityId: user.id,
      details: { email: cleanEmail },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body || {};
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const [rows] = await pool.query('SELECT id, email FROM users WHERE email = ? LIMIT 1', [cleanEmail]);

    if (!rows.length) {
      // Return generic success message to prevent email enumeration
      return res.json({
        message: 'If an account matches that email, a password reset token has been issued.',
      });
    }

    const resetToken = crypto.randomBytes(24).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    await pool.query(
      'UPDATE users SET reset_token = ?, reset_token_expires = DATE_ADD(NOW(), INTERVAL 1 HOUR) WHERE id = ?',
      [hashedToken, rows[0].id]
    );

    await logAudit({
      userId: rows[0].id,
      action: 'REQUEST_PASSWORD_RESET',
      entityType: 'user',
      entityId: rows[0].id,
      ipAddress: getClientIp(req),
    });

    // In local dev mode return the token directly so the flow can be tested without SMTP
    const payload = {
      message: 'Password reset instructions generated. Use the reset code within 1 hour.',
    };
    if ((process.env.NODE_ENV || 'development') !== 'production') {
      payload.resetToken = resetToken;
    }

    res.json(payload);
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body || {};
    if (!token) {
      return res.status(400).json({ message: 'Reset token is required.' });
    }
    if (!password || String(password).length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters.' });
    }

    const hashedToken = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
    const [rows] = await pool.query(
      `SELECT id FROM users
       WHERE reset_token = ? AND reset_token_expires > NOW()
       LIMIT 1`,
      [hashedToken]
    );

    if (!rows.length) {
      return res.status(400).json({ message: 'Reset token is invalid or has expired.' });
    }

    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?',
      [hash, rows[0].id]
    );

    await logAudit({
      userId: rows[0].id,
      action: 'RESET_PASSWORD',
      entityType: 'user',
      entityId: rows[0].id,
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Password reset successfully. You can now sign in.' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.json({ user: req.user });
}

async function updateProfile(req, res, next) {
  try {
    const { full_name, phone } = req.body || {};
    if (!full_name || String(full_name).trim().length < 2) {
      return res.status(400).json({ message: 'Full name must be at least 2 characters.' });
    }

    await pool.query('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
      String(full_name).trim(),
      phone ? String(phone).trim() : null,
      req.user.id,
    ]);

    const [rows] = await pool.query(
      `SELECT u.*, r.name AS role_name, r.display_name AS role_display_name, r.permissions
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? LIMIT 1`,
      [req.user.id]
    );

    res.json({ message: 'Profile updated successfully.', user: serializeUser(rows[0]) });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required.' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters.' });
    }

    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    const match = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!match) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);

    await logAudit({
      userId: req.user.id,
      action: 'CHANGE_PASSWORD',
      entityType: 'user',
      entityId: req.user.id,
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, register, forgotPassword, resetPassword, me, updateProfile, changePassword };
