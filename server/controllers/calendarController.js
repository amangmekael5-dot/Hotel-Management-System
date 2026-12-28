const { pool } = require('../config/database');

async function getCalendarData(req, res, next) {
  try {
    const start = req.query.start || new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
    const end = req.query.end || new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10);

    const [rooms] = await pool.query(
      `SELECT r.id, r.room_number, r.floor, r.status, r.cleaning_status, r.price_per_night, rt.name AS room_type_name
       FROM rooms r
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       WHERE r.is_active = 1
       ORDER BY r.room_number ASC`
    );

    const [bookings] = await pool.query(
      `SELECT res.id, res.booking_code, res.room_id, res.guest_id, res.check_in_date, res.check_out_date,
              res.nights, res.status, res.total_amount, res.amount_paid,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name, g.phone AS guest_phone, g.is_vip
       FROM reservations res
       INNER JOIN guests g ON g.id = res.guest_id
       WHERE res.status <> 'cancelled'
         AND res.check_in_date <= ?
         AND res.check_out_date >= ?
       ORDER BY res.check_in_date ASC`,
      [end, start]
    );

    const [upcomingCheckIns] = await pool.query(
      `SELECT res.id, res.booking_code, res.check_in_date, res.status,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name, r.room_number
       FROM reservations res
       INNER JOIN guests g ON g.id = res.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       WHERE res.status IN ('pending','confirmed')
         AND res.check_in_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
       ORDER BY res.check_in_date ASC
       LIMIT 8`
    );

    const [upcomingCheckOuts] = await pool.query(
      `SELECT res.id, res.booking_code, res.check_out_date, res.status,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name, r.room_number
       FROM reservations res
       INNER JOIN guests g ON g.id = res.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       WHERE res.status = 'checked_in'
         AND res.check_out_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
       ORDER BY res.check_out_date ASC
       LIMIT 8`
    );

    res.json({
      range: { start, end },
      rooms,
      bookings: bookings.map((b) => ({ ...b, is_vip: Boolean(b.is_vip) })),
      upcoming_check_ins: upcomingCheckIns,
      upcoming_check_outs: upcomingCheckOuts,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getCalendarData };
