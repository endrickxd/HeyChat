function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data:",
    "media-src 'self' data: https:",
    "style-src 'self' 'unsafe-inline' https://api.fontshare.com https://unpkg.com",
    "font-src 'self' data: https://api.fontshare.com https://cdn.fontshare.com https://cdn.jsdelivr.net https://unpkg.com",
    "script-src 'self' https://unpkg.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
    "connect-src 'self' ws: wss: https://api.fontshare.com",
  ].join('; '));
  next();
}

module.exports = securityHeaders;
