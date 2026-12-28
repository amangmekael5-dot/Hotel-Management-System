const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadRoot = path.resolve(__dirname, '../uploads');
if (!fs.existsSync(uploadRoot)) {
  fs.mkdirSync(uploadRoot, { recursive: true });
}

function createSubdirStorage(subdir) {
  const targetDir = path.join(uploadRoot, subdir);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, targetDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
      const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      cb(null, unique);
    },
  });
}

function imageFileFilter(_req, file, cb) {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.mimetype)) {
    return cb(new Error('Only JPG, PNG, and WEBP image files are allowed.'), false);
  }
  cb(null, true);
}

const maxBytes = Number(process.env.MAX_FILE_SIZE_MB || 5) * 1024 * 1024;

const uploadRoomImage = multer({ storage: createSubdirStorage('rooms'), fileFilter: imageFileFilter, limits: { fileSize: maxBytes } });
const uploadLogo = multer({ storage: createSubdirStorage('branding'), fileFilter: imageFileFilter, limits: { fileSize: maxBytes } });
const uploadMaintenanceImage = multer({ storage: createSubdirStorage('maintenance'), fileFilter: imageFileFilter, limits: { fileSize: maxBytes } });
const uploadMenuImage = multer({ storage: createSubdirStorage('menu'), fileFilter: imageFileFilter, limits: { fileSize: maxBytes } });

module.exports = { uploadRoomImage, uploadLogo, uploadMaintenanceImage, uploadMenuImage, uploadRoot };
