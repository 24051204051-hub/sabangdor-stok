import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownToLine, Check, Loader2, MoonStar } from 'lucide-react';
import { ApiError, stockApi } from '../services/api';
import type { RecordTransactionInput, StockItem, ToastMessage, TransactionType } from '../types/stock';
import { validatePositiveNumber, validateRequiredText } from '../utils/validators';
import { AnomalyConfirmModal } from './AnomalyConfirmModal';

interface StockRecordFormProps {
  items: StockItem[];
  selectedItemId: string;
  onSelectItemId: (id: string) => void;
  onSaved: () => Promise<void>;
  onToast: (message: string, type: ToastMessage['type']) => void;
  focusTrigger: number;
}

const OUTLET_OPTIONS = [
  { value: '', label: 'Umum / Semua Outlet' },
  { value: 'Outlet Utama', label: 'Outlet Utama' },
  { value: 'Outlet Sukodono', label: 'Outlet Sukodono' },
  { value: 'Outlet Cabang 3', label: 'Outlet Cabang 3' },
];

export function StockRecordForm({
  items,
  selectedItemId,
  onSelectItemId,
  onSaved,
  onToast,
  focusTrigger,
}: StockRecordFormProps) {
  const [type, setType] = useState<TransactionType>('MASUK');
  const [amount, setAmount] = useState('');
  const [recorderName, setRecorderName] = useState('');
  const [outlet, setOutlet] = useState('');
  const [errAmount, setErrAmount] = useState('');
  const [errUser, setErrUser] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const [anomalyState, setAnomalyState] = useState<{
    open: boolean;
    payload: RecordTransactionInput | null;
    availableAmount: number;
  }>({
    open: false,
    payload: null,
    availableAmount: 0,
  });

  const amountInputRef = useRef<HTMLInputElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (focusTrigger > 0) {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => amountInputRef.current?.focus(), 200);
    }
  }, [focusTrigger]);

  const activeItem = items.find((i) => i.id === selectedItemId) || items[0];

  async function submitPayload(payload: RecordTransactionInput) {
    setSubmitting(true);
    try {
      await stockApi.recordTransaction(payload);
      onToast('Pencatatan stok berhasil disimpan.', 'success');
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1600);
      setAmount('');
      setErrAmount('');
      setErrUser('');
      await onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const available =
          typeof err.data?.available === 'number'
            ? err.data.available
            : (activeItem?.stokAwal ?? 0) + (activeItem?.masuk ?? 0);
        setAnomalyState({
          open: true,
          payload,
          availableAmount: available,
        });
      } else {
        onToast(
          err instanceof Error ? err.message : 'Gagal menyimpan pencatatan stok.',
          'error'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrAmount('');
    setErrUser('');

    if (!activeItem) {
      onToast('Belum ada item stok tersedia.', 'error');
      return;
    }

    const amountCheck = validatePositiveNumber(amount, {
      allowZero: type === 'SISA',
      label: type === 'MASUK' ? 'Jumlah stok masuk' : 'Jumlah sisa stok',
    });
    const userCheck = validateRequiredText(recorderName, 'Nama pencatat');

    if (!amountCheck.valid) setErrAmount(amountCheck.message || '');
    if (!userCheck.valid) setErrUser(userCheck.message || '');
    if (!amountCheck.valid || !userCheck.valid || amountCheck.value === undefined || !userCheck.value) {
      return;
    }

    await submitPayload({
      itemId: activeItem.id,
      type,
      amount: amountCheck.value,
      recorderName: userCheck.value,
      outlet,
      confirmAnomaly: false,
    });
  }

  return (
    <>
      <section
        ref={sectionRef}
        id="record-form-section"
        aria-labelledby="form-section-title"
        className="card p-4 sm:p-6 scroll-mt-20"
      >
        <div>
          <h2 id="form-section-title" className="text-lg font-bold text-slate-900">
            Catat Stok Masuk atau Sisa Malam
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Owner mencatat Stok Masuk setelah belanja; kru mencatat Sisa Stok setiap malam.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {/* Segmented Mode Control */}
          <div
            role="radiogroup"
            aria-label="Jenis pencatatan"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              role="radio"
              aria-checked={type === 'MASUK'}
              onClick={() => setType('MASUK')}
              className={`relative min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                type === 'MASUK' ? 'text-[#DE3522]' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {type === 'MASUK' && (
                <motion.span
                  layoutId="record-type-pill"
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-white shadow-sm"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <span className="relative inline-flex items-center justify-center gap-1.5">
                <ArrowDownToLine className="w-4 h-4" aria-hidden="true" />
                Stok Masuk (Belanja)
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={type === 'SISA'}
              onClick={() => setType('SISA')}
              className={`relative min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                type === 'SISA' ? 'text-[#DE3522]' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {type === 'SISA' && (
                <motion.span
                  layoutId="record-type-pill"
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-white shadow-sm"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <span className="relative inline-flex items-center justify-center gap-1.5">
                <MoonStar className="w-4 h-4" aria-hidden="true" />
                Sisa Stok Malam
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="record-item" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Pilih Item Stok <span className="text-[#DE3522]">*</span>
              </label>
              <select
                id="record-item"
                value={activeItem?.id || ''}
                onChange={(e) => onSelectItemId(e.target.value)}
                className="field w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
              >
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.unit})
                  </option>
                ))}
              </select>
              {activeItem && (
                <motion.p
                  key={activeItem.id + activeItem.updatedAt}
                  initial={{ opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 text-xs text-slate-600 tabular-nums"
                >
                  Satuan: <strong className="text-slate-900">{activeItem.unit}</strong> · Awal:{' '}
                  <strong className="font-mono text-slate-900">{activeItem.stokAwal}</strong> · Masuk:{' '}
                  <strong className="font-mono text-slate-900">{activeItem.masuk}</strong> · Akhir:{' '}
                  <strong className="font-mono text-slate-900">{activeItem.stokAkhir}</strong>
                </motion.p>
              )}
            </div>

            <div>
              <label htmlFor="record-amount" className="block text-sm font-semibold text-slate-800 mb-1.5">
                {type === 'MASUK' ? 'Jumlah Stok Masuk' : 'Jumlah Sisa Stok Malam'}{' '}
                <span className="text-[#DE3522]">*</span>
              </label>
              <input
                ref={amountInputRef}
                id="record-amount"
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (errAmount) setErrAmount('');
                }}
                placeholder={activeItem ? `Contoh: 10 atau 0.5 (${activeItem.unit})` : 'Contoh: 10 atau 0.5'}
                className="field w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
              />
              <AnimatePresence>
                {errAmount && (
                  <motion.p
                    role="alert"
                    initial={{ opacity: 0, height: 0, x: 0 }}
                    animate={{ opacity: 1, height: 'auto', x: [0, -4, 4, -2, 0] }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3 }}
                    className="mt-1.5 text-xs font-semibold text-red-700 overflow-hidden"
                  >
                    {errAmount}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <div>
              <label htmlFor="record-user" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Nama Pencatat <span className="text-[#DE3522]">*</span>
              </label>
              <input
                id="record-user"
                type="text"
                value={recorderName}
                onChange={(e) => {
                  setRecorderName(e.target.value);
                  if (errUser) setErrUser('');
                }}
                placeholder="Contoh: Michelle atau Rina"
                className="field w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
              />
              <AnimatePresence>
                {errUser && (
                  <motion.p
                    role="alert"
                    initial={{ opacity: 0, height: 0, x: 0 }}
                    animate={{ opacity: 1, height: 'auto', x: [0, -4, 4, -2, 0] }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3 }}
                    className="mt-1.5 text-xs font-semibold text-red-700 overflow-hidden"
                  >
                    {errUser}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <div>
              <label htmlFor="record-outlet" className="block text-sm font-semibold text-slate-800 mb-1.5">
                Outlet (Opsional)
              </label>
              <select
                id="record-outlet"
                value={outlet}
                onChange={(e) => setOutlet(e.target.value)}
                className="field w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
              >
                {OUTLET_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`btn-primary w-full min-h-[48px] px-5 py-3 rounded-xl text-white font-semibold text-sm disabled:opacity-70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DE3522] focus-visible:ring-offset-2 ${
              justSaved ? '!bg-none !bg-emerald-600 !shadow-emerald-600/40' : ''
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={submitting ? 'saving' : justSaved ? 'saved' : 'idle'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="inline-flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Sedang menyimpan...
                  </>
                ) : justSaved ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Tersimpan!
                  </>
                ) : (
                  'Simpan Pencatatan Stok'
                )}
              </motion.span>
            </AnimatePresence>
          </button>
        </form>
      </section>

      <AnomalyConfirmModal
        open={anomalyState.open}
        inputAmount={anomalyState.payload?.amount ?? 0}
        availableAmount={anomalyState.availableAmount}
        unit={activeItem?.unit || ''}
        itemName={activeItem?.name || ''}
        onCancel={() => setAnomalyState({ open: false, payload: null, availableAmount: 0 })}
        onConfirm={async () => {
          if (!anomalyState.payload) return;
          const confirmedPayload: RecordTransactionInput = {
            ...anomalyState.payload,
            confirmAnomaly: true,
          };
          setAnomalyState({ open: false, payload: null, availableAmount: 0 });
          await submitPayload(confirmedPayload);
        }}
      />
    </>
  );
}
