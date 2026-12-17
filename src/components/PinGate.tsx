import { useEffect, useState, type FormEvent } from 'react';
import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import { ApiError, stockApi } from '../services/api';
import { validateRequiredText } from '../utils/validators';
import { SabangdorLogo } from './SabangdorLogo';

interface PinGateProps {
  onAuthenticated: (sessionToken: string) => void;
}

export function PinGate({ onAuthenticated }: PinGateProps) {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const shake = useAnimationControls();

  useEffect(() => {
    if (error) void shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.4 } });
  }, [error, shake]);

  useEffect(() => {
    let active = true;
    async function loadStatus() {
      try {
        const status = await stockApi.getAuthStatus();
        if (active) {
          setNeedsSetup(!status.pinConfigured);
        }
      } catch {
        // Default to standard PIN verification if status check fails transiently
      } finally {
        if (active) setCheckingStatus(false);
      }
    }
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    const check = validateRequiredText(pin, 'PIN');
    if (!check.valid || !check.value) {
      setError(check.message || 'PIN wajib diisi.');
      return;
    }

    if (needsSetup) {
      if (!/^\d{4,8}$/.test(check.value)) {
        setError('PIN harus terdiri dari 4 hingga 8 digit angka.');
        return;
      }
      if (check.value !== confirmPin.trim()) {
        setError('Konfirmasi PIN tidak sama. Silakan periksa kembali.');
        return;
      }
    }

    setLoading(true);
    try {
      const res = needsSetup
        ? await stockApi.setupPin(check.value)
        : await stockApi.verifyPin(check.value);

      if (res.valid && res.sessionToken) {
        onAuthenticated(res.sessionToken);
      } else {
        setError(res.message || 'PIN salah. Silakan periksa kembali.');
      }
    } catch (err) {
      // PIN ternyata sudah dibuat dari perangkat lain → pindah ke mode masuk
      if (err instanceof ApiError && err.status === 409 && needsSetup) {
        setNeedsSetup(false);
        setConfirmPin('');
      }
      // Server belum punya PIN → pindah ke mode buat PIN
      if (err instanceof ApiError && err.data?.needsSetup === true) {
        setNeedsSetup(true);
      }
      setError(err instanceof Error ? err.message : 'Gagal memproses PIN.');
      setPin('');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden flex items-center justify-center p-4 sm:p-6">
      {/* Latar animasi lembut */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-80 w-80 rounded-full bg-[#DE3522]/15 blur-3xl"
        animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-amber-400/15 blur-3xl"
        animate={{ x: [0, -30, 0], y: [0, -40, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-md bg-white/90 backdrop-blur-xl border border-white/70 rounded-3xl p-6 sm:p-8 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.35)]"
      >
        <motion.div animate={shake} className="flex flex-col items-center text-center">
          <motion.div
            initial={{ scale: 0.5, rotate: -25, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}
            className="animate-float"
          >
            <SabangdorLogo className="w-24 h-24 drop-shadow-lg" />
          </motion.div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">
            Sabangdor Stok
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-xs">
            {checkingStatus
              ? 'Memeriksa konfigurasi akses...'
              : needsSetup
                ? 'Atur PIN bersama (4–8 digit angka) untuk pertama kali agar 3 outlet dapat masuk ke sistem yang sama.'
                : 'Masukkan PIN bersama untuk mencatat dan memantau stok operasional 3 outlet.'}
          </p>
        </motion.div>

        {checkingStatus ? (
          <div className="mt-6 space-y-3">
            <div className="h-12 rounded-xl skeleton" />
            <div className="h-12 rounded-xl skeleton" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="pin-input" className="block text-sm font-semibold text-slate-800 mb-1.5">
                {needsSetup ? 'Buat PIN Bersama Baru' : 'PIN Bersama'}
              </label>
              <input
                id="pin-input"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ''));
                  if (error) setError('');
                }}
                placeholder={needsSetup ? 'Masukkan 4–8 digit angka...' : 'Masukkan PIN...'}
                className="field w-full min-h-[48px] px-4 py-2.5 text-center text-xl font-mono font-semibold tracking-[0.35em] bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:tracking-normal placeholder:text-sm placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/25 focus:border-[#DE3522]"
              />
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="pin-confirm-input"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Ulangi PIN Bersama
                </label>
                <input
                  id="pin-confirm-input"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={8}
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(e.target.value.replace(/\D/g, ''));
                    if (error) setError('');
                  }}
                  placeholder="Ketik ulang PIN..."
                  className="field w-full min-h-[48px] px-4 py-2.5 text-center text-xl font-mono font-semibold tracking-[0.35em] bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:tracking-normal placeholder:text-sm placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/25 focus:border-[#DE3522]"
                />
              </div>
            )}

            <AnimatePresence>
              {error && (
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="text-xs font-semibold text-red-700 text-center overflow-hidden"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <motion.button
              whileTap={{ scale: 0.985 }}
              type="submit"
              disabled={loading}
              className="btn-primary w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white font-semibold text-sm disabled:opacity-70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DE3522] focus-visible:ring-offset-2"
            >
              {needsSetup ? (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              ) : (
                <LockKeyhole className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {loading
                  ? 'Memproses...'
                  : needsSetup
                    ? 'Simpan PIN & Buka Sistem'
                    : 'Buka Sistem Stok'}
              </span>
            </motion.button>
          </form>
        )}

        <p className="mt-5 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          {needsSetup
            ? 'PIN disimpan terenkripsi di server. Anda juga dapat mengatur SHARED_PIN di menu Secrets.'
            : 'Akses terverifikasi aman di server · 3 Outlet Sabangdor'}
        </p>
      </motion.div>
    </div>
  );
}
