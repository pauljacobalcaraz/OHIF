import React, { useState } from 'react';

// ---------------------------------------------------------------------------
// Numbering systems
// ---------------------------------------------------------------------------

type NumberingSystem = 'FDI' | 'Universal';

/**
 * FDI two-digit notation.
 * Quadrant 1 = upper-right, 2 = upper-left, 3 = lower-left, 4 = lower-right.
 * Each quadrant runs 1→8 from centreline outward.
 *
 * Visual row order (left→right on screen):
 *   Upper: 18 17 16 15 14 13 12 11 | 21 22 23 24 25 26 27 28
 *   Lower: 48 47 46 45 44 43 42 41 | 31 32 33 34 35 36 37 38
 */
const FDI_ROWS: [number[], number[]][] = [
  // [upper-right (reversed), upper-left]
  [
    [18, 17, 16, 15, 14, 13, 12, 11],
    [21, 22, 23, 24, 25, 26, 27, 28],
  ],
  // [lower-right (reversed), lower-left]
  [
    [48, 47, 46, 45, 44, 43, 42, 41],
    [31, 32, 33, 34, 35, 36, 37, 38],
  ],
];

/**
 * Universal (ADA) numbering — 1–32.
 * Upper row right→left: 1–16; lower row left→right: 17–32.
 *
 * Visual row order (left→right on screen):
 *   Upper: 1  2  3  4  5  6  7  8  | 9  10 11 12 13 14 15 16
 *   Lower: 32 31 30 29 28 27 26 25 | 24 23 22 21 20 19 18 17
 */
const UNIVERSAL_ROWS: [number[], number[]][] = [
  [
    [1, 2, 3, 4, 5, 6, 7, 8],
    [9, 10, 11, 12, 13, 14, 15, 16],
  ],
  [
    [32, 31, 30, 29, 28, 27, 26, 25],
    [24, 23, 22, 21, 20, 19, 18, 17],
  ],
];

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ToothButton({
  label,
  selected,
  onClick,
}: {
  label: string | number;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'h-7 w-7 rounded text-xs font-medium transition-colors',
        selected
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground',
      ].join(' ')}
      title={`Tooth ${label}`}
      aria-pressed={selected}
    >
      {label}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface ToothSelectorProps {
  /** Called with the full set of currently-selected tooth numbers. */
  onChange?: (selected: number[]) => void;
}

export function ToothSelector({ onChange }: ToothSelectorProps) {
  const [system, setSystem] = useState<NumberingSystem>('FDI');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState(false);

  const rows = system === 'FDI' ? FDI_ROWS : UNIVERSAL_ROWS;

  const toggle = (tooth: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(tooth) ? next.delete(tooth) : next.add(tooth);
      onChange?.([...next].sort((a, b) => a - b));
      return next;
    });
  };

  const clearAll = () => {
    setSelected(new Set());
    onChange?.([]);
  };

  const label =
    selected.size === 0
      ? 'Tooth'
      : selected.size === 1
        ? `#${[...selected][0]}`
        : `${selected.size} teeth`;

  return (
    <div className="relative">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="text-primary hover:bg-muted flex items-center gap-1.5 rounded px-2 py-1 text-sm font-medium transition-colors"
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        {/* Tooth icon */}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 2C7.5 2 6 3 5.5 4.5 5 6 5 7.5 5.5 9 4.5 9.5 4 10.5 4 11.5c0 2 1 3.5 1.5 5.5.5 2 .5 3.5 1.5 4.5.5.5 1 .5 1.5 0 .5-.5 1-2 1.5-3.5.5-1.5 1-2.5 2-2.5s1.5 1 2 2.5c.5 1.5 1 3 1.5 3.5.5.5 1 .5 1.5 0 1-1 1-2.5 1.5-4.5.5-2 1.5-3.5 1.5-5.5 0-1-.5-2-1.5-2.5.5-1.5.5-3 0-4.5C18 3 16.5 2 15 2c-1.5 0-2.5.5-3 .5S10.5 2 9 2z" />
        </svg>
        <span>{label}</span>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Popover */}
      {open && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          <div className="bg-popover border-border absolute right-0 top-full z-50 mt-1 rounded-lg border p-3 shadow-lg"
               style={{ minWidth: 340 }}
               role="dialog"
               aria-label="Tooth selector">

            {/* Header */}
            <div className="mb-2 flex items-center justify-between">
              <span className="text-foreground text-xs font-semibold uppercase tracking-wide">
                Tooth Selector
              </span>
              <div className="flex items-center gap-1">
                {/* Numbering system toggle */}
                {(['FDI', 'Universal'] as NumberingSystem[]).map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSystem(s)}
                    className={[
                      'rounded px-2 py-0.5 text-xs font-medium transition-colors',
                      system === s
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-accent',
                    ].join(' ')}
                  >
                    {s}
                  </button>
                ))}
                {selected.size > 0 && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="text-muted-foreground hover:text-foreground ml-1 text-xs underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Midline label */}
            <div className="text-muted-foreground mb-1 flex justify-center text-[10px]">
              ← R &nbsp;&nbsp; Upper &nbsp;&nbsp; L →
            </div>

            {/* Tooth grid */}
            <div className="flex flex-col gap-0.5">
              {rows.map(([leftHalf, rightHalf], rowIdx) => (
                <div key={rowIdx}>
                  {rowIdx === 1 && (
                    <div className="border-border my-1.5 border-t" />
                  )}
                  <div className="flex items-center justify-center gap-0.5">
                    {leftHalf.map(t => (
                      <ToothButton
                        key={t}
                        label={t}
                        selected={selected.has(t)}
                        onClick={() => toggle(t)}
                      />
                    ))}
                    <div className="border-border mx-1 h-6 border-l" />
                    {rightHalf.map(t => (
                      <ToothButton
                        key={t}
                        label={t}
                        selected={selected.has(t)}
                        onClick={() => toggle(t)}
                      />
                    ))}
                  </div>
                  {rowIdx === 0 && (
                    <div className="text-muted-foreground mt-0.5 flex justify-center text-[10px]">
                      ← R &nbsp;&nbsp; Lower &nbsp;&nbsp; L →
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Selected summary */}
            {selected.size > 0 && (
              <div className="border-border text-muted-foreground mt-2 border-t pt-2 text-[11px]">
                <span className="font-medium">Selected ({system}):</span>{' '}
                {[...selected].sort((a, b) => a - b).join(', ')}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
