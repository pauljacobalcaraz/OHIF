import { Types } from '@ohif/core';

/**
 * Dental 2×2 Hanging Protocol
 *
 * Grid layout:
 *   ┌─────────────────┬─────────────────┐
 *   │  Top-left       │  Top-right      │
 *   │  Current image  │  Prior exam     │
 *   │  (study idx 0)  │  (study idx 1)  │
 *   ├─────────────────┼─────────────────┤
 *   │  Bottom-left    │  Bottom-right   │
 *   │  Bitewing (BW)  │  Bitewing (BW)  │
 *   │  1st match      │  2nd match      │
 *   └─────────────────┴─────────────────┘
 *
 * Unmatched viewports (no prior study, no BW series) stay empty — acting as
 * visual placeholders that operators can fill manually.
 */
const hpDental: Types.HangingProtocol.Protocol = {
  id: 'hpDental',
  name: 'Dental 2×2',
  description: 'Current + Prior + two Bitewing placeholders',

  // Activate only when at least one display set is available
  protocolMatchingRules: [],

  // Try to load one prior study when available
  numberOfPriorsReferenced: 1,

  toolGroupIds: ['default'],

  displaySetSelectors: {
    // ── Current exam ───────────────────────────────────────────────────────
    currentDisplaySet: {
      studyMatchingRules: [
        {
          attribute: 'studyInstanceUIDsIndex',
          from: 'options',
          required: true,
          constraint: { equals: { value: 0 } },
        },
      ],
      seriesMatchingRules: [
        {
          attribute: 'numImageFrames',
          constraint: { greaterThan: { value: 0 } },
        },
        // Prefer the series from the URL if one is specified
        {
          attribute: 'isDisplaySetFromUrl',
          weight: 20,
          constraint: { equals: true },
        },
      ],
    },

    // ── Prior exam (same modality preferred) ───────────────────────────────
    priorDisplaySet: {
      studyMatchingRules: [
        {
          attribute: 'studyInstanceUIDsIndex',
          from: 'options',
          required: true,
          constraint: { equals: { value: 1 } },
        },
      ],
      seriesMatchingRules: [
        {
          attribute: 'numImageFrames',
          constraint: { greaterThan: { value: 0 } },
        },
      ],
    },

    // ── Bitewing 1 ─────────────────────────────────────────────────────────
    // Prefers series with "BW" or "bitewing" in the description / modality IO.
    // Falls back to any available series; allowUnmatchedView keeps viewport
    // visible as an empty placeholder when nothing matches.
    bwDisplaySet1: {
      seriesMatchingRules: [
        {
          attribute: 'numImageFrames',
          constraint: { greaterThan: { value: 0 } },
        },
        // High-weight: IO (Intraoral) modality
        {
          attribute: 'Modality',
          weight: 20,
          constraint: { equals: { value: 'IO' } },
        },
        // Medium-weight: series description contains "BW" or "bitewing" (case-insensitive)
        {
          attribute: 'SeriesDescription',
          weight: 15,
          constraint: { containsI: 'BW' },
        },
        {
          attribute: 'SeriesDescription',
          weight: 15,
          constraint: { containsI: 'bitewing' },
        },
      ],
    },

    // ── Bitewing 2 — second match ──────────────────────────────────────────
    bwDisplaySet2: {
      seriesMatchingRules: [
        {
          attribute: 'numImageFrames',
          constraint: { greaterThan: { value: 0 } },
        },
        {
          attribute: 'Modality',
          weight: 20,
          constraint: { equals: { value: 'IO' } },
        },
        {
          attribute: 'SeriesDescription',
          weight: 15,
          constraint: { containsI: 'BW' },
        },
        {
          attribute: 'SeriesDescription',
          weight: 15,
          constraint: { containsI: 'bitewing' },
        },
      ],
    },
  },

  defaultViewport: {
    viewportOptions: {
      viewportType: 'stack',
      toolGroupId: 'default',
      allowUnmatchedView: true,
    },
    displaySets: [{ id: 'currentDisplaySet', matchedDisplaySetsIndex: -1 }],
  },

  stages: [
    {
      name: 'dental-2x2',
      // Always activate — empty viewports act as placeholders
      stageActivation: {
        enabled: { minViewportsMatched: 1 },
      },
      viewportStructure: {
        layoutType: 'grid',
        properties: {
          rows: 2,
          columns: 2,
        },
      },
      viewports: [
        // ── Top-left: Current image ─────────────────────────────────────────
        {
          viewportOptions: {
            toolGroupId: 'default',
            allowUnmatchedView: true,
            viewportLabel: 'Current',
          },
          displaySets: [{ id: 'currentDisplaySet' }],
        },

        // ── Top-right: Prior exam ───────────────────────────────────────────
        {
          viewportOptions: {
            toolGroupId: 'default',
            allowUnmatchedView: true,
            viewportLabel: 'Prior',
          },
          displaySets: [{ id: 'priorDisplaySet' }],
        },

        // ── Bottom-left: Bitewing placeholder 1 ────────────────────────────
        {
          viewportOptions: {
            toolGroupId: 'default',
            allowUnmatchedView: true,
            viewportLabel: 'Bitewing L',
          },
          displaySets: [{ id: 'bwDisplaySet1' }],
        },

        // ── Bottom-right: Bitewing placeholder 2 ───────────────────────────
        {
          viewportOptions: {
            toolGroupId: 'default',
            allowUnmatchedView: true,
            viewportLabel: 'Bitewing R',
          },
          displaySets: [{ id: 'bwDisplaySet2', matchedDisplaySetsIndex: 1 }],
        },
      ],
    },
  ],
};

export default hpDental;
