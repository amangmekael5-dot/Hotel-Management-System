const { pool } = require('../config/database');
const { generateCode, parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');

async function listGuests(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, is_vip } = req.query;

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push(`(
        g.guest_code LIKE ?
        OR CONCAT(g.first_name, ' ', g.last_name) LIKE ?
        OR g.email LIKE ?
        OR g.phone LIKE ?
        OR g.id_number LIKE ?
      )`);
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s, s);
    }
    if (is_vip === '1' || is_vip === 'true') {
      conditions.push('g.is_vip = 1');
    } else if (is_vip === '0' || is_vip === 'false') {
      conditions.push('g.is_vip = 0');
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM guests g ${where}`, params);

    const [rows] = await pool.query(
      `SELECT g.*,
              COUNT(DISTINCT res.id) AS total_bookings,
              COALESCE(SUM(CASE WHEN res.status <> 'cancelled' THEN res.amount_paid ELSE 0 END), 0) AS total_spent,
              MAX(res.check_in_date) AS last_visit
       FROM guests g
       LEFT JOIN reservations res ON res.guest_id = g.id
       ${where}
       GROUP BY g.id
       ORDER BY g.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      data: rows.map((r) => ({ ...r, is_vip: Boolean(r.is_vip), total_bookings: Number(r.total_bookings), total_spent: Number(r.total_spent) })),
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function getGuest(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM guests WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ message: 'Guest not found.' });
    }

    const [bookings] = await pool.query(
      `SELECT res.*, r.room_number, rt.name AS room_type_name
       FROM reservations res
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       WHERE res.guest_id = ?
       ORDER BY res.check_in_date DESC`,
      [req.params.id]
    );

    const [payments] = await pool.query(
      `SELECT p.*, res.booking_code
       FROM payments p
       INNER JOIN reservations res ON res.id = p.reservation_id
       WHERE p.guest_id = ?
       ORDER BY p.payment_date DESC`,
      [req.params.id]
    );

    const stayHistory = bookings.filter((b) => b.actual_check_in || b.actual_check_out);

    res.json({
      data: {
        ...rows[0],
        is_vip: Boolean(rows[0].is_vip),
        bookings,
        stay_history: stayHistory,
        payments,
        total_spent: payments
          .filter((p) => ['completed', 'partial'].includes(p.status))
          .reduce((acc, p) => acc + Number(p.amount), 0),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createGuest(req, res, next) {
  try {
    const {
      first_name,
      last_name,
      email,
      phone,
      id_type = 'passport',
      id_number,
      nationality,
      address,
      date_of_birth,
      is_vip = false,
      notes,
    } = req.body || {};

    if (!first_name || !last_name) {
      return res.status(400).json({ message: 'First name and last name are required.' });
    }
    if (!phone) {
      return res.status(400).json({ message: 'Phone number is required.' });
    }

    const guestCode = generateCode('GST');
    const [result] = await pool.query(
      `INSERT INTO guests (
        guest_code, first_name, last_name, email, phone, id_type, id_number,
        nationality, address, date_of_birth, is_vip, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        guestCode,
        String(first_name).trim(),
        String(last_name).trim(),
        email ? String(email).trim().toLowerCase() : null,
        String(phone).trim(),
        id_type || 'passport',
        id_number ? String(id_number).trim() : null,
        nationality ? String(nationality).trim() : null,
        address ? String(address).trim() : null,
        date_of_birth || null,
        is_vip ? 1 : 0,
        notes ? String(notes).trim() : null,
      ]
    );

    await logAudit({
      userId: req.user.id,
      action: 'CREATE_GUEST',
      entityType: 'guest',
      entityId: result.insertId,
      details: { guest_code: guestCode, name: `${first_name} ${last_name}` },
      ipAddress: getClientIp(req),
    });

    const [created] = await pool.query('SELECT * FROM guests WHERE id = ?', [result.insertId]);
    res.status(201).json({
      message: 'Guest registered successfully.',
      data: { ...created[0], is_vip: Boolean(created[0].is_vip) },
    });
  } catch (err) {
    next(err);
  }
}

async function updateGuest(req, res, next) {
  try {
    const id = req.params.id;
    const [existingRows] = await pool.query('SELECT * FROM guests WHERE id = ? LIMIT 1', [id]);
    if (!existingRows.length) {
      return res.status(404).json({ message: 'Guest not found.' });
    }
    const cur = existingRows[0];
    const {
      first_name,
      last_name,
      email,
      phone,
      id_type,
      id_number,
      nationality,
      address,
      date_of_birth,
      is_vip,
      loyalty_points,
      notes,
    } = req.body || {};

    await pool.query(
      `UPDATE guests
       SET first_name = ?, last_name = ?, email = ?, phone = ?, id_type = ?, id_number = ?,
           nationality = ?, address = ?, date_of_birth = ?, is_vip = ?, loyalty_points = ?, notes = ?
       WHERE id = ?`,
      [
        first_name !== undefined ? String(first_name).trim() : cur.first_name,
        last_name !== undefined ? String(last_name).trim() : cur.last_name,
        email !== undefined ? (email ? String(email).trim().toLowerCase() : null) : cur.email,
        phone !== undefined ? String(phone).trim() : cur.phone,
        id_type !== undefined ? id_type : cur.id_type,
        id_number !== undefined ? (id_number || null) : cur.id_number,
        nationality !== undefined ? (nationality || null) : cur.nationality,
        address !== undefined ? (address || null) : cur.address,
        date_of_birth !== undefined ? (date_of_birth || null) : cur.date_of_birth,
        is_vip !== undefined ? (is_vip ? 1 : 0) : cur.is_vip,
        loyalty_points !== undefined ? Math.max(0, Number(loyalty_points)) : cur.loyalty_points,
        notes !== undefined ? (notes || null) : cur.notes,
        id,
      ]
    );

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_GUEST',
      entityType: 'guest',
      entityId: id,
      ipAddress: getClientIp(req),
    });

    const [updated] = await pool.query('SELECT * FROM guests WHERE id = ?', [id]);
    res.json({
      message: 'Guest details updated successfully.',
      data: { ...updated[0], is_vip: Boolean(updated[0].is_vip) },
    });
  } catch (err) {
    next(err);
  }
}

async function deleteGuest(req, res, next) {
  try {
    const id = req.params.id;
    const [active] = await pool.query(
      `SELECT id FROM reservations WHERE guest_id = ? AND status IN ('pending', 'confirmed', 'checked_in') LIMIT 1`,
      [id]
    );
    if (active.length) {
      return res.status(409).json({ message: 'Cannot delete a guest who has active or upcoming reservations.' });
    }

    await pool.query('DELETE FROM guests WHERE id = ?', [id]);

    await logAudit({
      userId: req.user.id,
      action: 'DELETE_GUEST',
      entityType: 'guest',
      entityId: id,
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Guest deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listGuests, getGuest, createGuest, updateGuest, deleteGuest };
