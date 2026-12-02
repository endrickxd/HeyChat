const test = require('node:test');
const assert = require('node:assert/strict');
const registerChatHandlers = require('../src/sockets/chatHandlers');

function createFakeSocket(id) {
  const handlers = new Map();
  const emitted = [];
  return {
    id,
    handlers,
    emitted,
    emit(event, payload) { emitted.push({ event, payload }); },
    on(event, handler) { handlers.set(event, handler); },
    broadcast: { emit() {} },
    trigger(event, payload) { handlers.get(event)?.(payload); },
  };
}

function createFakeIo() {
  const emitted = [];
  return {
    emitted,
    emit(event, payload) { emitted.push({ event, payload }); },
  };
}

test('validates users, accepts messages and only allows the author to delete them', () => {
  const io = createFakeIo();
  const author = createFakeSocket('author-1');
  const other = createFakeSocket('other-1');

  registerChatHandlers(io, author);
  registerChatHandlers(io, other);

  author.trigger('join', { nickname: '<script>', color: '#007AFF', avatar: 'ph-user' });
  assert.ok(author.emitted.some((item) => item.event === 'spamWarning'));

  author.trigger('join', { nickname: 'Tester', color: '#007AFF', avatar: 'ph-user' });
  other.trigger('join', { nickname: 'Visitor', color: '#FF9500', avatar: 'ph-cat' });

  author.trigger('chatMessage', { text: '<script>alert(1)</script>' });
  const message = io.emitted.find((item) => item.event === 'message' && item.payload.type === 'user');
  assert.ok(message);
  assert.equal(message.payload.text, '<script>alert(1)</script>');

  other.trigger('deleteMessage', message.payload.id);
  assert.equal(io.emitted.some((item) => item.event === 'messageDeleted'), false);

  author.trigger('deleteMessage', message.payload.id);
  assert.equal(io.emitted.some((item) => item.event === 'messageDeleted'), true);
});

test('rejects oversized messages and malformed attachments', () => {
  const io = createFakeIo();
  const socket = createFakeSocket('limits-1');
  registerChatHandlers(io, socket);
  socket.trigger('join', { nickname: 'LimitTester' });
  socket.trigger('chatMessage', { text: 'x'.repeat(2001) });
  socket.trigger('chatMessage', { image: 'data:image/svg+xml;base64,PHN2Zz4=' });
  const warnings = socket.emitted.filter((item) => item.event === 'spamWarning');
  assert.equal(warnings.length, 2);
});
