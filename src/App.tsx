import React from 'react';
import { MotionConfig } from 'motion/react';
import { Download, FileDown, KeyRound, Lock, Pencil, Printer, RotateCcw } from 'lucide-react';
import { AccessCodeModal } from './components/AccessCodeModal';
import { BoardingPassDocument } from './components/BoardingPassDocument';
import { PassEditorDrawer } from './components/PassEditorDrawer';
import { PassInfoBanner } from './components/PassInfoBanner';
import {
  BoardingPassData,
  DEFAULT_BOARDING_PASS,
  DEFAULT_LOGO_POSITION,
  DEFAULT_LOGO_WIDTH,
  LOGO_STORAGE_KEY,
  LogoPosition,
  STORAGE_KEY,
  StoredLogoState,
  clampLogoWidth,
  isModifiedFromDefault,
  loadStoredBoardingPass,
  loadStoredLogoState,
  saveStoredBoardingPass,
  saveStoredLogoState,
  validateBoardingPass,
} from './utils/boardingPass';
import { prepareBoardingPassPdf, prepareBoardingPassPng } from './utils/exportPass';

const LEGACY_SESSION_TOKEN_KEY = 'ticketpress_unlock_token_v1';

type PendingAction = 'edit' | 'pdf' | 'png' | 'print' | 'logo' | null;

export default function App() {
  const [passData, setPassData] = React.useState<BoardingPassData>(() => {
    try {
      return loadStoredBoardingPass(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return DEFAULT_BOARDING_PASS;
    }
  });
  const [logoState, setLogoState] = React.useState<StoredLogoState>(() => {
    try {
      return loadStoredLogoState(window.localStorage.getItem(LOGO_STORAGE_KEY));
    } catch {
      return {
        customLogoUrl: null,
        logoPosition: DEFAULT_LOGO_POSITION,
        logoWidth: DEFAULT_LOGO_WIDTH,
      };
    }
  });

  // Unlock token stays strictly in React memory (never persisted in web storage)
  const [unlockToken, setUnlockToken] = React.useState<string | null>(null);
  const [isUnlocked, setIsUnlocked] = React.useState<boolean>(false);
  const [isCodeModalOpen, setIsCodeModalOpen] = React.useState(false);
  const [pendingAction, setPendingAction] = React.useState<PendingAction>(null);
  const [unlockPulseKey, setUnlockPulseKey] = React.useState(0);

  const [isEditorOpen, setIsEditorOpen] = React.useState(false);
  const [exportStatus, setExportStatus] = React.useState<string | null>(null);
  const [lockNotice, setLockNotice] = React.useState<string | null>(null);
  const [storageWarning, setStorageWarning] = React.useState<string | null>(null);
  const printConsumingRef = React.useRef(false);

  const errors = React.useMemo(() => validateBoardingPass(passData), [passData]);
  const isLogoModified =
    logoState.customLogoUrl !== null ||
    logoState.logoPosition.x !== DEFAULT_LOGO_POSITION.x ||
    logoState.logoPosition.y !== DEFAULT_LOGO_POSITION.y ||
    logoState.logoWidth !== DEFAULT_LOGO_WIDTH;
  const isModified = React.useMemo(
    () => isModifiedFromDefault(passData) || isLogoModified,
    [passData, isLogoModified]
  );

  // Remove any legacy token from sessionStorage on mount
  React.useEffect(() => {
    try {
      window.sessionStorage.removeItem(LEGACY_SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Sync print-lock attribute on body so Cmd/Ctrl+P is also gated
  React.useEffect(() => {
    document.body.setAttribute('data-unlocked', isUnlocked ? 'true' : 'false');
    return () => {
      document.body.removeAttribute('data-unlocked');
    };
  }, [isUnlocked]);

  // Persist user inputs immediately whenever passData or logoState changes
  const updatePassData = React.useCallback(
    (updater: BoardingPassData | ((prev: BoardingPassData) => BoardingPassData)) => {
      setPassData((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const saved = saveStoredBoardingPass(next);
        setStorageWarning(
          saved
            ? null
            : 'Browser storage is full—some edits may not persist after refreshing.'
        );
        return next;
      });
    },
    []
  );

  const updateLogoState = React.useCallback(
    (updater: StoredLogoState | ((prev: StoredLogoState) => StoredLogoState)) => {
      setLogoState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const saved = saveStoredLogoState(next);
        setStorageWarning(
          saved
            ? null
            : 'Logo image is too large for browser storage—try a smaller image so it stays saved after refresh.'
        );
        return next;
      });
    },
    []
  );

  const lockUiAfterConsumption = React.useCallback((notice: string) => {
    setUnlockToken(null);
    setIsUnlocked(false);
    setIsEditorOpen(false);
    setLockNotice(notice);
  }, []);

  const consumeActiveCode = React.useCallback(
    async (action: 'pdf' | 'png' | 'print', tokenOverride?: string | null): Promise<boolean> => {
      const token = tokenOverride ?? unlockToken;
      if (!token) return false;
      try {
        const res = await fetch('/api/codes/consume', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ action }),
          keepalive: true,
        });
        if (!res.ok) {
          setUnlockToken(null);
          setIsUnlocked(false);
          setIsEditorOpen(false);
          return false;
        }
        return true;
      } catch {
        return false;
      }
    },
    [unlockToken]
  );

  // Also consume & re-lock if the user triggers browser print via Cmd/Ctrl+P while unlocked
  React.useEffect(() => {
    const handleBeforePrint = () => {
      if (!isUnlocked || !unlockToken || printConsumingRef.current) return;
      printConsumingRef.current = true;
      void fetch('/api/codes/consume', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${unlockToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'print' }),
        keepalive: true,
      });
    };

    const handleAfterPrint = () => {
      if (!printConsumingRef.current) return;
      printConsumingRef.current = false;
      lockUiAfterConsumption(
        'Ticket printed — this access code is now used and cannot be used again. Your pass is locked with your saved details.'
      );
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [isUnlocked, unlockToken, lockUiAfterConsumption]);

  const requestUnlock = (action: PendingAction) => {
    setPendingAction(action);
    setIsCodeModalOpen(true);
  };

  const runProtectedAction = async (
    action: PendingAction,
    tokenOverride?: string | null
  ) => {
    if (action === 'edit') {
      setIsEditorOpen(true);
    } else if (action === 'pdf') {
      setExportStatus('Preparing PDF...');
      try {
        const prepared = await prepareBoardingPassPdf(
          passData,
          logoState.customLogoUrl,
          logoState.logoPosition,
          logoState.logoWidth
        );
        const consumed = await consumeActiveCode('pdf', tokenOverride);
        if (!consumed) {
          setExportStatus('Unlock expired');
          requestUnlock('pdf');
          return;
        }
        prepared.save();
        setExportStatus('PDF downloaded');
        lockUiAfterConsumption(
          'PDF downloaded — this access code is now used and cannot be used again. Your pass is locked with your saved details.'
        );
      } catch {
        setExportStatus('PDF export failed');
      }
    } else if (action === 'png') {
      setExportStatus('Preparing PNG...');
      try {
        const prepared = await prepareBoardingPassPng(
          passData,
          logoState.customLogoUrl,
          logoState.logoPosition,
          logoState.logoWidth
        );
        const consumed = await consumeActiveCode('png', tokenOverride);
        if (!consumed) {
          setExportStatus('Unlock expired');
          requestUnlock('png');
          return;
        }
        prepared.save();
        setExportStatus('PNG downloaded');
        lockUiAfterConsumption(
          'PNG image saved — this access code is now used and cannot be used again. Your pass is locked with your saved details.'
        );
      } catch {
        setExportStatus('PNG export failed');
      }
    } else if (action === 'print') {
      const consumed = await consumeActiveCode('print', tokenOverride);
      if (!consumed) {
        requestUnlock('print');
        return;
      }
      printConsumingRef.current = true;
      window.print();
      if (printConsumingRef.current) {
        printConsumingRef.current = false;
        lockUiAfterConsumption(
          'Ticket printed — this access code is now used and cannot be used again. Your pass is locked with your saved details.'
        );
      }
    }
  };

  const handleUnlockSuccess = (token: string) => {
    setUnlockToken(token);
    setIsUnlocked(true);
    setIsCodeModalOpen(false);
    setLockNotice(null);
    setUnlockPulseKey((k) => k + 1);
    const action = pendingAction;
    setPendingAction(null);
    if (action) {
      void runProtectedAction(action, token);
    }
  };

  const handleLockSession = async () => {
    const tokenToRevoke = unlockToken;
    setIsUnlocked(false);
    setIsEditorOpen(false);
    setUnlockToken(null);
    setLockNotice(
      'Pass locked without printing or saving. Your edited details stay saved, and your code still works until you print or save a PNG/PDF.'
    );
    if (tokenToRevoke) {
      try {
        await fetch('/api/codes/lock', {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenToRevoke}` },
        });
      } catch {
        // ignore network errors on lock
      }
    }
  };

  const handleFieldChange = <K extends keyof BoardingPassData>(
    field: K,
    value: BoardingPassData[K]
  ) => {
    if (!isUnlocked) {
      requestUnlock('edit');
      return;
    }
    updatePassData((prev) => ({ ...prev, [field]: value }));
  };

  const handleUploadLogo = (dataUrl: string | null) => {
    if (!isUnlocked) {
      requestUnlock('logo');
      return;
    }
    updateLogoState((prev) => ({
      ...prev,
      customLogoUrl: dataUrl,
    }));
  };

  const handleDropLogoFile = (dataUrl: string, dropPos?: LogoPosition) => {
    if (!isUnlocked) {
      requestUnlock('logo');
      return;
    }
    updateLogoState((prev) => ({
      ...prev,
      customLogoUrl: dataUrl,
      logoPosition: dropPos ?? prev.logoPosition,
    }));
  };

  const handleLogoPositionChange = (pos: LogoPosition) => {
    if (!isUnlocked) {
      requestUnlock('logo');
      return;
    }
    updateLogoState((prev) => ({
      ...prev,
      logoPosition: pos,
    }));
  };

  const handleLogoWidthChange = (width: number) => {
    if (!isUnlocked) {
      requestUnlock('logo');
      return;
    }
    updateLogoState((prev) => ({
      ...prev,
      logoWidth: clampLogoWidth(width),
    }));
  };

  const handleResetLogoPosition = () => {
    if (!isUnlocked) {
      requestUnlock('logo');
      return;
    }
    updateLogoState((prev) => ({
      ...prev,
      logoPosition: DEFAULT_LOGO_POSITION,
    }));
  };

  const handleReset = () => {
    if (!isUnlocked) {
      requestUnlock('edit');
      return;
    }
    updatePassData(DEFAULT_BOARDING_PASS);
    updateLogoState({
      customLogoUrl: null,
      logoPosition: DEFAULT_LOGO_POSITION,
      logoWidth: DEFAULT_LOGO_WIDTH,
    });
    setExportStatus(null);
  };

  const handleEditClick = () => {
    if (!isUnlocked) {
      requestUnlock('edit');
      return;
    }
    setIsEditorOpen((prev) => !prev);
  };

  const handleDownloadPdf = () => {
    if (!isUnlocked) {
      requestUnlock('pdf');
      return;
    }
    void runProtectedAction('pdf');
  };

  const handleDownloadPng = () => {
    if (!isUnlocked) {
      requestUnlock('png');
      return;
    }
    void runProtectedAction('png');
  };

  const handlePrint = () => {
    if (!isUnlocked) {
      requestUnlock('print');
      return;
    }
    void runProtectedAction('print');
  };

  const pendingActionLabel =
    pendingAction === 'edit'
      ? 'edit ticket details'
      : pendingAction === 'pdf'
        ? 'download the PDF'
        : pendingAction === 'png'
          ? 'export the PNG image'
          : pendingAction === 'print'
            ? 'print this ticket'
            : pendingAction === 'logo'
              ? 'customize or move the logo'
              : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#ECEFF3] text-slate-900 flex flex-col overflow-x-hidden print:bg-white">
        {/* Print-blocked fallback message if user triggers Cmd/Ctrl+P while locked */}
        <div id="print-locked-notice" className="hidden">
          Access code required to print this ticket.
        </div>

        {/* Clean Top Bar (3-zone contract) */}
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 print:hidden">
          <div className="max-w-[1260px] mx-auto flex items-center justify-between gap-8">
            <a
              href="/"
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
            >
              TicketPress Studio
            </a>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={handleEditClick}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                {isEditorOpen ? 'Hide Editor' : 'Edit Details'}
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Export PNG
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Print
              </button>
              {isUnlocked && isModified && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 text-amber-700"
                >
                  Reset
                </button>
              )}
              {isUnlocked && (
                <button
                  type="button"
                  onClick={handleLockSession}
                  className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 text-slate-500"
                >
                  Lock
                </button>
              )}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {isUnlocked ? (
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-4 h-4" />
                  Download PDF
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => requestUnlock(null)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <KeyRound className="w-4 h-4" />
                  Enter Access Code
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Action Bar (only shown on smaller viewports where header nav is hidden) */}
        <div className="md:hidden max-w-[1260px] w-full mx-auto px-4 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-800">{passData.flightNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{passData.bookingReference}</span>
            <span aria-hidden="true">·</span>
            <span>{isUnlocked ? 'Unlocked' : 'Code required'}</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleEditClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {isUnlocked ? <Pencil className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {isEditorOpen ? 'Close Editor' : 'Edit Pass'}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>

            {isUnlocked && isModified && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Important Ticket, Code Usage, and Auto-Save Guide */}
        <PassInfoBanner
          isUnlocked={isUnlocked}
          lockNotice={lockNotice}
          storageWarning={storageWarning}
          onDismissNotice={() => setLockNotice(null)}
          onOpenUnlock={() => requestUnlock(null)}
        />

        {/* Main Content Area: Exact Boarding Pass Sheet + Optional Side Editor */}
        <main className="flex-1 max-w-[1260px] w-full mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row items-start justify-center gap-6 print:p-0 print:max-w-none">
          {exportStatus && (
            <div className="sr-only" aria-live="polite">
              {exportStatus}
            </div>
          )}
          <div className="w-full overflow-x-auto flex md:justify-center pb-2 print:overflow-visible print:pb-0">
            <BoardingPassDocument
              data={passData}
              customLogoUrl={logoState.customLogoUrl}
              logoPosition={logoState.logoPosition}
              logoWidth={logoState.logoWidth}
              isUnlocked={isUnlocked}
              unlockPulseKey={unlockPulseKey}
              onLogoPositionChange={handleLogoPositionChange}
              onDropLogoFile={handleDropLogoFile}
              onRequestUnlock={() => requestUnlock('logo')}
            />
          </div>

          {isUnlocked && (
            <PassEditorDrawer
              isOpen={isEditorOpen}
              data={passData}
              errors={errors}
              customLogoUrl={logoState.customLogoUrl}
              logoPosition={logoState.logoPosition}
              logoWidth={logoState.logoWidth}
              isModified={isModified}
              onChange={handleFieldChange}
              onUploadLogo={handleUploadLogo}
              onLogoWidthChange={handleLogoWidthChange}
              onResetLogoPosition={handleResetLogoPosition}
              onReset={handleReset}
              onClose={() => setIsEditorOpen(false)}
            />
          )}
        </main>

        <AccessCodeModal
          isOpen={isCodeModalOpen}
          actionLabel={pendingActionLabel}
          onUnlockSuccess={handleUnlockSuccess}
          onClose={() => {
            setIsCodeModalOpen(false);
            setPendingAction(null);
          }}
        />
      </div>
    </MotionConfig>
  );
}
