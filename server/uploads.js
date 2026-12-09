const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;

const ALLOWED_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf'
};

const EXT_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf'
};

const SAFE_STORED_NAME_RE = /^[a-f0-9-]{36}\.(jpg|png|webp|pdf)$/i;

function createUploadStore(uploadsDir = path.join(__dirname, 'uploads')) {
  fs.mkdirSync(uploadsDir, { recursive: true });

  function saveBase64File({ fileName, mimeType, dataBase64 }) {
    if (!dataBase64 || typeof dataBase64 !== 'string') {
      const err = new Error('Please select a file to upload.');
      err.status = 400;
      throw err;
    }

    let resolvedMime = (mimeType || '').toLowerCase().trim();
    let rawBase64 = dataBase64.trim();

    const dataUrlMatch = /^data:([^;]+);base64,(.+)$/i.exec(rawBase64);
    if (dataUrlMatch) {
      if (!resolvedMime) resolvedMime = dataUrlMatch[1].toLowerCase();
      rawBase64 = dataUrlMatch[2];
    }

    if (!resolvedMime && typeof fileName === 'string') {
      const ext = path.extname(fileName).toLowerCase();
      resolvedMime = EXT_MIME[ext] || '';
    }

    const ext = ALLOWED_MIME_EXT[resolvedMime];
    if (!ext) {
      const err = new Error('Only JPG, PNG, WebP images or PDF files are allowed.');
      err.status = 400;
      throw err;
    }

    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length === 0) {
      const err = new Error('The selected file appears to be empty.');
      err.status = 400;
      throw err;
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      const err = new Error('File is too large. Maximum size is 3.5 MB.');
      err.status = 400;
      throw err;
    }

    const storedName = `${crypto.randomUUID()}${ext}`;
    const fullPath = path.join(uploadsDir, storedName);
    fs.writeFileSync(fullPath, buffer);

    return {
      storedName,
      originalName: typeof fileName === 'string' && fileName.trim() ? path.basename(fileName.trim()) : storedName,
      mimeType: resolvedMime === 'image/jpg' ? 'image/jpeg' : resolvedMime,
      size: buffer.length,
      url: `/api/uploads/${storedName}`
    };
  }

  function resolveStoredFile(storedName) {
    if (!SAFE_STORED_NAME_RE.test(storedName || '')) {
      return null;
    }
    const fullPath = path.join(uploadsDir, path.basename(storedName));
    if (!fs.existsSync(fullPath)) {
      return null;
    }
    const ext = path.extname(fullPath).toLowerCase();
    return {
      fullPath,
      mimeType: EXT_MIME[ext] || 'application/octet-stream'
    };
  }

  return { uploadsDir, saveBase64File, resolveStoredFile };
}

module.exports = { createUploadStore, MAX_UPLOAD_BYTES };
