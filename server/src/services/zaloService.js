import { withRetry } from '../utils/retry.js';

const ZALO_API_BASE = 'https://bot-api.zaloplatforms.com';
const ZALO_MAX_TEXT_LENGTH = 1900;
const ZALO_TIMEOUT_MS = 10_000;

function getBotToken() {
  const token = process.env.ZALO_BOT_TOKEN;
  if (!token) {
    throw new Error('ZALO_BOT_TOKEN is not configured');
  }
  return token;
}

export function splitMessage(text, maxLen = ZALO_MAX_TEXT_LENGTH) {
  if (!text || text.length <= maxLen) {
    return [text || ''];
  }

  const chunks = [];
  let remaining = text.trim();

  while (remaining.length > maxLen) {
    let splitIdx = remaining.lastIndexOf('\n', maxLen);
    if (splitIdx < maxLen * 0.5) {
      splitIdx = remaining.lastIndexOf(' ', maxLen);
    }
    if (splitIdx < maxLen * 0.5) {
      splitIdx = maxLen;
    }

    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining) {
    chunks.push(remaining);
  }
  return chunks;
}

async function callZaloApi(method, payload = {}) {
  const token = getBotToken();
  return withRetry(async () => {
    const response = await fetch(`${ZALO_API_BASE}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(ZALO_TIMEOUT_MS)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) {
      const errMsg = data.description || data.message || `HTTP ${response.status}`;
      const err = new Error(`Zalo API ${method} failed: ${errMsg}`);
      err.status = response.status;
      throw err;
    }
    return data;
  });
}

export async function sendZaloMessage(chatId, text) {
  const chunks = splitMessage(text);
  const results = [];
  for (const chunk of chunks) {
    const res = await callZaloApi('sendMessage', { chat_id: chatId, text: chunk });
    results.push(res);
  }
  return results;
}

export async function setZaloWebhook(url, secretToken) {
  const payload = { url };
  if (secretToken) {
    payload.secret_token = secretToken;
  }
  return callZaloApi('setWebhook', payload);
}

export async function getZaloWebhookInfo() {
  return callZaloApi('getWebhookInfo', {});
}

export async function deleteZaloWebhook() {
  return callZaloApi('deleteWebhook', {});
}
