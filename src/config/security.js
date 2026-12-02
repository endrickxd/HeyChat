const path = require('node:path');

const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');
const MAX_MESSAGE_LENGTH = 2_000;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_AUDIO_BYTES = 1 * 1024 * 1024;
const MAX_HISTORY = 200;
const MAX_USERS = 100;

const ALLOWED_COLORS = new Set([
  '#007AFF', '#AF52DE', '#FF2D55', '#FF9500',
]);

const ALLOWED_AVATARS = new Set([
  'ph-user', 'ph-alien', 'ph-robot', 'ph-cat',
]);

const ALLOWED_REACTIONS = new Set(['❤️', '😂', '😍', '😮', '😢', '👍', '🔥']);

module.exports = {
  PUBLIC_DIR,
  MAX_MESSAGE_LENGTH,
  MAX_IMAGE_BYTES,
  MAX_AUDIO_BYTES,
  MAX_HISTORY,
  MAX_USERS,
  ALLOWED_COLORS,
  ALLOWED_AVATARS,
  ALLOWED_REACTIONS,
};
