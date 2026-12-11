const multer = require('multer');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB per photo
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, and WEBP image files are allowed.'));
    }
    cb(null, true);
  },
});

function handleMulterError(err, res) {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'Each image must be 5 MB or less.' });
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
    return res.status(400).json({ message: 'You can upload at most 3 photos.' });
  }
  return res.status(400).json({ message: err.message || 'Invalid image upload.' });
}

function uploadSingleImage(fieldName) {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
      if (err) return handleMulterError(err, res);
      next();
    });
  };
}

/**
 * Middleware wrapper for uploading 1 to 3 image files.
 */
function uploadMultipleImages(fieldName, maxCount = 3) {
  return (req, res, next) => {
    upload.array(fieldName, maxCount)(req, res, (err) => {
      if (err) return handleMulterError(err, res);
      next();
    });
  };
}

module.exports = { uploadSingleImage, uploadMultipleImages };
