const { pool } = require('../config/database');
const { generateCode, parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');
const { syncReservationFinancials, getHotelRates, roundMoney } = require('../services/pricingService');
const { createNotification } = require('../services/notificationService');

const ORDER_STATUSES = ['pending', 'preparing', 'ready', 'delivered', 'cancelled'];

async function listCategories(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, COUNT(m.id) AS item_count
       FROM menu_categories c
       LEFT JOIN menu_items m ON m.category_id = c.id
       GROUP BY c.id ORDER BY c.name ASC`
    );
    res.json({ data: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })) });
  } catch (err) {
    next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const { name, description } = req.body || {};
    if (!name || !String(name).trim()) return res.status(400).json({ message: 'Category name is required.' });
    const [result] = await pool.query(
      'INSERT INTO menu_categories (name, description) VALUES (?, ?)',
      [String(name).trim(), description || null]
    );
    res.status(201).json({ message: 'Category created.', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function listMenuItems(req, res, next) {
  try {
    const { search, category_id, available } = req.query;
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(m.name LIKE ? OR m.description LIKE ?)');
      const s = `%${search.trim()}%`;
      params.push(s, s);
    }
    if (category_id && category_id !== 'all') {
      conditions.push('m.category_id = ?');
      params.push(Number(category_id));
    }
    if (available === '1' || available === 'true') {
      conditions.push('m.is_available = 1');
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT m.*, c.name AS category_name
       FROM menu_items m
       INNER JOIN menu_categories c ON c.id = m.category_id
       ${where}
       ORDER BY c.name ASC, m.name ASC`,
      params
    );
    res.json({ data: rows.map((r) => ({ ...r, is_available: Boolean(r.is_available) })) });
  } catch (err) {
    next(err);
  }
}

async function createMenuItem(req, res, next) {
  try {
    const { category_id, name, description, price, is_available = 'true', preparation_minutes = 20 } = req.body || {};
    if (!category_id || !name || Number(price) <= 0) {
      return res.status(400).json({ message: 'Category, item name, and positive price are required.' });
    }
    const imageUrl = req.file ? `/uploads/menu/${req.file.filename}` : '/rooms/standard.jpg';
    const avail = is_available === true || is_available === 'true' || is_available === '1' || is_available === 1 ? 1 : 0;

    const [result] = await pool.query(
      `INSERT INTO menu_items (category_id, name, description, price, image_url, is_available, preparation_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [Number(category_id), String(name).trim(), description || null, Number(price), imageUrl, avail, Math.max(1, Number(preparation_minutes) || 20)]
    );
    res.status(201).json({ message: 'Menu item added.', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function updateMenuItem(req, res, next) {
  try {
    const id = req.params.id;
    const [rows] = await pool.query('SELECT * FROM menu_items WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Menu item not found.' });
    const cur = rows[0];
    const { category_id, name, description, price, is_available, preparation_minutes } = req.body || {};
    const imageUrl = req.file ? `/uploads/menu/${req.file.filename}` : cur.image_url;
    const avail =
      is_available === undefined
        ? cur.is_available
        : is_available === true || is_available === 'true' || is_available === '1' || is_available === 1 ? 1 : 0;

    await pool.query(
      `UPDATE menu_items
       SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, is_available = ?, preparation_minutes = ?
       WHERE id = ?`,
      [
        category_id !== undefined ? Number(category_id) : cur.category_id,
        name !== undefined ? String(name).trim() : cur.name,
        description !== undefined ? description : cur.description,
        price !== undefined ? Number(price) : cur.price,
        imageUrl,
        avail,
        preparation_minutes !== undefined ? Number(preparation_minutes) : cur.preparation_minutes,
        id,
      ]
    );
    res.json({ message: 'Menu item updated.' });
  } catch (err) {
    next(err);
  }
}

async function deleteMenuItem(req, res, next) {
  try {
    await pool.query('DELETE FROM menu_items WHERE id = ?', [req.params.id]);
    res.json({ message: 'Menu item deleted.' });
  } catch (err) {
    next(err);
  }
}

async function listOrders(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, status, order_type } = req.query;
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(o.order_code LIKE ? OR o.customer_name LIKE ? OR r.room_number LIKE ?)');
      const s = `%${search.trim()}%`;
      params.push(s, s, s);
    }
    if (status && status !== 'all') {
      conditions.push('o.status = ?');
      params.push(status);
    }
    if (order_type && order_type !== 'all') {
      conditions.push('o.order_type = ?');
      params.push(order_type);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM orders o LEFT JOIN rooms r ON r.id = o.room_id ${where}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT o.*, r.room_number, res.booking_code, u.full_name AS created_by_name
       FROM orders o
       LEFT JOIN rooms r ON r.id = o.room_id
       LEFT JOIN reservations res ON res.id = o.reservation_id
       LEFT JOIN users u ON u.id = o.created_by
       ${where}
       ORDER BY o.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    // Attach order items
    const ids = rows.map((r) => r.id);
    let itemsMap = {};
    if (ids.length) {
      const [items] = await pool.query(
        `SELECT oi.*, m.name AS item_name
         FROM order_items oi
         INNER JOIN menu_items m ON m.id = oi.menu_item_id
         WHERE oi.order_id IN (?)`,
        [ids]
      );
      items.forEach((it) => {
        if (!itemsMap[it.order_id]) itemsMap[it.order_id] = [];
        itemsMap[it.order_id].push(it);
      });
    }

    const [[sales]] = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_revenue,
         COALESCE(SUM(CASE WHEN status <> 'cancelled' AND DATE(created_at) = CURDATE() THEN total_amount ELSE 0 END), 0) AS today_revenue,
         COUNT(CASE WHEN status IN ('pending','preparing','ready') THEN 1 END) AS active_orders
       FROM orders`
    );

    res.json({
      data: rows.map((o) => ({
        ...o,
        charged_to_invoice: Boolean(o.charged_to_invoice),
        items: itemsMap[o.id] || [],
      })),
      summary: sales,
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function createOrder(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      order_type = 'room_service',
      reservation_id = null,
      room_id = null,
      guest_id = null,
      customer_name = '',
      notes = '',
      items = [],
    } = req.body || {};

    if (!Array.isArray(items) || !items.length) {
      return res.status(400).json({ message: 'Please add at least one menu item to the order.' });
    }

    await conn.beginTransaction();

    let resolvedRoomId = room_id ? Number(room_id) : null;
    let resolvedGuestId = guest_id ? Number(guest_id) : null;
    let resolvedCustomerName = customer_name ? String(customer_name).trim() : null;

    if (reservation_id) {
      const [resRows] = await conn.query(
        `SELECT res.room_id, res.guest_id, CONCAT(g.first_name,' ',g.last_name) AS gname
         FROM reservations res INNER JOIN guests g ON g.id = res.guest_id WHERE res.id = ? LIMIT 1`,
        [reservation_id]
      );
      if (resRows.length) {
        resolvedRoomId = resolvedRoomId || resRows[0].room_id;
        resolvedGuestId = resolvedGuestId || resRows[0].guest_id;
        resolvedCustomerName = resolvedCustomerName || resRows[0].gname;
      }
    }

    let subtotal = 0;
    const validatedItems = [];
    for (const it of items) {
      const [mRows] = await conn.query('SELECT id, price, name FROM menu_items WHERE id = ? LIMIT 1', [it.menu_item_id]);
      if (!mRows.length) continue;
      const qty = Math.max(1, Number(it.quantity) || 1);
      const unitPrice = Number(mRows[0].price);
      const lineTotal = roundMoney(qty * unitPrice);
      subtotal += lineTotal;
      validatedItems.push({ menu_item_id: mRows[0].id, quantity: qty, unit_price: unitPrice, total_price: lineTotal, notes: it.notes || null });
    }

    if (!validatedItems.length) {
      await conn.rollback();
      return res.status(400).json({ message: 'No valid menu items selected.' });
    }

    const rates = await getHotelRates(conn);
    const taxRate = Number(rates.tax_rate || 0) + Number(rates.service_charge_rate || 0);
    const taxAmount = roundMoney(subtotal * (taxRate / 100));
    const totalAmount = roundMoney(subtotal + taxAmount);
    const orderCode = generateCode('ORD');

    const [insertRes] = await conn.query(
      `INSERT INTO orders (
        order_code, reservation_id, room_id, guest_id, order_type, customer_name,
        status, subtotal, tax_amount, total_amount, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
      [
        orderCode,
        reservation_id ? Number(reservation_id) : null,
        resolvedRoomId,
        resolvedGuestId,
        ['room_service', 'dine_in', 'takeaway'].includes(order_type) ? order_type : 'room_service',
        resolvedCustomerName || 'Guest',
        roundMoney(subtotal),
        taxAmount,
        totalAmount,
        notes || null,
        req.user.id,
      ]
    );

    for (const vi of validatedItems) {
      await conn.query(
        `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, total_price, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [insertRes.insertId, vi.menu_item_id, vi.quantity, vi.unit_price, vi.total_price, vi.notes]
      );
    }

    await conn.commit();

    await createNotification({
      type: 'restaurant',
      severity: 'info',
      title: `New Order ${orderCode}`,
      message: `${resolvedCustomerName || 'Walk-in'} — ${validatedItems.length} item(s).`,
      targetRoles: ['admin', 'manager', 'receptionist'],
      link: '/restaurant',
    });

    res.status(201).json({ message: `Order ${orderCode} created.`, data: { id: insertRes.insertId, order_code: orderCode } });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status.' });
    }
    await pool.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: `Order status updated to ${status}.` });
  } catch (err) {
    next(err);
  }
}

async function chargeOrderToInvoice(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = req.params.id;
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM orders WHERE id = ? LIMIT 1 FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Order not found.' });
    }
    const order = rows[0];
    if (!order.reservation_id) {
      await conn.rollback();
      return res.status(400).json({ message: 'Order is not linked to a room reservation.' });
    }
    if (order.charged_to_invoice) {
      await conn.rollback();
      return res.status(409).json({ message: 'This order has already been charged to the guest invoice.' });
    }

    // Ensure a "Room Service Order" entry exists in services catalog
    let [svcRows] = await conn.query("SELECT id FROM services WHERE name = 'Restaurant / Room Service' LIMIT 1");
    let serviceId = svcRows[0]?.id;
    if (!serviceId) {
      const [ins] = await conn.query(
        "INSERT INTO services (name, category, price, description, is_active) VALUES ('Restaurant / Room Service', 'dining', 0, 'Posted from Restaurant & Room Service module', 1)"
      );
      serviceId = ins.insertId;
    }

    await conn.query(
      `INSERT INTO reservation_services (reservation_id, service_id, quantity, unit_price, total_price, notes)
       VALUES (?, ?, 1, ?, ?, ?)`,
      [order.reservation_id, serviceId, order.subtotal, order.subtotal, `Order ${order.order_code}`]
    );

    await conn.query('UPDATE orders SET charged_to_invoice = 1 WHERE id = ?', [id]);
    await syncReservationFinancials(order.reservation_id, conn);
    await conn.commit();

    await logAudit({
      userId: req.user.id,
      action: 'CHARGE_ORDER_TO_INVOICE',
      entityType: 'order',
      entityId: id,
      details: { order_code: order.order_code, reservation_id: order.reservation_id, subtotal: order.subtotal },
      ipAddress: getClientIp(req),
    });

    res.json({ message: `Order ${order.order_code} posted to guest invoice.` });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

module.exports = {
  listCategories,
  createCategory,
  listMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  listOrders,
  createOrder,
  updateOrderStatus,
  chargeOrderToInvoice,
};
