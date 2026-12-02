const {
  MAX_MESSAGE_LENGTH,
  MAX_IMAGE_BYTES,
  MAX_AUDIO_BYTES,
  MAX_HISTORY,
  MAX_USERS,
  ALLOWED_COLORS,
  ALLOWED_AVATARS,
  ALLOWED_REACTIONS,
} = require('../config/security');
const createSocketRateLimiter = require('../middleware/rateLimiter');

const users = new Map();
const messages = [];
const rateLimitMessage = createSocketRateLimiter({
  windowMs: 10_000,
  max: 8,
  message: 'Has enviado demasiados mensajes. Espera un momento.',
});
const rateLimitGeneral = createSocketRateLimiter({
  windowMs: 10_000,
  max: 30,
  message: 'Demasiadas acciones. Inténtalo de nuevo en unos segundos.',
});

function createMessage(type, text, sender = null, extra = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    type,
    text,
    senderName: sender?.nickname ?? null,
    senderId: sender?.id ?? null,
    senderColor: sender?.color ?? null,
    avatar: sender?.avatar ?? null,
    reactions: {},
    time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
    ...extra,
  };
}

function isValidDataUrl(value, mimeTypes, maxBytes) {
  if (typeof value !== 'string' || value.length > Math.ceil(maxBytes * 1.4) + 128) return false;
  const match = value.match(/^data:(image\/(?:jpeg|png|webp)|audio\/(?:webm|ogg|mp4));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match || !mimeTypes.includes(match[1])) return false;
  return Buffer.byteLength(match[2], 'base64') <= maxBytes;
}

function addToHistory(message) {
  messages.push(message);
  if (messages.length > MAX_HISTORY) messages.splice(0, messages.length - MAX_HISTORY);
}

function emitOnlineCount(io) {
  io.emit('onlineCount', users.size);
}

function registerChatHandlers(io, socket) {
  socket.emit('history', messages);
  emitOnlineCount(io);

  socket.on('join', (data = {}) => {
    if (!rateLimitGeneral(socket) || users.has(socket.id)) return;
    if (users.size >= MAX_USERS) {
      socket.emit('spamWarning', 'La sala ha alcanzado su capacidad máxima.');
      return;
    }

    const nickname = typeof data.nickname === 'string' ? data.nickname.trim() : '';
    if (nickname.length < 3 || nickname.length > 24 || /[<>\u0000-\u001F]/.test(nickname)) {
      socket.emit('spamWarning', 'El alias debe tener entre 3 y 24 caracteres válidos.');
      return;
    }

    const user = {
      id: socket.id,
      nickname,
      color: ALLOWED_COLORS.has(data.color) ? data.color : '#007AFF',
      avatar: ALLOWED_AVATARS.has(data.avatar) ? data.avatar : 'ph-user',
    };

    users.set(socket.id, user);
    const systemMessage = createMessage('system', `${nickname} se ha unido.`);
    addToHistory(systemMessage);
    io.emit('message', systemMessage);
    emitOnlineCount(io);
    socket.emit('joined');
  });

  socket.on('chatMessage', (data = {}) => {
    if (!rateLimitMessage(socket)) return;
    const user = users.get(socket.id);
    if (!user) return;

    const text = typeof data.text === 'string' ? data.text.trim() : '';
    const image = data.image;
    const audio = data.audio;
    const hasImage = image !== undefined;
    const hasAudio = audio !== undefined;

    if (text.length > MAX_MESSAGE_LENGTH) {
      socket.emit('spamWarning', `El mensaje supera el límite de ${MAX_MESSAGE_LENGTH} caracteres.`);
      return;
    }
    if (hasImage && !isValidDataUrl(image, ['image/jpeg', 'image/png', 'image/webp'], MAX_IMAGE_BYTES)) {
      socket.emit('spamWarning', 'La imagen no es válida o supera el límite de 2 MB.');
      return;
    }
    if (hasAudio && !isValidDataUrl(audio, ['audio/webm', 'audio/ogg', 'audio/mp4'], MAX_AUDIO_BYTES)) {
      socket.emit('spamWarning', 'El audio no es válido o supera el límite de 1 MB.');
      return;
    }
    if (!text && !hasImage && !hasAudio) return;

    const replyTo = data.replyTo && typeof data.replyTo === 'object'
      ? {
          id: typeof data.replyTo.id === 'string' ? data.replyTo.id.slice(0, 64) : '',
          name: typeof data.replyTo.name === 'string' ? data.replyTo.name.slice(0, 24) : '',
          text: typeof data.replyTo.text === 'string' ? data.replyTo.text.slice(0, 120) : '',
        }
      : null;

    const message = createMessage('user', text, user, {
      image: hasImage ? image : null,
      audio: hasAudio ? audio : null,
      replyTo,
    });
    addToHistory(message);
    io.emit('message', message);
  });

  socket.on('deleteMessage', (messageId) => {
    if (!rateLimitGeneral(socket) || typeof messageId !== 'string') return;
    const index = messages.findIndex((message) => message.id === messageId && message.senderId === socket.id);
    if (index === -1) return;
    messages.splice(index, 1);
    io.emit('messageDeleted', messageId);
  });

  socket.on('typing', (isTyping) => {
    if (!rateLimitGeneral(socket)) return;
    const user = users.get(socket.id);
    if (user) socket.broadcast.emit('displayTyping', { isTyping: Boolean(isTyping), nick: user.nickname });
  });

  socket.on('react', (payload = {}) => {
    if (!rateLimitGeneral(socket)) return;
    if (typeof payload.messageId !== 'string' || !ALLOWED_REACTIONS.has(payload.emoji)) return;
    const message = messages.find((item) => item.id === payload.messageId && item.type === 'user');
    if (!message) return;
    message.reactions[payload.emoji] = Math.min((message.reactions[payload.emoji] || 0) + 1, 999);
    io.emit('updateMessage', { id: message.id, reactions: message.reactions });
  });

  socket.on('disconnect', () => {
    rateLimitMessage.remove(socket.id);
    rateLimitGeneral.remove(socket.id);
    const user = users.get(socket.id);
    if (!user) return;
    users.delete(socket.id);
    const systemMessage = createMessage('system', `${user.nickname} ha salido.`);
    addToHistory(systemMessage);
    io.emit('message', systemMessage);
    emitOnlineCount(io);
  });
}

module.exports = registerChatHandlers;
