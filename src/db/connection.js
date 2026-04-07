'use strict';

const mongoose = require('mongoose');

let _connected = false;

async function connectDB() {
  if (_connected) return;

  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes('<user>')) {
    throw new Error('MONGODB_URI is not set. Add it to your .env file.');
  }

  await mongoose.connect(uri);
  _connected = true;
  console.log(`✓ MongoDB connected: ${mongoose.connection.host}`);
}

mongoose.connection.on('disconnected', () => {
  _connected = false;
  console.warn('[MongoDB] disconnected');
});

mongoose.connection.on('error', err => {
  console.error('[MongoDB] error:', err.message);
});

module.exports = { connectDB };
