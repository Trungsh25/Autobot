const ADMIN_KEY_STORAGE = 'admin_api_key';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getStoredAdminKey() {
  return localStorage.getItem(ADMIN_KEY_STORAGE) || '';
}

export function setStoredAdminKey(key) {
  if (key) {
    localStorage.setItem(ADMIN_KEY_STORAGE, key.trim());
  } else {
    localStorage.removeItem(ADMIN_KEY_STORAGE);
  }
}

async function request(path, options = {}) {
  const adminKey = getStoredAdminKey();
  const headers = {
    'Content-Type': 'application/json',
    ...(adminKey ? { Authorization: `Bearer ${adminKey}` } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE_URL}/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  getConfig: () => request('/config'),
  updateConfig: (payload) =>
    request('/config', { method: 'PUT', body: JSON.stringify(payload) }),
  listChats: () => request('/chats'),
  getChatMessages: (chatId) => request(`/chats/${encodeURIComponent(chatId)}`),
  clearChatMessages: (chatId) =>
    request(`/chats/${encodeURIComponent(chatId)}`, { method: 'DELETE' }),
  testChat: (chatId, text, imageBase64, imageMimeType) =>
    request('/test-chat', {
      method: 'POST',
      body: JSON.stringify({ chatId, text, imageBase64, imageMimeType })
    }),
  getWebhookInfo: () => request('/webhook/info'),
  setWebhook: (url, secretToken) =>
    request('/webhook/set', { method: 'POST', body: JSON.stringify({ url, secretToken }) }),
  deleteWebhook: () => request('/webhook/delete', { method: 'POST' })
};
