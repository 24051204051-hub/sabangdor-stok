import { BookOpen, ClipboardList, History, LayoutDashboard, Lock } from 'lucide-react';
import { motion } from 'motion/react';
import type { TabKey } from '../types/stock';
import { SabangdorLogo } from './SabangdorLogo';

interface TopHeaderProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onLockApp: () => void;
}

const NAV_ITEMS: { key: TabKey; label: string; mobileLabel: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'Dashboard', mobileLabel: 'Stok', icon: LayoutDashboard },
  { key: 'history', label: 'Riwayat', mobileLabel: 'Riwayat', icon: History },
  { key: 'items', label: 'Kelola Item', mobileLabel: 'Item', icon: ClipboardList },
  { key: 'guide', label: 'Cara Memakai', mobileLabel: 'Panduan', icon: BookOpen },
];

export function TopHeader({ activeTab, onSelectTab, onLockApp }: TopHeaderProps) {
  return (
    <>
      {/* Desktop & Mobile Top Bar (1-row, 3-zone contract) */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_0_rgba(15,23,42,0.02)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title + HD Logo (1-line wordmark) */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DE3522] rounded-lg"
          >
            <motion.span
              className="inline-flex"
              whileHover={{ rotate: -8, scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
            >
              <SabangdorLogo className="w-8 h-8 md:w-9 md:h-9 shrink-0" />
            </motion.span>
            <span className="text-base md:text-lg font-bold tracking-tight text-slate-900">
              Sabangdor Stok
            </span>
          </button>

          {/* Zone 2: 4 single-line text nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Navigasi Utama">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onSelectTab(item.key)}
                  className={`relative py-5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DE3522] rounded ${
                    isActive
                      ? 'text-[#DE3522]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-underline"
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#DE3522]"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onLockApp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DE3522]"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kunci PIN</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (<= 15% aggregate sticky height) */}
      <nav
        aria-label="Navigasi Bawah"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/85 backdrop-blur-xl border-t border-slate-200/80 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <motion.button
                key={item.key}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                whileTap={{ scale: 0.9 }}
                onClick={() => onSelectTab(item.key)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  isActive ? 'text-[#DE3522]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    aria-hidden="true"
                    className="absolute top-1.5 h-8 w-14 rounded-full bg-red-50"
                    transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                  />
                )}
                <motion.span
                  className="relative"
                  animate={{ y: isActive ? -1 : 0, scale: isActive ? 1.08 : 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </motion.span>
                <span className="relative">{item.mobileLabel}</span>
              </motion.button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
