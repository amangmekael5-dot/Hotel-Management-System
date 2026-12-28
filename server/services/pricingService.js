const { pool } = require('../config/database');
const { generateCode } = require('../utils/helpers');

async function getHotelRates(conn = pool) {
  const [rows] = await conn.query(
    'SELECT tax_rate, service_charge_rate, currency_code, currency_symbol FROM hotel_settings ORDER BY id ASC LIMIT 1'
  );
  if (!rows.length) {
    return { tax_rate: 10, service_charge_rate: 5, currency_code: 'USD', currency_symbol: '$' };
  }
  return rows[0];
}

function roundMoney(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

function calculateTotals({ nights, roomRate, servicesTotal = 0, discountAmount = 0, taxRate = 10, serviceChargeRate = 5 }) {
  const subtotal = roundMoney(nights * Number(roomRate));
  const svcTotal = roundMoney(servicesTotal);
  const taxableBase = Math.max(0, subtotal + svcTotal);
  const taxAmount = roundMoney(taxableBase * (Number(taxRate) / 100));
  const serviceChargeAmount = roundMoney(taxableBase * (Number(serviceChargeRate) / 100));
  const discount = roundMoney(Math.max(0, Number(discountAmount) || 0));
  const totalAmount = roundMoney(Math.max(0, subtotal + svcTotal + taxAmount + serviceChargeAmount - discount));

  return {
    subtotal,
    services_total: svcTotal,
    tax_amount: taxAmount,
    service_charge_amount: serviceChargeAmount,
    discount_amount: discount,
    total_amount: totalAmount,
  };
}

/**
 * Recompute reservation totals, total paid from completed/partial payments, and keep invoice in sync.
 */
async function syncReservationFinancials(reservationId, conn = pool) {
  const [resRows] = await conn.query('SELECT * FROM reservations WHERE id = ? LIMIT 1', [reservationId]);
  if (!resRows.length) return null;
  const reservation = resRows[0];

  const [svcRows] = await conn.query(
    'SELECT COALESCE(SUM(total_price), 0) AS svc_total FROM reservation_services WHERE reservation_id = ?',
    [reservationId]
  );
  const servicesTotal = Number(svcRows[0]?.svc_total || 0);

  const rates = await getHotelRates(conn);
  const totals = calculateTotals({
    nights: reservation.nights,
    roomRate: reservation.room_rate,
    servicesTotal,
    discountAmount: reservation.discount_amount,
    taxRate: rates.tax_rate,
    serviceChargeRate: rates.service_charge_rate,
  });

  const [payRows] = await conn.query(
    `SELECT COALESCE(SUM(CASE WHEN status IN ('completed', 'partial') THEN amount ELSE 0 END), 0) AS paid_total
     FROM payments WHERE reservation_id = ?`,
    [reservationId]
  );
  const amountPaid = roundMoney(payRows[0]?.paid_total || 0);

  await conn.query(
    `UPDATE reservations
     SET subtotal = ?, services_total = ?, tax_amount = ?, service_charge_amount = ?,
         total_amount = ?, amount_paid = ?
     WHERE id = ?`,
    [
      totals.subtotal,
      totals.services_total,
      totals.tax_amount,
      totals.service_charge_amount,
      totals.total_amount,
      amountPaid,
      reservationId,
    ]
  );

  const balanceDue = reservation.status === 'cancelled'
    ? 0
    : roundMoney(Math.max(0, totals.total_amount - amountPaid));

  let invoiceStatus = 'unpaid';
  if (reservation.status === 'cancelled') {
    invoiceStatus = 'void';
  } else if (amountPaid >= totals.total_amount && totals.total_amount > 0) {
    invoiceStatus = 'paid';
  } else if (amountPaid > 0) {
    invoiceStatus = 'partially_paid';
  }

  const [invRows] = await conn.query('SELECT id FROM invoices WHERE reservation_id = ? LIMIT 1', [reservationId]);
  if (invRows.length) {
    await conn.query(
      `UPDATE invoices
       SET subtotal = ?, tax_amount = ?, service_charge_amount = ?, discount_amount = ?,
           total_amount = ?, amount_paid = ?, balance_due = ?, status = ?
       WHERE reservation_id = ?`,
      [
        roundMoney(totals.subtotal + totals.services_total),
        totals.tax_amount,
        totals.service_charge_amount,
        totals.discount_amount,
        totals.total_amount,
        amountPaid,
        balanceDue,
        invoiceStatus,
        reservationId,
      ]
    );
  } else {
    await conn.query(
      `INSERT INTO invoices (
        invoice_number, reservation_id, guest_id, issue_date, due_date,
        subtotal, tax_amount, service_charge_amount, discount_amount,
        total_amount, amount_paid, balance_due, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateCode('INV'),
        reservationId,
        reservation.guest_id,
        reservation.check_in_date,
        reservation.check_out_date,
        roundMoney(totals.subtotal + totals.services_total),
        totals.tax_amount,
        totals.service_charge_amount,
        totals.discount_amount,
        totals.total_amount,
        amountPaid,
        balanceDue,
        invoiceStatus,
      ]
    );
  }

  return { ...totals, amount_paid: amountPaid, balance_due: balanceDue, invoice_status: invoiceStatus };
}

async function hasOverlappingReservation({ roomId, checkInDate, checkOutDate, excludeReservationId = null }, conn = pool) {
  const params = [roomId, checkOutDate, checkInDate];
  let sql = `
    SELECT id, booking_code, check_in_date, check_out_date, status
    FROM reservations
    WHERE room_id = ?
      AND status IN ('pending', 'confirmed', 'checked_in')
      AND check_in_date < ?
      AND check_out_date > ?
  `;
  if (excludeReservationId) {
    sql += ' AND id <> ?';
    params.push(excludeReservationId);
  }
  sql += ' LIMIT 1';

  const [rows] = await conn.query(sql, params);
  return rows[0] || null;
}

module.exports = {
  getHotelRates,
  roundMoney,
  calculateTotals,
  syncReservationFinancials,
  hasOverlappingReservation,
};
