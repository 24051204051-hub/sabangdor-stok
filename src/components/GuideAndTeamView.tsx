import { useState } from 'react';
import { Database, GitBranch, RotateCcw, ServerOff, WifiOff } from 'lucide-react';
import { motion } from 'motion/react';
import { stockApi } from '../services/api';
import type { ToastMessage } from '../types/stock';

interface GuideAndTeamViewProps {
  onRefreshAll: () => Promise<void>;
  onRefreshAi: () => Promise<void>;
  onToast: (message: string, type: ToastMessage['type']) => void;
}

export function GuideAndTeamView({
  onRefreshAll,
  onRefreshAi,
  onToast,
}: GuideAndTeamViewProps) {
  const [aiDown, setAiDown] = useState(stockApi.simulateAiDown);
  const [offlineSim, setOfflineSim] = useState(stockApi.simulateOffline);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  async function handleToggleAi() {
    const next = !aiDown;
    stockApi.simulateAiDown = next;
    setAiDown(next);
    await onRefreshAi();
    onToast(
      next
        ? 'Simulasi layanan AI mati aktif. Cek kotak Saran Belanja di Dashboard.'
        : 'Simulasi layanan AI kembali normal.',
      'warning'
    );
  }

  function handleToggleOffline() {
    const next = !offlineSim;
    stockApi.simulateOffline = next;
    setOfflineSim(next);
    onToast(
      next
        ? 'Simulasi mode offline aktif. Penyimpanan stok akan menampilkan pesan error jaringan.'
        : 'Simulasi jaringan kembali terhubung.',
      next ? 'warning' : 'success'
    );
  }

  async function handleResetDemo() {
    // Reset menghapus seluruh pencatatan, jadi wajib klik dua kali (konfirmasi).
    if (!confirmReset) {
      setConfirmReset(true);
      onToast('Klik sekali lagi untuk mengonfirmasi. Semua pencatatan akan dihapus.', 'warning');
      setTimeout(() => setConfirmReset(false), 5000);
      return;
    }
    setConfirmReset(false);
    setResetting(true);
    try {
      await stockApi.resetDemoData();
      await onRefreshAll();
      onToast('Data contoh awal (17 item) berhasil dipulihkan di server.', 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal me-reset data.', 'error');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Panduan Pemakaian Owner & Kru */}
      <section aria-labelledby="guide-title" className="card p-4 sm:p-6">
        <h1 id="guide-title" className="text-lg font-bold text-slate-900">
          Cara Memakai Sabangdor Stok
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Panduan ringkas harian untuk owner dan kru di 3 outlet.
        </p>

        <motion.ol
          initial="hidden"
          animate="show"
          variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
          className="mt-5 space-y-4 text-sm text-slate-700 leading-relaxed"
        >
          <motion.li
            variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
            className="flex gap-3"
          >
            <span className="font-mono font-bold text-[#DE3522] shrink-0 w-8 h-8 -mt-1 rounded-lg bg-red-50 flex items-center justify-center text-xs">01</span>
            <div>
              <strong className="text-slate-900">Masuk dengan PIN Bersama:</strong> Buka aplikasi dari browser HP lalu masukkan PIN bersama. Seluruh perubahan stok langsung tersimpan di server pusat.
            </div>
          </motion.li>
          <motion.li
            variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
            className="flex gap-3"
          >
            <span className="font-mono font-bold text-[#DE3522] shrink-0 w-8 h-8 -mt-1 rounded-lg bg-red-50 flex items-center justify-center text-xs">02</span>
            <div>
              <strong className="text-slate-900">Owner Mencatat Stok Masuk:</strong> Setelah berbelanja bahan atau kemasan, pilih mode <em>Stok Masuk (Belanja)</em>, pilih item, masukkan jumlah, isi nama pencatat, lalu simpan.
            </div>
          </motion.li>
          <motion.li
            variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
            className="flex gap-3"
          >
            <span className="font-mono font-bold text-[#DE3522] shrink-0 w-8 h-8 -mt-1 rounded-lg bg-red-50 flex items-center justify-center text-xs">03</span>
            <div>
              <strong className="text-slate-900">Kru Mencatat Sisa Stok Malam:</strong> Sebelum tutup outlet, pilih mode <em>Sisa Stok Malam</em>, masukkan jumlah sisa fisik (mendukung desimal seperti 0.5), isi nama pencatat dan outlet bila perlu, lalu simpan.
            </div>
          </motion.li>
          <motion.li
            variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
            className="flex gap-3"
          >
            <span className="font-mono font-bold text-[#DE3522] shrink-0 w-8 h-8 -mt-1 rounded-lg bg-red-50 flex items-center justify-center text-xs">04</span>
            <div>
              <strong className="text-slate-900">Pantau Penanda Perlu Belanja:</strong> Sistem menghitung{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 text-xs font-mono">
                Stok Keluar = Stok Awal + Masuk - Sisa
              </code>{' '}
              dan otomatis menandai item yang turun di bawah batas minimum. Setiap pergantian hari (WIB), stok akhir kemarin otomatis menjadi stok awal hari ini.
            </div>
          </motion.li>
        </motion.ol>
      </section>

      {/* Cara Mengganti Data Asli Owner */}
      <section aria-labelledby="swap-data-title" className="card p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#DE3522]" aria-hidden="true" />
          <h2 id="swap-data-title" className="text-base font-bold text-slate-900">
            Cara Mengganti Data Contoh ke Data Asli Owner
          </h2>
        </div>
        <div className="mt-3 space-y-2 text-sm text-slate-600 leading-relaxed">
          <p>
            <strong className="text-slate-900">Cara langsung dari web:</strong> Buka tab{' '}
            <strong>Kelola Item</strong> untuk mengubah nama bahan, kategori, satuan, dan batas minimum satu per satu tanpa menyentuh kode.
          </p>
          <p>
            <strong className="text-slate-900">Cara massal lewat kode:</strong> Buka file{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 text-xs font-mono">server/seed.ts</code>, ganti daftar 17 item sesuai data final owner, lalu klik tombol <strong>Reset Data Contoh Awal</strong> di bawah.
          </p>
        </div>
      </section>

      {/* Simulasi QA Minggu 4 */}
      <section aria-labelledby="qa-title" className="card p-4 sm:p-6">
        <h2 id="qa-title" className="text-base font-bold text-slate-900">
          Alat Pengujian Tim (QA)
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Gunakan simulasi ini untuk memverifikasi ketahanan aplikasi saat layanan AI mati atau koneksi terputus.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleToggleAi()}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              aiDown
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ServerOff className="w-4 h-4" aria-hidden="true" />
            <span>Layanan AI Mati: {aiDown ? 'Aktif' : 'Nonaktif'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleOffline}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              offlineSim
                ? 'bg-red-50 border-red-300 text-red-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <WifiOff className="w-4 h-4" aria-hidden="true" />
            <span>Simulasi Offline: {offlineSim ? 'Aktif' : 'Nonaktif'}</span>
          </button>

          <button
            type="button"
            disabled={resetting}
            onClick={() => void handleResetDemo()}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer ${
              confirmReset
                ? 'bg-red-600 border-red-600 text-white hover:bg-red-700'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <RotateCcw className={`w-4 h-4 ${resetting ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>
              {resetting
                ? 'Memulihkan...'
                : confirmReset
                  ? 'Yakin? Klik lagi untuk reset'
                  : 'Reset Data Contoh Awal'}
            </span>
          </button>
        </div>
      </section>

      {/* Peta Kerja Tim Lintas Kota & GitHub */}
      <section aria-labelledby="team-title" className="card p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-[#DE3522]" aria-hidden="true" />
          <h2 id="team-title" className="text-base font-bold text-slate-900">
            Arsitektur Full-Stack &amp; Pembagian Tim A26-CS282
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Front-End terhubung penuh ke Back-End Express (<code className="px-1.5 py-0.5 rounded bg-slate-100 text-xs font-mono">server.ts</code>) dan penyimpanan permanen (<code className="px-1.5 py-0.5 rounded bg-slate-100 text-xs font-mono">server/db.ts</code>).
        </p>

        <div className="mt-4 divide-y divide-slate-100 text-sm">
          <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
            <span className="font-semibold text-slate-900">Qanitah · PIN, Item, API &amp; Integrasi</span>
            <span className="font-mono text-xs text-slate-600">
              PinGate · ItemManagerView · services/api.ts · server.ts
            </span>
          </div>
          <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
            <span className="font-semibold text-slate-900">Aurellia Inez · Pencatatan, Validasi &amp; DB</span>
            <span className="font-mono text-xs text-slate-600">
              StockRecordForm · AnomalyConfirmModal · validators.ts · server/db.ts
            </span>
          </div>
          <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
            <span className="font-semibold text-slate-900">Cantika · Dashboard Mobile, Riwayat &amp; Panduan</span>
            <span className="font-mono text-xs text-slate-600">
              StockSummary · AiRecommendationPanel · HistoryView · GuideAndTeamView
            </span>
          </div>
          <div className="py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
            <span className="font-semibold text-slate-900">Naufal, Nabilla (DS) &amp; Teuku Zulfahri (AE)</span>
            <span className="font-mono text-xs text-slate-600">
              AI_SERVICE_URL · Model Prediksi &amp; GenAI
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
