function notFoundHandler(req, res) {
  res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, _req, res, _next) {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'Uploaded file exceeds maximum allowed size.' });
  }
  if (err.message && err.message.includes('image files are allowed')) {
    return res.status(400).json({ message: err.message });
  }
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'A record with this unique value already exists.' });
  }
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ message: 'Cannot delete this record because it is referenced by other records.' });
  }
  if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
    return res.status(503).json({
      message: 'Cannot connect to MySQL database (127.0.0.1:3306). Please start MySQL in XAMPP and try again.',
    });
  }
  if (err.code === 'ER_BAD_DB_ERROR' || err.code === 'ER_NO_SUCH_TABLE') {
    return res.status(503).json({
      message: 'Database is not initialized yet. Please run `npm run db:init` to create tables and seed demo accounts.',
    });
  }
  if (err.code === 'ER_ACCESS_DENIED_ERROR') {
    return res.status(503).json({
      message: 'MySQL access denied. Check DB_USER and DB_PASSWORD in your .env file.',
    });
  }

  console.error('Server error:', err);
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    message: err.publicMessage || (status < 500 ? err.message : 'Internal server error occurred.'),
  });
}

module.exports = { notFoundHandler, errorHandler };
