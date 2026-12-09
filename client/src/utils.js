export const GRADES = [
  'Grade RR', 'Grade R', 'Grade 1', 'Grade 2',
  'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7'
];

export function fmtDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDateTime(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-ZA', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
}

export function fmtMoney(value) {
  const num = Number(value || 0);
  return `R ${num.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function statusLabel(status = '') {
  const text = String(status).replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Maps a status to a badge colour class (see styles.css).
export function statusBadge(status) {
  switch (status) {
    case 'paid':
    case 'approved':
    case 'reviewed':
      return 'badge-success';
    case 'pending':
    case 'pending_verification':
    case 'submitted':
      return 'badge-warning';
    case 'unpaid':
    case 'declined':
      return 'badge-danger';
    default:
      return 'badge-muted';
  }
}

export function isUploadUrl(value) {
  return typeof value === 'string' && value.startsWith('/api/uploads/');
}

export function isValidSaId(value = '') {
  return /^\d{13}$/.test(String(value).replace(/\s+/g, ''));
}

export function isValidPhone(value = '') {
  const digits = String(value).replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}
