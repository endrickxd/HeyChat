function createSocketRateLimiter({ windowMs, max, message }) {
  const buckets = new Map();

  function rateLimit(socket) {
    const now = Date.now();
    const current = buckets.get(socket.id);
    const bucket = !current || now - current.startedAt >= windowMs
      ? { startedAt: now, count: 0 }
      : current;

    bucket.count += 1;
    buckets.set(socket.id, bucket);

    if (bucket.count > max) {
      socket.emit('spamWarning', message);
      return false;
    }

    return true;
  }

  rateLimit.remove = (socketId) => buckets.delete(socketId);
  return rateLimit;
}

module.exports = createSocketRateLimiter;
