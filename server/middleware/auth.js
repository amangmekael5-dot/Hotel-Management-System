const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const { safeJsonParse } = require('../utils/helpers');

const JWT_SECRET = process.env.JWT_SECRET || 'aurelia_grand_fallback_secret';

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required. Please sign in.' });
    }

    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, JWT_SECRET);

    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.avatar_url, u.is_active, u.role_id,
              r.name AS role_name, r.display_name AS role_display_name, r.permissions
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? LIMIT 1`,
      [decoded.id]
    );

    if (!rows.length) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ message: 'Your account has been deactivated. Contact an administrator.' });
    }

    req.user = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      avatar_url: user.avatar_url,
      role_id: user.role_id,
      role: user.role_name,
      role_display_name: user.role_display_name,
      permissions: safeJsonParse(user.permissions, {}),
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired. Please sign in again.' });
    }
    return res.status(401).json({ message: 'Invalid authentication token.' });
  }
}

function authorize(moduleName, action = 'read') {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (req.user.role === 'admin') {
      return next();
    }
    const perms = req.user.permissions || {};
    const modulePerm = perms[moduleName];

    if (modulePerm === true) return next();
    if (Array.isArray(modulePerm) && modulePerm.includes(action)) return next();

    return res.status(403).json({
      message: `Access denied. You do not have permission to ${action} ${moduleName}.`,
    });
  };
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient role privileges for this action.' });
    }
    next();
  };
}

module.exports = { authenticate, authorize, requireRole, JWT_SECRET };
