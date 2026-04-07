'use strict';

const express = require('express');
const { body, param } = require('express-validator');

const ViewerState = require('../models/ViewerState');
const { requireAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();
router.use(requireAuth);

/**
 * @openapi
 * tags:
 *   name: State
 *   description: Persist and restore viewer UI state per user + study
 */

/**
 * @openapi
 * /api/state/{studyUID}:
 *   get:
 *     summary: Get saved viewer state for a study
 *     tags: [State]
 *     parameters:
 *       - in: path
 *         name: studyUID
 *         required: true
 *         schema:
 *           type: string
 *         description: DICOM Study Instance UID
 *         example: 1.2.840.10008.5.1.4.1.1.4
 *     responses:
 *       200:
 *         description: Viewer state (empty object if no state has been saved yet)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 state:
 *                   $ref: '#/components/schemas/ViewerState'
 *                 updatedAt:
 *                   type: string
 *                   format: date-time
 *                   nullable: true
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/:studyUID',
  [param('studyUID').trim().notEmpty()],
  handleValidation,
  async (req, res) => {
    const doc = await ViewerState.findOne({
      userId: req.user.id,
      studyUID: req.params.studyUID,
    }).lean();

    if (!doc) return res.json({ state: {}, updatedAt: null });
    res.json({ state: doc.state, updatedAt: doc.updatedAt });
  }
);

/**
 * @openapi
 * /api/state/{studyUID}:
 *   put:
 *     summary: Save (upsert) viewer state for a study
 *     tags: [State]
 *     parameters:
 *       - in: path
 *         name: studyUID
 *         required: true
 *         schema:
 *           type: string
 *         example: 1.2.840.10008.5.1.4.1.1.4
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [state]
 *             properties:
 *               state:
 *                 $ref: '#/components/schemas/ViewerState'
 *     responses:
 *       200:
 *         description: State saved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:   { type: string, example: State saved }
 *                 updatedAt: { type: string, format: date-time }
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.put(
  '/:studyUID',
  [
    param('studyUID').trim().notEmpty(),
    body('state').isObject().withMessage('state must be an object'),
  ],
  handleValidation,
  async (req, res) => {
    const doc = await ViewerState.findOneAndUpdate(
      { userId: req.user.id, studyUID: req.params.studyUID },
      { $set: { state: req.body.state } },
      { upsert: true, new: true, runValidators: true }
    ).lean();

    res.json({ message: 'State saved', updatedAt: doc.updatedAt });
  }
);

/**
 * @openapi
 * /api/state/{studyUID}:
 *   delete:
 *     summary: Clear saved viewer state for a study
 *     tags: [State]
 *     parameters:
 *       - in: path
 *         name: studyUID
 *         required: true
 *         schema:
 *           type: string
 *         example: 1.2.840.10008.5.1.4.1.1.4
 *     responses:
 *       200:
 *         description: State cleared
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: State cleared }
 *       401:
 *         description: Unauthorized
 */
router.delete(
  '/:studyUID',
  [param('studyUID').trim().notEmpty()],
  handleValidation,
  async (req, res) => {
    await ViewerState.deleteOne({ userId: req.user.id, studyUID: req.params.studyUID });
    res.json({ message: 'State cleared' });
  }
);

module.exports = router;
