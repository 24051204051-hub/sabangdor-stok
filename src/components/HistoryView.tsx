import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownToLine, History, MoonStar } from 'lucide-react';
import type { StockTransaction, TransactionType } from '../types/stock';

interface HistoryViewProps {
  transactions: StockTransaction[];
}

export function HistoryView({ transactions }: HistoryViewProps) {
  const [filterType, setFilterType] = useState<'ALL' | TransactionType>('ALL');
  const [visibleCount, setVisibleCount] = useState(50);

  const filtered = transactions.filter(
    (tx) => filterType === 'ALL' || tx.type === filterType
  );

  return (
    <section
      aria-labelledby="history-title"
      className="card p-4 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h1 id="history-title" className="text-lg font-bold text-slate-900">
            Riwayat Transaksi Stok
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Setiap pencatatan tersimpan otomatis dengan tanggal, jam, dan nama pencatat.
          </p>
        </div>

        <div role="group" aria-label="Filter riwayat" className="inline-flex p-1 bg-slate-100 rounded-xl self-start">
          {[
            { key: 'ALL' as const, label: 'Semua' },
            { key: 'MASUK' as const, label: 'Stok Masuk' },
            { key: 'SISA' as const, label: 'Sisa Malam' },
          ].map((btn) => (
            <button
              key={btn.key}
              type="button"
              aria-pressed={filterType === btn.key}
              onClick={() => setFilterType(btn.key)}
              className={`relative px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                filterType === btn.key ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {filterType === btn.key && (
                <motion.span
                  layoutId="history-filter-pill"
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-white shadow-sm"
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                />
              )}
              <span className="relative">{btn.label}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center">
          <History className="w-8 h-8 mx-auto text-slate-300" aria-hidden="true" />
          <p className="text-sm text-slate-500">Belum ada pencatatan transaksi stok untuk filter ini.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 mt-2">
          <AnimatePresence initial={false} mode="popLayout">
          {filtered.slice(0, visibleCount).map((tx, idx) => {
            const formattedTime = new Date(tx.createdAt).toLocaleString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Asia/Jakarta',
            });
            const isMasuk = tx.type === 'MASUK';

            return (
              <motion.li
                key={tx.id}
                layout="position"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transition: { delay: Math.min(idx, 12) * 0.025 } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 w-8 h-8 shrink-0 rounded-xl flex items-center justify-center ${
                      isMasuk ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                    }`}
                    aria-hidden="true"
                  >
                    {isMasuk ? <ArrowDownToLine className="w-4 h-4" /> : <MoonStar className="w-4 h-4" />}
                  </span>
                  <div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-sm font-bold text-slate-900">{tx.itemName}</span>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isMasuk ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {isMasuk ? `+ Stok Masuk ${tx.amount}` : `= Sisa Malam ${tx.amount}`} {tx.unit}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Pencatat: <strong className="font-semibold text-slate-700">{tx.recorderName}</strong> ·{' '}
                    {tx.outlet} · <span className="tabular-nums">{formattedTime} WIB</span>
                    {tx.anomalyConfirmed && (
                      <span className="text-red-700 font-medium"> · Dikonfirmasi sisa &gt; stok</span>
                    )}
                  </p>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end gap-4 sm:gap-0.5 text-xs text-slate-600 tabular-nums shrink-0">
                  <span>
                    Keluar: <strong className="font-mono text-slate-900">{tx.stokKeluarSetelah}</strong>
                  </span>
                  <span>
                    Stok Akhir:{' '}
                    <strong className="font-mono text-slate-900">
                      {tx.stokAkhirSetelah} {tx.unit}
                    </strong>
                  </span>
                </div>
              </motion.li>
            );
          })}
          </AnimatePresence>
        </ul>
      )}
      {filtered.length > visibleCount && (
        <div className="pt-3 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 50)}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Tampilkan lebih banyak ({filtered.length - visibleCount} lagi)
          </button>
        </div>
      )}
    </section>
  );
}
