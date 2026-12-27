import mongoose from 'mongoose';

const botConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    isEnabled: { type: Boolean, default: true },
    model: { type: String, default: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' },
    systemInstruction: {
      type: String,
      default:
        'Bạn là trợ lý AI thông minh trên Zalo. Trả lời ngắn gọn, rõ ràng, tự nhiên bằng tiếng Việt.'
    },
    temperature: { type: Number, default: 0.7, min: 0, max: 2 },
    maxHistoryMessages: { type: Number, default: 10, min: 0, max: 50 },
    groupTriggerPrefix: { type: String, default: '/ai' }
  },
  { timestamps: true }
);

export const BotConfig = mongoose.model('BotConfig', botConfigSchema);

export async function getOrCreateBotConfig() {
  let config = await BotConfig.findOne({ key: 'default' });
  if (!config) {
    config = await BotConfig.create({ key: 'default' });
  }
  return config;
}
