import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { AiRecommendationPanel } from './components/AiRecommendationPanel';
import { GuideAndTeamView } from './components/GuideAndTeamView';
import { HistoryView } from './components/HistoryView';
import { ItemManagerView } from './components/ItemManagerView';
import { PinGate } from './components/PinGate';
import { StockRecordForm } from './components/StockRecordForm';
import { StockSummary } from './components/StockSummary';
import { TopHeader } from './components/TopHeader';
import { ApiError, stockApi } from './services/api';
import type {
  RecommendationResponse,
  StockFilter,
  StockItem,
  StockTransaction,
  TabKey,
  ToastMessage,
} from './types/stock';

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');

  const [items, setItems] = useState<StockItem[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [filter, setFilter] = useState<StockFilter>('ALL');
  const [query, setQuery] = useState('');

  const [selectedItemId, setSelectedItemId] = useState('');
  const [focusTrigger, setFocusTrigger] = useState(0);

  const [recommendation, setRecommendation] = useState<RecommendationResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFallback, setAiFallback] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const handleSessionExpired = useCallback(() => {
    stockApi.setAuthToken(null);
    setAuthenticated(false);
    setActiveTab('dashboard');
    showToast('Sesi berakhir. Silakan masukkan PIN kembali.', 'warning');
  }, [showToast]);

  const loadRecommendations = useCallback(async () => {
    setAiLoading(true);
    setAiFallback(false);
    try {
      const rec = await stockApi.getRecommendations();
      setRecommendation(rec);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleSessionExpired();
        return;
      }
      setAiFallback(true);
    } finally {
      setAiLoading(false);
    }
  }, [handleSessionExpired]);

  const refreshAllData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [stockRes, txRes] = await Promise.all([
        stockApi.getStocks(),
        stockApi.getTransactions(),
      ]);
      setItems(stockRes.items);
      setTransactions(txRes.transactions);
      setSelectedItemId((prev) =>
        prev && stockRes.items.some((i) => i.id === prev)
          ? prev
          : stockRes.items[0]?.id || ''
      );
      // Rekomendasi AI dimuat di latar belakang supaya simpan/refresh stok tidak ikut
      // menunggu layanan AI (sebelumnya tombol simpan bisa tertahan hingga 20 detik).
      void loadRecommendations();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleSessionExpired();
        return;
      }
      showToast(
        err instanceof Error ? err.message : 'Gagal memuat data stok.',
        'error'
      );
    } finally {
      setLoadingData(false);
    }
  }, [handleSessionExpired, loadRecommendations, showToast]);

  useEffect(() => {
    if (authenticated) {
      void refreshAllData();
    }
  }, [authenticated, refreshAllData]);

  function handleAuthenticated(sessionToken: string) {
    stockApi.setAuthToken(sessionToken);
    setAuthenticated(true);
  }

  function handleLockApp() {
    stockApi.setAuthToken(null);
    setAuthenticated(false);
    setActiveTab('dashboard');
  }

  function handleQuickSelectItem(itemId: string) {
    setSelectedItemId(itemId);
    setFocusTrigger((n) => n + 1);
  }

  const toastStyles: Record<ToastMessage['type'], string> = {
    success: 'bg-emerald-700/95 text-white ring-emerald-500/40',
    error: 'bg-red-700/95 text-white ring-red-500/40',
    warning: 'bg-amber-700/95 text-white ring-amber-500/40',
    info: 'bg-slate-900/95 text-white ring-slate-600/40',
  };
  const toastIcons = {
    success: CheckCircle2,
    error: XCircle,
    warning: AlertTriangle,
    info: Info,
  } as const;

  return (
    <MotionConfig reducedMotion="user">
      {/* Global Toast Container */}
      <div
        aria-live="polite"
        className="fixed top-4 left-4 right-4 z-[60] flex flex-col items-center gap-2 pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = toastIcons[t.type];
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: -24, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.96, transition: { duration: 0.16 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className={`pointer-events-auto relative overflow-hidden max-w-md w-full px-4 py-3 rounded-2xl text-sm font-semibold shadow-xl ring-1 backdrop-blur-md flex items-start gap-2.5 ${toastStyles[t.type]}`}
              >
                <Icon className="w-4.5 h-4.5 mt-0.5 shrink-0" aria-hidden="true" />
                <span className="flex-1">{t.message}</span>
                <motion.span
                  aria-hidden="true"
                  className="absolute left-0 bottom-0 h-0.5 bg-white/50"
                  initial={{ width: '100%' }}
                  animate={{ width: '0%' }}
                  transition={{ duration: 3.5, ease: 'linear' }}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {!authenticated ? (
        <PinGate onAuthenticated={handleAuthenticated} />
      ) : (
        <div className="min-h-dvh flex flex-col">
          <TopHeader
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onLockApp={handleLockApp}
          />

          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
            {loadingData && items.length === 0 ? (
              <div className="space-y-4" aria-busy="true" aria-label="Memuat data stok">
                <div className="h-28 rounded-2xl skeleton" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[0, 1, 2, 3].map((k) => (
                    <div key={k} className="h-20 rounded-2xl skeleton" />
                  ))}
                </div>
                <div className="h-72 rounded-2xl skeleton" />
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                >
                  {activeTab === 'dashboard' && (
                    <div className="space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                        <div>
                          <p className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
                            <span className="relative flex h-2 w-2" aria-hidden="true">
                              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 animate-soft-ping" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                            </span>
                            Dimsum Mentai Sabangdor · 3 Outlet Terpusat
                          </p>
                          <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                            Pemantauan &amp;{' '}
                            <span className="bg-gradient-to-r from-[#DE3522] to-amber-500 bg-clip-text text-transparent">
                              Pencatatan Stok Harian
                            </span>
                          </h1>
                        </div>
                        <p className="text-xs font-medium text-slate-500 tabular-nums">
                          {new Date().toLocaleDateString('id-ID', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                            timeZone: 'Asia/Jakarta',
                          })}
                        </p>
                      </div>

                      <AiRecommendationPanel
                        recommendation={recommendation}
                        loading={aiLoading}
                        errorFallback={aiFallback}
                        items={items}
                        onRefresh={() => void loadRecommendations()}
                      />

                      <StockSummary
                        items={items}
                        transactionCount={transactions.length}
                        filter={filter}
                        query={query}
                        onFilterChange={setFilter}
                        onQueryChange={setQuery}
                        onQuickSelectItem={handleQuickSelectItem}
                      />

                      <StockRecordForm
                        items={items}
                        selectedItemId={selectedItemId}
                        onSelectItemId={setSelectedItemId}
                        onSaved={refreshAllData}
                        onToast={showToast}
                        focusTrigger={focusTrigger}
                      />
                    </div>
                  )}

                  {activeTab === 'history' && <HistoryView transactions={transactions} />}

                  {activeTab === 'items' && (
                    <ItemManagerView
                      items={items}
                      onChanged={refreshAllData}
                      onToast={showToast}
                    />
                  )}

                  {activeTab === 'guide' && (
                    <GuideAndTeamView
                      onRefreshAll={refreshAllData}
                      onRefreshAi={loadRecommendations}
                      onToast={showToast}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </main>
        </div>
      )}
    </MotionConfig>
  );
}
