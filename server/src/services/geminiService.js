
import { MessageLog } from '../models/MessageLog.js';
import { withRetry } from '../utils/retry.js';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const MEDIA_FETCH_TIMEOUT_MS = 15000;

async function openAIRequest(endpoint, body, multipart = false) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not configured');
  }

  return withRetry(async () => {
    const headers = {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    };

    if (!multipart) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(
      `https://api.openai.com/v1/${endpoint}`,
      {
        method: 'POST',
        headers,
        body: multipart ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(120000)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const err = new Error(
        data.error?.message || `OpenAI error ${response.status}`
      );
      err.status = response.status;
      throw err;
    }

    return data;
  });
}

export async function fetchMediaAsBase64(
  url,
  {
    expectedPrefix = 'image/',
    fallbackMime = 'image/jpeg',
    maxBytes = MAX_IMAGE_BYTES
  } = {}
) {
  if (!url || !String(url).startsWith('https://')) {
    throw new Error('Media URL must use https://');
  }

  return withRetry(async () => {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(MEDIA_FETCH_TIMEOUT_MS)
    });

    if (!response.ok) {
      const err = new Error(`Failed to fetch media (${response.status})`);
      err.status = response.status;
      throw err;
    }

    const contentType =
      response.headers.get('content-type') || fallbackMime;

    const mimeType = contentType.split(';')[0].trim();
    const arrayBuffer = await response.arrayBuffer();

    if (arrayBuffer.byteLength > maxBytes) {
      throw new Error('Media exceeds size limit');
    }

    return {
      mimeType: mimeType.startsWith(expectedPrefix)
        ? mimeType
        : fallbackMime,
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

async function transcribeAudio(audio) {
  const mime = audio.mimeType || 'audio/aac';

  const extensions = {
    'audio/aac': 'aac',
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/ogg': 'ogg',
    'audio/webm': 'webm',
    'audio/flac': 'flac'
  };

  const ext = extensions[mime] || 'aac';
  const buffer = Buffer.from(audio.base64, 'base64');
  const form = new FormData();

  form.append(
    'file',
    new Blob([buffer], { type: mime }),
    `voice.${ext}`
  );

  form.append('model', 'gpt-4o-mini-transcribe');
  form.append('language', 'vi');

  const result = await openAIRequest(
    'audio/transcriptions',
    form,
    true
  );

  return result.text || '';
}

export function formatReplyWithSources(text, sources = []) {
  if (!sources.length) return text;

  const lines = sources.map(
    (s, idx) => `${idx + 1}. ${s.title}\n${s.uri}`
  );

  return `${text}\n\nNguồn tham khảo:\n${lines.join('\n')}`;
}

export async function generateGeminiReply({
  chatId,
  userText,
  image,
  audio,
  config
}) {
  const limit = config.maxHistoryMessages ?? 10;
  let historyDocs = [];

  if (limit > 0) {
    historyDocs = await MessageLog.find({ chatId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    historyDocs.reverse();
  }

  let promptText = userText?.trim() || '';

  if (audio?.base64) {
    const transcript = await transcribeAudio(audio);
    promptText += `\nNội dung ghi âm: ${transcript}`;
  }

  if (!promptText.trim() && image) {
    promptText =
      'Hãy phân tích hình ảnh này và tư vấn kỹ thuật cho nông dân.';
  }

  const userParts = [];

  if (promptText.trim()) {
    userParts.push({
      type: 'input_text',
      text: promptText
    });
  }

  if (image?.base64) {
    userParts.push({
      type: 'input_image',
      image_url: `data:${image.mimeType || 'image/jpeg'};base64,${image.base64}`,
      detail: 'auto'
    });
  }

  if (!userParts.length) {
    userParts.push({
      type: 'input_text',
      text: 'Xin chào'
    });
  }

  const input = [
    ...historyDocs
      .filter(doc => doc.text)
      .map(doc => ({
        role: doc.role === 'model' || doc.role === 'assistant'
          ? 'assistant'
          : 'user',
        content: doc.text
      })),
    {
      role: 'user',
      content: userParts
    }
  ];

  const body = {
    model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    instructions: config.systemInstruction ||
      'Bạn là trợ lý AI tư vấn nông nghiệp. Trả lời bằng tiếng Việt, chính xác, rõ ràng và dễ hiểu.',
    input,
    store: false
  };

  if (config.enableSearchGrounding !== false) {
    body.tools = [{ type: 'web_search' }];
  }

  const response = await openAIRequest('responses', body);

  const texts = [];
  const sources = [];
  const seen = new Set();

  for (const item of response.output || []) {
    if (item.type !== 'message') continue;

    for (const content of item.content || []) {
      if (content.type !== 'output_text') continue;

      texts.push(content.text);

      for (const annotation of content.annotations || []) {
        if (
          annotation.type === 'url_citation' &&
          annotation.url &&
          !seen.has(annotation.url)
        ) {
          seen.add(annotation.url);

          sources.push({
            title: annotation.title || annotation.url,
            uri: annotation.url
          });
        }
      }
    }
  }

  return {
    text: texts.join('\n').trim() ||
      'Xin lỗi, tôi chưa thể tạo câu trả lời lúc này.',
    sources: sources.slice(0, 5)
  };
}
