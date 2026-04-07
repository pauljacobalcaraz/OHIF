'use strict';

const express = require('express');
const { body, param } = require('express-validator');

const Measurement = require('../models/Measurement');
const { requireAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();
router.use(requireAuth);

/**
 * @openapi
 * tags:
 *   name: Measurements
 *   description: Dental measurement persistence per user + study
 */

/**
 * @openapi
 * /api/measurements/{studyUID}:
 *   get:
 *     summary: Get all measurements for a study
 *     tags: [Measurements]
 *     parameters:
 *       - in: path
 *         name: studyUID
 *         required: true
 *         schema:
 *           type: string
 *         example: 1.2.840.10008.5.1.4.1.1.4
 *     responses:
 *       200:
 *         description: List of measurements sorted by creation time
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 measurements:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Measurement'
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/:studyUID',
  [param('studyUID').trim().notEmpty()],
  handleValidation,
  async (req, res) => {
    const measurements = await Measurement.find({
      userId: req.user.id,
      studyUID: req.params.studyUID,
    })
      .sort({ createdAt: 1 })
      .lean();

    res.json({ measurements });
  }
);

/**
 * @openapi
 * /api/measurements/{studyUID}:
 *   post:
 *     summary: Save (upsert) a single measurement
 *     description: Uses `annotationUID` as the idempotent key — safe to call multiple times.
 *     tags: [Measurements]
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
 *             $ref: '#/components/schemas/MeasurementInput'
 *           examples:
 *             paLength:
 *               summary: Periapical Length
 *               value:
 *                 annotationUID: cs-ann-uuid-1234
 *                 label: PA length
 *                 toolName: Length
 *                 value: { value: 21.4, unit: mm }
 *             canalAngle:
 *               summary: Canal Angle
 *               value:
 *                 annotationUID: cs-ann-uuid-5678
 *                 label: Canal angle
 *                 toolName: Angle
 *                 value: { value: 14.2, unit: "°" }
 *     responses:
 *       201:
 *         description: Measurement saved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:       { type: string, example: Measurement saved }
 *                 annotationUID: { type: string }
 *                 updatedAt:     { type: string, format: date-time }
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:studyUID',
  [
    param('studyUID').trim().notEmpty(),
    body('annotationUID').trim().notEmpty().withMessage('annotationUID is required'),
    body('label').trim().notEmpty().withMessage('label is required'),
    body('toolName').trim().notEmpty().withMessage('toolName is required'),
    body('value').isObject().withMessage('value must be an object'),
  ],
  handleValidation,
  async (req, res) => {
    const { annotationUID, label, toolName, value } = req.body;

    const doc = await Measurement.findOneAndUpdate(
      { userId: req.user.id, annotationUID },
      { $set: { studyUID: req.params.studyUID, label, toolName, value } },
      { upsert: true, new: true, runValidators: true }
    ).lean();

    res.status(201).json({ message: 'Measurement saved', annotationUID, updatedAt: doc.updatedAt });
  }
);

/**
 * @openapi
 * /api/measurements/{studyUID}/bulk:
 *   post:
 *     summary: Replace all measurements for a study in one request
 *     description: >
 *       Atomically replaces the full measurement set for this user + study.
 *       Any existing measurements whose `annotationUID` is not in the payload are deleted.
 *     tags: [Measurements]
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
 *             required: [measurements]
 *             properties:
 *               measurements:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/MeasurementInput'
 *     responses:
 *       200:
 *         description: Bulk save successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: "4 measurement(s) saved" }
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post(
  '/:studyUID/bulk',
  [
    param('studyUID').trim().notEmpty(),
    body('measurements').isArray().withMessage('measurements must be an array'),
    body('measurements.*.annotationUID').trim().notEmpty(),
    body('measurements.*.label').trim().notEmpty(),
    body('measurements.*.toolName').trim().notEmpty(),
    body('measurements.*.value').isObject(),
  ],
  handleValidation,
  async (req, res) => {
    const { studyUID } = req.params;
    const { measurements } = req.body;
    const userId = req.user.id;

    const uids = measurements.map(m => m.annotationUID);

    await Measurement.deleteMany({
      userId,
      studyUID,
      annotationUID: { $nin: uids },
    });

    await Promise.all(
      measurements.map(m =>
        Measurement.findOneAndUpdate(
          { userId, annotationUID: m.annotationUID },
          { $set: { studyUID, label: m.label, toolName: m.toolName, value: m.value ?? {} } },
          { upsert: true, runValidators: true }
        )
      )
    );

    res.json({ message: `${measurements.length} measurement(s) saved` });
  }
);

/**
 * @openapi
 * /api/measurements/{studyUID}/export:
 *   get:
 *     summary: Download all measurements as a JSON file
 *     tags: [Measurements]
 *     parameters:
 *       - in: path
 *         name: studyUID
 *         required: true
 *         schema:
 *           type: string
 *         example: 1.2.840.10008.5.1.4.1.1.4
 *     responses:
 *       200:
 *         description: JSON file download
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 studyUID:
 *                   type: string
 *                 measurements:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Measurement'
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/:studyUID/export',
  [param('studyUID').trim().notEmpty()],
  handleValidation,
  async (req, res) => {
    const measurements = await Measurement.find({
      userId: req.user.id,
      studyUID: req.params.studyUID,
    })
      .sort({ createdAt: 1 })
      .lean();

    const data = measurements.map(({ annotationUID, label, toolName, value, createdAt }) => ({
      annotationUID,
      label,
      toolName,
      ...value,
      createdAt,
    }));

    const filename = `measurements-${req.params.studyUID.slice(-8)}.json`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify({ studyUID: req.params.studyUID, measurements: data }, null, 2));
  }
);

/**
 * @openapi
 * /api/measurements/{studyUID}/{annotationUID}:
 *   delete:
 *     summary: Delete a single measurement by annotation UID
 *     tags: [Measurements]
 *     parameters:
 *       - in: path
 *         name: studyUID
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: annotationUID
 *         required: true
 *         schema:
 *           type: string
 *         example: cs-ann-uuid-1234
 *     responses:
 *       200:
 *         description: Measurement deleted
 *       404:
 *         description: Measurement not found
 *       401:
 *         description: Unauthorized
 */
router.delete(
  '/:studyUID/:annotationUID',
  [param('studyUID').trim().notEmpty(), param('annotationUID').trim().notEmpty()],
  handleValidation,
  async (req, res) => {
    const result = await Measurement.deleteOne({
      userId: req.user.id,
      studyUID: req.params.studyUID,
      annotationUID: req.params.annotationUID,
    });

    if (result.deletedCount === 0) return res.status(404).json({ error: 'Measurement not found' });
    res.json({ message: 'Measurement deleted' });
  }
);

/**
 * @openapi
 * /api/measurements/{studyUID}:
 *   delete:
 *     summary: Delete all measurements for a study
 *     tags: [Measurements]
 *     parameters:
 *       - in: path
 *         name: studyUID
 *         required: true
 *         schema:
 *           type: string
 *         example: 1.2.840.10008.5.1.4.1.1.4
 *     responses:
 *       200:
 *         description: All measurements cleared
 *       401:
 *         description: Unauthorized
 */
router.delete(
  '/:studyUID',
  [param('studyUID').trim().notEmpty()],
  handleValidation,
  async (req, res) => {
    await Measurement.deleteMany({ userId: req.user.id, studyUID: req.params.studyUID });
    res.json({ message: 'All measurements cleared for this study' });
  }
);

module.exports = router;
