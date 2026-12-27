import { safeCompare } from '../middleware/auth.js';
import { getOrCreateBotConfig } from '../models/BotConfig.js';
import { MessageLog } from '../models/MessageLog.js';
import { generateGeminiReply } from '../services/geminiService.js';
import { sendZaloMessage } from '../services/zaloService.js';

const chatQueues = new Map();

function enqueueByChatId(chatId, task) {
  const prev = chatQueues.get(chatId) || Promise.resolve();
  const next = prev.then(task, task).finally(() => {
    if (chatQueues.get(chatId) === next) {
      chatQueues.delete(chatId);
    }
  });
  chatQueues.set(chatId, next);
  return next;
}

export function extractIncomingMessage(body) {
  const msg = body?.message || body?.result?.message;
  if (!msg || !msg.chat?.id || !msg.text) {
    return null;
  }
  if (msg.from?.is_bot) {
    return null;
  }
  const text = String(msg.text).trim();
  if (!text) {
    return null;
  }
  return {
    messageId: msg.message_id ? String(msg.message_id) : undefined,
    chatId: String(msg.chat.id),
    chatType: msg.chat.chat_type || 'PRIVATE',
    senderName: msg.from?.display_name || msg.from?.id || 'Unknown',
    text
  };
}

async function processIncomingMessage(incoming) {
  const config = await getOrCreateBotConfig();
  if (!config.isEnabled) {
    return;
  }

  let promptText = incoming.text;
  if (incoming.chatType === 'GROUP' && config.groupTriggerPrefix) {
    const prefix = config.groupTriggerPrefix.trim();
    if (!promptText.startsWith(prefix)) {
      return;
    }
    promptText = promptText.slice(prefix.length).trim();
    if (!promptText) {
      return;
    }
  }

  if (promptText === '/reset' || promptText === '/clear') {
    await MessageLog.deleteMany({ chatId: incoming.chatId });
    await sendZaloMessage(incoming.chatId, 'Đã xoá lịch sử hội thoại.');
    return;
  }

  let userLog;
  try {
    // Persist first so duplicate webhook deliveries fail on unique zaloMessageId before calling Gemini.
    userLog = await MessageLog.create({
      chatId: incoming.chatId,
      chatType: incoming.chatType,
      senderName: incoming.senderName,
      role: 'user',
      text: promptText,
      zaloMessageId: incoming.messageId
    });
  } catch (err) {
    if (err.code === 11000) {
      return;
    }
    throw err;
  }

  let reply;
  try {
    reply = await generateGeminiReply({
      chatId: incoming.chatId,
      userText: promptText,
      config,
      excludeMessageId: userLog._id
    });
  } catch (err) {
    console.error('Gemini error for chat', incoming.chatId, err);
    await sendZaloMessage(
      incoming.chatId,
      'Xin lỗi, hệ thống AI đang bận. Vui lòng thử lại sau.'
    ).catch((sendErr) => console.error('Failed to send error fallback:', sendErr));
    return;
  }

  await MessageLog.create({
    chatId: incoming.chatId,
    chatType: incoming.chatType,
    senderName: 'Gemini Bot',
    role: 'model',
    text: reply.text,
    tokenUsage: reply.tokenUsage
  });

  await sendZaloMessage(incoming.chatId, reply.text);
}

export function handleZaloWebhook(req, res) {
  const expectedSecret = process.env.ZALO_WEBHOOK_SECRET;
  if (expectedSecret) {
    const receivedSecret = req.get('X-Bot-Api-Secret-Token') || '';
    if (!safeCompare(receivedSecret, expectedSecret)) {
      return res.status(401).json({ ok: false, error: 'Invalid secret token' });
    }
  } else if (process.env.NODE_ENV === 'production') {
    return res.status(500).json({ ok: false, error: 'ZALO_WEBHOOK_SECRET is not configured' });
  }

  const incoming = extractIncomingMessage(req.body);
  // Acknowledge immediately so Zalo does not time out and retry while Gemini generates.
  res.status(200).json({ ok: true });

  if (!incoming) {
    return;
  }

  enqueueByChatId(incoming.chatId, () => processIncomingMessage(incoming)).catch((err) => {
    console.error('Error processing Zalo webhook:', err);
  });
}
