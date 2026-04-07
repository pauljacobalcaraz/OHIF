import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSystem, utils } from '@ohif/core';
import {
  Button,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  Icons,
  Popover,
  PopoverTrigger,
  PopoverContent,
  useModal,
  useTheme,
} from '@ohif/ui-next';
import { preserveQueryParameters } from '@ohif/app';
import { ToothSelector } from './ToothSelector';
import { DentalMeasurementsPalette } from './DentalMeasurementsPalette';
import { DentalLoginModal } from './DentalLoginModal';
import { useViewerAuth } from '@ohif/app';

const { formatPN, formatDate } = utils;

// ---------------------------------------------------------------------------
// Patient info mini-hook
// ---------------------------------------------------------------------------

function usePatientInfo() {
  const { servicesManager } = useSystem();
  const { displaySetService } = servicesManager.services;
  const [info, setInfo] = useState({ PatientName: '', PatientID: '', PatientSex: '', PatientDOB: '' });

  useEffect(() => {
    const sub = displaySetService.subscribe(
      displaySetService.EVENTS.DISPLAY_SETS_ADDED,
      ({ displaySetsAdded }) => {
        if (!displaySetsAdded?.length) return;
        const instance = displaySetsAdded[0]?.instances?.[0] ?? displaySetsAdded[0]?.instance;
        if (!instance) return;
        setInfo({
          PatientName: instance.PatientName ? formatPN(instance.PatientName) : '',
          PatientID:   instance.PatientID   ?? '',
          PatientSex:  instance.PatientSex  ?? '',
          PatientDOB:  formatDate(instance.PatientBirthDate) ?? '',
        });
      }
    );
    return () => sub.unsubscribe();
  }, [displaySetService]);

  return info;
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// DentalHeader
// ---------------------------------------------------------------------------

interface DentalHeaderProps {
  appConfig?: {
    showStudyList?: boolean;
    whiteLabeling?: { practiceName?: string; createLogoComponentFn?: (React: unknown, props: unknown) => React.ReactNode };
    oidc?: unknown[];
  };
}

export function DentalHeader({ appConfig = {} }: DentalHeaderProps) {
  const { servicesManager, extensionManager, commandsManager } = useSystem();
  const { customizationService } = servicesManager.services;
  const navigate = useNavigate();
  const location = useLocation();
  const { show }  = useModal();
  const { theme, toggleTheme } = useTheme();
  const patientInfo = usePatientInfo();
  const { user, loading, logout } = useViewerAuth();

  const [measurePaletteOpen, setMeasurePaletteOpen] = useState(false);
  const [loginPopoverOpen,   setLoginPopoverOpen]   = useState(false);

  const practiceName = appConfig?.whiteLabeling?.practiceName ?? 'Dental Practice';

  // ── Navigation ─────────────────────────────────────────────────────────────
  const handleBack = () => {
    if (!appConfig?.showStudyList) return;
    const { pathname } = location;
    const dataSourceIdx  = pathname.indexOf('/', 1);
    const dataSourceName = pathname.substring(dataSourceIdx + 1);
    const existingDataSource = extensionManager.getDataSources(dataSourceName);
    const searchQuery = new URLSearchParams();
    if (dataSourceIdx !== -1 && existingDataSource) {
      searchQuery.append('datasources', pathname.substring(dataSourceIdx + 1));
    }
    preserveQueryParameters(searchQuery);
    navigate({ pathname: '/', search: decodeURIComponent(searchQuery.toString()) });
  };

  // ── Gear menu ──────────────────────────────────────────────────────────────
  const AboutModal            = customizationService.getCustomization('ohif.aboutModal') as any;
  const UserPreferencesModal  = customizationService.getCustomization('ohif.userPreferencesModal') as any;

  const menuOptions = [
    {
      title: AboutModal?.menuTitle ?? 'About',
      icon: 'info',
      onClick: () => show({ content: AboutModal, title: AboutModal?.title ?? 'About OHIF Viewer', containerClassName: 'max-w-md' }),
    },
    {
      title: UserPreferencesModal?.menuTitle ?? 'Preferences',
      icon: 'settings',
      onClick: () => show({ content: UserPreferencesModal, title: UserPreferencesModal?.title ?? 'User preferences', containerClassName: 'flex max-w-4xl p-6 flex-col' }),
    },
  ];

  if (appConfig?.oidc) {
    menuOptions.push({
      title: 'Logout',
      icon: 'power-off',
      onClick: () => navigate(`/logout?redirect_uri=${encodeURIComponent(window.location.href)}`),
    });
  }

  return (
    <header className="bg-card border-border flex h-[52px] shrink-0 select-none items-center gap-3 border-b px-3">

      {/* ── Back + Practice name ──────────────────────────────────────────── */}
      <div className="flex items-center gap-2">
        {appConfig?.showStudyList && (
          <button
            type="button"
            onClick={handleBack}
            className="text-primary hover:bg-muted rounded p-1 transition-colors"
            aria-label="Return to work list"
            data-cy="return-to-work-list"
          >
            <Icons.ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="flex items-center gap-1.5">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary" aria-hidden="true">
            <path d="M9 2C7.5 2 6 3 5.5 4.5 5 6 5 7.5 5.5 9 4.5 9.5 4 10.5 4 11.5c0 2 1 3.5 1.5 5.5.5 2 .5 3.5 1.5 4.5.5.5 1 .5 1.5 0 .5-.5 1-2 1.5-3.5.5-1.5 1-2.5 2-2.5s1.5 1 2 2.5c.5 1.5 1 3 1.5 3.5.5.5 1 .5 1.5 0 1-1 1-2.5 1.5-4.5.5-2 1.5-3.5 1.5-5.5 0-1-.5-2-1.5-2.5.5-1.5.5-3 0-4.5C18 3 16.5 2 15 2c-1.5 0-2.5.5-3 .5S10.5 2 9 2z" />
          </svg>
          <span className="text-foreground text-sm font-semibold leading-none">{practiceName}</span>
        </div>
      </div>

      <div className="border-border h-6 border-l" />

      {/* ── Patient info ──────────────────────────────────────────────────── */}
      {patientInfo.PatientName ? (
        <div className="flex flex-col leading-tight">
          <span className="text-foreground text-[13px] font-semibold">{patientInfo.PatientName}</span>
          <div className="text-muted-foreground flex gap-2 text-[11px]">
            {patientInfo.PatientID  && <span>ID: {patientInfo.PatientID}</span>}
            {patientInfo.PatientSex && <span>{patientInfo.PatientSex}</span>}
            {patientInfo.PatientDOB && <span>DOB: {patientInfo.PatientDOB}</span>}
          </div>
        </div>
      ) : (
        <div className="text-muted-foreground flex items-center gap-1 text-sm">
          <Icons.Patient className="text-primary h-4 w-4" />
          <span>No patient loaded</span>
        </div>
      )}

      <div className="flex-1" />

      {/* ── Measurements Palette ──────────────────────────────────────────── */}
      <Popover open={measurePaletteOpen} onOpenChange={setMeasurePaletteOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="text-primary hover:bg-muted flex items-center gap-1.5 px-2 py-1 text-sm font-medium"
            aria-label="Dental measurement presets"
          >
            <Icons.ToolLength className="h-4 w-4" />
            <span>Measure</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent side="bottom" align="end" className="w-56 p-0">
          <DentalMeasurementsPalette onClose={() => setMeasurePaletteOpen(false)} />
        </PopoverContent>
      </Popover>

      {/* ── Tooth Selector ────────────────────────────────────────────────── */}
      <ToothSelector />

      <div className="border-border h-6 border-l" />

      {/* ── Auth widget ───────────────────────────────────────────────────── */}
      {!loading && (
        user ? (
          /* Logged-in: username chip + logout in dropdown */
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="hover:bg-muted flex items-center gap-1.5 rounded px-2 py-1 transition-colors"
                aria-label="User menu"
              >
                <span className="bg-primary text-primary-foreground flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold uppercase">
                  {user.username[0]}
                </span>
                <span className="text-foreground text-xs font-medium">{user.username}</span>
                <Icons.ChevronDown className="text-muted-foreground h-3 w-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[160px]">
              <div className="px-3 py-2">
                <p className="text-foreground text-xs font-semibold">{user.username}</p>
                <p className="text-muted-foreground text-[11px]">{user.email}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => logout()}
                className="text-destructive focus:text-destructive flex items-center gap-2"
              >
                <Icons.ByName name="power-off" className="h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          /* Logged-out: "Sign in" popover */
          <Popover open={loginPopoverOpen} onOpenChange={setLoginPopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="border-primary text-primary hover:bg-primary/10 h-7 gap-1.5 text-xs font-semibold"
              >
                <Icons.ByName name="user" className="h-3.5 w-3.5" />
                Sign in
              </Button>
            </PopoverTrigger>
            <PopoverContent side="bottom" align="end" className="w-72 p-4">
              <p className="text-foreground mb-3 text-sm font-semibold">Dental Viewer Account</p>
              <DentalLoginModal onSuccess={() => setLoginPopoverOpen(false)} />
            </PopoverContent>
          </Popover>
        )
      )}

      <div className="border-border h-6 border-l" />

      {/* ── Theme toggle ──────────────────────────────────────────────────── */}
      <button
        type="button"
        onClick={toggleTheme}
        className="text-primary hover:bg-muted flex items-center gap-1.5 rounded px-2 py-1 text-sm font-medium transition-colors"
        aria-label={theme === 'dental-light' ? 'Switch to dark theme' : 'Switch to dental light theme'}
        title={theme === 'dental-light' ? 'Dark theme' : 'Light theme'}
      >
        {theme === 'dental-light' ? <MoonIcon /> : <SunIcon />}
      </button>

      {/* ── Gear menu ─────────────────────────────────────────────────────── */}
      <div className="border-border h-6 border-l" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="text-primary hover:bg-muted">
            <Icons.GearSettings />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {menuOptions.map((option, i) => (
            <DropdownMenuItem key={i} onSelect={option.onClick} className="flex items-center gap-2 py-2">
              <span className="flex h-4 w-4 items-center justify-center">
                <Icons.ByName name={option.icon} />
              </span>
              <span>{option.title}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
