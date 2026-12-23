import React from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Calendar, Cloud, CloudOff } from 'lucide-react';
import { ActiveTab } from '../types';
import logoWarung from '@/asset/logo-warung-rm.png';

interface TopBarProps {
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
  activeTab?: ActiveTab;
  firebaseStatus?: 'connected' | 'connecting' | 'offline' | 'error';
}

export const TopBar: React.FC<TopBarProps> = ({
  onToggleSidebar,
  isSidebarOpen,
  activeTab,
  firebaseStatus = 'connected',
}) => {
  const logoPath = logoWarung;
  const location = useLocation();

  const getPageTitle = (pathname: string, fallbackTab?: ActiveTab) => {
    if (pathname.startsWith('/dashboard')) return 'Beranda Ringkasan';
    if (pathname.startsWith('/kasir')) return 'Kasir POS Penjualan';
    if (pathname.startsWith('/riwayat')) return 'Riwayat Transaksi Penjualan';
    if (pathname.startsWith('/stok') || pathname.startsWith('/produk')) return 'Manajemen Stok & Kulakan';
    if (pathname.startsWith('/kasbon')) return 'Buku Kasbon Digital';
    if (pathname.startsWith('/backup')) return 'Backup & Pemulihan Database';
    if (fallbackTab) {
      switch (fallbackTab) {
        case 'beranda':
          return 'Beranda Ringkasan';
        case 'pos':
          return 'Kasir POS Penjualan';
        case 'transactions':
          return 'Riwayat Transaksi Penjualan';
        case 'stok':
          return 'Manajemen Stok & Kulakan';
        case 'kasbon':
          return 'Buku Kasbon Digital';
        case 'backup':
          return 'Backup & Pemulihan Database';
        default:
          return 'SIM-POS';
      }
    }
    return 'SIM-POS';
  };

  const todayStr = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
      <div className="w-full max-w-[1720px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 py-2.5 flex items-center justify-between gap-3">
        
        {/* Left: Hamburger Button and Brand Lockup */}
        <div className="flex items-center gap-2 min-w-0">
          
          {/* Hamburger button: Hides when sidebar is expanded, reappears when sidebar is hidden */}
          <div
            className={`overflow-hidden transition-all duration-300 ease-in-out flex items-center shrink-0 ${
              isSidebarOpen
                ? 'w-0 opacity-0 -translate-x-3 pointer-events-none'
                : 'w-auto opacity-100 translate-x-0 mr-1'
            }`}
          >
            <button
              onClick={onToggleSidebar}
              aria-label="Toggle Sidebar Menu"
              title="Tampilkan Sidebar"
              className="p-2 rounded-xl text-slate-700 hover:text-slate-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 transition-all cursor-pointer active:scale-95 flex items-center justify-center shadow-2xs shrink-0"
            >
              <Menu className="w-5 h-5 text-amber-700" />
            </button>
          </div>

          {/* Brand Lockup: Also smoothly hidden when sidebar is expanded, visible when sidebar is hidden */}
          <div
            className={`overflow-hidden transition-all duration-300 ease-in-out flex items-center ${
              isSidebarOpen
                ? 'max-w-0 opacity-0 -translate-x-3 pointer-events-none'
                : 'max-w-xs sm:max-w-sm opacity-100 translate-x-0'
            }`}
          >
            <div className="flex items-center gap-2 whitespace-nowrap pl-0.5">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-white border border-amber-400 shadow-2xs shrink-0 flex items-center justify-center">
                <img
                  src={logoPath}
                  alt="Logo Warung Sembako RM"
                  className="w-full h-full object-cover scale-110"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 leading-none truncate">
                    Warung Sembako RM
                  </span>
                </div>
                <p className="text-[11px] text-amber-700 font-semibold mt-0.5 leading-none truncate">
                  {getPageTitle(location.pathname, activeTab)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Date, Cloud Status, and Store Status */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Cloud Firestore / Local Fallback Status Badge */}
          <div className="flex items-center">
            {firebaseStatus === 'connected' ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md border font-semibold bg-emerald-50 border-emerald-200 text-emerald-800 shadow-2xs">
                <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Cloud Sync</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
              </span>
            ) : firebaseStatus === 'connecting' ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-md border font-medium bg-slate-50 border-slate-200 text-slate-600">
                <Cloud className="w-3.5 h-3.5 text-amber-500 animate-pulse shrink-0" />
                <span className="hidden sm:inline">Menghubungkan...</span>
              </span>
            ) : firebaseStatus === 'error' ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md border font-semibold bg-rose-50 border-rose-200 text-rose-800 shadow-2xs" title="Gagal tersinkron ke Firestore, data disimpan di penyimpanan lokal">
                <CloudOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>Sync Error</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md border font-medium bg-amber-50 border-amber-200 text-amber-800">
                <CloudOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Mode Lokal</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-500 bg-slate-50 px-2 sm:px-3 py-1.5 rounded-lg border border-slate-200/80">
            <Calendar className="w-3.5 h-3.5 text-slate-400 hidden sm:inline" />
            <span className="hidden sm:inline">{todayStr}</span>
            <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-slate-300"></span>
            <span className="text-emerald-700 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Toko Buka</span>
            </span>
          </div>
        </div>

      </div>
    </header>
  );
};
