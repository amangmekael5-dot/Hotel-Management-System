const { pool } = require('../config/database');
const { generateCode, parsePagination, buildPaginationMeta, logAudit, getClientIp } = require('../utils/helpers');
const { createNotification } = require('../services/notificationService');

async function listDepartments(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT d.*, COUNT(CASE WHEN e.status = 'active' THEN e.id END) AS employee_count
       FROM departments d
       LEFT JOIN employees e ON e.department_id = d.id
       GROUP BY d.id
       ORDER BY d.name ASC`
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
}

async function listShifts(_req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM shifts ORDER BY start_time ASC');
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
}

async function createShift(req, res, next) {
  try {
    const { name, start_time, end_time, description } = req.body || {};
    if (!name || !start_time || !end_time) {
      return res.status(400).json({ message: 'Shift name, start time, and end time are required.' });
    }
    const [result] = await pool.query(
      'INSERT INTO shifts (name, start_time, end_time, description) VALUES (?, ?, ?, ?)',
      [String(name).trim(), start_time, end_time, description || null]
    );
    res.status(201).json({ message: 'Shift created.', data: { id: result.insertId } });
  } catch (err) {
    next(err);
  }
}

async function listEmployees(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, department_id, status } = req.query;

    const conditions = [];
    const params = [];
    if (search) {
      conditions.push('(e.employee_code LIKE ? OR e.full_name LIKE ? OR e.position LIKE ? OR e.phone LIKE ? OR e.email LIKE ?)');
      const s = `%${search.trim()}%`;
      params.push(s, s, s, s, s);
    }
    if (department_id && department_id !== 'all') {
      conditions.push('e.department_id = ?');
      params.push(Number(department_id));
    }
    if (status && status !== 'all') {
      conditions.push('e.status = ?');
      params.push(status);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM employees e ${where}`, params);
    const [rows] = await pool.query(
      `SELECT e.*, d.name AS department_name, u.email AS user_email, r.display_name AS system_role
       FROM employees e
       INNER JOIN departments d ON d.id = e.department_id
       LEFT JOIN users u ON u.id = e.user_id
       LEFT JOIN roles r ON r.id = u.role_id
       ${where}
       ORDER BY e.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({ data: rows, pagination: buildPaginationMeta(total, page, limit) });
  } catch (err) {
    next(err);
  }
}

async function createEmployee(req, res, next) {
  try {
    const {
      full_name,
      department_id,
      position,
      email,
      phone,
      hire_date,
      salary = 0,
      status = 'active',
      address,
      emergency_contact,
      user_id = null,
    } = req.body || {};

    if (!full_name || !department_id || !position || !phone) {
      return res.status(400).json({ message: 'Name, department, position, and phone are required.' });
    }

    const employeeCode = generateCode('EMP');
    const [result] = await pool.query(
      `INSERT INTO employees (
        employee_code, user_id, department_id, full_name, position, email, phone,
        hire_date, salary, status, address, emergency_contact
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        employeeCode,
        user_id ? Number(user_id) : null,
        Number(department_id),
        String(full_name).trim(),
        String(position).trim(),
        email ? String(email).trim().toLowerCase() : null,
        String(phone).trim(),
        hire_date || new Date().toISOString().slice(0, 10),
        Math.max(0, Number(salary) || 0),
        ['active', 'on_leave', 'inactive'].includes(status) ? status : 'active',
        address || null,
        emergency_contact || null,
      ]
    );

    await createNotification({
      type: 'employee',
      severity: 'info',
      title: `New Employee: ${full_name}`,
      message: `Joined as ${position} (${employeeCode}).`,
      targetRoles: ['admin', 'manager'],
      link: '/employees',
    });

    await logAudit({
      userId: req.user.id,
      action: 'CREATE_EMPLOYEE',
      entityType: 'employee',
      entityId: result.insertId,
      details: { employee_code: employeeCode, full_name, position },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ message: `Employee ${employeeCode} registered.`, data: { id: result.insertId, employee_code: employeeCode } });
  } catch (err) {
    next(err);
  }
}

async function updateEmployee(req, res, next) {
  try {
    const id = req.params.id;
    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ? LIMIT 1', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Employee not found.' });
    const cur = rows[0];
    const {
      full_name,
      department_id,
      position,
      email,
      phone,
      hire_date,
      salary,
      status,
      address,
      emergency_contact,
    } = req.body || {};

    await pool.query(
      `UPDATE employees
       SET full_name = ?, department_id = ?, position = ?, email = ?, phone = ?,
           hire_date = ?, salary = ?, status = ?, address = ?, emergency_contact = ?
       WHERE id = ?`,
      [
        full_name !== undefined ? String(full_name).trim() : cur.full_name,
        department_id !== undefined ? Number(department_id) : cur.department_id,
        position !== undefined ? String(position).trim() : cur.position,
        email !== undefined ? (email || null) : cur.email,
        phone !== undefined ? String(phone).trim() : cur.phone,
        hire_date || cur.hire_date,
        salary !== undefined ? Math.max(0, Number(salary)) : cur.salary,
        status && ['active', 'on_leave', 'inactive'].includes(status) ? status : cur.status,
        address !== undefined ? (address || null) : cur.address,
        emergency_contact !== undefined ? (emergency_contact || null) : cur.emergency_contact,
        id,
      ]
    );

    if (status === 'inactive' && cur.user_id) {
      await pool.query('UPDATE users SET is_active = 0 WHERE id = ?', [cur.user_id]);
    }

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_EMPLOYEE',
      entityType: 'employee',
      entityId: id,
      details: { status: status || cur.status },
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Employee updated successfully.' });
  } catch (err) {
    next(err);
  }
}

async function deleteEmployee(req, res, next) {
  try {
    await pool.query('DELETE FROM employees WHERE id = ?', [req.params.id]);
    res.json({ message: 'Employee removed.' });
  } catch (err) {
    next(err);
  }
}

async function listAttendance(req, res, next) {
  try {
    const date = req.query.date || new Date().toISOString().slice(0, 10);
    const [rows] = await pool.query(
      `SELECT a.*, e.employee_code, e.full_name, e.position, d.name AS department_name,
              s.name AS shift_name, s.start_time, s.end_time
       FROM attendance a
       INNER JOIN employees e ON e.id = a.employee_id
       INNER JOIN departments d ON d.id = e.department_id
       LEFT JOIN shifts s ON s.id = a.shift_id
       WHERE a.work_date = ?
       ORDER BY e.full_name ASC`,
      [date]
    );
    res.json({ data: rows, date });
  } catch (err) {
    next(err);
  }
}

async function recordAttendance(req, res, next) {
  try {
    const { employee_id, shift_id = null, work_date, check_in = null, check_out = null, status = 'present', notes = null } = req.body || {};
    if (!employee_id || !work_date) {
      return res.status(400).json({ message: 'Employee and work date are required.' });
    }
    const safeStatus = ['present', 'absent', 'late', 'on_leave'].includes(status) ? status : 'present';

    await pool.query(
      `INSERT INTO attendance (employee_id, shift_id, work_date, check_in, check_out, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         shift_id = VALUES(shift_id),
         check_in = COALESCE(VALUES(check_in), check_in),
         check_out = COALESCE(VALUES(check_out), check_out),
         status = VALUES(status),
         notes = VALUES(notes)`,
      [Number(employee_id), shift_id ? Number(shift_id) : null, work_date, check_in || null, check_out || null, safeStatus, notes]
    );

    res.status(201).json({ message: 'Attendance recorded.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDepartments,
  listShifts,
  createShift,
  listEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  listAttendance,
  recordAttendance,
};
