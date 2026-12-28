const { pool } = require('../config/database');
const { generateCode, parsePagination, buildPaginationMeta } = require('../utils/helpers');
const { createNotification } = require('../services/notificationService');

async function listReviews(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { service_area, rating } = req.query;
    const conditions = [];
    const params = [];
    if (service_area && service_area !== 'all') {
      conditions.push('rv.service_area = ?');
      params.push(service_area);
    }
    if (rating && rating !== 'all') {
      conditions.push('rv.rating = ?');
      params.push(Number(rating));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM reviews rv ${where}`, params);
    const [rows] = await pool.query(
      `SELECT rv.*, CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
              res.booking_code, u.full_name AS responded_by_name
       FROM reviews rv
       LEFT JOIN guests g ON g.id = rv.guest_id
       LEFT JOIN reservations res ON res.id = rv.reservation_id
       LEFT JOIN users u ON u.id = rv.responded_by
       ${where}
       ORDER BY rv.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [[stats]] = await pool.query(
      `SELECT COUNT(*) AS total_reviews,
              COALESCE(AVG(rating), 0) AS avg_rating,
              COUNT(CASE WHEN rating >= 4 THEN 1 END) AS positive_reviews
       FROM reviews`
    );

    res.json({
      data: rows,
      stats: {
        total_reviews: Number(stats.total_reviews || 0),
        avg_rating: Number(Number(stats.avg_rating || 0).toFixed(2)),
        satisfaction_pct: stats.total_reviews > 0 ? Math.round((stats.positive_reviews / stats.total_reviews) * 100) : 0,
      },
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function createReview(req, res, next) {
  try {
    const { guest_id = null, reservation_id = null, service_area = 'overall', rating, title = '', comment = '' } = req.body || {};
    const score = Number(rating);
    if (!Number.isFinite(score) || score < 1 || score > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5 stars.' });
    }
    const [result] = await pool.query(
      `INSERT INTO reviews (guest_id, reservation_id, service_area, rating, title, comment, status)
       VALUES (?, ?, ?, ?, ?, ?, 'published')`,
      [guest_id ? Number(guest_id) : null, reservation_id ? Number(reservation_id) : null, service_area, score, title || null, comment || null]
    );
    if (score <= 2) {
      await createNotification({
        type: 'feedback',
        severity: 'warning',
        title: `Low Guest Rating (${score}★)`,
        message: title || 'A guest submitted a low satisfaction review requiring attention.',
        targetRoles: ['admin', 'manager'],
        link: '/feedback',
      });
    }
    res.status(201).json({ message: 'Guest review recorded.', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function respondToReview(req, res, next) {
  try {
    const { management_response } = req.body || {};
    if (!management_response || !String(management_response).trim()) {
      return res.status(400).json({ message: 'Response message is required.' });
    }
    await pool.query(
      'UPDATE reviews SET management_response = ?, responded_by = ?, responded_at = NOW() WHERE id = ?',
      [String(management_response).trim(), req.user.id, req.params.id]
    );
    res.json({ message: 'Management response saved.' });
  } catch (err) {
    next(err);
  }
}

async function listComplaints(req, res, next) {
  try {
    const { status } = req.query;
    const where = status && status !== 'all' ? 'WHERE c.status = ?' : '';
    const params = status && status !== 'all' ? [status] : [];
    const [rows] = await pool.query(
      `SELECT c.*, CONCAT(g.first_name,' ',g.last_name) AS guest_name,
              r.room_number, u.full_name AS assigned_to_name
       FROM complaints c
       LEFT JOIN guests g ON g.id = c.guest_id
       LEFT JOIN rooms r ON r.id = c.room_id
       LEFT JOIN users u ON u.id = c.assigned_to
       ${where}
       ORDER BY FIELD(c.status,'open','investigating','resolved','closed'),
                FIELD(c.severity,'critical','high','medium','low'),
                c.created_at DESC`,
      params
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
}

async function createComplaint(req, res, next) {
  try {
    const { guest_id = null, reservation_id = null, room_id = null, category = 'service', severity = 'medium', subject, description } = req.body || {};
    if (!subject || !description) return res.status(400).json({ message: 'Subject and description are required.' });
    const code = generateCode('CMP');
    const [result] = await pool.query(
      `INSERT INTO complaints (complaint_code, guest_id, reservation_id, room_id, category, severity, subject, description, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
      [code, guest_id ? Number(guest_id) : null, reservation_id ? Number(reservation_id) : null, room_id ? Number(room_id) : null, category, severity, String(subject).trim(), String(description).trim()]
    );
    await createNotification({
      type: 'feedback',
      severity: ['high', 'critical'].includes(severity) ? 'urgent' : 'warning',
      title: `Guest Complaint ${code}`,
      message: subject,
      targetRoles: ['admin', 'manager', 'receptionist'],
      link: '/feedback',
    });
    res.status(201).json({ message: `Complaint ${code} registered.`, data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function updateComplaint(req, res, next) {
  try {
    const { status, resolution_note } = req.body || {};
    const valid = ['open', 'investigating', 'resolved', 'closed'];
    const [rows] = await pool.query('SELECT * FROM complaints WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Complaint not found.' });
    const nextStatus = status && valid.includes(status) ? status : rows[0].status;
    const resolvedAt = ['resolved', 'closed'].includes(nextStatus) && !rows[0].resolved_at ? new Date() : rows[0].resolved_at;
    await pool.query(
      'UPDATE complaints SET status = ?, resolution_note = ?, assigned_to = COALESCE(assigned_to, ?), resolved_at = ? WHERE id = ?',
      [nextStatus, resolution_note !== undefined ? resolution_note : rows[0].resolution_note, req.user.id, resolvedAt, req.params.id]
    );
    res.json({ message: 'Complaint updated.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listReviews, createReview, respondToReview, listComplaints, createComplaint, updateComplaint };
