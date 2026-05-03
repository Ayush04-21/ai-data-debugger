import axios from 'axios';

// Use relative URL — in dev, Vite proxies /api to Flask.
// In production, configure your reverse proxy (Nginx/Caddy) to forward /api to the backend.
const BASE = '';

export const api = axios.create({ baseURL: BASE });

export const uploadFile = (file) => {
  const form = new FormData();
  form.append('file', file);
  return api.post('/api/upload', form);
};

export const uploadText = (csvText) => {
  const form = new FormData();
  form.append('csv_text', csvText);
  return api.post('/api/upload', form);
};

export const analyzeDataset = (session_id) =>
  api.post('/api/analyze', { session_id });

export const applyFix = (session_id, fix_action, params = {}) =>
  api.post('/api/fix', { session_id, fix_action, params });

export const undoFix = (session_id) =>
  api.post('/api/undo', { session_id });

export const getHistory = (session_id) =>
  api.get('/api/history', { params: { session_id } });

export const chatWithData = (session_id, question) =>
  api.post('/api/chat', { session_id, question });

export const exportCsv = (session_id) =>
  `/api/export/csv?session_id=${session_id}`;

export const exportExcel = (session_id) =>
  `/api/export/excel?session_id=${session_id}`;

export const exportReport = (session_id) =>
  `/api/report?session_id=${session_id}`;

export const getQualityScore = (session_id) =>
  api.get('/api/quality_score', { params: { session_id } });

export const getBiasReport = (session_id) =>
  api.get('/api/bias', { params: { session_id } });

export const saveVersion = (session_id, name) =>
  api.post('/api/version/save', { session_id, name });

export const listVersions = (session_id) =>
  api.get('/api/version/list', { params: { session_id } });

export const restoreVersion = (session_id, version_id) =>
  api.post('/api/version/restore', { session_id, version_id });

export const setLabel = (session_id, row_index, label, note = '') =>
  api.post('/api/label', { session_id, row_index, label, note });

export const removeLabel = (session_id, row_index) =>
  api.delete('/api/label', { data: { session_id, row_index } });

export const getLabels = (session_id) =>
  api.get('/api/labels', { params: { session_id } });
