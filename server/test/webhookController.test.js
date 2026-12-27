import assert from 'node:assert/strict';
import test from 'node:test';
import { extractIncomingMessage } from '../src/controllers/webhookController.js';

test('extractIncomingMessage parses valid private message', () => {
  const msg = extractIncomingMessage({
    message: {
      message_id: 123,
      chat: { id: 456, chat_type: 'PRIVATE' },
      from: { display_name: 'Cuong', is_bot: false },
      text: '  Xin chao  '
    }
  });
  assert.deepEqual(msg, {
    messageId: '123',
    chatId: '456',
    chatType: 'PRIVATE',
    senderName: 'Cuong',
    text: 'Xin chao'
  });
});

test('extractIncomingMessage supports result.message wrapper', () => {
  const msg = extractIncomingMessage({
    result: {
      message: {
        chat: { id: 'g1', chat_type: 'GROUP' },
        from: { id: 'u1' },
        text: '/ai hi'
      }
    }
  });
  assert.equal(msg.chatId, 'g1');
  assert.equal(msg.chatType, 'GROUP');
  assert.equal(msg.senderName, 'u1');
});

test('extractIncomingMessage ignores bot or blank messages', () => {
  assert.equal(
    extractIncomingMessage({
      message: { chat: { id: '1' }, from: { is_bot: true }, text: 'hi' }
    }),
    null
  );
  assert.equal(
    extractIncomingMessage({
      message: { chat: { id: '1' }, text: '   ' }
    }),
    null
  );
  assert.equal(extractIncomingMessage({}), null);
});
