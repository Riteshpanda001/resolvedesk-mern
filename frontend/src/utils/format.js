export function labelFor(value, labels = {}) {
  if (!value) return '—';
  return labels[value] || value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    ...(options.time ? { timeStyle: 'short' } : {}),
  }).format(date);
}

export function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('')
    || 'U';
}

export function displayName(value) {
  if (!value) return 'Unknown user';
  return typeof value === 'string' ? value : value.name || 'Unknown user';
}
