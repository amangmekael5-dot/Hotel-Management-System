const { pool } = require('../config/database');
const { parsePagination, buildPaginationMeta, safeJsonParse, logAudit, getClientIp } = require('../utils/helpers');

const VALID_ROOM_STATUSES = ['available', 'occupied', 'booked', 'maintenance', 'cleaning'];

function mapRoom(row) {
  return {
    ...row,
    is_active: Boolean(row.is_active),
    amenities: safeJsonParse(row.amenities, []),
    gallery: safeJsonParse(row.gallery, []),
  };
}

async function listRooms(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, status, room_type_id, floor, min_price, max_price, available_from, available_to } = req.query;

    const conditions = ['r.is_active = 1'];
    const params = [];

    if (search) {
      conditions.push('(r.room_number LIKE ? OR rt.name LIKE ? OR r.description LIKE ?)');
      const s = `%${search.trim()}%`;
      params.push(s, s, s);
    }
    if (status && status !== 'all') {
      conditions.push('r.status = ?');
      params.push(status);
    }
    if (room_type_id && room_type_id !== 'all') {
      conditions.push('r.room_type_id = ?');
      params.push(Number(room_type_id));
    }
    if (floor && floor !== 'all') {
      conditions.push('r.floor = ?');
      params.push(Number(floor));
    }
    if (min_price) {
      conditions.push('r.price_per_night >= ?');
      params.push(Number(min_price));
    }
    if (max_price) {
      conditions.push('r.price_per_night <= ?');
      params.push(Number(max_price));
    }
    if (available_from && available_to) {
      conditions.push(`r.status <> 'maintenance'`);
      conditions.push(`NOT EXISTS (
        SELECT 1 FROM reservations res
        WHERE res.room_id = r.id
          AND res.status IN ('pending','confirmed','checked_in')
          AND res.check_in_date < ?
          AND res.check_out_date > ?
      )`);
      params.push(available_to, available_from);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM rooms r
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       ${where}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT r.*, rt.name AS room_type_name, rt.bed_type, rt.amenities, rt.base_price
       FROM rooms r
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       ${where}
       ORDER BY r.room_number ASC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      data: rows.map(mapRoom),
      pagination: buildPaginationMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
}

async function getRoom(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, rt.name AS room_type_name, rt.bed_type, rt.amenities, rt.base_price
       FROM rooms r
       INNER JOIN room_types rt ON rt.id = r.room_type_id
       WHERE r.id = ? LIMIT 1`,
      [req.params.id]
    );
    if (!rows.length) {
      return res.status(404).json({ message: 'Room not found.' });
    }

    const [reservations] = await pool.query(
      `SELECT res.id, res.booking_code, res.check_in_date, res.check_out_date, res.status,
              CONCAT(g.first_name, ' ', g.last_name) AS guest_name
       FROM reservations res
       INNER JOIN guests g ON g.id = res.guest_id
       WHERE res.room_id = ?
       ORDER BY res.check_in_date DESC
       LIMIT 10`,
      [req.params.id]
    );

    res.json({ data: { ...mapRoom(rows[0]), recent_reservations: reservations } });
  } catch (err) {
    next(err);
  }
}

async function createRoom(req, res, next) {
  try {
    const { room_number, room_type_id, floor, price_per_night, capacity, status, description, image_url } = req.body || {};

    if (!room_number || !String(room_number).trim()) {
      return res.status(400).json({ message: 'Room number is required.' });
    }
    if (!room_type_id) {
      return res.status(400).json({ message: 'Room type is required.' });
    }
    const price = Number(price_per_night);
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ message: 'Price per night must be greater than zero.' });
    }
    const roomStatus = status && VALID_ROOM_STATUSES.includes(status) ? status : 'available';
    const finalImage = req.file ? `/uploads/rooms/${req.file.filename}` : (image_url || '/rooms/standard.jpg');

    const [result] = await pool.query(
      `INSERT INTO rooms (room_number, room_type_id, floor, price_per_night, capacity, status, image_url, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(room_number).trim(),
        Number(room_type_id),
        Number(floor) || 1,
        price,
        Math.max(1, Number(capacity) || 2),
        roomStatus,
        finalImage,
        description ? String(description).trim() : null,
      ]
    );

    await logAudit({
      userId: req.user.id,
      action: 'CREATE_ROOM',
      entityType: 'room',
      entityId: result.insertId,
      details: { room_number, price_per_night: price },
      ipAddress: getClientIp(req),
    });

    const [created] = await pool.query(
      `SELECT r.*, rt.name AS room_type_name, rt.bed_type, rt.amenities
       FROM rooms r INNER JOIN room_types rt ON rt.id = r.room_type_id WHERE r.id = ?`,
      [result.insertId]
    );

    res.status(201).json({ message: 'Room created successfully.', data: mapRoom(created[0]) });
  } catch (err) {
    next(err);
  }
}

async function updateRoom(req, res, next) {
  try {
    const id = req.params.id;
    const [existingRows] = await pool.query('SELECT * FROM rooms WHERE id = ? LIMIT 1', [id]);
    if (!existingRows.length) {
      return res.status(404).json({ message: 'Room not found.' });
    }
    const existing = existingRows[0];

    const { room_number, room_type_id, floor, price_per_night, capacity, status, description, image_url } = req.body || {};

    const nextPrice = price_per_night !== undefined ? Number(price_per_night) : Number(existing.price_per_night);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      return res.status(400).json({ message: 'Price per night must be greater than zero.' });
    }
    const nextStatus = status && VALID_ROOM_STATUSES.includes(status) ? status : existing.status;
    const nextImage = req.file
      ? `/uploads/rooms/${req.file.filename}`
      : image_url !== undefined ? image_url : existing.image_url;

    await pool.query(
      `UPDATE rooms
       SET room_number = ?, room_type_id = ?, floor = ?, price_per_night = ?,
           capacity = ?, status = ?, image_url = ?, description = ?
       WHERE id = ?`,
      [
        room_number !== undefined ? String(room_number).trim() : existing.room_number,
        room_type_id !== undefined ? Number(room_type_id) : existing.room_type_id,
        floor !== undefined ? Number(floor) : existing.floor,
        nextPrice,
        capacity !== undefined ? Math.max(1, Number(capacity)) : existing.capacity,
        nextStatus,
        nextImage,
        description !== undefined ? (description ? String(description).trim() : null) : existing.description,
        id,
      ]
    );

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE_ROOM',
      entityType: 'room',
      entityId: id,
      details: { status: nextStatus, price_per_night: nextPrice },
      ipAddress: getClientIp(req),
    });

    const [updated] = await pool.query(
      `SELECT r.*, rt.name AS room_type_name, rt.bed_type, rt.amenities
       FROM rooms r INNER JOIN room_types rt ON rt.id = r.room_type_id WHERE r.id = ?`,
      [id]
    );

    res.json({ message: 'Room updated successfully.', data: mapRoom(updated[0]) });
  } catch (err) {
    next(err);
  }
}

async function deleteRoom(req, res, next) {
  try {
    const id = req.params.id;
    const [activeRes] = await pool.query(
      `SELECT id FROM reservations WHERE room_id = ? AND status IN ('confirmed', 'checked_in', 'pending') LIMIT 1`,
      [id]
    );
    if (activeRes.length) {
      return res.status(409).json({
        message: 'Cannot delete a room with active or upcoming reservations. Cancel them first or mark the room for maintenance.',
      });
    }

    const [anyRes] = await pool.query('SELECT id FROM reservations WHERE room_id = ? LIMIT 1', [id]);
    if (anyRes.length) {
      // Soft delete to preserve historical reservation references
      await pool.query('UPDATE rooms SET is_active = 0 WHERE id = ?', [id]);
    } else {
      await pool.query('DELETE FROM rooms WHERE id = ?', [id]);
    }

    await logAudit({
      userId: req.user.id,
      action: 'DELETE_ROOM',
      entityType: 'room',
      entityId: id,
      ipAddress: getClientIp(req),
    });

    res.json({ message: 'Room removed successfully.' });
  } catch (err) {
    next(err);
  }
}

// Room types
async function listRoomTypes(_req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT rt.*, COUNT(CASE WHEN r.is_active = 1 THEN r.id END) AS room_count
       FROM room_types rt
       LEFT JOIN rooms r ON r.room_type_id = rt.id
       GROUP BY rt.id
       ORDER BY rt.base_price ASC`
    );
    res.json({
      data: rows.map((row) => ({ ...row, amenities: safeJsonParse(row.amenities, []) })),
    });
  } catch (err) {
    next(err);
  }
}

async function createRoomType(req, res, next) {
  try {
    const { name, description, base_price, capacity, bed_type, amenities } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Room type name is required.' });
    }
    const price = Number(base_price);
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ message: 'Base price must be greater than zero.' });
    }

    const parsedAmenities = Array.isArray(amenities)
      ? amenities
      : String(amenities || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const [result] = await pool.query(
      `INSERT INTO room_types (name, description, base_price, capacity, bed_type, amenities)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        String(name).trim(),
        description ? String(description).trim() : null,
        price,
        Math.max(1, Number(capacity) || 2),
        bed_type ? String(bed_type).trim() : 'King Bed',
        JSON.stringify(parsedAmenities),
      ]
    );

    const [created] = await pool.query('SELECT * FROM room_types WHERE id = ?', [result.insertId]);
    res.status(201).json({
      message: 'Room type created successfully.',
      data: { ...created[0], amenities: safeJsonParse(created[0].amenities, []) },
    });
  } catch (err) {
    next(err);
  }
}

async function updateRoomType(req, res, next) {
  try {
    const id = req.params.id;
    const [existing] = await pool.query('SELECT * FROM room_types WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ message: 'Room type not found.' });
    }
    const cur = existing[0];
    const { name, description, base_price, capacity, bed_type, amenities } = req.body || {};
    const parsedAmenities =
      amenities === undefined
        ? safeJsonParse(cur.amenities, [])
        : Array.isArray(amenities)
          ? amenities
          : String(amenities)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);

    await pool.query(
      `UPDATE room_types
       SET name = ?, description = ?, base_price = ?, capacity = ?, bed_type = ?, amenities = ?
       WHERE id = ?`,
      [
        name !== undefined ? String(name).trim() : cur.name,
        description !== undefined ? description : cur.description,
        base_price !== undefined ? Number(base_price) : cur.base_price,
        capacity !== undefined ? Number(capacity) : cur.capacity,
        bed_type !== undefined ? bed_type : cur.bed_type,
        JSON.stringify(parsedAmenities),
        id,
      ]
    );

    const [updated] = await pool.query('SELECT * FROM room_types WHERE id = ?', [id]);
    res.json({
      message: 'Room type updated successfully.',
      data: { ...updated[0], amenities: safeJsonParse(updated[0].amenities, []) },
    });
  } catch (err) {
    next(err);
  }
}

async function deleteRoomType(req, res, next) {
  try {
    await pool.query('DELETE FROM room_types WHERE id = ?', [req.params.id]);
    res.json({ message: 'Room type deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listRooms,
  getRoom,
  createRoom,
  updateRoom,
  deleteRoom,
  listRoomTypes,
  createRoomType,
  updateRoomType,
  deleteRoomType,
};
