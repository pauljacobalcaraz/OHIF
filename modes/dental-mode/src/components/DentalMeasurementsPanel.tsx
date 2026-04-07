import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSystem } from '@ohif/core';
import { useSearchParams } from 'react-router-dom';
import { ScrollArea } from '@ohif/ui-next';
import { DENTAL_PRESETS } from './DentalMeasurementsPalette';
import { useViewerAuth, measurements as measurementsApi, getAccessToken } from '@ohif/app';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type SortKey   = 'label' | 'value' | 'created';
type FilterMode = 'all' | 'dental';

interface MeasurementRow {
  uid:      string;
  label:    string;
  value:    string;
  unit:     string;
  toolName: string;
  isDental: boolean;
}

const DENTAL_LABELS = new Set(DENTAL_PRESETS.map(p => p.label));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseMeasurementValue(m: Record<string, unknown>): string {
  const raw =
    (m.value  as number | undefined) ??
    (m.length as number | undefined) ??
    (m.angle  as number | undefined);
  if (raw == null) return '—';
  return typeof raw === 'number' ? raw.toFixed(2) : String(raw);
}

function toRow(m: Record<string, unknown>): MeasurementRow {
  const label = (m.label as string | undefined) ?? (m.toolName as string) ?? 'Measurement';
  return {
    uid:      m.uid as string,
    label,
    value:    parseMeasurementValue(m),
    unit:     DENTAL_PRESETS.find(p => p.toolName === (m.toolName as string))?.unit ?? '',
    toolName: (m.toolName as string) ?? '',
    isDental: DENTAL_LABELS.has(label),
  };
}

function toPayload(m: Record<string, unknown>) {
  return {
    annotationUID: m.uid as string,
    label:         (m.label as string) ?? '',
    toolName:      (m.toolName as string) ?? '',
    value: {
      value: (m.value as number | undefined) ?? (m.length as number | undefined) ?? (m.angle as number | undefined),
      unit:  DENTAL_PRESETS.find(p => p.toolName === (m.toolName as string))?.unit ?? '',
    },
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DentalMeasurementsPanel() {
  const { servicesManager } = useSystem();
  const { measurementService } = servicesManager.services;
  const { user } = useViewerAuth();

  // Read studyUID from URL (?StudyInstanceUIDs=...)
  const [searchParams]   = useSearchParams();
  const studyUID         = searchParams.get('StudyInstanceUIDs') ?? '';

  const [rows,    setRows]    = useState<MeasurementRow[]>([]);
  const [sortKey, setSortKey] = useState<SortKey>('created');
  const [filter,  setFilter]  = useState<FilterMode>('all');
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  // Debounce ref for backend saves
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Sync measurements from service ────────────────────────────────────────
  const refreshRows = useCallback(() => {
    const all = measurementService.getMeasurements() as Record<string, unknown>[];
    setRows(all.map(toRow));
  }, [measurementService]);

  // ── Push to backend (debounced 800 ms) ────────────────────────────────────
  const pushToBackend = useCallback(() => {
    if (!user || !studyUID || !getAccessToken()) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        setSyncing(true);
        const all = measurementService.getMeasurements() as Record<string, unknown>[];
        await measurementsApi.saveBulk(studyUID, all.map(toPayload));
        setSyncMsg('Synced ✓');
        setTimeout(() => setSyncMsg(''), 2000);
      } catch {
        setSyncMsg('Sync failed');
      } finally {
        setSyncing(false);
      }
    }, 800);
  }, [user, studyUID, measurementService]);

  // ── Load from backend once on mount (if authenticated + study available) ──
  useEffect(() => {
    if (!user || !studyUID) return;
    measurementsApi.getAll(studyUID)
      .then(({ measurements: remote }) => {
        // Only pre-populate if no local measurements yet
        if (measurementService.getMeasurements().length === 0 && remote.length > 0) {
          // Remote measurements are informational — we can't inject them into
          // Cornerstone without the full annotation pipeline, so we just show
          // them in the panel as a reference.
          const remoteRows: MeasurementRow[] = remote.map(m => ({
            uid:      m.annotationUID,
            label:    m.label,
            value:    m.value?.value != null ? String(Number(m.value.value).toFixed(2)) : '—',
            unit:     (m.value?.unit as string) ?? '',
            toolName: m.toolName,
            isDental: DENTAL_LABELS.has(m.label),
          }));
          setRows(remoteRows);
        }
      })
      .catch(() => {}); // silently ignore if not authenticated yet
  }, [user, studyUID]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Subscribe to measurement service events ────────────────────────────────
  useEffect(() => {
    refreshRows();

    const {
      MEASUREMENT_ADDED,
      MEASUREMENT_UPDATED,
      MEASUREMENT_REMOVED,
      MEASUREMENTS_CLEARED,
    } = measurementService.EVENTS;

    const subs = [
      measurementService.subscribe(MEASUREMENT_ADDED,   () => { refreshRows(); pushToBackend(); }),
      measurementService.subscribe(MEASUREMENT_UPDATED, () => { refreshRows(); pushToBackend(); }),
      measurementService.subscribe(MEASUREMENT_REMOVED, () => { refreshRows(); pushToBackend(); }),
      measurementService.subscribe(MEASUREMENTS_CLEARED, refreshRows),
    ];

    return () => {
      subs.forEach(s => s.unsubscribe?.());
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [measurementService, refreshRows, pushToBackend]);

  // ── Derived list ──────────────────────────────────────────────────────────
  const displayed = useMemo(() => {
    let list = filter === 'dental' ? rows.filter(r => r.isDental) : [...rows];
    if (sortKey === 'label') list.sort((a, b) => a.label.localeCompare(b.label));
    else if (sortKey === 'value') list.sort((a, b) => parseFloat(a.value) - parseFloat(b.value));
    return list;
  }, [rows, sortKey, filter]);

  // ── Export ────────────────────────────────────────────────────────────────
  const exportJSON = useCallback(() => {
    // If authenticated + study available, stream the file from the backend
    if (user && studyUID && getAccessToken()) {
      const token = getAccessToken();
      fetch(measurementsApi.exportUrl(studyUID), {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(r => r.blob())
        .then(blob => {
          const url = URL.createObjectURL(blob);
          const a   = document.createElement('a');
          a.href     = url;
          a.download = `measurements-${studyUID.slice(-8)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        })
        .catch(() => exportLocalJSON());
      return;
    }
    exportLocalJSON();
  }, [user, studyUID, displayed]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportLocalJSON = () => {
    const data = displayed.map(r => ({
      label: r.label, value: r.value, unit: r.unit, toolName: r.toolName, uid: r.uid,
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'dental-measurements.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-full flex-col">

      {/* Auth nudge */}
      {!user && (
        <div className="bg-muted/50 border-border flex items-center gap-2 border-b px-3 py-2">
          <span className="text-muted-foreground text-[11px]">
            Sign in to sync measurements across sessions
          </span>
        </div>
      )}

      {/* Controls */}
      <div className="border-border flex items-center gap-2 border-b px-3 py-2">
        <select
          value={filter}
          onChange={e => setFilter(e.target.value as FilterMode)}
          className="bg-input border-border text-foreground flex-1 rounded border px-2 py-1 text-xs"
        >
          <option value="all">All measurements</option>
          <option value="dental">Dental presets only</option>
        </select>

        <select
          value={sortKey}
          onChange={e => setSortKey(e.target.value as SortKey)}
          className="bg-input border-border text-foreground flex-1 rounded border px-2 py-1 text-xs"
        >
          <option value="created">Sort: Added</option>
          <option value="label">Sort: Label A–Z</option>
          <option value="value">Sort: Value</option>
        </select>
      </div>

      {/* Sync status */}
      {(syncing || syncMsg) && (
        <div className="border-border flex items-center gap-1 border-b px-3 py-1">
          {syncing && (
            <svg className="text-primary h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="60" strokeDashoffset="15" />
            </svg>
          )}
          <span className="text-muted-foreground text-[11px]">
            {syncing ? 'Saving to cloud…' : syncMsg}
          </span>
        </div>
      )}

      {/* Measurement list */}
      <ScrollArea className="flex-1">
        {displayed.length === 0 ? (
          <p className="text-muted-foreground p-4 text-center text-sm">No measurements yet.</p>
        ) : (
          <ul className="divide-border divide-y">
            {displayed.map(row => (
              <li key={row.uid} className="flex items-center justify-between px-3 py-2">
                <span className={`text-sm font-medium ${row.isDental ? 'text-primary' : 'text-foreground'}`}>
                  {row.label}
                </span>
                <span className="text-muted-foreground text-xs">
                  {row.value}{row.unit ? ` ${row.unit}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>

      {/* Export */}
      <div className="border-border border-t px-3 py-2">
        <button
          onClick={exportJSON}
          disabled={displayed.length === 0}
          className="bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 w-full rounded px-3 py-1.5 text-xs font-medium transition-colors"
        >
          {user ? 'Export JSON from server' : 'Export JSON'} ({displayed.length})
        </button>
      </div>
    </div>
  );
}

export default DentalMeasurementsPanel;
