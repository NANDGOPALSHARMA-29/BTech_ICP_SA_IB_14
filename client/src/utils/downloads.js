import api from '../api/axios';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

export function getAgentDownloadUrl(targetId) {
  return `${API_BASE_URL}/downloads/agent/${encodeURIComponent(targetId)}`;
}

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export async function fetchAgentDownloads() {
  try {
    const res = await api.get('/downloads/agent');
    const targets = res.data?.data?.targets ?? res.data?.targets ?? [];
    return Array.isArray(targets) ? targets : [];
  } catch {
    return [];
  }
}
