import apiClient from './apiClient';

const ACTIVE_ROLE_KEY = 'bd_active_role';

function getActiveRole() {
  try {
    const stored = localStorage.getItem(ACTIVE_ROLE_KEY);
    return stored && stored !== 'undefined' && stored !== 'null' ? stored : null;
  } catch {
    return null;
  }
}

/**
 * Build a view / download URL for a media gallery asset.
 * The access token is appended as a query param because <img> tags and browser
 * downloads cannot attach an Authorization header (cookies still work on web).
 * The active role context is appended as a query param so the backend scopes
 * the asset the same way it would via the X-Active-Role header.
 *
 * @param {object} asset media asset ({ _id } or id string)
 * @param {'file'|'download'} mode
 */
export function mediaFileUrl(asset, mode = 'file') {
  const id = typeof asset === 'string' ? asset : asset?._id || asset?.id;
  if (!id) return '';
  const base = `/api/media/${id}/${mode === 'download' ? 'download' : 'file'}`;
  const params = new URLSearchParams();
  const token = apiClient.getAccessToken();
  if (token) params.set('token', token);
  const role = asset?.activeRole || getActiveRole();
  if (role) params.set('role', role);
  if (asset?.updatedAt) params.set('v', String(new Date(asset.updatedAt).getTime()));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatMediaDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function parseTagInput(value) {
  if (Array.isArray(value)) return value.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  return String(value || '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

/** Trigger a browser download for a gallery asset. */
export function triggerMediaDownload(asset) {
  if (!asset?._id) return;
  const link = document.createElement('a');
  link.href = mediaFileUrl(asset, 'download');
  link.download = asset.originalName || 'image';
  document.body.appendChild(link);
  link.click();
  link.remove();
}
