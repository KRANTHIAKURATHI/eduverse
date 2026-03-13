const multer = require('multer');
const path   = require('path');
const fs     = require('fs');
const { v4: uuidv4 } = require('uuid');

const MAX_MB = parseInt(process.env.MAX_FILE_SIZE_MB) || 100;

function makeStorage(subDir) {
  return multer.diskStorage({
    destination(req, file, cb) {
      const dir = path.join(process.env.UPLOAD_PATH || './uploads', subDir);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename(req, file, cb) {
      const ext  = path.extname(file.originalname).toLowerCase();
      const safe = uuidv4();
      cb(null, `${safe}${ext}`);
    },
  });
}

const videoUpload = multer({
  storage: makeStorage('videos'),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const allowed = ['.mp4', '.webm', '.ogg', '.mov', '.mkv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) return cb(null, true);
    cb(new Error(`Only video files allowed (${allowed.join(', ')})`));
  },
});

// PDF upload
const pdfUpload = multer({
  storage: makeStorage('pdfs'),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter(req, file, cb) {
    if (file.mimetype === 'application/pdf') return cb(null, true);
    cb(new Error('Only PDF files allowed'));
  },
});

function handleUploadError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `File too large. Max size: ${MAX_MB} MB` });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err) return res.status(400).json({ error: err.message });
  next();
}

module.exports = { videoUpload, pdfUpload, handleUploadError };
