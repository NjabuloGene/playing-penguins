// Set VITE_API_URL in client/.env for deployed builds.
export const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const MAX_CLIENT_BYTES = 3.5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];

/**
 * Small fetch wrapper: sends JSON, adds the auth token when given,
 * and throws an Error with a readable message when something goes wrong.
 */
export async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('We could not reach the school server. Please check your connection and try again.');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // empty or non-JSON response
  }

  if (!res.ok) {
    throw new Error(data?.error || `Something went wrong (error ${res.status}). Please try again.`);
  }
  return data;
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Validates and uploads a File (JPG, PNG, WebP or PDF up to 3.5 MB) to /api/uploads.
 * Returns { url, storedName, originalName, mimeType, size }.
 */
export async function uploadFile(file, token) {
  if (!file) throw new Error('Please choose a file to upload.');
  if (file.size > MAX_CLIENT_BYTES) {
    throw new Error('File is too large. Please choose a file under 3.5 MB.');
  }
  const type = (file.type || '').toLowerCase();
  if (type && !ALLOWED_TYPES.includes(type)) {
    throw new Error('Only JPG, PNG, WebP images or PDF files are supported.');
  }

  const dataBase64 = await readAsDataUrl(file);
  return request('/uploads', {
    method: 'POST',
    token,
    body: {
      fileName: file.name,
      mimeType: type,
      dataBase64
    }
  });
}

/**
 * Fetches an authenticated upload from /api/uploads/:name and opens it in a new tab.
 */
export async function openProtectedFile(fileUrl, token) {
  if (!fileUrl) return;
  const apiPath = fileUrl.startsWith('/api/') ? fileUrl.slice(4) : fileUrl;
  const res = await fetch(`${API}${apiPath}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  if (!res.ok) {
    throw new Error('Could not open the uploaded file.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const win = window.open(objectUrl, '_blank', 'noopener,noreferrer');
  if (!win) {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileUrl.split('/').pop() || 'document';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
