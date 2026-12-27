import { GoogleGenAI } from '@google/genai';
import { MessageLog } from '../models/MessageLog.js';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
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

export async function fetchImageAsBase64(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch image (${response.status})`);
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';
  const mimeType = contentType.split(';')[0].trim();
  const arrayBuffer = await response.arrayBuffer();

  if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds 10MB limit');
  }

  return {
    mimeType: mimeType.startsWith('image/') ? mimeType : 'image/jpeg',
    base64: Buffer.from(arrayBuffer).toString('base64')
  };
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

export async function generateGeminiReply({ chatId, userText, image, config }) {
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
  const promptText =
    userText?.trim() ||
    (image ? 'Hãy phân tích hình ảnh này và tư vấn kỹ thuật cho nông dân.' : '');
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

  const response = await ai.models.generateContent({
    model: config.model || 'gemini-3.5-flash-lite',
    contents,
    config: genConfig
  });

  const text = response.text?.trim() || 'Xin lỗi, tôi chưa thể tạo câu trả lời lúc này.';
  const sources = extractGroundingSources(response);
  return { text, sources };
}
