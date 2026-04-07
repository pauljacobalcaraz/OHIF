import React, { useCallback, useEffect, useRef } from 'react';
import { useSystem } from '@ohif/core';
import { eventTarget } from '@cornerstonejs/core';
import { Enums, annotation as csAnnotation } from '@cornerstonejs/tools';
import { setAnnotationLabel } from '@cornerstonejs/tools/utilities';

// ---------------------------------------------------------------------------
// Dental measurement presets
// ---------------------------------------------------------------------------

export type DentalPreset = {
  id: string;
  label: string;
  unit: string;
  toolName: string;
  icon: string;
};

export const DENTAL_PRESETS: DentalPreset[] = [
  { id: 'pa-length', label: 'PA length', unit: 'mm', toolName: 'Length', icon: '↕' },
  { id: 'canal-angle', label: 'Canal angle', unit: '°', toolName: 'Angle', icon: '∠' },
  { id: 'crown-width', label: 'Crown width', unit: 'mm', toolName: 'Length', icon: '↔' },
  { id: 'root-length', label: 'Root length', unit: 'mm', toolName: 'Length', icon: '↕' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface DentalMeasurementsPaletteProps {
  onClose?: () => void;
}

export function DentalMeasurementsPalette({ onClose }: DentalMeasurementsPaletteProps) {
  const { servicesManager, commandsManager } = useSystem();
  // Keep a ref to the next auto-label so the ANNOTATION_COMPLETED handler can read it
  const pendingLabelRef = useRef<string | null>(null);
  const completedHandlerRef = useRef<((evt: Event) => void) | null>(null);

  // Clean up the one-shot listener on unmount
  useEffect(() => {
    return () => {
      if (completedHandlerRef.current) {
        eventTarget.removeEventListener(Enums.Events.ANNOTATION_COMPLETED, completedHandlerRef.current);
        completedHandlerRef.current = null;
      }
    };
  }, []);

  const activatePreset = useCallback(
    (preset: DentalPreset) => {
      const { toolGroupService } = servicesManager.services;

      // --- 1. Remove any previously registered one-shot handler ---
      if (completedHandlerRef.current) {
        eventTarget.removeEventListener(
          Enums.Events.ANNOTATION_COMPLETED,
          completedHandlerRef.current
        );
        completedHandlerRef.current = null;
      }

      // --- 2. Register one-shot ANNOTATION_COMPLETED to auto-label ---
      pendingLabelRef.current = preset.label;

      const onCompleted = (evt: CustomEvent) => {
        const annotationUID = evt.detail?.annotation?.annotationUID;
        const toolName = evt.detail?.annotation?.metadata?.toolName;

        if (!annotationUID || toolName !== preset.toolName) return;

        // Apply the pending label
        const ann = csAnnotation.state.getAnnotation(annotationUID);
        if (ann && pendingLabelRef.current) {
          ann.data.label = pendingLabelRef.current;
          // Try to apply via setAnnotationLabel if an element is available
          try {
            const element = evt.detail?.viewportElement ?? evt.detail?.element;
            if (element) {
              setAnnotationLabel(ann, element, pendingLabelRef.current);
            }
          } catch {
            // element may not be available; label is still set on data
          }
          pendingLabelRef.current = null;
        }

        // Remove this one-shot handler
        eventTarget.removeEventListener(Enums.Events.ANNOTATION_COMPLETED, onCompleted as EventListener);
        completedHandlerRef.current = null;
      };

      completedHandlerRef.current = onCompleted as EventListener;
      eventTarget.addEventListener(
        Enums.Events.ANNOTATION_COMPLETED,
        completedHandlerRef.current
      );

      // --- 3. Activate the tool ---
      try {
        const toolGroupIds: string[] = toolGroupService?.getToolGroupIds?.() ?? ['default'];

        commandsManager.runCommand('setToolActiveToolbar', {
          toolName: preset.toolName,
          toolGroupIds: toolGroupIds.length ? toolGroupIds : ['default'],
        });
      } catch {
        // Fallback — attempt the default group
        try {
          commandsManager.runCommand('setToolActive', {
            toolName: preset.toolName,
            toolGroupId: 'default',
          });
        } catch {
          console.warn('[DentalMeasurements] Could not activate tool', preset.toolName);
        }
      }

      onClose?.();
    },
    [servicesManager, commandsManager, onClose]
  );

  return (
    <div className="bg-popover border-border flex flex-col gap-1 rounded-md border p-2 shadow-md">
      <p className="text-muted-foreground mb-1 px-1 text-xs font-semibold uppercase tracking-wide">
        Dental Measurements
      </p>
      {DENTAL_PRESETS.map(preset => (
        <button
          key={preset.id}
          onClick={() => activatePreset(preset)}
          className="hover:bg-accent hover:text-accent-foreground flex items-center gap-2 rounded px-3 py-2 text-sm transition-colors"
        >
          <span className="text-primary w-5 text-center font-bold">{preset.icon}</span>
          <span className="flex-1 text-left">{preset.label}</span>
          <span className="text-muted-foreground text-xs">{preset.unit}</span>
        </button>
      ))}
    </div>
  );
}

export default DentalMeasurementsPalette;
