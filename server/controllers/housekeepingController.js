const { pool } = require('../config/database');
const { parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');
const { createNotification } = require('../services/notificationService');

const VALID_CLEANING = ['dirty', 'cleaning', 'clean', 'inspected'];
const VALID_TYPES = ['checkout_clean', 'stayover_clean', 'deep_clean', 'turndown', 'inspection'];
const VALID_PRIORITIES = ['low', 'normal', 'high', 'urgent'];

async function getOverview(_req, res, next) {
  try {
    const [rooms] = await pool.query(
      `SELECT r.id, r.room_number, r.floor, r.status, r.cleaning_status,
              r.last_cleaned_at, r.last_inspected_at, rt.name AS room_type_name,
              (SELECT CONCAT(e.full_name) FROM housekeeping_tasks ht
               LEFT JOIN employees e ON e.id = ht.assigned_to
               WHERE ht.room_id = r.id ORDER BY ht.created_at DESC LIMIT 1) AS last_assignee
       FROM rooms r
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       WHERE r.is_active = 1
       ORDER BY r.room_number ASC`
    );

    const [[counts]] = await pool.query(
      `SELECT
         COUNT(CASE WHEN cleaning_status = 'dirty' THEN 1 END) AS dirty,
         COUNT(CASE WHEN cleaning_status = 'cleaning' THEN 1 END) AS cleaning,
         COUNT(CASE WHEN cleaning_status = 'clean' THEN 1 END) AS clean,
         COUNT(CASE WHEN cleaning_status = 'inspected' THEN 1 END) AS inspected
       FROM rooms WHERE is_active = 1`
    );

    res.json({ rooms, counts });
  } catch (err) {
    next(err);
  }
}

async function listTasks(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, status, date, room_id, priority } = req.query;

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(r.room_number LIKE ? OR e.full_name LIKE ? OR ht.notes LIKE ?)');
      const s = `%${search.trim()}%`;
      params.push(s, s, s);
    }
    if (status && status !== 'all') {
      conditions.push('ht.status = ?');
      params.push(status);
    }
    if (priority && priority !== 'all') {
      conditions.push('ht.priority = ?');
      params.push(priority);
    }
    if (date) {
      conditions.push('ht.scheduled_date = ?');
      params.push(date);
    }
    if (room_id) {
      conditions.push('ht.room_id = ?');
      params.push(Number(room_id));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM housekeeping_tasks ht
       INNER JOIN rooms r ON r.id = ht.room_id
       LEFT JOIN employees e ON e.id = ht.assigned_to
       ${where}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT ht.*, r.room_number, r.floor, r.status AS room_status, r.cleaning_status AS room_cleaning_status,
              rt.name AS room_type_name,
              e.full_name AS assigned_to_name,
              u.full_name AS created_by_name,
              (SELECT hi.result FROM housekeeping_inspections hi WHERE hi.task_id = ht.id ORDER BY hi.inspected_at DESC LIMIT 1) AS inspection_result,
              (SELECT hi.score FROM housekeeping_inspections hi WHERE hi.task_id = ht.id ORDER BY hi.inspected_at DESC LIMIT 1) AS inspection_score
       FROM housekeeping_tasks ht
       INNER JOIN rooms r ON r.id = ht.room_id
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       LEFT JOIN employees e ON e.id = ht.assigned_to
       LEFT JOIN users u ON u.id = ht.created_by
       ${where}
       ORDER BY FIELD(ht.priority,'urgent','high','normal','low'), ht.scheduled_date DESC, ht.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({ data: rows, pagination: buildPaginationMeta(total, page, limit) });
  } catch (err) {
    next(err);
  }
}

async function createTask(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const {
      room_id,
      assigned_to = null,
      scheduled_date,
      task_type = 'checkout_clean',
      priority = 'normal',
      status = 'dirty',
      notes = '',
    } = req.body || {};

    if (!room_id || !scheduled_date) {
      return res.status(400).json({ message: 'Room and scheduled date are required.' });
    }

    const safeType = VALID_TYPES.includes(task_type) ? task_type : 'checkout_clean';
    const safePriority = VALID_PRIORITIES.includes(priority) ? priority : 'normal';
    const safeStatus = VALID_CLEANING.includes(status) ? status : 'dirty';

    await conn.beginTransaction();

    const [roomRows] = await conn.query('SELECT id, room_number FROM rooms WHERE id = ? LIMIT 1', [room_id]);
    if (!roomRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Room not found.' });
    }

    const [result] = await conn.query(
      `INSERT INTO housekeeping_tasks (room_id, assigned_to, scheduled_date, task_type, priority, status, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(room_id),
        assigned_to ? Number(assigned_to) : null,
        scheduled_date,
        safeType,
        safePriority,
        safeStatus,
        notes ? String(notes).trim() : null,
        req.user.id,
      ]
    );

    await conn.query('UPDATE rooms SET cleaning_status = ? WHERE id = ?', [safeStatus, room_id]);
    await conn.commit();

    await createNotification({
      type: 'housekeeping',
      severity: safePriority === 'urgent' ? 'urgent' : 'info',
      title: `Housekeeping Task: Room #${roomRows[0].room_number}`,
      message: `${safeType.replace('_', ' ')} scheduled for ${scheduled_date}.`,
      targetRoles: ['admin', 'manager', 'receptionist'],
      link: '/housekeeping',
    });

    await logAudit({
      userId: req.user.id,
      action: 'CREATE_HK_TASK',
      entityType: 'housekeeping_task',
      entityId: result.insertId,
      details: { room_id, status: safeStatus, scheduled_date },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ message: 'Housekeeping task created.', data: { id: result.insertId } });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function updateTask(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = req.params.id;
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT ht.*, r.room_number, r.status AS room_status
       FROM housekeeping_tasks ht
       INNER JOIN rooms r ON r.id = ht.room_id
       WHERE ht.id = ? LIMIT 1 FOR UPDATE`,
      [id]
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Housekeeping task not found.' });
    }
    const existing = rows[0];
    const { assigned_to, scheduled_date, task_type, priority, status, notes } = req.body || {};
    const nextStatus = status && VALID_CLEANING.includes(status) ? status : existing.status;
    const nextPriority = priority && VALID_PRIORITIES.includes(priority) ? priority : existing.priority;
    const nextType = task_type && VALID_TYPES.includes(task_type) ? task_type : existing.task_type;

    const startedAt =
      nextStatus === 'cleaning' && !existing.started_at ? new Date() : existing.started_at;
    const completedAt =
      ['clean', 'inspected'].includes(nextStatus) && !existing.completed_at ? new Date() : existing.completed_at;

    await conn.query(
      `UPDATE housekeeping_tasks
       SET assigned_to = ?, scheduled_date = ?, task_type = ?, priority = ?,
           status = ?, started_at = ?, completed_at = ?, notes = ?
       WHERE id = ?`,
      [
        assigned_to !== undefined ? (assigned_to ? Number(assigned_to) : null) : existing.assigned_to,
        scheduled_date || existing.scheduled_date,
        nextType,
        nextPriority,
        nextStatus,
        startedAt,
        completedAt,
        notes !== undefined ? (notes ? String(notes).trim() : null) : existing.notes,
        id,
      ]
    );

    // Sync room cleaning_status & timestamps
    const extraRoomUpdate = [];
    const roomParams = [nextStatus];
    if (nextStatus === 'clean' || nextStatus === 'inspected') {
      extraRoomUpdate.push('last_cleaned_at = NOW()');
    }
    if (nextStatus === 'inspected') {
      extraRoomUpdate.push('last_inspected_at = NOW()');
    }
    if (nextStatus === 'clean' || nextStatus === 'inspected') {
      if (existing.room_status === 'cleaning') {
        extraRoomUpdate.push("status = 'available'");
      }
    } else if (nextStatus === 'cleaning' && existing.room_status === 'available') {
      extraRoomUpdate.push("status = 'cleaning'");
    }
    roomParams.push(existing.room_id);

    await conn.query(
      `UPDATE rooms SET cleaning_status = ?${extraRoomUpdate.length ? ', ' + extraRoomUpdate.join(', ') : ''} WHERE id = ?`,
      roomParams
    );

    await conn.commit();

    if (nextStatus === 'clean' || nextStatus === 'inspected') {
      await createNotification({
        type: 'housekeeping',
        severity: 'success',
        title: `Room #${existing.room_number} is ${nextStatus === 'inspected' ? 'Inspected & Ready' : 'Clean'}`,
        message: `Housekeeping marked Room #${existing.room_number} as ${nextStatus}. Reception may assign guests.`,
        targetRoles: ['admin', 'manager', 'receptionist'],
        link: '/housekeeping',
      });
    }

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_HK_TASK',
      entityType: 'housekeeping_task',
      entityId: id,
      details: { room_number: existing.room_number, status: nextStatus },
      ipAddress: getClientIp(req),
    });

    res.json({ message: `Room #${existing.room_number} updated to ${nextStatus}.` });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function inspectTask(req, res, next) {
  const conn = await pool.getConnection();
  try {
    const id = req.params.id;
    const { result = 'passed', score = 100, remarks = '' } = req.body || {};
    const safeResult = ['passed', 'failed', 'needs_attention'].includes(result) ? result : 'passed';
    const safeScore = Math.min(100, Math.max(0, Number(score) || 0));

    await conn.beginTransaction();
    const [rows] = await conn.query(
      `SELECT ht.*, r.room_number, r.status AS room_status
       FROM housekeeping_tasks ht
       INNER JOIN rooms r ON r.id = ht.room_id
       WHERE ht.id = ? LIMIT 1 FOR UPDATE`,
      [id]
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Task not found.' });
    }
    const task = rows[0];

    await conn.query(
      `INSERT INTO housekeeping_inspections (task_id, room_id, inspector_id, result, score, remarks)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, task.room_id, req.user.id, safeResult, safeScore, remarks || null]
    );

    const newStatus = safeResult === 'passed' ? 'inspected' : 'dirty';
    await conn.query(
      'UPDATE housekeeping_tasks SET status = ?, completed_at = COALESCE(completed_at, NOW()) WHERE id = ?',
      [newStatus, id]
    );

    if (safeResult === 'passed') {
      await conn.query(
        `UPDATE rooms SET cleaning_status = 'inspected', last_inspected_at = NOW(),
         status = CASE WHEN status = 'cleaning' THEN 'available' ELSE status END
         WHERE id = ?`,
        [task.room_id]
      );
    } else {
      await conn.query("UPDATE rooms SET cleaning_status = 'dirty' WHERE id = ?", [task.room_id]);
    }

    await conn.commit();

    await createNotification({
      type: 'housekeeping',
      severity: safeResult === 'passed' ? 'success' : 'warning',
      title: `Inspection ${safeResult === 'passed' ? 'Passed' : 'Failed'}: Room #${task.room_number}`,
      message: `Supervisor scored Room #${task.room_number} at ${safeScore}/100. ${remarks || ''}`.trim(),
      targetRoles: ['admin', 'manager', 'receptionist'],
      link: '/housekeeping',
    });

    res.json({ message: `Inspection recorded (${safeResult}, ${safeScore}/100).` });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}

async function listInspections(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT hi.*, r.room_number, u.full_name AS inspector_name, ht.task_type
       FROM housekeeping_inspections hi
       INNER JOIN rooms r ON r.id = hi.room_id
       INNER JOIN housekeeping_tasks ht ON ht.id = hi.task_id
       LEFT JOIN users u ON u.id = hi.inspector_id
       ORDER BY hi.inspected_at DESC
       LIMIT 50`
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
}

async function deleteTask(req, res, next) {
  try {
    await pool.query('DELETE FROM housekeeping_tasks WHERE id = ?', [req.params.id]);
    res.json({ message: 'Housekeeping task deleted.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getOverview, listTasks, createTask, updateTask, inspectTask, listInspections, deleteTask };
