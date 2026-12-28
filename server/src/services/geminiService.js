import { GoogleGenAI } from '@google/genai';
import { MessageLog } from '../models/MessageLog.js';
import { withRetry } from '../utils/retry.js';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const MEDIA_FETCH_TIMEOUT_MS = 15_000;
let aiClient = null;

function getAiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return aiClient;
}

export async function fetchMediaAsBase64(
  url,
  { expectedPrefix = 'image/', fallbackMime = 'image/jpeg', maxBytes = MAX_IMAGE_BYTES } = {}
) {
  if (!url || !String(url).startsWith('https://')) {
    throw new Error('Media URL must use https://');
  }

  return withRetry(async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(MEDIA_FETCH_TIMEOUT_MS) });
    if (!response.ok) {
      const err = new Error(`Failed to fetch media (${response.status})`);
      err.status = response.status;
      throw err;
    }

    const contentType = response.headers.get('content-type') || fallbackMime;
    const mimeType = contentType.split(';')[0].trim();
    const arrayBuffer = await response.arrayBuffer();

    if (arrayBuffer.byteLength > maxBytes) {
      throw new Error(`Media exceeds ${Math.round(maxBytes / (1024 * 1024))}MB limit`);
    }

    return {
      mimeType: mimeType.startsWith(expectedPrefix) ? mimeType : fallbackMime,
      base64: Buffer.from(arrayBuffer).toString('base64')
    };
  });
}

export function fetchImageAsBase64(url) {
  return fetchMediaAsBase64(url, {
    expectedPrefix: 'image/',
    fallbackMime: 'image/jpeg',
    maxBytes: MAX_IMAGE_BYTES
  });
}

export function fetchAudioAsBase64(url) {
  return fetchMediaAsBase64(url, {
    expectedPrefix: 'audio/',
    fallbackMime: 'audio/aac',
    maxBytes: MAX_AUDIO_BYTES
  });
}

function extractGroundingSources(response) {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) {
    return [];
  }

  const seen = new Set();
  const sources = [];
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    if (!uri || seen.has(uri)) {
      continue;
    }
    seen.add(uri);
    sources.push({
      title: chunk.web.title || uri,
      uri
    });
  }
  return sources.slice(0, 5);
}

export function formatReplyWithSources(text, sources = []) {
  if (!sources.length) {
    return text;
  }
  const lines = sources.map((s, idx) => `${idx + 1}. ${s.title}\n${s.uri}`);
  return `${text}\n\nNguồn tham khảo:\n${lines.join('\n')}`;
}

export async function generateGeminiReply({ chatId, userText, image, audio, config }) {
  const ai = getAiClient();
  const limit = config.maxHistoryMessages ?? 10;

  let historyDocs = [];
  if (limit > 0) {
    historyDocs = await MessageLog.find({ chatId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    historyDocs.reverse();
  }

  const userParts = [];
  let promptText = userText?.trim() || '';
  if (!promptText && image) {
    promptText = 'Hãy phân tích hình ảnh này và tư vấn kỹ thuật cho nông dân.';
  } else if (!promptText && audio) {
    promptText = 'Hãy nghe đoạn ghi âm này và trả lời câu hỏi của nông dân một cách rõ ràng, dễ hiểu.';
  }

  if (promptText) {
    userParts.push({ text: promptText });
  }
  if (image?.base64) {
    userParts.push({
      inlineData: {
        mimeType: image.mimeType || 'image/jpeg',
        data: image.base64
      }
    });
  }
  if (audio?.base64) {
    userParts.push({
      inlineData: {
        mimeType: audio.mimeType || 'audio/aac',
        data: audio.base64
      }
    });
  }

  const contents = [
    ...historyDocs.map((doc) => ({
      role: doc.role,
      parts: [{ text: doc.text }]
    })),
    {
      role: 'user',
      parts: userParts
    }
  ];

  const genConfig = {
    systemInstruction: config.systemInstruction,
    temperature: config.temperature ?? 0.3
  };
  if (config.enableSearchGrounding !== false) {
    genConfig.tools = [{ googleSearch: {} }];
  }

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: config.model || 'gemini-3.5-flash-lite',
      contents,
      config: genConfig
    })
  );

  const text = response.text?.trim() || 'Xin lỗi, tôi chưa thể tạo câu trả lời lúc này.';
  const sources = extractGroundingSources(response);
  return { text, sources };
}
