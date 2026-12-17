import { AlertTriangle, CheckCircle2, ClipboardCheck, Package, Search, ShoppingCart } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedNumber } from './ui/AnimatedNumber';
import type { StockFilter, StockItem } from '../types/stock';

interface StockSummaryProps {
  items: StockItem[];
  transactionCount: number;
  filter: StockFilter;
  query: string;
  onFilterChange: (filter: StockFilter) => void;
  onQueryChange: (query: string) => void;
  onQuickSelectItem: (itemId: string) => void;
}

const FILTER_OPTIONS: { key: StockFilter; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'LOW', label: 'Perlu Belanja' },
  { key: 'Bahan Baku', label: 'Bahan Baku' },
  { key: 'Packaging', label: 'Packaging' },
  { key: 'Operasional', label: 'Operasional' },
];

/** Format tanggal buku stok (YYYY-MM-DD) atau ISO menjadi "17 Des". */
function formatShortDate(value: string): string {
  if (!value) return '-';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00+07:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  });
}

const kpiContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
const kpiItem = {
  hidden: { opacity: 0, y: 12, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] as const } },
};

export function StockSummary({
  items,
  transactionCount,
  filter,
  query,
  onFilterChange,
  onQueryChange,
  onQuickSelectItem,
}: StockSummaryProps) {
  const lowCount = items.filter((i) => i.stokAkhir < i.minStock).length;
  const safeCount = items.length - lowCount;

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    const isLow = item.stokAkhir < item.minStock;
    const matchFilter =
      filter === 'ALL' || (filter === 'LOW' && isLow) || item.category === filter;
    const matchQuery =
      !normalizedQuery ||
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery);
    return matchFilter && matchQuery;
  });

  return (
    <div className="space-y-5">
      {/* 4-Column Full-Width KPI Strip */}
      <motion.div
        variants={kpiContainer}
        initial="hidden"
        animate="show"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <motion.div variants={kpiItem} className="card card-hover p-4">
          <div className="flex items-center justify-between">
            <span className="block text-xs font-medium text-slate-500">Total Item Terdaftar</span>
            <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
              <Package className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <strong className="mt-1 block text-2xl font-extrabold text-slate-900 tabular-nums">
            <AnimatedNumber value={items.length} />
          </strong>
        </motion.div>

        <motion.div
          variants={kpiItem}
          className={`card card-hover p-4 ${
            lowCount > 0 ? '!bg-gradient-to-br from-red-50 to-white !border-red-200' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="block text-xs font-medium text-red-800">Perlu Belanja</span>
            <span className="relative w-8 h-8 rounded-xl bg-red-100 text-red-700 flex items-center justify-center">
              {lowCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 animate-soft-ping" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
                </span>
              )}
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <strong className="mt-1 block text-2xl font-extrabold text-red-700 tabular-nums">
            <AnimatedNumber value={lowCount} />
          </strong>
        </motion.div>

        <motion.div
          variants={kpiItem}
          className="card card-hover p-4 !bg-gradient-to-br from-emerald-50 to-white !border-emerald-200"
        >
          <div className="flex items-center justify-between">
            <span className="block text-xs font-medium text-emerald-800">Stok Aman</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <strong className="mt-1 block text-2xl font-extrabold text-emerald-700 tabular-nums">
            <AnimatedNumber value={safeCount} />
          </strong>
        </motion.div>

        <motion.div variants={kpiItem} className="card card-hover p-4">
          <div className="flex items-center justify-between">
            <span className="block text-xs font-medium text-slate-500">Total Riwayat Catat</span>
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <strong className="mt-1 block text-2xl font-extrabold text-slate-900 tabular-nums">
            <AnimatedNumber value={transactionCount} />
          </strong>
        </motion.div>
      </motion.div>

      {/* Ringkasan Sisa Stok */}
      <section aria-labelledby="stock-summary-title" className="card p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 id="stock-summary-title" className="text-lg font-bold text-slate-900">
              Ringkasan Sisa Stok
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Item di bawah batas minimum otomatis ditandai Perlu Belanja.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Cari nama bahan atau kemasan..."
              aria-label="Cari item stok"
              className="field w-full min-h-[44px] pl-10 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DE3522]/20 focus:border-[#DE3522]"
            />
          </div>
        </div>

        {/* Interactive Filter Segmented Control */}
        <div className="mt-4 overflow-x-auto pb-1 no-scrollbar">
          <div
            role="group"
            aria-label="Filter kategori stok"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            {FILTER_OPTIONS.map((opt) => {
              const isActive = filter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onFilterChange(opt.key)}
                  className={`relative px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? opt.key === 'LOW'
                        ? 'text-white'
                        : 'text-slate-900'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="stock-filter-pill"
                      aria-hidden="true"
                      className={`absolute inset-0 rounded-lg shadow-sm ${
                        opt.key === 'LOW' ? 'bg-[#DE3522]' : 'bg-white'
                      }`}
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                    />
                  )}
                  <span className="relative">{opt.label}</span>
                  {opt.key === 'LOW' && lowCount > 0 && (
                    <span
                      className={`relative ml-1.5 inline-flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                        isActive ? 'bg-white/25 text-white' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {lowCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="py-10 text-center"
          >
            <Search className="w-8 h-8 mx-auto text-slate-300" aria-hidden="true" />
            <p className="text-sm text-slate-500">Tidak ada item yang sesuai dengan pencarian atau filter.</p>
            <button
              type="button"
              onClick={() => {
                onFilterChange('ALL');
                onQueryChange('');
              }}
              className="mt-3 min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Tampilkan Semua Item
            </button>
          </motion.div>
        ) : (
          <>
            {/* Desktop High-Density Table (hidden on mobile <768px) */}
            <div className="hidden md:block mt-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-3 pr-3">Tanggal</th>
                    <th className="py-3 px-3">Nama Stok</th>
                    <th className="py-3 px-3">Satuan</th>
                    <th className="py-3 px-3 text-right">Awal</th>
                    <th className="py-3 px-3 text-right">Masuk</th>
                    <th className="py-3 px-3 text-right">Keluar</th>
                    <th className="py-3 px-3 text-right">Stok Akhir</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  <AnimatePresence initial={false}>
                  {filtered.map((item, idx) => {
                    const isLow = item.stokAkhir < item.minStock;
                    return (
                      <motion.tr
                        key={item.id}
                        layout="position"
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0, transition: { delay: Math.min(idx, 12) * 0.02 } }}
                        exit={{ opacity: 0, transition: { duration: 0.12 } }}
                        className={`group transition-colors ${
                          isLow ? 'bg-red-50/40 hover:bg-red-50/70' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3 pr-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatShortDate(item.tanggal || item.updatedAt)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{item.name}</div>
                          <div className="text-xs text-slate-500">
                            {item.category} · Min {item.minStock}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600">{item.unit}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                          {item.stokAwal}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                          {item.masuk}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                          {item.keluar}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {item.stokAkhir}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isLow ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-red-100/80 text-xs font-semibold text-red-700">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              Perlu Belanja
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-100/70 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              Aman
                            </span>
                          )}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onQuickSelectItem(item.id)}
                            className="px-3 py-1.5 min-h-[36px] rounded-lg border border-slate-200 bg-white hover:border-[#DE3522] hover:text-[#DE3522] hover:shadow-sm group-hover:-translate-y-px text-xs font-semibold text-slate-700 transition-all cursor-pointer active:scale-95"
                          >
                            Catat
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (<768px): Zero Horizontal Scroll */}
            <div className="md:hidden mt-4 divide-y divide-slate-100">
              <AnimatePresence initial={false}>
              {filtered.map((item, idx) => {
                const isLow = item.stokAkhir < item.minStock;
                return (
                  <motion.div
                    key={item.id}
                    layout="position"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: Math.min(idx, 10) * 0.03 } }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    className={`py-3.5 px-2.5 rounded-xl my-1 ${
                      isLow ? 'bg-red-50/50 border border-red-200/80' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.category} · {item.unit} · Min {item.minStock} · {formatShortDate(item.tanggal || item.updatedAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickSelectItem(item.id)}
                        className="px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 active:scale-[0.98] cursor-pointer"
                      >
                        Catat
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
                      <div>
                        <span className="block text-slate-400">Awal</span>
                        <span className="font-mono font-medium text-slate-700 tabular-nums">
                          {item.stokAwal}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Masuk</span>
                        <span className="font-mono font-medium text-slate-700 tabular-nums">
                          {item.masuk}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Keluar</span>
                        <span className="font-mono font-medium text-slate-700 tabular-nums">
                          {item.keluar}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-slate-400">Akhir</span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            isLow ? 'text-red-700' : 'text-slate-900'
                          }`}
                        >
                          {item.stokAkhir}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          Perlu Belanja (di bawah {item.minStock} {item.unit})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Stok Aman
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
