import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { getPassSealStore } from '../utils/passSeal';

interface AccessCodeModalProps {
  isOpen: boolean;
  actionLabel: string | null;
  onUnlockSuccess: (token: string) => void;
  onClose: () => void;
}

const BURST_RAYS = Array.from({ length: 12 }, (_, idx) => {
  const angle = (idx * 360) / 12;
  const rad = (angle * Math.PI) / 180;
  return {
    id: idx,
    angle,
    dx: Math.cos(rad) * 68,
    dy: Math.sin(rad) * 68,
    color: idx % 3 === 0 ? '#10B981' : idx % 3 === 1 ? '#0EA5E9' : '#F59E0B',
  };
});

export function AccessCodeModal({
  isOpen,
  actionLabel,
  onUnlockSuccess,
  onClose,
}: AccessCodeModalProps) {
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [phase, setPhase] = React.useState<'input' | 'unlocked'>('input');
  const [shakeCount, setShakeCount] = React.useState(0);
  const timerRef = React.useRef<number | null>(null);
  const pendingTokenRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setCode('');
      setError(null);
      setIsSubmitting(false);
      setPhase('input');
      pendingTokenRef.current = null;
    }
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOpen]);

  const finishUnlock = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingTokenRef.current) {
      const token = pendingTokenRef.current;
      pendingTokenRef.current = null;
      onUnlockSuccess(token);
    }
  }, [onUnlockSuccess]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || isSubmitting) {
      setError('Please enter your access code.');
      setShakeCount((c) => c + 1);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const result = getPassSealStore().redeem(code);

      if (result.status === 'invalid') {
        setError('Invalid access code. Please check your code and try again.');
        setShakeCount((c) => c + 1);
        setIsSubmitting(false);
        return;
      }

      if (result.status === 'already_used') {
        setError('This code has already been used for a printed or exported pass and cannot be used again.');
        setShakeCount((c) => c + 1);
        setIsSubmitting(false);
        return;
      }

      pendingTokenRef.current = result.token;
      setIsSubmitting(false);
      setPhase('unlocked');
      timerRef.current = window.setTimeout(() => {
        finishUnlock();
      }, 1350);
    } catch {
      setError('Unable to verify code right now. Please try again.');
      setShakeCount((c) => c + 1);
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4 print:hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && phase === 'input') {
          onClose();
        }
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="access-code-title"
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-[440px] bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
      >
        <AnimatePresence mode="wait">
          {phase === 'input' ? (
            <motion.div
              key="input-step"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 id="access-code-title" className="text-base font-bold text-slate-900">
                      Access Code Required
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {actionLabel
                        ? `Enter a single-use code to ${actionLabel}`
                        : 'Enter a single-use code to unlock editing and printing'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close access code dialog"
                  className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <motion.div
                  key={shakeCount}
                  animate={shakeCount > 0 ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
                  transition={{ duration: 0.32 }}
                >
                  <label
                    htmlFor="access-code-input"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Single-Use Code
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="access-code-input"
                      type="text"
                      autoFocus
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="TP-XXXX-XXXX"
                      value={code}
                      onChange={(e) => {
                        setCode(e.target.value.toUpperCase());
                        if (error) setError(null);
                      }}
                      className="w-full pl-9 pr-3 py-2.5 text-sm font-mono tracking-wider uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    1 code = 1 printed or saved pass (PNG/PDF). If you never print or save, this code still works.
                  </p>
                </motion.div>

                {error && (
                  <div
                    role="alert"
                    className="px-3 py-2.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg"
                  >
                    {error}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors"
                  >
                    {isSubmitting ? 'Verifying...' : 'Unlock Ticket'}
                  </button>
                </div>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="unlocked-step"
              data-testid="unlock-celebration"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-6 py-9 flex flex-col items-center text-center overflow-hidden"
            >
              {/* Animated Seal + Burst Rays */}
              <div className="relative w-28 h-28 flex items-center justify-center">
                {/* Expanding sonar ring */}
                <motion.div
                  initial={{ scale: 0.4, opacity: 0.85 }}
                  animate={{ scale: 2.1, opacity: 0 }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-4 rounded-full border-2 border-emerald-500 pointer-events-none"
                />
                <motion.div
                  initial={{ scale: 0.4, opacity: 0.7 }}
                  animate={{ scale: 1.75, opacity: 0 }}
                  transition={{ duration: 0.7, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-4 rounded-full border-2 border-sky-500 pointer-events-none"
                />

                {/* Radial burst particles */}
                {BURST_RAYS.map((ray) => (
                  <motion.span
                    key={ray.id}
                    initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                    animate={{
                      x: ray.dx,
                      y: ray.dy,
                      scale: [0.4, 1.15, 0],
                      opacity: [1, 1, 0],
                    }}
                    transition={{
                      duration: 0.78,
                      delay: 0.06,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ backgroundColor: ray.color }}
                    className="absolute w-2 h-2 rounded-full pointer-events-none"
                  />
                ))}

                {/* Spring badge */}
                <motion.div
                  initial={{ scale: 0.25, rotate: -18 }}
                  animate={{ scale: [0.25, 1.12, 1], rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                  className="relative w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg"
                >
                  <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true">
                    <motion.path
                      d="M8 16.5 L13.5 22 L24 10.5"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.42, delay: 0.15, ease: 'easeOut' }}
                    />
                  </svg>
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.22 }}
                className="mt-2 space-y-1.5"
              >
                <div className="inline-flex items-center gap-1.5 text-emerald-700 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Code Verified</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">Ticket Unlocked</h2>
                <p className="text-xs text-slate-600 max-w-[320px]">
                  Edit your ticket freely—your inputs auto-save across refreshes. Your code is only used up once you print or save a PNG/PDF, then the ticket locks again.
                </p>
              </motion.div>

              <motion.button
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.35 }}
                onClick={finishUnlock}
                className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors"
              >
                Continue
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
