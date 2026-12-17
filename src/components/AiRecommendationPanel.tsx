import { AlertTriangle, RefreshCw, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { RecommendationResponse, StockItem } from '../types/stock';

interface AiRecommendationPanelProps {
  recommendation: RecommendationResponse | null;
  loading: boolean;
  errorFallback: boolean;
  items: StockItem[];
  onRefresh: () => void;
}

function formatQty(n: number): string {
  return (Math.round(n * 1000) / 1000).toLocaleString('id-ID');
}

const listContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};
const listItem = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] as const } },
};

export function AiRecommendationPanel({
  recommendation,
  loading,
  errorFallback,
  items,
  onRefresh,
}: AiRecommendationPanelProps) {
  // Aturan DS (output_rekomendasi_ds.csv): item restock jika stokAkhir < minStock,
  // kebutuhan restock = minStock − stokAkhir. Diurutkan dari persentase stok terendah.
  const lowItems = items
    .filter((i) => i.stokAkhir < i.minStock)
    .sort((a, b) => a.stokAkhir / (a.minStock || 1) - b.stokAkhir / (b.minStock || 1));
  const updatedTime = recommendation?.generatedAt
    ? new Date(recommendation.generatedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const state = loading ? 'loading' : errorFallback ? 'fallback' : recommendation ? 'ready' : 'empty';

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="ai-box-title"
      aria-busy={loading}
      className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-orange-50/60 p-4 sm:p-5 shadow-[0_8px_24px_-16px_rgba(217,119,6,0.45)]"
    >
      {/* Ornamen cahaya lembut */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-amber-300/25 blur-3xl"
      />

      <div className="relative flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <motion.span
            className="mt-0.5 w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-amber-400 to-[#DE3522] text-white flex items-center justify-center shadow-md shadow-amber-500/30"
            animate={loading ? { rotate: [0, 12, -12, 0] } : { rotate: 0 }}
            transition={loading ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' } : {}}
          >
            <Sparkles className="w-4.5 h-4.5" aria-hidden="true" />
          </motion.span>
          <div>
            <p className="text-xs font-semibold text-amber-800">
              Berdasarkan Data Contoh · Saran Belanja AI
              {updatedTime && !errorFallback ? (
                <span className="font-normal text-amber-700 tabular-nums">
                  {' '}
                  · Diperbarui {updatedTime}
                </span>
              ) : null}
            </p>
            <h2 id="ai-box-title" className="mt-0.5 text-base font-bold text-slate-900">
              Rekomendasi Prioritas Restok
            </h2>
          </div>
        </div>
        <motion.button
          whileTap={{ scale: 0.95 }}
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-amber-300 bg-white/90 hover:bg-amber-50 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{loading ? 'Memproses...' : 'Muat Ulang'}</span>
        </motion.button>
      </div>

      <div className="relative mt-3 text-sm text-slate-700 leading-relaxed">
        <AnimatePresence mode="wait" initial={false}>
          {state === 'loading' && (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-2 py-1"
            >
              <p className="text-xs font-medium text-amber-800">
                Sedang menganalisis data stok terkini dengan AI...
              </p>
              <div className="h-4 w-3/4 rounded skeleton opacity-70" />
              <div className="h-4 w-1/2 rounded skeleton opacity-60" />
            </motion.div>
          )}

          {state === 'fallback' && (
            <motion.div
              key="fallback"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="space-y-2.5"
            >
              <div className="flex items-start gap-2 text-amber-900 font-medium">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                <p>
                  Saran Template Otomatis:{' '}
                  {lowItems.length > 0
                    ? `Terdapat ${lowItems.length} item di bawah batas minimum yang perlu segera dibeli.`
                    : 'Seluruh item berada di atas batas minimum.'}
                </p>
              </div>
              {lowItems.length > 0 && (
                <motion.ul
                  variants={listContainer}
                  initial="hidden"
                  animate="show"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
                >
                  {lowItems.map((i) => (
                    <motion.li
                      key={i.id}
                      variants={listItem}
                      className="bg-white/90 border border-amber-200/80 rounded-xl px-3 py-2 text-xs text-slate-700"
                    >
                      <span className="block font-bold text-slate-900">{i.name}</span>
                      <span className="mt-0.5 block text-slate-600 tabular-nums">
                        Sisa {formatQty(i.stokAkhir)} dari minimum {formatQty(i.minStock)} {i.unit} · beli
                        minimal <strong className="text-[#DE3522]">{formatQty(i.minStock - i.stokAkhir)} {i.unit}</strong>
                      </span>
                    </motion.li>
                  ))}
                </motion.ul>
              )}
              <p className="text-xs text-slate-600">
                Layanan model AI sedang tidak terjangkau. Pencatatan dan pemantauan stok tetap berjalan normal.
              </p>
            </motion.div>
          )}

          {state === 'ready' && recommendation && (
            <motion.div
              key={`ready-${recommendation.generatedAt ?? ''}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="space-y-2.5"
            >
              <p className="text-slate-800">{recommendation.summary}</p>
              {recommendation.highlights.length > 0 && (
                <motion.ul
                  variants={listContainer}
                  initial="hidden"
                  animate="show"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1"
                >
                  {recommendation.highlights.map((h, idx) => (
                    <motion.li
                      key={`${h.id}-${idx}`}
                      variants={listItem}
                      whileHover={{ y: -2 }}
                      className="bg-white/90 border border-amber-200/80 rounded-xl px-3 py-2 text-xs text-slate-700 hover:shadow-md hover:shadow-amber-500/10 transition-shadow"
                    >
                      <span className="block font-bold text-slate-900">{h.name}</span>
                      <span className="mt-0.5 block text-slate-600">{h.suggestion}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
