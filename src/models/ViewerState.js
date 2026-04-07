'use strict';

const mongoose = require('mongoose');

/**
 * Persists the viewer UI state for a (user, study) pair.
 *
 * The `state` sub-document is intentionally open (Mixed) so the frontend
 * can evolve its shape without requiring backend schema changes.
 * Expected fields:
 *   theme          : 'default' | 'dental-light'
 *   selectedTeeth  : number[]   — FDI tooth numbers
 *   toothNumbering : 'FDI' | 'Universal'
 *   layout         : '1x1' | '2x2' | …
 *   activeViewport : number
 *   windowLevel    : [{ windowCenter, windowWidth }]
 *   hangingProtocol: string
 */
const viewerStateSchema = new mongoose.Schema(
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
    state: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

viewerStateSchema.index({ userId: 1, studyUID: 1 }, { unique: true });

viewerStateSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('ViewerState', viewerStateSchema);
