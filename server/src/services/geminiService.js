import { GoogleGenAI } from '@google/genai';
import { MessageLog } from '../models/MessageLog.js';
import { withRetry } from '../utils/retry.js';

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

export async function generateGeminiReply({ chatId, userText, config, excludeMessageId }) {
  const ai = getAiClient();
  const limit = config.maxHistoryMessages ?? 10;

  let historyDocs = [];
  if (limit > 0) {
    const query = excludeMessageId ? { chatId, _id: { $ne: excludeMessageId } } : { chatId };
    historyDocs = await MessageLog.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean();
    historyDocs.reverse();
  }

  const contents = [
    ...historyDocs.map((doc) => ({
      role: doc.role,
      parts: [{ text: doc.text }]
    })),
    {
      role: 'user',
      parts: [{ text: userText }]
    }
  ];

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: config.model || 'gemini-3.5-flash-lite',
      contents,
      config: {
        systemInstruction: config.systemInstruction,
        temperature: config.temperature ?? 0.7
      }
    })
  );

  const meta = response.usageMetadata;
  const tokenUsage = meta
    ? {
        promptTokens: meta.promptTokenCount ?? 0,
        candidatesTokens: meta.candidatesTokenCount ?? 0,
        totalTokens: meta.totalTokenCount ?? 0
      }
    : undefined;

  return {
    text: response.text?.trim() || 'Xin lỗi, tôi chưa thể tạo câu trả lời lúc này.',
    tokenUsage
  };
}
