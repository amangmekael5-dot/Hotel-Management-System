const { pool } = require('../config/database');
const { generateCode, parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');
const { createNotification } = require('../services/notificationService');

async function listCategories(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, COUNT(i.id) AS item_count
       FROM inventory_categories c
       LEFT JOIN inventory_items i ON i.category_id = c.id
       GROUP BY c.id ORDER BY c.name ASC`
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const { name, description } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Category name is required.' });
    const [result] = await pool.query(
      'INSERT INTO inventory_categories (name, description) VALUES (?, ?)',
      [String(name).trim(), description || null]
    );
    res.status(201).json({ message: 'Inventory category created.', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function listSuppliers(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM suppliers ORDER BY name ASC');
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
}

async function createSupplier(req, res, next) {
  try {
    const { name, contact_person, phone, email, address, notes } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Supplier name is required.' });
    const [result] = await pool.query(
      'INSERT INTO suppliers (name, contact_person, phone, email, address, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [String(name).trim(), contact_person || null, phone || null, email || null, address || null, notes || null]
    );
    res.status(201).json({ message: 'Supplier added.', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function listItems(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, category_id, low_stock } = req.query;
    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(i.name LIKE ? OR i.sku LIKE ? OR i.location LIKE ?)');
      const s = `%${search.trim()}%`;
      params.push(s, s, s);
    }
    if (category_id && category_id !== 'all') {
      conditions.push('i.category_id = ?');
      params.push(Number(category_id));
    }
    if (low_stock === '1' || low_stock === 'true') {
      conditions.push('i.quantity <= i.min_stock_level');
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM inventory_items i ${where}`, params);
    const [rows] = await pool.query(
      `SELECT i.*, c.name AS category_name, s.name AS supplier_name,
              (i.quantity <= i.min_stock_level) AS is_low_stock
       FROM inventory_items i
       INNER JOIN inventory_categories c ON c.id = i.category_id
       LEFT JOIN suppliers s ON s.id = i.supplier_id
       ${where}
       ORDER BY (i.quantity <= i.min_stock_level) DESC, i.name ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [[summary]] = await pool.query(
      `SELECT
         COUNT(*) AS total_items,
         COUNT(CASE WHEN quantity <= min_stock_level THEN 1 END) AS low_stock_count,
         COALESCE(SUM(quantity * unit_cost), 0) AS stock_value
       FROM inventory_items`
    );
    const [[exp]] = await pool.query('SELECT COALESCE(SUM(total_cost), 0) AS total_purchases FROM purchases');

    res.json({
      data: rows.map((r) => ({ ...r, is_low_stock: Boolean(r.is_low_stock) })),
      summary: { ...summary, total_purchases: Number(exp.total_purchases || 0) },
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function createItem(req, res, next) {
  try {
    const { sku, category_id, supplier_id = null, name, unit = 'pcs', quantity = 0, min_stock_level = 10, unit_cost = 0, location = 'Main Store' } = req.body || {};
    if (!name || !category_id) return res.status(400).json({ message: 'Item name and category are required.' });
    const finalSku = sku && String(sku).trim() ? String(sku).trim().toUpperCase() : generateCode('SKU');

    const [result] = await pool.query(
      `INSERT INTO inventory_items (sku, category_id, supplier_id, name, unit, quantity, min_stock_level, unit_cost, location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [finalSku, Number(category_id), supplier_id ? Number(supplier_id) : null, String(name).trim(), unit, Number(quantity) || 0, Number(min_stock_level) || 10, Number(unit_cost) || 0, location]
    );
    res.status(201).json({ message: `Inventory item ${finalSku} created.`, data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function updateItem(req, res, next) {
  try {
    const id = req.params.id;
    const [rows] = await pool.query('SELECT * FROM inventory_items WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Item not found.' });
    const cur = rows[0];
    const { name, category_id, supplier_id, unit, min_stock_level, unit_cost, location } = req.body || {};
    await pool.query(
      `UPDATE inventory_items
       SET name = ?, category_id = ?, supplier_id = ?, unit = ?, min_stock_level = ?, unit_cost = ?, location = ?
       WHERE id = ?`,
      [
        name ?? cur.name,
        category_id ?? cur.category_id,
        supplier_id !== undefined ? (supplier_id ? Number(supplier_id) : null) : cur.supplier_id,
        unit ?? cur.unit,
        min_stock_level !== undefined ? Number(min_stock_level) : cur.min_stock_level,
        unit_cost !== undefined ? Number(unit_cost) : cur.unit_cost,
        location ?? cur.location,
        id,
      ]
    );
    res.json({ message: 'Inventory item updated.' });
  } catch (err) {
    next(err);
  }
}

async function recordMovement(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { item_id, movement_type, quantity, reason = '' } = req.body || {};
    const qty = Number(quantity);
    if (!item_id || !['in', 'out', 'adjustment'].includes(movement_type) || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Valid item, movement type (in/out/adjustment), and positive quantity required.' });
    }

    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM inventory_items WHERE id = ? LIMIT 1 FOR UPDATE', [item_id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Inventory item not found.' });
    }
    const item = rows[0];
    let nextQty = Number(item.quantity);
    if (movement_type === 'in') nextQty += qty;
    else if (movement_type === 'out') {
      if (qty > nextQty) {
        await conn.rollback();
        return res.status(400).json({ message: `Insufficient stock. Available: ${nextQty} ${item.unit}.` });
      }
      nextQty -= qty;
    } else {
      nextQty = qty;
    }

    await conn.query('UPDATE inventory_items SET quantity = ? WHERE id = ?', [nextQty, item_id]);
    await conn.query(
      `INSERT INTO stock_movements (item_id, movement_type, quantity, balance_after, reason, reference_type, created_by)
       VALUES (?, ?, ?, ?, ?, 'manual', ?)`,
      [item_id, movement_type, qty, nextQty, reason || null, req.user.id]
    );

    await conn.commit();

    if (nextQty <= Number(item.min_stock_level)) {
      await createNotification({
        type: 'inventory',
        severity: 'warning',
        title: `Low Stock Alert: ${item.name}`,
        message: `Current stock is ${nextQty} ${item.unit} (minimum threshold: ${item.min_stock_level}).`,
        targetRoles: ['admin', 'manager', 'accountant'],
        link: '/inventory',
      });
    }

    res.status(201).json({ message: `Stock updated. New balance: ${nextQty} ${item.unit}.` });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function recordPurchase(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const { item_id, supplier_id = null, quantity, unit_cost, purchase_date, reference_number = '', notes = '' } = req.body || {};
    const qty = Number(quantity);
    const cost = Number(unit_cost);
    if (!item_id || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(cost) || cost < 0) {
      return res.status(400).json({ message: 'Valid item, quantity, and unit cost are required.' });
    }

    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM inventory_items WHERE id = ? LIMIT 1 FOR UPDATE', [item_id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Inventory item not found.' });
    }
    const item = rows[0];
    const totalCost = Math.round(qty * cost * 100) / 100;
    const nextQty = Number(item.quantity) + qty;
    const purchaseCode = generateCode('PUR');

    await conn.query(
      `INSERT INTO purchases (purchase_code, supplier_id, item_id, quantity, unit_cost, total_cost, purchase_date, reference_number, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [purchaseCode, supplier_id ? Number(supplier_id) : item.supplier_id, item_id, qty, cost, totalCost, purchase_date || new Date().toISOString().slice(0, 10), reference_number || null, notes || null, req.user.id]
    );

    await conn.query('UPDATE inventory_items SET quantity = ?, unit_cost = ? WHERE id = ?', [nextQty, cost > 0 ? cost : item.unit_cost, item_id]);
    await conn.query(
      `INSERT INTO stock_movements (item_id, movement_type, quantity, balance_after, reason, reference_type, created_by)
       VALUES (?, 'in', ?, ?, ?, 'purchase', ?)`,
      [item_id, qty, nextQty, `Purchase ${purchaseCode}`, req.user.id]
    );

    await conn.commit();

    await logAudit({
      userId: req.user.id,
      action: 'RECORD_PURCHASE',
      entityType: 'purchase',
      entityId: purchaseCode,
      details: { item: item.name, qty, totalCost },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ message: `Purchase ${purchaseCode} recorded (+${qty} ${item.unit}).` });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function listMovements(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT sm.*, i.name AS item_name, i.sku, i.unit, u.full_name AS created_by_name
       FROM stock_movements sm
       INNER JOIN inventory_items i ON i.id = sm.item_id
       LEFT JOIN users u ON u.id = sm.created_by
       ORDER BY sm.created_at DESC
       LIMIT 60`
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
}

async function listPurchases(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, i.name AS item_name, i.unit, s.name AS supplier_name, u.full_name AS created_by_name
       FROM purchases p
       INNER JOIN inventory_items i ON i.id = p.item_id
       LEFT JOIN suppliers s ON s.id = p.supplier_id
       LEFT JOIN users u ON u.id = p.created_by
       ORDER BY p.purchase_date DESC, p.id DESC
       LIMIT 60`
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listCategories,
  createCategory,
  listSuppliers,
  createSupplier,
  listItems,
  createItem,
  updateItem,
  recordMovement,
  recordPurchase,
  listMovements,
  listPurchases,
};
