const { pool } = require('../config/database');
const {
  generateCode,
  calculateNights,
  parsePagination,
  buildPaginationMeta,
  logAudit,
  getClientIp,
} = require('../utils/helpers');
const {
  getHotelRates,
  calculateTotals,
  syncReservationFinancials,
  hasOverlappingReservation,
  roundMoney,
} = require('../services/pricingService');
const { createNotification } = require('../services/notificationService');

async function listReservations(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, status, from, to, guest_id, room_id } = req.query;

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push(`(
        res.booking_code LIKE ?
        OR CONCAT(g.first_name, ' ', g.last_name) LIKE ?
        OR g.email LIKE ?
        OR r.room_number LIKE ?
      )`);
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s);
    }
    if (status && status !== 'all') {
      conditions.push('res.status = ?');
      params.push(status);
    }
    if (from) {
      conditions.push('res.check_out_date >= ?');
      params.push(from);
    }
    if (to) {
      conditions.push('res.check_in_date <= ?');
      params.push(to);
    }
    if (guest_id) {
      conditions.push('res.guest_id = ?');
      params.push(Number(guest_id));
    }
    if (room_id) {
      conditions.push('res.room_id = ?');
      params.push(Number(room_id));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM reservations res
       INNER JOIN guests g ON g.id = res.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       ${where}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT res.*,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
              g.email AS guest_email, g.phone AS guest_phone, g.is_vip AS guest_is_vip,
              r.room_number, r.floor, rt.name AS room_type_name, r.image_url AS room_image,
              inv.invoice_number, inv.balance_due, inv.status AS invoice_status
       FROM reservations res
       INNER JOIN guests g ON g.id = res.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       LEFT JOIN invoices inv ON inv.reservation_id = res.id
       ${where}
       ORDER BY res.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      data: rows.map((row) => ({
        ...row,
        guest_is_vip: Boolean(row.guest_is_vip),
        balance_due: row.balance_due !== null ? Number(row.balance_due) : roundMoney(Math.max(0, Number(row.total_amount) - Number(row.amount_paid))),
      })),
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function getReservation(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT res.*,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
              g.email AS guest_email, g.phone AS guest_phone, g.is_vip AS guest_is_vip,
              g.id_type, g.id_number, g.nationality,
              r.room_number, r.floor, r.price_per_night AS current_room_price,
              r.image_url AS room_image, rt.name AS room_type_name,
              inv.invoice_number, inv.balance_due, inv.status AS invoice_status,
              u.full_name AS created_by_name
       FROM reservations res
       INNER JOIN guests g ON g.id = res.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       LEFT JOIN invoices inv ON inv.reservation_id = res.id
       LEFT JOIN users u ON u.id = res.created_by
       WHERE res.id = ? LIMIT 1`,
      [req.params.id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: 'Reservation not found.' });
    }

    const [services] = await pool.query(
      `SELECT rs.*, s.name AS service_name, s.category
       FROM reservation_services rs
       INNER JOIN services s ON s.id = rs.service_id
       WHERE rs.reservation_id = ?
       ORDER BY rs.created_at ASC`,
      [req.params.id]
    );

    const [payments] = await pool.query(
      `SELECT p.*, u.full_name AS received_by_name
       FROM payments p
       LEFT JOIN users u ON u.id = p.received_by
       WHERE p.reservation_id = ?
       ORDER BY p.payment_date DESC`,
      [req.params.id]
    );

    const [companions] = await pool.query(
      `SELECT rg.is_primary, g.id, g.first_name, g.last_name, g.email, g.phone
       FROM reservation_guests rg
       INNER JOIN guests g ON g.id = rg.guest_id
       WHERE rg.reservation_id = ?`,
      [req.params.id]
    );

    res.json({
      data: {
        ...rows[0],
        guest_is_vip: Boolean(rows[0].guest_is_vip),
        services,
        payments,
        guests: companions,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function checkAvailability(req, res, next) {
  try {
    const { room_id, check_in_date, check_out_date, exclude_id } = req.query;
    if (!room_id || !check_in_date || !check_out_date) {
      return res.status(400).json({ message: 'room_id, check_in_date, and check_out_date are required.' });
    }
    const nights = calculateNights(check_in_date, check_out_date);
    if (nights <= 0) {
      return res.status(400).json({ message: 'Check-out date must be after check-in date.' });
    }

    const [roomRows] = await pool.query('SELECT id, room_number, price_per_night, status FROM rooms WHERE id = ? LIMIT 1', [room_id]);
    if (!roomRows.length) {
      return res.status(404).json({ message: 'Room not found.' });
    }
    const room = roomRows[0];

    if (room.status === 'maintenance') {
      return res.json({
        available: false,
        reason: `Room ${room.room_number} is currently under maintenance.`,
      });
    }

    const conflict = await hasOverlappingReservation({
      roomId: room_id,
      checkInDate: check_in_date,
      checkOutDate: check_out_date,
      excludeReservationId: exclude_id || null,
    });

    if (conflict) {
      return res.json({
        available: false,
        reason: `Room ${room.room_number} is already reserved (${conflict.booking_code}: ${conflict.check_in_date} to ${conflict.check_out_date}).`,
        conflict,
      });
    }

    const rates = await getHotelRates();
    const estimate = calculateTotals({
      nights,
      roomRate: room.price_per_night,
      servicesTotal: 0,
      discountAmount: 0,
      taxRate: rates.tax_rate,
      serviceChargeRate: rates.service_charge_rate,
    });

    res.json({
      available: true,
      nights,
      room_rate: Number(room.price_per_night),
      tax_rate: Number(rates.tax_rate),
      service_charge_rate: Number(rates.service_charge_rate),
      estimate,
    });
  } catch (err) {
    next(err);
  }
}

async function createReservation(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      guest_id,
      room_id,
      check_in_date,
      check_out_date,
      adults = 1,
      children = 0,
      discount_amount = 0,
      status = 'confirmed',
      special_requests,
      source = 'walk_in',
      services = [],
      initial_payment = 0,
      payment_method = 'credit_card',
    } = req.body || {};

    if (!guest_id || !room_id || !check_in_date || !check_out_date) {
      return res.status(400).json({ message: 'Guest, room, check-in date, and check-out date are required.' });
    }

    const nights = calculateNights(check_in_date, check_out_date);
    if (nights <= 0) {
      return res.status(400).json({ message: 'Check-out date must be after check-in date.' });
    }

    await conn.beginTransaction();

    const [roomRows] = await conn.query('SELECT * FROM rooms WHERE id = ? AND is_active = 1 LIMIT 1 FOR UPDATE', [room_id]);
    if (!roomRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Selected room not found.' });
    }
    const room = roomRows[0];

    if (room.status === 'maintenance') {
      await conn.rollback();
      return res.status(409).json({ message: `Room ${room.room_number} is currently under maintenance.` });
    }

    // Double booking prevention inside transaction with row lock
    const conflict = await hasOverlappingReservation(
      { roomId: room_id, checkInDate: check_in_date, checkOutDate: check_out_date },
      conn
    );
    if (conflict) {
      await conn.rollback();
      return res.status(409).json({
        message: `Double booking prevented: Room ${room.room_number} overlaps with ${conflict.booking_code} (${conflict.check_in_date} to ${conflict.check_out_date}).`,
      });
    }

    const allowedInitialStatuses = ['pending', 'confirmed', 'checked_in'];
    const finalStatus = allowedInitialStatuses.includes(status) ? status : 'confirmed';
    const bookingCode = generateCode('BK');

    const [insertRes] = await conn.query(
      `INSERT INTO reservations (
        booking_code, guest_id, room_id, created_by, check_in_date, check_out_date,
        actual_check_in, adults, children, nights, room_rate, discount_amount,
        status, special_requests, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bookingCode,
        Number(guest_id),
        Number(room_id),
        req.user.id,
        check_in_date,
        check_out_date,
        finalStatus === 'checked_in' ? new Date() : null,
        Math.max(1, Number(adults)),
        Math.max(0, Number(children)),
        nights,
        Number(room.price_per_night),
        Math.max(0, Number(discount_amount) || 0),
        finalStatus,
        special_requests ? String(special_requests).trim() : null,
        source || 'walk_in',
      ]
    );
    const reservationId = insertRes.insertId;

    // Link primary guest in reservation_guests
    await conn.query(
      'INSERT INTO reservation_guests (reservation_id, guest_id, is_primary) VALUES (?, ?, 1)',
      [reservationId, Number(guest_id)]
    );

    // Optional services
    if (Array.isArray(services) && services.length) {
      for (const item of services) {
        if (!item.service_id) continue;
        const [svcRows] = await conn.query('SELECT id, price FROM services WHERE id = ? LIMIT 1', [item.service_id]);
        if (!svcRows.length) continue;
        const qty = Math.max(1, Number(item.quantity) || 1);
        const unitPrice = Number(svcRows[0].price);
        await conn.query(
          `INSERT INTO reservation_services (reservation_id, service_id, quantity, unit_price, total_price, notes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [reservationId, svcRows[0].id, qty, unitPrice, roundMoney(qty * unitPrice), item.notes || null]
        );
      }
    }

    // Sync totals and create invoice
    const financials = await syncReservationFinancials(reservationId, conn);

    // Optional initial deposit / payment
    const deposit = Number(initial_payment) || 0;
    if (deposit > 0) {
      const payStatus = deposit >= financials.total_amount ? 'completed' : 'partial';
      await conn.query(
        `INSERT INTO payments (receipt_number, reservation_id, guest_id, received_by, amount, payment_method, status, payment_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?)`,
        [
          generateCode('RCP'),
          reservationId,
          Number(guest_id),
          req.user.id,
          roundMoney(deposit),
          payment_method || 'credit_card',
          payStatus,
          'Initial deposit recorded at booking',
        ]
      );
      await syncReservationFinancials(reservationId, conn);
    }

    // Sync room status
    if (finalStatus === 'checked_in') {
      await conn.query("UPDATE rooms SET status = 'occupied' WHERE id = ?", [room_id]);
    } else if (finalStatus === 'confirmed' && room.status === 'available') {
      await conn.query("UPDATE rooms SET status = 'booked' WHERE id = ?", [room_id]);
    }

    // Award loyalty points to guest (1 point per $10 room subtotal)
    const points = Math.floor(financials.subtotal / 10);
    if (points > 0) {
      await conn.query('UPDATE guests SET loyalty_points = loyalty_points + ? WHERE id = ?', [points, Number(guest_id)]);
    }

    await conn.commit();

    await createNotification({
      type: 'reservation',
      severity: 'success',
      title: `New Reservation: ${bookingCode}`,
      message: `Room #${room.room_number} booked (${check_in_date} to ${check_out_date}).`,
      targetRoles: ['admin', 'manager', 'receptionist'],
      link: '/reservations',
    });

    await logAudit({
      userId: req.user.id,
      action: 'CREATE_RESERVATION',
      entityType: 'reservation',
      entityId: reservationId,
      details: { booking_code: bookingCode, room_id, check_in_date, check_out_date, status: finalStatus },
      ipAddress: getClientIp(req),
    });

    const [created] = await pool.query(
      `SELECT res.*, CONCAT(g.first_name, ' ', g.last_name) AS guest_name, r.room_number, rt.name AS room_type_name
       FROM reservations res
       INNER JOIN guests g ON g.id = res.guest_id
       INNER JOIN rooms r ON r.id = res.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       WHERE res.id = ? LIMIT 1`,
      [reservationId]
    );

    res.status(201).json({ message: `Reservation ${bookingCode} created successfully.`, data: created[0] });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function updateReservation(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = req.params.id;
    await conn.beginTransaction();

    const [existingRows] = await conn.query('SELECT * FROM reservations WHERE id = ? LIMIT 1 FOR UPDATE', [id]);
    if (!existingRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Reservation not found.' });
    }
    const existing = existingRows[0];

    const {
      guest_id = existing.guest_id,
      room_id = existing.room_id,
      check_in_date = existing.check_in_date,
      check_out_date = existing.check_out_date,
      adults = existing.adults,
      children = existing.children,
      discount_amount = existing.discount_amount,
      special_requests = existing.special_requests,
      source = existing.source,
      status = existing.status,
    } = req.body || {};

    const nights = calculateNights(check_in_date, check_out_date);
    if (nights <= 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Check-out date must be after check-in date.' });
    }

    if (['pending', 'confirmed', 'checked_in'].includes(status)) {
      const conflict = await hasOverlappingReservation(
        { roomId: room_id, checkInDate: check_in_date, checkOutDate: check_out_date, excludeReservationId: id },
        conn
      );
      if (conflict) {
        await conn.rollback();
        return res.status(409).json({
          message: `Double booking prevented: overlaps with ${conflict.booking_code} (${conflict.check_in_date} to ${conflict.check_out_date}).`,
        });
      }
    }

    const [roomRows] = await conn.query('SELECT price_per_night FROM rooms WHERE id = ? LIMIT 1', [room_id]);
    if (!roomRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Room not found.' });
    }

    const roomRate = Number(room_id) !== Number(existing.room_id) ? Number(roomRows[0].price_per_night) : Number(existing.room_rate);

    await conn.query(
      `UPDATE reservations
       SET guest_id = ?, room_id = ?, check_in_date = ?, check_out_date = ?,
           adults = ?, children = ?, nights = ?, room_rate = ?, discount_amount = ?,
           special_requests = ?, source = ?, status = ?
       WHERE id = ?`,
      [
        Number(guest_id),
        Number(room_id),
        check_in_date,
        check_out_date,
        Math.max(1, Number(adults)),
        Math.max(0, Number(children)),
        nights,
        roomRate,
        Math.max(0, Number(discount_amount) || 0),
        special_requests ? String(special_requests).trim() : null,
        source,
        status,
        id,
      ]
    );

    if (Number(room_id) !== Number(existing.room_id)) {
      await refreshRoomStatus(existing.room_id, conn);
      await refreshRoomStatus(room_id, conn);
    }

    await syncReservationFinancials(id, conn);
    await conn.commit();

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_RESERVATION',
      entityType: 'reservation',
      entityId: id,
      details: { status, room_id, check_in_date, check_out_date },
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Reservation updated successfully.' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function refreshRoomStatus(roomId, conn) {
  const [roomRows] = await conn.query('SELECT status FROM rooms WHERE id = ? LIMIT 1', [roomId]);
  if (!roomRows.length || roomRows[0].status === 'maintenance') return;

  const [occupied] = await conn.query(
    `SELECT id FROM reservations WHERE room_id = ? AND status = 'checked_in' LIMIT 1`,
    [roomId]
  );
  if (occupied.length) {
    await conn.query("UPDATE rooms SET status = 'occupied' WHERE id = ?", [roomId]);
    return;
  }

  const [booked] = await conn.query(
    `SELECT id FROM reservations WHERE room_id = ? AND status = 'confirmed' AND check_out_date >= CURDATE() LIMIT 1`,
    [roomId]
  );
  await conn.query(`UPDATE rooms SET status = ? WHERE id = ?`, [booked.length ? 'booked' : 'available', roomId]);
}

async function performTransition(req, res, next, targetStatus) {
  const conn = await pool.getConnection();
  try {
    const id = req.params.id;
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT * FROM reservations WHERE id = ? LIMIT 1 FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Reservation not found.' });
    }
    const resv = rows[0];

    if (targetStatus === 'confirmed' && !['pending'].includes(resv.status)) {
      await conn.rollback();
      return res.status(400).json({ message: `Cannot confirm a reservation that is currently ${resv.status}.` });
    }
    if (targetStatus === 'checked_in' && !['pending', 'confirmed'].includes(resv.status)) {
      await conn.rollback();
      return res.status(400).json({ message: `Cannot check in a reservation that is currently ${resv.status}.` });
    }
    if (targetStatus === 'checked_out' && resv.status !== 'checked_in') {
      await conn.rollback();
      return res.status(400).json({ message: 'Only checked-in reservations can be checked out.' });
    }
    if (targetStatus === 'cancelled' && ['checked_out', 'cancelled'].includes(resv.status)) {
      await conn.rollback();
      return res.status(400).json({ message: `Reservation is already ${resv.status}.` });
    }

    if (targetStatus === 'confirmed' || targetStatus === 'checked_in') {
      const conflict = await hasOverlappingReservation(
        { roomId: resv.room_id, checkInDate: resv.check_in_date, checkOutDate: resv.check_out_date, excludeReservationId: id },
        conn
      );
      if (conflict) {
        await conn.rollback();
        return res.status(409).json({ message: `Room conflicts with active booking ${conflict.booking_code}.` });
      }
    }

    if (targetStatus === 'checked_in') {
      await conn.query("UPDATE reservations SET status = 'checked_in', actual_check_in = NOW() WHERE id = ?", [id]);
      await conn.query("UPDATE rooms SET status = 'occupied' WHERE id = ?", [resv.room_id]);
    } else if (targetStatus === 'checked_out') {
      await conn.query("UPDATE reservations SET status = 'checked_out', actual_check_out = NOW() WHERE id = ?", [id]);
      await refreshRoomStatus(resv.room_id, conn);
    } else if (targetStatus === 'confirmed') {
      await conn.query("UPDATE reservations SET status = 'confirmed' WHERE id = ?", [id]);
      await refreshRoomStatus(resv.room_id, conn);
    } else if (targetStatus === 'cancelled') {
      await conn.query("UPDATE reservations SET status = 'cancelled' WHERE id = ?", [id]);
      await refreshRoomStatus(resv.room_id, conn);
    }

    await syncReservationFinancials(id, conn);
    await conn.commit();

    const labels = {
      confirmed: 'confirmed',
      checked_in: 'checked in',
      checked_out: 'checked out',
      cancelled: 'cancelled',
    };

    await logAudit({
      userId: req.user.id,
      action: targetStatus.toUpperCase(),
      entityType: 'reservation',
      entityId: id,
      details: { booking_code: resv.booking_code },
      ipAddress: getClientIp(req),
    });

    await createNotification({
      type: 'reservation',
      severity: targetStatus === 'cancelled' ? 'warning' : 'info',
      title: `Reservation ${labels[targetStatus]}: ${resv.booking_code}`,
      message: `Booking ${resv.booking_code} was ${labels[targetStatus]} by ${req.user.full_name}.`,
      targetRoles: ['admin', 'manager', 'receptionist'],
      link: '/reservations',
    });

    res.json({ message: `Reservation ${resv.booking_code} ${labels[targetStatus]} successfully.` });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function addServiceToReservation(req, res, next) {
  try {
    const id = req.params.id;
    const { service_id, quantity = 1, notes } = req.body || {};
    if (!service_id) {
      return res.status(400).json({ message: 'Please select a service.' });
    }
    const [svcRows] = await pool.query('SELECT * FROM services WHERE id = ? LIMIT 1', [service_id]);
    if (!svcRows.length) {
      return res.status(404).json({ message: 'Service not found.' });
    }
    const qty = Math.max(1, Number(quantity) || 1);
    const unitPrice = Number(svcRows[0].price);

    await pool.query(
      `INSERT INTO reservation_services (reservation_id, service_id, quantity, unit_price, total_price, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, service_id, qty, unitPrice, roundMoney(qty * unitPrice), notes || null]
    );

    const financials = await syncReservationFinancials(id);
    res.status(201).json({ message: 'Service added to reservation.', data: financials });
  } catch (err) {
    next(err);
  }
}

async function removeServiceFromReservation(req, res, next) {
  try {
    const { id, itemId } = req.params;
    await pool.query('DELETE FROM reservation_services WHERE id = ? AND reservation_id = ?', [itemId, id]);
    const financials = await syncReservationFinancials(id);
    res.json({ message: 'Service removed from reservation.', data: financials });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listReservations,
  getReservation,
  checkAvailability,
  createReservation,
  updateReservation,
  confirmReservation: (req, res, next) => performTransition(req, res, next, 'confirmed'),
  checkIn: (req, res, next) => performTransition(req, res, next, 'checked_in'),
  checkOut: (req, res, next) => performTransition(req, res, next, 'checked_out'),
  cancelReservation: (req, res, next) => performTransition(req, res, next, 'cancelled'),
  addServiceToReservation,
  removeServiceFromReservation,
};
