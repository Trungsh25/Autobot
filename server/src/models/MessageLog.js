
import mongoose from 'mongoose';

const messageLogSchema = new mongoose.Schema(
  {
    chatId: { type: String, required: true, index: true },
    chatType: { type: String, default: 'PRIVATE' },

    senderId: { type: String, default: '' },
    senderName: { type: String, default: '' },

    role: { type: String, enum: ['user', 'model'], required: true },
    text: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    audioUrl: { type: String, default: '' },

    sources: [
      {
        title: { type: String, default: '' },
        uri: { type: String, required: true }
      }
    ],

    zaloMessageId: { type: String, unique: true, sparse: true },

    tokenUsage: {
      promptTokens: { type: Number },
      candidatesTokens: { type: Number },
      totalTokens: { type: Number }
    }
  },
  { timestamps: true }
);

messageLogSchema.index({ chatId: 1, createdAt: -1 });

messageLogSchema.index({
  chatId: 1,
  senderId: 1,
  createdAt: -1
});

export const MessageLog = mongoose.model('MessageLog', messageLogSchema);
