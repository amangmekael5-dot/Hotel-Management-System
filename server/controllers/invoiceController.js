const PDFDocument = require('pdfkit');
const { pool } = require('../config/database');
const { parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');
const { syncReservationFinancials } = require('../services/pricingService');
const { createNotification } = require('../services/notificationService');

async function listInvoices(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, status } = req.query;

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push(`(
        inv.invoice_number LIKE ?
        OR res.booking_code LIKE ?
        OR CONCAT(g.first_name, ' ', g.last_name) LIKE ?
        OR r.room_number LIKE ?
      )`);
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s);
    }
    if (status && status !== 'all') {
      conditions.push('inv.status = ?');
      params.push(status);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM invoices inv
       INNER JOIN reservations res ON res.id = inv.reservation_id
       INNER JOIN guests g ON g.id = inv.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       ${where}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT inv.*, res.booking_code, res.check_in_date, res.check_out_date, res.nights, res.status AS reservation_status,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name, g.email AS guest_email, g.phone AS guest_phone,
              r.room_number, rt.name AS room_type_name
       FROM invoices inv
       INNER JOIN reservations res ON res.id = inv.reservation_id
       INNER JOIN guests g ON g.id = inv.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       ${where}
       ORDER BY inv.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [[summary]] = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN status <> 'void' THEN total_amount ELSE 0 END), 0) AS total_billed,
         COALESCE(SUM(CASE WHEN status <> 'void' THEN amount_paid ELSE 0 END), 0) AS total_paid,
         COALESCE(SUM(CASE WHEN status IN ('unpaid','partially_paid') THEN balance_due ELSE 0 END), 0) AS total_outstanding,
         COUNT(CASE WHEN status = 'void' THEN 1 END) AS void_count
       FROM invoices`
    );

    res.json({ data: rows, summary, pagination: buildPaginationMeta(total, page, limit) });
  } catch (err) {
    next(err);
  }
}

async function getInvoice(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT inv.*, res.booking_code, res.check_in_date, res.check_out_date, res.nights, res.room_rate,
              res.subtotal AS room_subtotal, res.services_total, res.status AS reservation_status,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
              g.email AS guest_email, g.phone AS guest_phone, g.address AS guest_address,
              r.room_number, rt.name AS room_type_name
       FROM invoices inv
       INNER JOIN reservations res ON res.id = inv.reservation_id
       INNER JOIN guests g ON g.id = inv.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       WHERE inv.id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Invoice not found.' });
    const inv = rows[0];

    const [services] = await pool.query(
      `SELECT rs.*, s.name AS service_name, s.category
       FROM reservation_services rs
       INNER JOIN services s ON s.id = rs.service_id
       WHERE rs.reservation_id = ?`,
      [inv.reservation_id]
    );
    const [payments] = await pool.query(
      'SELECT * FROM payments WHERE reservation_id = ? ORDER BY payment_date DESC',
      [inv.reservation_id]
    );
    const [hotelRows] = await pool.query('SELECT * FROM hotel_settings ORDER BY id ASC LIMIT 1');

    res.json({ data: { invoice: inv, services, payments, hotel: hotelRows[0] || {} } });
  } catch (err) {
    next(err);
  }
}

async function regenerateFromReservation(req, res, next) {
  try {
    const { reservation_id } = req.body || {};
    if (!reservation_id) return res.status(400).json({ message: 'reservation_id is required.' });
    const result = await syncReservationFinancials(Number(reservation_id));
    if (!result) return res.status(404).json({ message: 'Reservation not found.' });
    const [invRows] = await pool.query('SELECT * FROM invoices WHERE reservation_id = ? LIMIT 1', [reservation_id]);
    res.json({ message: 'Invoice synchronized with latest reservation charges.', data: invRows[0] });
  } catch (err) {
    next(err);
  }
}

async function cancelInvoice(req, res, next) {
  try {
    const id = req.params.id;
    const { reason = 'Cancelled by staff' } = req.body || {};
    const [rows] = await pool.query('SELECT * FROM invoices WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Invoice not found.' });
    if (rows[0].status === 'void') {
      return res.status(400).json({ message: 'Invoice is already cancelled/void.' });
    }

    await pool.query(
      `UPDATE invoices
       SET status = 'void', balance_due = 0, cancelled_reason = ?, cancelled_by = ?, cancelled_at = NOW()
       WHERE id = ?`,
      [String(reason).trim(), req.user.id, id]
    );

    await logAudit({
      userId: req.user.id,
      action: 'VOID_INVOICE',
      entityType: 'invoice',
      entityId: id,
      details: { invoice_number: rows[0].invoice_number, reason },
      ipAddress: getClientIp(req),
    });

    await createNotification({
      type: 'payment',
      severity: 'warning',
      title: `Invoice Voided: ${rows[0].invoice_number}`,
      message: `Cancelled by ${req.user.full_name}. Reason: ${reason}`,
      targetRoles: ['admin', 'manager', 'accountant'],
      link: '/invoices',
    });

    res.json({ message: `Invoice ${rows[0].invoice_number} voided with audit log.` });
  } catch (err) {
    next(err);
  }
}

async function downloadInvoicePdf(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT inv.*, res.booking_code, res.check_in_date, res.check_out_date, res.nights, res.room_rate,
              res.subtotal AS room_subtotal, res.services_total,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
              g.email AS guest_email, g.phone AS guest_phone, g.address AS guest_address,
              r.room_number, rt.name AS room_type_name
       FROM invoices inv
       INNER JOIN reservations res ON res.id = inv.reservation_id
       INNER JOIN guests g ON g.id = inv.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       WHERE inv.id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Invoice not found.' });
    const inv = rows[0];

    const [services] = await pool.query(
      `SELECT rs.quantity, rs.unit_price, rs.total_price, s.name AS service_name
       FROM reservation_services rs INNER JOIN services s ON s.id = rs.service_id
       WHERE rs.reservation_id = ?`,
      [inv.reservation_id]
    );
    const [hotelRows] = await pool.query('SELECT * FROM hotel_settings ORDER BY id ASC LIMIT 1');
    const hotel = hotelRows[0] || { hotel_name: 'Aurelia Grand Hotel', currency_symbol: 'ETB ' };
    const sym = hotel.currency_symbol || 'ETB ';
    const fmt = (n) => `${sym}${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${inv.invoice_number}.pdf"`);

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    doc.pipe(res);

    // Header Bar
    doc.rect(0, 0, doc.page.width, 82).fill('#050506');
    doc.rect(0, 82, doc.page.width, 4).fill('#D4AF37');
    doc.fillColor('#D4AF37').fontSize(20).font('Helvetica-Bold').text(hotel.hotel_name || 'Aurelia Grand Hotel', 40, 22);
    doc.fillColor('#CCCCCC').fontSize(9).font('Helvetica')
      .text(`${hotel.address || ''}, ${hotel.city || ''}, ${hotel.country || ''}`, 40, 48)
      .text(`${hotel.phone || ''} | ${hotel.email || ''}${hotel.tin_number ? ' | TIN: ' + hotel.tin_number : ''}`, 40, 62);

    doc.fillColor('#FFFFFF').fontSize(14).font('Helvetica-Bold').text('TAX INVOICE', 380, 26, { width: 175, align: 'right' });
    doc.fillColor('#D4AF37').fontSize(11).font('Helvetica').text(inv.invoice_number, 380, 46, { width: 175, align: 'right' });
    doc.fillColor('#CCCCCC').fontSize(9).text(`Status: ${String(inv.status).toUpperCase().replace('_', ' ')}`, 380, 62, { width: 175, align: 'right' });

    // Billing metadata
    let y = 112;
    doc.fillColor('#111113').fontSize(9).font('Helvetica-Bold').text('BILLED TO', 40, y);
    doc.font('Helvetica').text(inv.guest_name, 40, y + 14)
      .text(inv.guest_phone || '', 40, y + 26)
      .text(inv.guest_email || '', 40, y + 38);

    doc.font('Helvetica-Bold').text('STAY DETAILS', 340, y);
    doc.font('Helvetica')
      .text(`Booking Code: ${inv.booking_code}`, 340, y + 14)
      .text(`Room: #${inv.room_number} (${inv.room_type_name})`, 340, y + 26)
      .text(`Dates: ${inv.check_in_date} to ${inv.check_out_date} (${inv.nights} nights)`, 340, y + 38);

    // Table header
    y = 185;
    doc.rect(40, y, 515, 24).fill('#111113');
    doc.fillColor('#D4AF37').fontSize(9).font('Helvetica-Bold')
      .text('Description', 50, y + 8)
      .text('Qty', 340, y + 8, { width: 50, align: 'right' })
      .text('Rate', 395, y + 8, { width: 70, align: 'right' })
      .text('Amount', 470, y + 8, { width: 75, align: 'right' });
    y += 28;

    doc.fillColor('#1F2937').font('Helvetica').fontSize(9);
    doc.text(`${inv.room_type_name} — Room #${inv.room_number}`, 50, y)
      .text(String(inv.nights), 340, y, { width: 50, align: 'right' })
      .text(fmt(inv.room_rate), 395, y, { width: 70, align: 'right' })
      .text(fmt(inv.room_subtotal), 470, y, { width: 75, align: 'right' });
    y += 20;

    for (const s of services) {
      doc.text(s.service_name, 50, y)
        .text(String(s.quantity), 340, y, { width: 50, align: 'right' })
        .text(fmt(s.unit_price), 395, y, { width: 70, align: 'right' })
        .text(fmt(s.total_price), 470, y, { width: 75, align: 'right' });
      y += 18;
    }

    doc.moveTo(40, y + 8).lineTo(555, y + 8).strokeColor('#E5E7EB').stroke();
    y += 20;

    const sumRow = (label, value, bold = false, color = '#111113') => {
      doc.fillColor(color).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9.5)
        .text(label, 330, y, { width: 130, align: 'right' })
        .text(value, 465, y, { width: 80, align: 'right' });
      y += bold ? 20 : 16;
    };

    sumRow('Subtotal:', fmt(inv.subtotal));
    sumRow('Tax:', fmt(inv.tax_amount));
    sumRow('Service Charge:', fmt(inv.service_charge_amount));
    if (Number(inv.discount_amount) > 0) sumRow('Discount:', `-${fmt(inv.discount_amount)}`, false, '#059669');
    sumRow('Total Amount:', fmt(inv.total_amount), true, '#111113');
    sumRow('Paid to Date:', fmt(inv.amount_paid), false, '#059669');
    sumRow('Balance Due:', fmt(inv.balance_due), true, '#B45309');

    if (inv.status === 'void' && inv.cancelled_reason) {
      y += 16;
      doc.fillColor('#DC2626').font('Helvetica-Bold').fontSize(10)
        .text(`VOIDED: ${inv.cancelled_reason}`, 40, y);
    }

    doc.fillColor('#6B7280').font('Helvetica').fontSize(8.5)
      .text(hotel.receipt_footer || 'Thank you for choosing our hotel.', 40, 740, { align: 'center', width: 515 });

    doc.end();
  } catch (err) {
    next(err);
  }
}

module.exports = { listInvoices, getInvoice, regenerateFromReservation, cancelInvoice, downloadInvoicePdf };
