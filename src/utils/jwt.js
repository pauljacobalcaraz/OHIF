'use strict';

const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const SECRET = process.env.JWT_SECRET;
const EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '8h';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN ?? '7d';

if (!SECRET) {
  throw new Error('JWT_SECRET environment variable is required');
}

/**
 * Signs a short-lived access token for the given user payload.
 * @param {{ id, username, role }} user
 */
function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, username: user.username, role: user.role },
    SECRET,
    { expiresIn: EXPIRES_IN, issuer: 'viewer-backend' }
  );
}

/**
 * Signs a long-lived refresh token and returns both the raw token string
 * and its SHA-256 hash (stored in the DB).
 */
function signRefreshToken(user) {
  const raw = jwt.sign(
    { sub: user.id, type: 'refresh' },
    SECRET,
    { expiresIn: REFRESH_EXPIRES_IN, issuer: 'viewer-backend' }
  );
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

/**
 * Verifies a token and returns its decoded payload.
 * Throws if expired or invalid.
 */
function verifyToken(token) {
  return jwt.verify(token, SECRET, { issuer: 'viewer-backend' });
}

/**
 * Returns the Date when a refresh token (signed with REFRESH_EXPIRES_IN) expires.
 */
function refreshExpiresAt() {
  const seconds = parseExpiresIn(REFRESH_EXPIRES_IN);
  return new Date(Date.now() + seconds * 1000).toISOString();
}

// Parse e.g. "7d", "8h", "30m" → seconds
function parseExpiresIn(str) {
  const match = String(str).match(/^(\d+)([smhd])$/);
  if (!match) return 3600;
  const n = parseInt(match[1], 10);
  const unit = match[2];
  return unit === 's' ? n : unit === 'm' ? n * 60 : unit === 'h' ? n * 3600 : n * 86400;
}

module.exports = { signAccessToken, signRefreshToken, verifyToken, refreshExpiresAt };
