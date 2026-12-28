const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const { pool } = require('../config/database');

async function getDashboardStats(_req, res, next) {
  try {
    const [[roomCounts]] = await pool.query(`
      SELECT
        COUNT(CASE WHEN is_active = 1 THEN 1 END) AS total_rooms,
        COUNT(CASE WHEN is_active = 1 AND status = 'available' THEN 1 END) AS available_rooms,
        COUNT(CASE WHEN is_active = 1 AND status = 'occupied' THEN 1 END) AS occupied_rooms,
        COUNT(CASE WHEN is_active = 1 AND status = 'booked' THEN 1 END) AS booked_rooms,
        COUNT(CASE WHEN is_active = 1 AND status = 'maintenance' THEN 1 END) AS maintenance_rooms,
        COUNT(CASE WHEN is_active = 1 AND status = 'cleaning' THEN 1 END) AS cleaning_rooms
      FROM rooms
    `);

    const [[bookingCounts]] = await pool.query(`
      SELECT
        COUNT(*) AS total_bookings,
        COUNT(CASE WHEN status = 'confirmed' THEN 1 END) AS confirmed_bookings,
        COUNT(CASE WHEN status = 'checked_in' THEN 1 END) AS active_stays,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending_bookings
      FROM reservations
    `);

    const [[guestCounts]] = await pool.query(`
      SELECT
        COUNT(*) AS total_guests,
        COUNT(CASE WHEN is_vip = 1 THEN 1 END) AS vip_guests
      FROM guests
    `);

    const [[revenueStats]] = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN status IN ('completed', 'partial') THEN amount ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN status IN ('completed', 'partial') AND DATE(payment_date) = CURDATE() THEN amount ELSE 0 END), 0) AS today_revenue,
        COALESCE(SUM(CASE WHEN status IN ('completed', 'partial') AND MONTH(payment_date) = MONTH(CURDATE()) AND YEAR(payment_date) = YEAR(CURDATE()) THEN amount ELSE 0 END), 0) AS month_revenue
      FROM payments
    `);

    // Monthly bookings & revenue trend (last 6 months)
    const [monthlyTrend] = await pool.query(`
      SELECT
        DATE_FORMAT(m.month_start, '%b %Y') AS label,
        DATE_FORMAT(m.month_start, '%Y-%m') AS period,
        COALESCE(r_cnt.bookings, 0) AS bookings,
        COALESCE(p_sum.revenue, 0) AS revenue
      FROM (
        SELECT DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 5 MONTH) AS month_start
        UNION ALL SELECT DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 4 MONTH)
        UNION ALL SELECT DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 3 MONTH)
        UNION ALL SELECT DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 2 MONTH)
        UNION ALL SELECT DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 MONTH)
        UNION ALL SELECT DATE_FORMAT(CURDATE(), '%Y-%m-01')
      ) m
      LEFT JOIN (
        SELECT DATE_FORMAT(check_in_date, '%Y-%m') AS ym, COUNT(*) AS bookings
        FROM reservations WHERE status <> 'cancelled'
        GROUP BY ym
      ) r_cnt ON r_cnt.ym = DATE_FORMAT(m.month_start, '%Y-%m')
      LEFT JOIN (
        SELECT DATE_FORMAT(payment_date, '%Y-%m') AS ym, SUM(amount) AS revenue
        FROM payments WHERE status IN ('completed', 'partial')
        GROUP BY ym
      ) p_sum ON p_sum.ym = DATE_FORMAT(m.month_start, '%Y-%m')
      ORDER BY m.month_start ASC
    `);

    // Recent reservations
    const [recentBookings] = await pool.query(`
      SELECT res.id, res.booking_code, res.check_in_date, res.check_out_date, res.total_amount,
             res.amount_paid, res.status,
             CONCAT(g.first_name, ' ', g.last_name) AS guest_name, g.is_vip,
             r.room_number, rt.name AS room_type_name
      FROM reservations res
      INNER JOIN guests g ON g.id = res.guest_id
      INNER JOIN rooms r ON r.id = res.room_id
      INNER JOIN room_types rt ON rt.id = r.room_type_id
      ORDER BY res.created_at DESC
      LIMIT 7
    `);

    const totalRooms = Number(roomCounts.total_rooms || 0);
    const occupiedPlusBooked = Number(roomCounts.occupied_rooms || 0) + Number(roomCounts.booked_rooms || 0);
    const occupancyRate = totalRooms > 0 ? Math.round((occupiedPlusBooked / totalRooms) * 100) : 0;

    res.json({
      stats: {
        total_rooms: totalRooms,
        available_rooms: Number(roomCounts.available_rooms || 0),
        occupied_rooms: Number(roomCounts.occupied_rooms || 0),
        booked_rooms: Number(roomCounts.booked_rooms || 0),
        maintenance_rooms: Number(roomCounts.maintenance_rooms || 0),
        cleaning_rooms: Number(roomCounts.cleaning_rooms || 0),
        total_bookings: Number(bookingCounts.total_bookings || 0),
        confirmed_bookings: Number(bookingCounts.confirmed_bookings || 0),
        active_stays: Number(bookingCounts.active_stays || 0),
        pending_bookings: Number(bookingCounts.pending_bookings || 0),
        total_guests: Number(guestCounts.total_guests || 0),
        vip_guests: Number(guestCounts.vip_guests || 0),
        total_revenue: Number(revenueStats.total_revenue || 0),
        today_revenue: Number(revenueStats.today_revenue || 0),
        month_revenue: Number(revenueStats.month_revenue || 0),
        occupancy_rate: occupancyRate,
      },
      room_status_distribution: [
        { name: 'Available', value: Number(roomCounts.available_rooms || 0), color: '#D4AF37' },
        { name: 'Occupied', value: Number(roomCounts.occupied_rooms || 0), color: '#111113' },
        { name: 'Booked', value: Number(roomCounts.booked_rooms || 0), color: '#EAB308' },
        { name: 'Cleaning', value: Number(roomCounts.cleaning_rooms || 0), color: '#64748B' },
        { name: 'Maintenance', value: Number(roomCounts.maintenance_rooms || 0), color: '#DC2626' },
      ],
      monthly_trend: monthlyTrend.map((m) => ({
        ...m,
        bookings: Number(m.bookings),
        revenue: Number(m.revenue),
      })),
      recent_bookings: recentBookings.map((b) => ({ ...b, is_vip: Boolean(b.is_vip) })),
    });
  } catch (err) {
    next(err);
  }
}

async function fetchReportData(type, from, to) {
  const startDate = from || new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const endDate = to || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  if (type === 'daily_revenue') {
    const [rows] = await pool.query(
      `SELECT DATE_FORMAT(payment_date, '%Y-%m-%d') AS period,
              COUNT(*) AS transactions,
              COALESCE(SUM(CASE WHEN status IN ('completed','partial') THEN amount ELSE 0 END), 0) AS revenue,
              COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END), 0) AS refunded
       FROM payments
       WHERE DATE(payment_date) BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(payment_date, '%Y-%m-%d')
       ORDER BY period ASC`,
      [startDate, endDate]
    );
    return {
      title: 'Daily Revenue Report',
      columns: ['Date', 'Transactions', 'Revenue', 'Refunded'],
      keys: ['period', 'transactions', 'revenue', 'refunded'],
      rows,
    };
  }

  if (type === 'monthly_revenue') {
    const [rows] = await pool.query(
      `SELECT DATE_FORMAT(payment_date, '%Y-%m') AS period,
              COUNT(*) AS transactions,
              COALESCE(SUM(CASE WHEN status IN ('completed','partial') THEN amount ELSE 0 END), 0) AS revenue,
              COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END), 0) AS refunded
       FROM payments
       WHERE DATE(payment_date) BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
       ORDER BY period ASC`,
      [startDate, endDate]
    );
    return {
      title: 'Monthly Revenue Report',
      columns: ['Month', 'Transactions', 'Revenue', 'Refunded'],
      keys: ['period', 'transactions', 'revenue', 'refunded'],
      rows,
    };
  }

  if (type === 'yearly_revenue') {
    const [rows] = await pool.query(
      `SELECT YEAR(payment_date) AS period,
              COUNT(*) AS transactions,
              COALESCE(SUM(CASE WHEN status IN ('completed','partial') THEN amount ELSE 0 END), 0) AS revenue,
              COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END), 0) AS refunded
       FROM payments
       GROUP BY YEAR(payment_date)
       ORDER BY period ASC`
    );
    return {
      title: 'Yearly Revenue Report',
      columns: ['Year', 'Transactions', 'Revenue', 'Refunded'],
      keys: ['period', 'transactions', 'revenue', 'refunded'],
      rows,
    };
  }

  if (type === 'occupancy') {
    const [rows] = await pool.query(
      `SELECT rt.name AS room_type,
              COUNT(DISTINCT r.id) AS total_rooms,
              COUNT(DISTINCT CASE WHEN r.status = 'available' THEN r.id END) AS available,
              COUNT(DISTINCT CASE WHEN r.status = 'occupied' THEN r.id END) AS occupied,
              COUNT(DISTINCT CASE WHEN r.status = 'booked' THEN r.id END) AS booked,
              COUNT(DISTINCT CASE WHEN r.status = 'maintenance' THEN r.id END) AS maintenance,
              COALESCE(SUM(CASE WHEN res.status IN ('confirmed','checked_in','checked_out') AND res.check_in_date BETWEEN ? AND ? THEN res.nights ELSE 0 END), 0) AS nights_sold,
              COALESCE(SUM(CASE WHEN res.status IN ('confirmed','checked_in','checked_out') AND res.check_in_date BETWEEN ? AND ? THEN res.total_amount ELSE 0 END), 0) AS gross_value
       FROM room_types rt
       LEFT JOIN rooms r ON r.room_type_id = rt.id AND r.is_active = 1
       LEFT JOIN reservations res ON res.room_id = r.id
       GROUP BY rt.id
       ORDER BY rt.name ASC`,
      [startDate, endDate, startDate, endDate]
    );
    return {
      title: 'Room Occupancy Report',
      columns: ['Room Type', 'Total Rooms', 'Available', 'Occupied', 'Booked', 'Maintenance', 'Nights Sold', 'Gross Value'],
      keys: ['room_type', 'total_rooms', 'available', 'occupied', 'booked', 'maintenance', 'nights_sold', 'gross_value'],
      rows,
    };
  }

  if (type === 'guests') {
    const [rows] = await pool.query(
      `SELECT g.guest_code,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
              g.email, g.phone, g.nationality,
              CASE WHEN g.is_vip = 1 THEN 'VIP' ELSE 'Standard' END AS tier,
              COUNT(DISTINCT res.id) AS bookings,
              COALESCE(SUM(CASE WHEN res.status <> 'cancelled' THEN res.amount_paid ELSE 0 END), 0) AS total_spent
       FROM guests g
       LEFT JOIN reservations res ON res.guest_id = g.id
       GROUP BY g.id
       ORDER BY total_spent DESC`
    );
    return {
      title: 'Guest Directory & Value Report',
      columns: ['Code', 'Guest Name', 'Email', 'Phone', 'Nationality', 'Tier', 'Bookings', 'Total Spent'],
      keys: ['guest_code', 'guest_name', 'email', 'phone', 'nationality', 'tier', 'bookings', 'total_spent'],
      rows,
    };
  }

  if (type === 'payments') {
    const [rows] = await pool.query(
      `SELECT p.receipt_number,
              DATE_FORMAT(p.payment_date, '%Y-%m-%d %H:%i') AS date,
              res.booking_code,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
              p.payment_method, p.status, p.amount, p.reference_number
       FROM payments p
       INNER JOIN reservations res ON res.id = p.reservation_id
       INNER JOIN guests g ON g.id = p.guest_id
       WHERE DATE(p.payment_date) BETWEEN ? AND ?
       ORDER BY p.payment_date DESC`,
      [startDate, endDate]
    );
    return {
      title: 'Payments Transaction Report',
      columns: ['Receipt #', 'Date', 'Booking #', 'Guest', 'Method', 'Status', 'Amount', 'Reference'],
      keys: ['receipt_number', 'date', 'booking_code', 'guest_name', 'payment_method', 'status', 'amount', 'reference_number'],
      rows,
    };
  }

  // Default: bookings report
  const [rows] = await pool.query(
    `SELECT res.booking_code,
            CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
            r.room_number,
            rt.name AS room_type,
            res.check_in_date, res.check_out_date, res.nights,
            res.status, res.total_amount, res.amount_paid
     FROM reservations res
     INNER JOIN guests g ON g.id = res.guest_id
     INNER JOIN rooms r ON r.id = res.room_id
     INNER JOIN room_types rt ON rt.id = r.room_type_id
     WHERE res.check_in_date BETWEEN ? AND ?
     ORDER BY res.check_in_date DESC`,
    [startDate, endDate]
  );
  return {
    title: 'Reservations Booking Report',
    columns: ['Booking #', 'Guest', 'Room', 'Room Type', 'Check-in', 'Check-out', 'Nights', 'Status', 'Total', 'Paid'],
    keys: ['booking_code', 'guest_name', 'room_number', 'room_type', 'check_in_date', 'check_out_date', 'nights', 'status', 'total_amount', 'amount_paid'],
    rows,
  };
}

async function getReport(req, res, next) {
  try {
    const { type = 'monthly_revenue', from, to } = req.query;
    const report = await fetchReportData(type, from, to);
    res.json({ data: report, range: { from, to } });
  } catch (err) {
    next(err);
  }
}

async function exportReportExcel(req, res, next) {
  try {
    const { type = 'monthly_revenue', from, to } = req.query;
    const report = await fetchReportData(type, from, to);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Aurelia Grand HMS';
    const sheet = workbook.addWorksheet(report.title.slice(0, 30));

    // Header title row
    sheet.addRow([report.title]);
    sheet.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF111113' } };
    sheet.addRow([`Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`]);
    sheet.addRow([]);

    // Column headers
    const headerRow = sheet.addRow(report.columns);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111113' } };
      cell.border = { bottom: { style: 'medium', color: { argb: 'FFD4AF37' } } };
    });

    // Data rows
    for (const row of report.rows) {
      sheet.addRow(report.keys.map((k) => row[k] ?? ''));
    }

    sheet.columns.forEach((col, i) => {
      const headerLen = (report.columns[i] || '').length;
      col.width = Math.max(14, headerLen + 6);
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-report.xlsx"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
}

async function exportReportPdf(req, res, next) {
  try {
    const { type = 'monthly_revenue', from, to } = req.query;
    const report = await fetchReportData(type, from, to);
    const [hotelRows] = await pool.query('SELECT hotel_name, address, city, country FROM hotel_settings LIMIT 1');
    const hotel = hotelRows[0] || { hotel_name: 'Aurelia Grand Hotel' };

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${type}-report.pdf"`);

    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: report.columns.length > 6 ? 'landscape' : 'portrait' });
    doc.pipe(res);

    // Header bar
    doc.rect(0, 0, doc.page.width, 64).fill('#111113');
    doc.fillColor('#D4AF37').fontSize(18).font('Helvetica-Bold').text(hotel.hotel_name, 36, 18);
    doc.fillColor('#FFFFFF').fontSize(11).font('Helvetica').text(report.title, 36, 40);
    doc.fillColor('#CCCCCC').fontSize(9).text(`Generated: ${new Date().toISOString().slice(0, 10)}`, doc.page.width - 170, 26, { width: 134, align: 'right' });

    const usableWidth = doc.page.width - 72;
    const colWidth = usableWidth / report.columns.length;
    let y = 86;

    // Table header
    doc.rect(36, y, usableWidth, 22).fill('#D4AF37');
    doc.fillColor('#111113').fontSize(8.5).font('Helvetica-Bold');
    report.columns.forEach((col, i) => {
      doc.text(String(col), 40 + i * colWidth, y + 7, { width: colWidth - 8, ellipsis: true });
    });
    y += 24;

    // Table rows
    doc.font('Helvetica').fontSize(8);
    report.rows.forEach((row, rIdx) => {
      if (y > doc.page.height - 50) {
        doc.addPage();
        y = 40;
      }
      if (rIdx % 2 === 1) {
        doc.rect(36, y - 2, usableWidth, 18).fill('#F7F7F5');
      }
      doc.fillColor('#1F2937');
      report.keys.forEach((k, i) => {
        const raw = row[k];
        const text = raw === null || raw === undefined ? '-' : String(raw);
        doc.text(text, 40 + i * colWidth, y + 2, { width: colWidth - 8, ellipsis: true });
      });
      y += 18;
    });

    if (!report.rows.length) {
      doc.fillColor('#6B7280').fontSize(10).text('No records found for the selected criteria.', 36, y + 16);
    }

    doc.end();
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboardStats, getReport, exportReportExcel, exportReportPdf };
