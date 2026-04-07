'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { body } = require('express-validator');

const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const { signAccessToken, signRefreshToken, verifyToken, refreshExpiresAt } = require('../utils/jwt');
const { requireAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();
const ROUNDS = parseInt(process.env.BCRYPT_ROUNDS ?? '12', 10);

/**
 * @openapi
 * tags:
 *   name: Auth
 *   description: Registration, login, token refresh, and logout
 */

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterBody'
 *     responses:
 *       201:
 *         description: Account created — returns tokens and user object
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       409:
 *         description: Username or email already in use
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/register',
  [
    body('username').trim().isLength({ min: 3, max: 32 }).withMessage('Username must be 3–32 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Invalid email'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  handleValidation,
  async (req, res) => {
    const { username, email, password } = req.body;

    const existing = await User.findOne({ $or: [{ username }, { email }] }).lean();
    if (existing) {
      return res.status(409).json({ error: 'Username or email already in use' });
    }

    const hash = await bcrypt.hash(password, ROUNDS);
    const user = await User.create({ username, email, password: hash });

    const payload = { id: user._id, username: user.username, role: user.role };
    const accessToken = signAccessToken(payload);
    const { raw: refreshToken, hash: tokenHash } = signRefreshToken(payload);

    await RefreshToken.create({ userId: user._id, tokenHash, expiresAt: refreshExpiresAt() });

    res.status(201).json({ accessToken, refreshToken, user });
  }
);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: Login with username and password
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginBody'
 *     responses:
 *       200:
 *         description: Login successful — returns tokens and user object
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/login',
  [
    body('username').trim().notEmpty().withMessage('Username is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  handleValidation,
  async (req, res) => {
    const { username, password } = req.body;

    const user = await User.findOne({ username }).select('+password');
    if (!user) {
      await bcrypt.compare(password, '$2b$12$invalidhashpadding000000000000000000000000000');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const payload = { id: user._id, username: user.username, role: user.role };
    const accessToken = signAccessToken(payload);
    const { raw: refreshToken, hash: tokenHash } = signRefreshToken(payload);

    await RefreshToken.create({ userId: user._id, tokenHash, expiresAt: refreshExpiresAt() });

    res.json({ accessToken, refreshToken, user });
  }
);

/**
 * @openapi
 * /api/auth/refresh:
 *   post:
 *     summary: Exchange a refresh token for a new access + refresh token pair
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 example: eyJhbGci...
 *     responses:
 *       200:
 *         description: New token pair issued
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:  { type: string }
 *                 refreshToken: { type: string }
 *       400:
 *         description: refreshToken missing
 *       401:
 *         description: Invalid, expired, or revoked refresh token
 */
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body ?? {};
  if (!refreshToken) {
    return res.status(400).json({ error: 'refreshToken is required' });
  }

  let payload;
  try {
    payload = verifyToken(refreshToken);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired refresh token' });
  }

  if (payload.type !== 'refresh') {
    return res.status(401).json({ error: 'Not a refresh token' });
  }

  const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
  const stored = await RefreshToken.findOne({ tokenHash: hash });
  if (!stored) {
    return res.status(401).json({ error: 'Refresh token has been revoked' });
  }

  const user = await User.findById(payload.sub).lean();
  if (!user) return res.status(401).json({ error: 'User not found' });

  await RefreshToken.deleteOne({ _id: stored._id });

  const newPayload = { id: user._id, username: user.username, role: user.role };
  const accessToken = signAccessToken(newPayload);
  const { raw: newRefreshToken, hash: newHash } = signRefreshToken(newPayload);

  await RefreshToken.create({ userId: user._id, tokenHash: newHash, expiresAt: refreshExpiresAt() });

  res.json({ accessToken, refreshToken: newRefreshToken });
});

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     summary: Revoke the current refresh token
 *     tags: [Auth]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Logged out
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: Logged out }
 *       401:
 *         description: Missing or invalid access token
 */
router.post('/logout', requireAuth, async (req, res) => {
  const { refreshToken } = req.body ?? {};
  if (refreshToken) {
    const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await RefreshToken.deleteOne({ tokenHash: hash });
  }
  res.json({ message: 'Logged out' });
});

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     summary: Get the currently authenticated user
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Current user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 */
router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id).lean();
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user });
});

module.exports = router;
