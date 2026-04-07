'use strict';

const mongoose = require('mongoose');

/**
 * One measurement row per (user, annotationUID).
 * annotationUID is the Cornerstone annotation UID — used as an idempotent key
 * so the client can upsert without tracking server IDs.
 *
 * value object shape (varies by tool):
 *   Length : { value: number, unit: 'mm' }
 *   Angle  : { value: number, unit: '°'  }
 */
const measurementSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    studyUID: {
      type: String,
      required: true,
      trim: true,
    },
    annotationUID: {
      type: String,
      required: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    toolName: {
      type: String,
      required: true,
      trim: true,
    },
    value: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

measurementSchema.index({ userId: 1, studyUID: 1 });
measurementSchema.index({ userId: 1, annotationUID: 1 }, { unique: true });

measurementSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Measurement', measurementSchema);
