import { AlertCircle } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

interface AnomalyConfirmModalProps {
  open: boolean;
  inputAmount: number;
  availableAmount: number;
  unit: string;
  itemName: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function AnomalyConfirmModal({
  open,
  inputAmount,
  availableAmount,
  unit,
  itemName,
  onCancel,
  onConfirm,
}: AnomalyConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  // Dirender lewat portal ke <body> agar posisi fixed tidak terpengaruh animasi halaman.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="anomaly-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <motion.div
                initial={{ scale: 0.6, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.05 }}
                className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0"
              >
                <AlertCircle className="w-5 h-5 text-[#DE3522]" aria-hidden="true" />
              </motion.div>
              <div>
                <h3 id="anomaly-modal-title" className="text-base font-bold text-slate-900">
                  Konfirmasi Sisa Stok Lebih Besar
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Sisa stok <strong className="text-slate-900">{itemName}</strong> yang diinput (
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {inputAmount} {unit}
                  </span>
                  ) melebihi stok tersedia (
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {availableAmount} {unit}
                  </span>
                  ).
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Jika dilanjutkan, stok keluar akan dicatat <strong className="text-slate-700">0</strong> (tidak minus), stok akhir diperbarui menjadi{' '}
                  <strong className="text-slate-700">
                    {inputAmount} {unit}
                  </strong>
                  , dan stok awal hari ini dikoreksi agar perhitungan tetap seimbang.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="btn-primary min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer"
              >
                Ya, Simpan Sesuai Sisa
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
