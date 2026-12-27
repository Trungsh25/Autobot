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
    const {
      isEnabled,
      model,
      systemInstruction,
      temperature,
      maxHistoryMessages,
      groupTriggerPrefix
    } = req.body;

    if (isEnabled !== undefined) {
      if (typeof isEnabled !== 'boolean') {
        return res.status(400).json({ ok: false, error: 'isEnabled must be a boolean' });
      }
      config.isEnabled = isEnabled;
    }
    if (model !== undefined) {
      if (typeof model !== 'string' || !model.trim()) {
        return res.status(400).json({ ok: false, error: 'model must be a non-empty string' });
      }
      config.model = model.trim();
    }
    if (systemInstruction !== undefined) {
      if (typeof systemInstruction !== 'string') {
        return res.status(400).json({ ok: false, error: 'systemInstruction must be a string' });
      }
      config.systemInstruction = systemInstruction;
    }
    if (temperature !== undefined) {
      const temp = Number(temperature);
      if (!Number.isFinite(temp) || temp < 0 || temp > 2) {
        return res.status(400).json({ ok: false, error: 'temperature must be between 0 and 2' });
      }
      config.temperature = temp;
    }
    if (maxHistoryMessages !== undefined) {
      const maxHist = Number(maxHistoryMessages);
      if (!Number.isInteger(maxHist) || maxHist < 0 || maxHist > 50) {
        return res.status(400).json({ ok: false, error: 'maxHistoryMessages must be an integer between 0 and 50' });
      }
      config.maxHistoryMessages = maxHist;
    }
    if (groupTriggerPrefix !== undefined) {
      if (typeof groupTriggerPrefix !== 'string') {
        return res.status(400).json({ ok: false, error: 'groupTriggerPrefix must be a string' });
      }
      config.groupTriggerPrefix = groupTriggerPrefix;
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
    const { chatId = 'web-simulator', text } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ ok: false, error: 'text is required' });
    }

    const cleanText = String(text).trim();
    const config = await getOrCreateBotConfig();
    const userLog = await MessageLog.create({
      chatId,
      chatType: 'SIMULATOR',
      senderName: 'Admin Tester',
      role: 'user',
      text: cleanText
    });

    const reply = await generateGeminiReply({
      chatId,
      userText: cleanText,
      config,
      excludeMessageId: userLog._id
    });

    await MessageLog.create({
      chatId,
      chatType: 'SIMULATOR',
      senderName: 'Gemini Bot',
      role: 'model',
      text: reply.text,
      tokenUsage: reply.tokenUsage
    });

    res.json({ ok: true, reply: reply.text, tokenUsage: reply.tokenUsage });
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
