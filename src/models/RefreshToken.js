'use strict';

const mongoose = require('mongoose');

// Stores hashed refresh tokens so they can be revoked server-side.
const refreshTokenSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  tokenHash: {
    type: String,
    required: true,
    unique: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }, // MongoDB TTL index — auto-deletes expired tokens
  },
}, { timestamps: { createdAt: true, updatedAt: false } });

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);
