import React from 'react';
import i18n from 'i18next';
import { ToolbarService } from '@ohif/core';
import { id } from './id';
import {
  initToolGroups,
  toolbarButtons as basicToolbarButtons,
  cornerstone,
  ohif,
  basicLayout,
  basicRoute,
  extensionDependencies as basicDependencies,
  mode as basicMode,
  modeInstance as basicModeInstance,
  toolbarSections as basicToolbarSections,
} from '@ohif/mode-basic';
import hpDental from './hangingProtocols/hpDental';
import { DentalHeader }            from './components/DentalHeader';
import { DentalMeasurementsPanel } from './components/DentalMeasurementsPanel';
import { DentalStateSync }         from './components/DentalStateSync';
import { ViewerAuthProvider } from '@ohif/app';

const { TOOLBAR_SECTIONS } = ToolbarService;

// ---------------------------------------------------------------------------
// Dental measurements mini-extension
// ---------------------------------------------------------------------------

const DENTAL_EXT_ID = '@ohif/extension-dental-measurements';

const dentalMeasurementsExtension = {
  id: DENTAL_EXT_ID,
  getPanelModule() {
    return [
      {
        name:      'dentalMeasurements',
        iconName:  'tab-linear',
        iconLabel: 'Dental',
        label:     'Dental Measurements',
        component: () =>
          React.createElement(
            React.Fragment,
            null,
            React.createElement(DentalStateSync),
            React.createElement(DentalMeasurementsPanel)
          ),
      },
    ];
  },
};

// ---------------------------------------------------------------------------
// Wrapped header — injects DentalAuthProvider so all dental components share
// a single auth context without touching the OHIF root providers.
// ---------------------------------------------------------------------------

function DentalHeaderWithAuth(props) {
  // ViewerAuthProvider is a no-op if already mounted by App.tsx — safe to nest
  return React.createElement(
    ViewerAuthProvider,
    null,
    React.createElement(DentalHeader, props)
  );
}

// ---------------------------------------------------------------------------
// Extension dependencies
// ---------------------------------------------------------------------------

export const extensionDependencies = {
  ...basicDependencies,
  '@ohif/extension-measurement-tracking': '^3.0.0',
};

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export const dentalLayout = {
  ...basicLayout,
  id: ohif.layout,
  props: {
    ...basicLayout.props,
    leftPanels:  ['@ohif/extension-measurement-tracking.panelModule.seriesList'],
    rightPanels: [`${DENTAL_EXT_ID}.panelModule.dentalMeasurements`],
    viewports:   [...basicLayout.props.viewports],
  },
};

export const dentalRoute = {
  ...basicRoute,
  path: 'dental',
  layoutInstance: dentalLayout,
};

// ---------------------------------------------------------------------------
// Theme helpers
// ---------------------------------------------------------------------------

const THEME_KEY   = 'ohif-theme';
const DENTAL_LIGHT = 'dental-light';

function _applyTheme(theme: string) {
  if (theme === DENTAL_LIGHT) {
    document.documentElement.setAttribute('data-theme', DENTAL_LIGHT);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  try {
    localStorage.setItem(THEME_KEY, theme);
    window.dispatchEvent(new StorageEvent('storage', { key: THEME_KEY, newValue: theme }));
  } catch { /* storage unavailable */ }
}

function _readTheme(): string {
  try { return localStorage.getItem(THEME_KEY) ?? 'default'; }
  catch { return 'default'; }
}

// ---------------------------------------------------------------------------
// Toolbar buttons
// ---------------------------------------------------------------------------

export const toolbarButtons = [
  ...basicToolbarButtons,
  {
    id:     'DentalThemeToggle',
    uiType: 'ohif.toolButton',
    props: {
      icon:     'ColorChange',
      label:    i18n.t('Buttons:Theme'),
      tooltip:  i18n.t('Buttons:Toggle dental light / dark theme'),
      commands: 'toggleDentalTheme',
      evaluate: 'evaluate.action',
    },
  },
];

export const toolbarSections = {
  ...basicToolbarSections,
  [TOOLBAR_SECTIONS.secondary]: [
    ...(basicToolbarSections[TOOLBAR_SECTIONS.secondary] ?? []),
    'DentalThemeToggle',
  ],
};

// ---------------------------------------------------------------------------
// Mode instance
// ---------------------------------------------------------------------------

export const modeInstance = {
  ...basicModeInstance,
  id,
  routeName:   'dental',
  displayName: 'Dental Mode',
  routes:      [dentalRoute],
  extensions:  extensionDependencies,
  toolbarButtons,
  toolbarSections,

  hangingProtocol: hpDental.id,

  onModeInit({ servicesManager, extensionManager }) {
    // Register hanging protocol before setupRouteInit useEffect runs
    const { hangingProtocolService } = servicesManager?.services ?? {};
    if (hangingProtocolService) {
      hangingProtocolService.addProtocol(hpDental.id, hpDental);
    }

    // Register dental panel extension synchronously
    if (extensionManager && !extensionManager.getRegisteredExtensionIds?.().includes(DENTAL_EXT_ID)) {
      extensionManager.registerExtension(dentalMeasurementsExtension);
    }
  },

  onModeEnter(args) {
    const { commandsManager, servicesManager } = args ?? {};
    const { customizationService } = servicesManager?.services ?? {};

    // 1. Restore persisted dental theme
    _applyTheme(_readTheme());

    // 2. Register theme toggle command
    if (commandsManager) {
      commandsManager.registerCommand('DEFAULT', 'toggleDentalTheme', {
        commandFn: () => {
          const next = document.documentElement.getAttribute('data-theme') === DENTAL_LIGHT
            ? 'default'
            : DENTAL_LIGHT;
          _applyTheme(next);
        },
      });
    }

    // 3. Replace header with auth-wrapped DentalHeader
    if (customizationService) {
      customizationService.setCustomizations({
        'ohif.viewerHeader': { $set: DentalHeaderWithAuth },
      });
    }

    basicModeInstance.onModeEnter?.call(this, args);
  },

  onModeExit(args) {
    const { servicesManager } = args ?? {};
    const { customizationService } = servicesManager?.services ?? {};

    if (customizationService) {
      customizationService.setCustomizations({
        'ohif.viewerHeader': { $set: undefined },
      });
    }

    _applyTheme('default');
    basicModeInstance.onModeExit?.call(this, args);
  },
};

const mode = {
  ...basicMode,
  id,
  modeInstance,
  extensionDependencies,
};

export default mode;
export { initToolGroups };
export { DentalHeader }    from './components/DentalHeader';
export { ToothSelector }   from './components/ToothSelector';
