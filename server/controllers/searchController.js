const { pool } = require('../config/database');

function canRead(user, moduleName) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const perm = user.permissions?.[moduleName];
  if (perm === true) return true;
  return Array.isArray(perm) && perm.includes('read');
}

async function globalSearch(req, res, next) {
  try {
    const raw = String(req.query.q || '').trim();
    if (!raw || raw.length < 1) {
      return res.json({
        query: '',
        rooms: [],
        reservations: [],
        guests: [],
        payments: [],
        total: 0,
      });
    }

    const like = `%${raw}%`;
    const limit = Math.min(10, Math.max(1, parseInt(req.query.limit, 10) || 5));

    const tasks = {
      rooms: canRead(req.user, 'rooms')
        ? pool.query(
            `SELECT r.id, r.room_number, r.floor, r.price_per_night, r.status, rt.name AS room_type_name
             FROM rooms r
             INNER JOIN room_types rt ON rt.id = r.room_type_id
             WHERE r.is_active = 1
               AND (r.room_number LIKE ? OR rt.name LIKE ? OR r.status LIKE ? OR r.description LIKE ?)
             ORDER BY r.room_number ASC
             LIMIT ?`,
            [like, like, like, like, limit]
          )
        : Promise.resolve([[]]),

      reservations: canRead(req.user, 'reservations')
        ? pool.query(
            `SELECT res.id, res.booking_code, res.check_in_date, res.check_out_date, res.status, res.total_amount,
                    CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
                    r.room_number
             FROM reservations res
             INNER JOIN guests g ON g.id = res.guest_id
             INNER JOIN rooms r ON r.id = res.room_id
             WHERE res.booking_code LIKE ?
                OR CONCAT(g.first_name, ' ', g.last_name) LIKE ?
                OR g.email LIKE ?
                OR g.phone LIKE ?
                OR r.room_number LIKE ?
                OR res.status LIKE ?
             ORDER BY res.created_at DESC
             LIMIT ?`,
            [like, like, like, like, like, like, limit]
          )
        : Promise.resolve([[]]),

      guests: canRead(req.user, 'guests')
        ? pool.query(
            `SELECT id, guest_code, first_name, last_name, email, phone, nationality, is_vip
             FROM guests
             WHERE guest_code LIKE ?
                OR CONCAT(first_name, ' ', last_name) LIKE ?
                OR email LIKE ?
                OR phone LIKE ?
                OR id_number LIKE ?
                OR nationality LIKE ?
             ORDER BY is_vip DESC, created_at DESC
             LIMIT ?`,
            [like, like, like, like, like, like, limit]
          )
        : Promise.resolve([[]]),

      payments: canRead(req.user, 'payments')
        ? pool.query(
            `SELECT p.id, p.receipt_number, p.amount, p.payment_method, p.status, p.reference_number,
                    res.booking_code,
                    CONCAT(g.first_name, ' ', g.last_name) AS guest_name
             FROM payments p
             INNER JOIN reservations res ON res.id = p.reservation_id
             INNER JOIN guests g ON g.id = p.guest_id
             WHERE p.receipt_number LIKE ?
                OR p.reference_number LIKE ?
                OR res.booking_code LIKE ?
                OR CONCAT(g.first_name, ' ', g.last_name) LIKE ?
                OR p.payment_method LIKE ?
             ORDER BY p.payment_date DESC
             LIMIT ?`,
            [like, like, like, like, like, limit]
          )
        : Promise.resolve([[]]),
    };

    const [[rooms], [reservations], [guests], [payments]] = await Promise.all([
      tasks.rooms,
      tasks.reservations,
      tasks.guests,
      tasks.payments,
    ]);

    res.json({
      query: raw,
      rooms,
      reservations,
      guests: guests.map((g) => ({ ...g, is_vip: Boolean(g.is_vip) })),
      payments,
      total: rooms.length + reservations.length + guests.length + payments.length,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { globalSearch };
