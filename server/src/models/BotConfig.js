import mongoose from 'mongoose';

const botConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    isEnabled: { type: Boolean, default: true },
    enableSearchGrounding: { type: Boolean, default: true },
    model: { type: String, default: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite' },
    systemInstruction: {
      type: String,
      default:
        'Bạn là trợ lý kỹ thuật nông nghiệp cho nông dân Việt Nam. Trả lời ngắn gọn, chính xác, dễ hiểu theo từng bước. Nếu nhận được ảnh cây trồng/sâu bệnh, hãy kiểm tra độ rõ của ảnh trước, nêu 2-3 khả năng kèm dấu hiệu nhận biết, hỏi thêm triệu chứng và nhắc đọc kỹ nhãn thuốc BVTV trước khi dùng.'
    },
    temperature: { type: Number, default: 0.3, min: 0, max: 2 },
    maxHistoryMessages: { type: Number, default: 10, min: 0, max: 50 },
    groupTriggerPrefix: { type: String, default: '/ai' }
  },
  { timestamps: true }
);

export const BotConfig = mongoose.model('BotConfig', botConfigSchema);

export async function getOrCreateBotConfig() {
  return BotConfig.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: { key: 'default' } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}
