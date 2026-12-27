import { getOrCreateBotConfig } from '../models/BotConfig.js';
import { MessageLog } from '../models/MessageLog.js';
import { generateGeminiReply } from '../services/geminiService.js';
import {
  deleteZaloWebhook,
  getZaloWebhookInfo,
  setZaloWebhook
} from '../services/zaloService.js';

export async function getConfig(req, res, next) {
  try {
    const config = await getOrCreateBotConfig();
    res.json({ ok: true, config });
  } catch (err) {
    next(err);
  }
}

export async function updateConfig(req, res, next) {
  try {
    const config = await getOrCreateBotConfig();
    const allowedFields = [
      'isEnabled',
      'enableSearchGrounding',
      'model',
      'systemInstruction',
      'temperature',
      'maxHistoryMessages',
      'groupTriggerPrefix'
    ];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        config[field] = req.body[field];
      }
    }
    await config.save();
    res.json({ ok: true, config });
  } catch (err) {
    next(err);
  }
}

export async function listChats(req, res, next) {
  try {
    const chats = await MessageLog.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$chatId',
          chatType: { $first: '$chatType' },
          lastMessage: { $first: '$text' },
          lastSender: { $first: '$senderName' },
          lastActiveAt: { $first: '$createdAt' },
          messageCount: { $sum: 1 }
        }
      },
      { $sort: { lastActiveAt: -1 } },
      { $limit: 100 }
    ]);
    res.json({ ok: true, chats });
  } catch (err) {
    next(err);
  }
}

export async function getChatMessages(req, res, next) {
  try {
    const { chatId } = req.params;
    const messages = await MessageLog.find({ chatId }).sort({ createdAt: 1 }).limit(200).lean();
    res.json({ ok: true, messages });
  } catch (err) {
    next(err);
  }
}

export async function clearChatMessages(req, res, next) {
  try {
    const { chatId } = req.params;
    const result = await MessageLog.deleteMany({ chatId });
    res.json({ ok: true, deletedCount: result.deletedCount });
  } catch (err) {
    next(err);
  }
}

export async function testChat(req, res, next) {
  try {
    const {
      chatId = 'web-simulator',
      text,
      imageBase64,
      imageMimeType,
      audioBase64,
      audioMimeType
    } = req.body;
    const cleanText = text ? String(text).trim() : '';

    if (!cleanText && !imageBase64 && !audioBase64) {
      return res.status(400).json({ ok: false, error: 'text, image, or audio is required' });
    }

    const image = imageBase64
      ? { base64: String(imageBase64), mimeType: imageMimeType || 'image/jpeg' }
      : null;
    const audio = audioBase64
      ? { base64: String(audioBase64), mimeType: audioMimeType || 'audio/webm' }
      : null;

    const config = await getOrCreateBotConfig();
    const { text: reply, sources } = await generateGeminiReply({
      chatId,
      userText: cleanText,
      image,
      audio,
      config
    });

    const loggedUserText =
      cleanText || (audio ? '[Đã gửi tin nhắn thoại]' : '[Đã gửi hình ảnh]');

    await MessageLog.create([
      {
        chatId,
        chatType: 'SIMULATOR',
        senderName: 'Admin Tester',
        role: 'user',
        text: loggedUserText
      },
      {
        chatId,
        chatType: 'SIMULATOR',
        senderName: 'Gemini Bot',
        role: 'model',
        text: reply,
        sources
      }
    ]);

    res.json({ ok: true, reply, sources });
  } catch (err) {
    next(err);
  }
}

export async function getWebhookStatus(req, res, next) {
  try {
    const data = await getZaloWebhookInfo();
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function registerWebhook(req, res, next) {
  try {
    const { url, secretToken } = req.body;
    if (!url || !String(url).startsWith('https://')) {
      return res.status(400).json({ ok: false, error: 'Webhook URL must start with https://' });
    }
    const secret = secretToken || process.env.ZALO_WEBHOOK_SECRET;
    const data = await setZaloWebhook(url.trim(), secret);
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function removeWebhook(req, res, next) {
  try {
    const data = await deleteZaloWebhook();
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}
