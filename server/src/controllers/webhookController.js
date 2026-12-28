
import { safeCompare } from '../middleware/auth.js';
import { getOrCreateBotConfig } from '../models/BotConfig.js';
import { MessageLog } from '../models/MessageLog.js';
import {
  fetchAudioAsBase64,
  fetchImageAsBase64,
  formatReplyWithSources,
  generateGeminiReply
} from '../services/geminiService.js';
import { sendZaloMessage } from '../services/zaloService.js';
import { checkChatRateLimit } from '../utils/rateLimiter.js';

function extractIncomingMessage(body) {
  const msg = body?.message || body?.result?.message;
  if (!msg || !msg.chat?.id) {
    return null;
  }
  if (msg.from?.is_bot) {
    return null;
  }

  const text = msg.text ? String(msg.text).trim() : '';
  const imageUrl = msg.photo?.url ? String(msg.photo.url).trim() : '';
  const audioUrl = msg.voice?.url
    ? String(msg.voice.url).trim()
    : msg.audio?.url
      ? String(msg.audio.url).trim()
      : '';
  const caption = msg.photo?.caption ? String(msg.photo.caption).trim() : '';
  const combinedText = text || caption;

  if (!combinedText && !imageUrl && !audioUrl) {
    return null;
  }

  return {
    messageId: msg.message_id ? String(msg.message_id) : undefined,
    chatId: String(msg.chat.id),
    chatType: msg.chat.chat_type || 'PRIVATE',
    senderId: msg.from?.id ? String(msg.from.id) : undefined,
    senderName: msg.from?.display_name
      ? String(msg.from.display_name).trim()
      : 'Không rõ tên',
    text: combinedText,
    imageUrl,
    audioUrl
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
    if (!promptText && !incoming.imageUrl && !incoming.audioUrl) {
      return;
    }
  }

  const rateLimit = checkChatRateLimit(incoming.chatId);
  if (rateLimit.limited) {
    if (rateLimit.shouldWarn) {
      await sendZaloMessage(
        incoming.chatId,
        'Miu đang nhận quá nhiều tin nhắn. Anh chị đợi em khoảng 1 phút rồi thử lại nha!'
      );
    }
    return;
  }

  if (incoming.messageId) {
    const existing = await MessageLog.findOne({
      zaloMessageId: incoming.messageId
    }).lean();

    if (existing) {
      return;
    }
  }

  const [image, audio] = await Promise.all([
    incoming.imageUrl ? fetchImageAsBase64(incoming.imageUrl) : null,
    incoming.audioUrl ? fetchAudioAsBase64(incoming.audioUrl) : null
  ]);

  const { text: replyText, sources } = await generateGeminiReply({
    chatId: incoming.chatId,
    chatType: incoming.chatType,
    senderId: incoming.senderId,
    senderName: incoming.senderName,
    userText: promptText,
    image,
    audio,
    config
  });

  const loggedUserText =
    promptText || (incoming.audioUrl ? '[Đã gửi tin nhắn thoại]' : '[Đã gửi hình ảnh]');

  try {
    await MessageLog.create({
      chatId: incoming.chatId,
      chatType: incoming.chatType,
      senderId: incoming.senderId,
      senderName: incoming.senderName,
      role: 'user',
      text: loggedUserText,
      imageUrl: incoming.imageUrl,
      audioUrl: incoming.audioUrl,
      zaloMessageId: incoming.messageId
    });
  } catch (err) {
    if (err.code === 11000) {
      return;
    }
    throw err;
  }

  await MessageLog.create({
    chatId: incoming.chatId,
    chatType: incoming.chatType,
    senderName: 'Miu',
    role: 'model',
    text: replyText,
    sources
  });

  const zaloText = formatReplyWithSources(replyText, sources);
  await sendZaloMessage(incoming.chatId, zaloText);
}

export function handleZaloWebhook(req, res) {
  const expectedSecret = process.env.ZALO_WEBHOOK_SECRET;

  if (!expectedSecret && process.env.NODE_ENV === 'production') {
    return res.status(500).json({
      ok: false,
      error: 'ZALO_WEBHOOK_SECRET is not configured'
    });
  }

  if (expectedSecret) {
    const receivedSecret = req.get('X-Bot-Api-Secret-Token') || '';

    if (!safeCompare(receivedSecret, expectedSecret)) {
      return res.status(401).json({
        ok: false,
        error: 'Invalid secret token'
      });
    }
  }

  const incoming = extractIncomingMessage(req.body);

  res.status(200).json({ ok: true });

  if (!incoming) {
    return;
  }

  processIncomingMessage(incoming).catch((err) => {
    console.error('Error processing Zalo webhook:', err);
  });
}
