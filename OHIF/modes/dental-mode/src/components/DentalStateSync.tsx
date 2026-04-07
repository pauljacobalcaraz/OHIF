/**
 * DentalStateSync — invisible component that auto-saves ALL dental viewer
 * activity to the backend (debounced).
 *
 * Captured state:
 *   • theme
 *   • per-viewport: zoom, pan, window center, window width, rotation, flip
 *   • viewport grid layout (rows × cols, active viewport index)
 *   • active tool name
 *   • measurements (via MeasurementService events — handled separately in panel)
 *
 * Restoration on mount (after display sets load):
 *   • window level per viewport
 *   • zoom / pan per viewport
 *   • rotation / flip per viewport
 */

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSystem } from '@ohif/core';
import { useViewerAuth, state as stateApi, getAccessToken, ViewerState } from '@ohif/app';

const THEME_KEY = 'ohif-theme';
const DEBOUNCE_MS = 1200;

// ── Helpers ───────────────────────────────────────────────────────────────────

function captureViewportState(cornerstoneViewportService) {
  const ids = cornerstoneViewportService.getViewportIds?.() ?? [];
  return ids.map(id => {
    const cs = cornerstoneViewportService.getCornerstoneViewport?.(id);
    if (!cs) return { viewportId: id };

    let props: Record<string, unknown> = {};
    try { props = cs.getProperties?.() ?? {}; } catch { /* viewport not ready */ }

    let presentation: Record<string, unknown> = {};
    try { presentation = cs.getViewPresentation?.({ pan: true, zoom: true }) ?? {}; } catch { /* viewport not ready */ }

    let camera: Record<string, unknown> = {};
    try { camera = cs.getCamera?.() ?? {}; } catch { /* viewport not ready */ }

    return {
      viewportId: id,
      // Window level
      windowCenter: (props.voiRange as any)
        ? (((props.voiRange as any).upper + (props.voiRange as any).lower) / 2)
        : undefined,
      windowWidth: (props.voiRange as any)
        ? ((props.voiRange as any).upper - (props.voiRange as any).lower)
        : undefined,
      // Zoom / pan from presentation
      zoom:     (presentation as any).zoom,
      pan:      (presentation as any).pan,
      // Camera
      rotation: (camera as any).rotation,
      flipH:    (props as any).flipHorizontal ?? false,
      flipV:    (props as any).flipVertical   ?? false,
    };
  }).filter(v => v.viewportId);
}

function captureGridState(viewportGridService) {
  try {
    const state = viewportGridService.getState?.();
    return {
      numRows:            state?.numRows,
      numCols:            state?.numCols,
      activeViewportId:   state?.activeViewportId,
    };
  } catch { return {}; }
}

function captureActiveToolName(toolGroupService) {
  try {
    const ids = toolGroupService?.getToolGroupIds?.() ?? [];
    if (!ids.length) return undefined;
    const group = toolGroupService.getToolGroup?.(ids[0]);
    return group?.getActivePrimaryMouseButtonTool?.();
  } catch { return undefined; }
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DentalStateSync() {
  const { servicesManager } = useSystem();
  const { user }            = useViewerAuth();
  const [searchParams]      = useSearchParams();
  const studyUID            = searchParams.get('StudyInstanceUIDs') ?? '';

  const saveTimer      = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoredRef    = useRef(false);

  const {
    cornerstoneViewportService,
    viewportGridService,
    displaySetService,
    toolGroupService,
  } = servicesManager.services;

  // ── Build full state snapshot ───────────────────────────────────────────────
  const buildSnapshot = (): ViewerState => ({
    theme:          localStorage.getItem(THEME_KEY) ?? 'default',
    viewports:      captureViewportState(cornerstoneViewportService),
    grid:           captureGridState(viewportGridService),
    activeTool:     captureActiveToolName(toolGroupService),
  });

  // ── Debounced save ──────────────────────────────────────────────────────────
  const scheduleSave = () => {
    if (!user || !studyUID || !getAccessToken()) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await stateApi.save(studyUID, buildSnapshot());
      } catch { /* silently ignore — offline / token expired */ }
    }, DEBOUNCE_MS);
  };

  // ── Restore viewport state after display sets load ─────────────────────────
  const restoreViewportState = (savedViewports: any[]) => {
    if (!savedViewports?.length) return;
    // Short delay to let Cornerstone render the images before applying properties
    setTimeout(() => {
      savedViewports.forEach(({ viewportId, windowCenter, windowWidth, zoom, pan, rotation, flipH, flipV }) => {
        const cs = cornerstoneViewportService.getCornerstoneViewport?.(viewportId);
        if (!cs) return;

        // Window level
        if (windowCenter != null && windowWidth != null) {
          try {
            cs.setProperties?.({
              voiRange: {
                lower: windowCenter - windowWidth / 2,
                upper: windowCenter + windowWidth / 2,
              },
            });
          } catch { /* not ready */ }
        }

        // Zoom / pan
        if (zoom != null || pan != null) {
          try {
            cs.setViewPresentation?.({ zoom, pan });
          } catch { /* not ready */ }
        }

        // Rotation
        if (rotation != null) {
          try { cs.setProperties?.({ rotation }); } catch { /* not ready */ }
        }

        // Flip
        if (flipH || flipV) {
          try {
            cs.setProperties?.({ flipHorizontal: flipH, flipVertical: flipV });
          } catch { /* not ready */ }
        }

        try { cs.render?.(); } catch { /* not ready */ }
      });
    }, 600);
  };

  // ── Subscribe to ALL save-worthy events ────────────────────────────────────
  useEffect(() => {
    if (!user || !studyUID) return;

    const subs: Array<{ unsubscribe?: () => void }> = [];

    // Viewport data changed (WL adjust, zoom, pan, rotation, flip)
    if (cornerstoneViewportService?.EVENTS) {
      subs.push(
        cornerstoneViewportService.subscribe(
          cornerstoneViewportService.EVENTS.VIEWPORT_DATA_CHANGED,
          scheduleSave
        )
      );
    }

    // Grid layout or active viewport changed
    if (viewportGridService?.EVENTS) {
      const { GRID_STATE_CHANGED, ACTIVE_VIEWPORT_ID_CHANGED, LAYOUT_CHANGED } =
        viewportGridService.EVENTS ?? {};
      if (GRID_STATE_CHANGED)
        subs.push(viewportGridService.subscribe(GRID_STATE_CHANGED, scheduleSave));
      if (ACTIVE_VIEWPORT_ID_CHANGED)
        subs.push(viewportGridService.subscribe(ACTIVE_VIEWPORT_ID_CHANGED, scheduleSave));
      if (LAYOUT_CHANGED)
        subs.push(viewportGridService.subscribe(LAYOUT_CHANGED, scheduleSave));
    }

    // Theme changes (storage event fired by _applyTheme in index.ts)
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) scheduleSave();
    };
    window.addEventListener('storage', onStorage);

    return () => {
      subs.forEach(s => s.unsubscribe?.());
      window.removeEventListener('storage', onStorage);
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [user, studyUID]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Restore on display sets added (once per study load) ────────────────────
  useEffect(() => {
    if (!user || !studyUID || restoredRef.current) return;

    const sub = displaySetService.subscribe(
      displaySetService.EVENTS.DISPLAY_SETS_ADDED,
      async () => {
        if (restoredRef.current) return;
        restoredRef.current = true;

        try {
          const { state: saved } = await stateApi.get(studyUID);
          if (!saved || !Object.keys(saved).length) return;

          // Restore theme
          if (saved.theme) {
            const themeVal = saved.theme as string;
            if (themeVal === 'dental-light') {
              document.documentElement.setAttribute('data-theme', 'dental-light');
            } else {
              document.documentElement.removeAttribute('data-theme');
            }
            localStorage.setItem(THEME_KEY, themeVal);
          }

          // Restore viewport states
          if (Array.isArray(saved.viewports)) {
            restoreViewportState(saved.viewports as any[]);
          }
        } catch { /* silently ignore */ }
      }
    );

    return () => sub.unsubscribe?.();
  }, [user, studyUID]); // eslint-disable-line react-hooks/exhaustive-deps

  // Renders nothing — pure side-effect component
  return null;
}

export default DentalStateSync;
