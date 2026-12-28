const { pool } = require('../config/database');
const { generateCode, parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');
const { createNotification } = require('../services/notificationService');

const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const VALID_STATUSES = ['open', 'in_progress', 'waiting_parts', 'resolved', 'closed'];
const VALID_CATEGORIES = ['electrical', 'plumbing', 'hvac', 'furniture', 'appliance', 'structural', 'other'];

async function listRequests(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, status, priority, category } = req.query;

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(mr.ticket_code LIKE ? OR mr.title LIKE ? OR r.room_number LIKE ? OR e.full_name LIKE ?)');
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s);
    }
    if (status && status !== 'all') {
      conditions.push('mr.status = ?');
      params.push(status);
    }
    if (priority && priority !== 'all') {
      conditions.push('mr.priority = ?');
      params.push(priority);
    }
    if (category && category !== 'all') {
      conditions.push('mr.category = ?');
      params.push(category);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM maintenance_requests mr
       INNER JOIN rooms r ON r.id = mr.room_id
       LEFT JOIN employees e ON e.id = mr.assigned_to
       ${where}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT mr.*, r.room_number, rt.name AS room_type_name, r.status AS room_status,
              e.full_name AS technician_name,
              u.full_name AS reported_by_name
       FROM maintenance_requests mr
       INNER JOIN rooms r ON r.id = mr.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       LEFT JOIN employees e ON e.id = mr.assigned_to
       LEFT JOIN users u ON u.id = mr.reported_by
       ${where}
       ORDER BY FIELD(mr.status,'open','in_progress','waiting_parts','resolved','closed'),
                FIELD(mr.priority,'urgent','high','medium','low'),
                mr.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [[summary]] = await pool.query(
      `SELECT
         COUNT(CASE WHEN status IN ('open','in_progress','waiting_parts') THEN 1 END) AS active_tickets,
         COUNT(CASE WHEN priority = 'urgent' AND status NOT IN ('resolved','closed') THEN 1 END) AS urgent_tickets,
         COALESCE(SUM(actual_cost), 0) AS total_repair_cost
       FROM maintenance_requests`
    );

    res.json({
      data: rows.map((r) => ({ ...r, block_room: Boolean(r.block_room) })),
      summary,
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function getRequest(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT mr.*, r.room_number, rt.name AS room_type_name,
              e.full_name AS technician_name, u.full_name AS reported_by_name
       FROM maintenance_requests mr
       INNER JOIN rooms r ON r.id = mr.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       LEFT JOIN employees e ON e.id = mr.assigned_to
       LEFT JOIN users u ON u.id = mr.reported_by
       WHERE mr.id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Maintenance request not found.' });

    const [updates] = await pool.query(
      `SELECT mu.*, u.full_name AS updated_by_name
       FROM maintenance_updates mu
       LEFT JOIN users u ON u.id = mu.updated_by
       WHERE mu.request_id = ?
       ORDER BY mu.created_at DESC`,
      [req.params.id]
    );

    res.json({ data: { ...rows[0], block_room: Boolean(rows[0].block_room), updates } });
  } catch (err) {
    next(err);
  }
}

async function createRequest(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      room_id,
      assigned_to = null,
      title,
      description,
      category = 'other',
      priority = 'medium',
      estimated_cost = 0,
      block_room = 'true',
    } = req.body || {};

    if (!room_id || !title || !description) {
      return res.status(400).json({ message: 'Room, title, and problem description are required.' });
    }

    const safeCat = VALID_CATEGORIES.includes(category) ? category : 'other';
    const safePri = VALID_PRIORITIES.includes(priority) ? priority : 'medium';
    const shouldBlock = block_room === true || block_room === 'true' || block_room === '1' || block_room === 1;
    const imageUrl = req.file ? `/uploads/maintenance/${req.file.filename}` : null;
    const ticketCode = generateCode('MNT');

    await conn.beginTransaction();
    const [roomRows] = await conn.query('SELECT id, room_number, status FROM rooms WHERE id = ? LIMIT 1', [room_id]);
    if (!roomRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Room not found.' });
    }

    const [result] = await conn.query(
      `INSERT INTO maintenance_requests (
        ticket_code, room_id, reported_by, assigned_to, title, description,
        category, priority, status, estimated_cost, image_url, block_room
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
      [
        ticketCode,
        Number(room_id),
        req.user.id,
        assigned_to ? Number(assigned_to) : null,
        String(title).trim(),
        String(description).trim(),
        safeCat,
        safePri,
        Math.max(0, Number(estimated_cost) || 0),
        imageUrl,
        shouldBlock ? 1 : 0,
      ]
    );

    await conn.query(
      `INSERT INTO maintenance_updates (request_id, updated_by, status, note, cost_added)
       VALUES (?, ?, 'open', ?, 0)`,
      [result.insertId, req.user.id, `Ticket created: ${String(title).trim()}`]
    );

    if (shouldBlock) {
      await conn.query("UPDATE rooms SET status = 'maintenance' WHERE id = ?", [room_id]);
    }

    await conn.commit();

    await createNotification({
      type: 'maintenance',
      severity: ['high', 'urgent'].includes(safePri) ? 'urgent' : 'warning',
      title: `Maintenance ${ticketCode}: Room #${roomRows[0].room_number}`,
      message: `${title} (${safePri.toUpperCase()} priority).${shouldBlock ? ' Room blocked from booking.' : ''}`,
      targetRoles: ['admin', 'manager', 'receptionist'],
      link: '/maintenance',
    });

    await logAudit({
      userId: req.user.id,
      action: 'CREATE_MAINTENANCE',
      entityType: 'maintenance_request',
      entityId: result.insertId,
      details: { ticket_code: ticketCode, room_id, priority: safePri, block_room: shouldBlock },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ message: `Maintenance ticket ${ticketCode} created.`, data: { id: result.insertId, ticket_code: ticketCode } });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function updateRequest(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = req.params.id;
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT mr.*, r.room_number FROM maintenance_requests mr
       INNER JOIN rooms r ON r.id = mr.room_id
       WHERE mr.id = ? LIMIT 1 FOR UPDATE`,
      [id]
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Maintenance request not found.' });
    }
    const existing = rows[0];
    const {
      assigned_to,
      title,
      description,
      category,
      priority,
      status,
      estimated_cost,
      actual_cost,
      block_room,
      update_note,
      cost_added = 0,
    } = req.body || {};

    const nextStatus = status && VALID_STATUSES.includes(status) ? status : existing.status;
    const nextPri = priority && VALID_PRIORITIES.includes(priority) ? priority : existing.priority;
    const nextCat = category && VALID_CATEGORIES.includes(category) ? category : existing.category;
    const nextBlock =
      block_room !== undefined
        ? (block_room === true || block_room === 'true' || block_room === '1' || block_room === 1 ? 1 : 0)
        : existing.block_room;
    const addedCost = Math.max(0, Number(cost_added) || 0);
    const nextActualCost =
      actual_cost !== undefined ? Math.max(0, Number(actual_cost)) : Number(existing.actual_cost) + addedCost;
    const nextImage = req.file ? `/uploads/maintenance/${req.file.filename}` : existing.image_url;
    const resolvedAt = ['resolved', 'closed'].includes(nextStatus) && !existing.resolved_at ? new Date() : existing.resolved_at;

    await conn.query(
      `UPDATE maintenance_requests
       SET assigned_to = ?, title = ?, description = ?, category = ?, priority = ?,
           status = ?, estimated_cost = ?, actual_cost = ?, image_url = ?, block_room = ?, resolved_at = ?
       WHERE id = ?`,
      [
        assigned_to !== undefined ? (assigned_to ? Number(assigned_to) : null) : existing.assigned_to,
        title !== undefined ? String(title).trim() : existing.title,
        description !== undefined ? String(description).trim() : existing.description,
        nextCat,
        nextPri,
        nextStatus,
        estimated_cost !== undefined ? Math.max(0, Number(estimated_cost)) : existing.estimated_cost,
        nextActualCost,
        nextImage,
        nextBlock,
        resolvedAt,
        id,
      ]
    );

    if (update_note || addedCost > 0 || nextStatus !== existing.status) {
      await conn.query(
        `INSERT INTO maintenance_updates (request_id, updated_by, status, note, cost_added)
         VALUES (?, ?, ?, ?, ?)`,
        [id, req.user.id, nextStatus, update_note ? String(update_note).trim() : `Status changed to ${nextStatus}`, addedCost]
      );
    }

    // Release room if resolved/closed and no other blocking maintenance ticket exists
    if (['resolved', 'closed'].includes(nextStatus)) {
      const [otherOpen] = await conn.query(
        `SELECT id FROM maintenance_requests
         WHERE room_id = ? AND id <> ? AND block_room = 1 AND status IN ('open','in_progress','waiting_parts')
         LIMIT 1`,
        [existing.room_id, id]
      );
      if (!otherOpen.length) {
        const [occ] = await conn.query(
          "SELECT id FROM reservations WHERE room_id = ? AND status = 'checked_in' LIMIT 1",
          [existing.room_id]
        );
        if (!occ.length) {
          await conn.query(
            "UPDATE rooms SET status = 'available' WHERE id = ? AND status = 'maintenance'",
            [existing.room_id]
          );
        }
      }
    } else if (nextBlock) {
      await conn.query("UPDATE rooms SET status = 'maintenance' WHERE id = ?", [existing.room_id]);
    }

    await conn.commit();

    if (['resolved', 'closed'].includes(nextStatus)) {
      await createNotification({
        type: 'maintenance',
        severity: 'success',
        title: `Resolved: ${existing.ticket_code} (Room #${existing.room_number})`,
        message: `Maintenance completed. Room #${existing.room_number} is released back to operations.`,
        targetRoles: ['admin', 'manager', 'receptionist'],
        link: '/maintenance',
      });
    }

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_MAINTENANCE',
      entityType: 'maintenance_request',
      entityId: id,
      details: { status: nextStatus, actual_cost: nextActualCost },
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Maintenance ticket updated.' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function deleteRequest(req, res, next) {
  try {
    await pool.query('DELETE FROM maintenance_requests WHERE id = ?', [req.params.id]);
    res.json({ message: 'Maintenance ticket removed.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listRequests, getRequest, createRequest, updateRequest, deleteRequest };
