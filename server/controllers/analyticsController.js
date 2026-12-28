const { pool } = require('../config/database');

async function getBusinessIntelligence(_req, res, next) {
  try {
    const [[roomTotals]] = await pool.query(`
      SELECT
        COUNT(CASE WHEN is_active = 1 THEN 1 END) AS total_rooms,
        COUNT(CASE WHEN is_active = 1 AND status IN ('occupied','booked') THEN 1 END) AS utilized_rooms
      FROM rooms
    `);

    const [[resStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_bookings,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled_bookings,
        COALESCE(AVG(CASE WHEN status <> 'cancelled' THEN nights END), 0) AS avg_stay_duration,
        COALESCE(AVG(CASE WHEN status <> 'cancelled' THEN room_rate END), 0) AS adr,
        COALESCE(SUM(CASE WHEN status IN ('confirmed','checked_in','checked_out') THEN subtotal ELSE 0 END), 0) AS room_revenue_30d
      FROM reservations
    `);

    const [[payStats]] = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN status IN ('completed','partial') AND MONTH(payment_date)=MONTH(CURDATE()) AND YEAR(payment_date)=YEAR(CURDATE()) THEN amount ELSE 0 END), 0) AS curr_month_rev,
        COALESCE(SUM(CASE WHEN status IN ('completed','partial') AND MONTH(payment_date)=MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AND YEAR(payment_date)=YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) THEN amount ELSE 0 END), 0) AS prev_month_rev
      FROM payments
    `);

    const [[outstanding]] = await pool.query(
      `SELECT COALESCE(SUM(balance_due), 0) AS amount FROM invoices WHERE status IN ('unpaid','partially_paid')`
    );
    const [[restaurant]] = await pool.query(
      `SELECT COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue FROM orders`
    );
    const [[maintenance]] = await pool.query(
      `SELECT COALESCE(SUM(actual_cost), 0) AS expenses FROM maintenance_requests`
    );
    const [[inventory]] = await pool.query(
      `SELECT COALESCE(SUM(total_cost), 0) AS expenses FROM purchases`
    );

    const [popularRoomTypes] = await pool.query(`
      SELECT rt.name, COUNT(res.id) AS bookings, COALESCE(SUM(res.total_amount), 0) AS revenue
      FROM room_types rt
      LEFT JOIN rooms r ON r.room_type_id = rt.id
      LEFT JOIN reservations res ON res.room_id = r.id AND res.status <> 'cancelled'
      GROUP BY rt.id
      ORDER BY bookings DESC
    `);

    const totalRooms = Number(roomTotals.total_rooms || 0);
    const occupancyRate = totalRooms > 0 ? Math.round((Number(roomTotals.utilized_rooms || 0) / totalRooms) * 100) : 0;
    const adr = Number(Number(resStats.adr || 0).toFixed(2));
    const revpar = Number(((adr * occupancyRate) / 100).toFixed(2));
    const cancellationRate =
      resStats.total_bookings > 0
        ? Number(((resStats.cancelled_bookings / resStats.total_bookings) * 100).toFixed(1))
        : 0;
    const currM = Number(payStats.curr_month_rev || 0);
    const prevM = Number(payStats.prev_month_rev || 0);
    const monthlyGrowth = prevM > 0 ? Number((((currM - prevM) / prevM) * 100).toFixed(1)) : currM > 0 ? 100 : 0;

    res.json({
      kpis: {
        occupancy_rate: occupancyRate,
        adr,
        revpar,
        monthly_revenue_growth: monthlyGrowth,
        cancellation_rate: cancellationRate,
        avg_stay_duration: Number(Number(resStats.avg_stay_duration || 0).toFixed(1)),
        outstanding_payments: Number(outstanding.amount || 0),
        restaurant_revenue: Number(restaurant.revenue || 0),
        maintenance_expenses: Number(maintenance.expenses || 0),
        inventory_expenses: Number(inventory.expenses || 0),
      },
      popular_room_types: popularRoomTypes.map((p) => ({
        name: p.name,
        bookings: Number(p.bookings || 0),
        revenue: Number(p.revenue || 0),
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function listLoginAttempts(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM login_attempts ORDER BY attempted_at DESC LIMIT 50');
    res.json({ data: rows.map((r) => ({ ...r, success: Boolean(r.success) })) });
  } catch (err) {
    next(err);
  }
}

async function exportDatabaseBackup(_req, res, next) {
  try {
    const tables = [
      'roles', 'users', 'room_types', 'rooms', 'guests', 'reservations', 'reservation_guests',
      'services', 'reservation_services', 'payments', 'invoices', 'hotel_settings',
      'departments', 'employees', 'shifts', 'attendance',
      'housekeeping_tasks', 'housekeeping_inspections', 'maintenance_requests', 'maintenance_updates',
      'menu_categories', 'menu_items', 'orders', 'order_items',
      'inventory_categories', 'suppliers', 'inventory_items', 'purchases', 'stock_movements',
      'notifications', 'reviews', 'complaints', 'audit_logs',
    ];
    const snapshot = { exported_at: new Date().toISOString(), database: process.env.DB_NAME || 'hotel_management_system', tables: {} };
    for (const t of tables) {
      try {
        const [rows] = await pool.query(`SELECT * FROM \`${t}\``);
        snapshot.tables[t] = rows;
      } catch {
        snapshot.tables[t] = [];
      }
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="hms-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.send(JSON.stringify(snapshot, null, 2));
  } catch (err) {
    next(err);
  }
}

module.exports = { getBusinessIntelligence, listLoginAttempts, exportDatabaseBackup };
