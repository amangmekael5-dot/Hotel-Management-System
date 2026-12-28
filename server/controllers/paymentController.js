const { pool } = require('../config/database');
const { generateCode, parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');
const { syncReservationFinancials, roundMoney } = require('../services/pricingService');
const { createNotification } = require('../services/notificationService');

const VALID_METHODS = ['cash', 'credit_card', 'debit_card', 'bank_transfer', 'mobile_money', 'online'];
const VALID_STATUSES = ['completed', 'pending', 'refunded', 'failed', 'partial'];

async function listPayments(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, method, status, from, to } = req.query;

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push(`(
        p.receipt_number LIKE ?
        OR p.reference_number LIKE ?
        OR res.booking_code LIKE ?
        OR CONCAT(g.first_name, ' ', g.last_name) LIKE ?
      )`);
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s);
    }
    if (method && method !== 'all') {
      conditions.push('p.payment_method = ?');
      params.push(method);
    }
    if (status && status !== 'all') {
      conditions.push('p.status = ?');
      params.push(status);
    }
    if (from) {
      conditions.push('DATE(p.payment_date) >= ?');
      params.push(from);
    }
    if (to) {
      conditions.push('DATE(p.payment_date) <= ?');
      params.push(to);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM payments p
       INNER JOIN reservations res ON res.id = p.reservation_id
       INNER JOIN guests g ON g.id = p.guest_id
       ${where}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT p.*,
              res.booking_code, res.total_amount AS reservation_total, res.amount_paid AS reservation_paid,
              r.room_number,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name, g.email AS guest_email,
              u.full_name AS received_by_name,
              inv.invoice_number, inv.balance_due
       FROM payments p
       INNER JOIN reservations res ON res.id = p.reservation_id
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN guests g ON g.id = p.guest_id
       LEFT JOIN users u ON u.id = p.received_by
       LEFT JOIN invoices inv ON inv.reservation_id = res.id
       ${where}
       ORDER BY p.payment_date DESC, p.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [summaryRows] = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN status IN ('completed','partial') THEN amount ELSE 0 END), 0) AS total_collected,
         COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount ELSE 0 END), 0) AS total_refunded,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS total_pending
       FROM payments`
    );

    const [balanceRows] = await pool.query(
      `SELECT COALESCE(SUM(balance_due), 0) AS total_outstanding
       FROM invoices WHERE status IN ('unpaid', 'partially_paid')`
    );

    res.json({
      data: rows,
      summary: {
        ...summaryRows[0],
        total_outstanding: Number(balanceRows[0]?.total_outstanding || 0),
      },
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function createPayment(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      reservation_id,
      amount,
      payment_method = 'credit_card',
      status,
      reference_number,
      payment_date,
      notes,
    } = req.body || {};

    if (!reservation_id) {
      return res.status(400).json({ message: 'Please select a reservation.' });
    }
    const payAmount = roundMoney(Number(amount));
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than zero.' });
    }
    if (!VALID_METHODS.includes(payment_method)) {
      return res.status(400).json({ message: 'Invalid payment method.' });
    }

    await conn.beginTransaction();

    const [resRows] = await conn.query('SELECT * FROM reservations WHERE id = ? LIMIT 1 FOR UPDATE', [reservation_id]);
    if (!resRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Reservation not found.' });
    }
    const resv = resRows[0];

    const currentBalance = roundMoney(Math.max(0, Number(resv.total_amount) - Number(resv.amount_paid)));
    if (payAmount > currentBalance + 0.01 && currentBalance > 0 && status !== 'pending') {
      await conn.rollback();
      return res.status(400).json({
        message: `Amount exceeds remaining balance ($${currentBalance.toFixed(2)}).`,
      });
    }

    let payStatus = status && VALID_STATUSES.includes(status) ? status : null;
    if (!payStatus) {
      payStatus = payAmount + 0.01 >= currentBalance ? 'completed' : 'partial';
    }

    const receiptNumber = generateCode('RCP');
    const [result] = await conn.query(
      `INSERT INTO payments (
        receipt_number, reservation_id, guest_id, received_by, amount,
        payment_method, status, reference_number, payment_date, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        receiptNumber,
        resv.id,
        resv.guest_id,
        req.user.id,
        payAmount,
        payment_method,
        payStatus,
        reference_number ? String(reference_number).trim() : null,
        payment_date || new Date(),
        notes ? String(notes).trim() : null,
      ]
    );

    const financials = await syncReservationFinancials(resv.id, conn);
    await conn.commit();

    await createNotification({
      type: 'payment',
      severity: payStatus === 'completed' ? 'success' : 'info',
      title: `Payment Recorded: ${receiptNumber}`,
      message: `Received ${payAmount.toFixed(2)} via ${payment_method.replace('_', ' ')} (${payStatus}).`,
      targetRoles: ['admin', 'manager', 'accountant', 'receptionist'],
      link: '/payments',
    });

    await logAudit({
      userId: req.user.id,
      action: 'RECORD_PAYMENT',
      entityType: 'payment',
      entityId: result.insertId,
      details: { receipt_number: receiptNumber, reservation_id: resv.id, amount: payAmount, status: payStatus },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({
      message: `Payment ${receiptNumber} recorded successfully.`,
      data: { id: result.insertId, receipt_number: receiptNumber, ...financials },
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function updatePayment(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = req.params.id;
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT * FROM payments WHERE id = ? LIMIT 1 FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Payment record not found.' });
    }
    const existing = rows[0];
    const { amount, payment_method, status, reference_number, payment_date, notes } = req.body || {};

    const nextAmount = amount !== undefined ? roundMoney(Number(amount)) : Number(existing.amount);
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Payment amount must be greater than zero.' });
    }
    const nextMethod = payment_method && VALID_METHODS.includes(payment_method) ? payment_method : existing.payment_method;
    const nextStatus = status && VALID_STATUSES.includes(status) ? status : existing.status;

    await conn.query(
      `UPDATE payments
       SET amount = ?, payment_method = ?, status = ?, reference_number = ?, payment_date = ?, notes = ?
       WHERE id = ?`,
      [
        nextAmount,
        nextMethod,
        nextStatus,
        reference_number !== undefined ? (reference_number || null) : existing.reference_number,
        payment_date || existing.payment_date,
        notes !== undefined ? (notes || null) : existing.notes,
        id,
      ]
    );

    const financials = await syncReservationFinancials(existing.reservation_id, conn);
    await conn.commit();

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_PAYMENT',
      entityType: 'payment',
      entityId: id,
      details: { amount: nextAmount, status: nextStatus, method: nextMethod },
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Payment updated successfully.', data: financials });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function deletePayment(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = req.params.id;
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT * FROM payments WHERE id = ? LIMIT 1 FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Payment record not found.' });
    }
    const existing = rows[0];
    await conn.query('DELETE FROM payments WHERE id = ?', [id]);
    await syncReservationFinancials(existing.reservation_id, conn);
    await conn.commit();

    await logAudit({
      userId: req.user.id,
      action: 'DELETE_PAYMENT',
      entityType: 'payment',
      entityId: id,
      details: { receipt_number: existing.receipt_number, amount: existing.amount },
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Payment record deleted and balance recalculated.' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function getReceipt(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT p.*,
              res.booking_code, res.check_in_date, res.check_out_date, res.nights, res.room_rate,
              res.subtotal, res.services_total, res.tax_amount, res.service_charge_amount,
              res.discount_amount, res.total_amount, res.amount_paid,
              r.room_number, rt.name AS room_type_name,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
              g.email AS guest_email, g.phone AS guest_phone, g.address AS guest_address,
              u.full_name AS received_by_name,
              inv.invoice_number, inv.balance_due, inv.status AS invoice_status
       FROM payments p
       INNER JOIN reservations res ON res.id = p.reservation_id
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       INNER JOIN guests g ON g.id = p.guest_id
       LEFT JOIN users u ON u.id = p.received_by
       LEFT JOIN invoices inv ON inv.reservation_id = res.id
       WHERE p.id = ? LIMIT 1`,
      [req.params.id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: 'Receipt not found.' });
    }

    const [services] = await pool.query(
      `SELECT rs.quantity, rs.unit_price, rs.total_price, s.name AS service_name
       FROM reservation_services rs
       INNER JOIN services s ON s.id = rs.service_id
       WHERE rs.reservation_id = ?`,
      [rows[0].reservation_id]
    );

    const [hotelRows] = await pool.query('SELECT * FROM hotel_settings ORDER BY id ASC LIMIT 1');

    res.json({
      data: {
        payment: rows[0],
        services,
        hotel: hotelRows[0] || null,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listPayments, createPayment, updatePayment, deletePayment, getReceipt };
