import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Store, 
  ShoppingBag, 
  Package, 
  BookOpen, 
  Receipt,
  Database,
  X, 
  ChevronRight,
  LogOut
} from 'lucide-react';
import { ActiveTab, UserSession } from '../types';
import logoWarung from '@/asset/logo-warung-rm.png';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab?: ActiveTab;
  setActiveTab?: (tab: ActiveTab) => void;
  lowStockCount: number;
  unpaidKasbonCount: number;
  onResetData?: () => void;
  currentUser: UserSession | null;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  activeTab,
  setActiveTab,
  lowStockCount,
  unpaidKasbonCount,
  currentUser,
  onLogout,
}) => {
  const logoPath = logoWarung;
  const location = useLocation();
  const navigate = useNavigate();

  const handleNavClick = (path: string, tabId: ActiveTab) => {
    navigate(path);
    if (setActiveTab) {
      setActiveTab(tabId);
    }
    // On small screens, close sidebar when clicking a menu item
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  const navItems: {
    id: ActiveTab;
    path: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeColor?: string;
    description: string;
  }[] = [
    {
      id: 'beranda',
      path: '/dashboard',
      label: 'Beranda',
      icon: Store,
      description: 'Rekapitulasi harian & laba',
    },
    {
      id: 'pos',
      path: '/kasir',
      label: 'Kasir POS',
      icon: ShoppingBag,
      description: 'Transaksi cepat & struk',
    },
    {
      id: 'transactions',
      path: '/riwayat',
      label: 'Riwayat Transaksi',
      icon: Receipt,
      description: 'Nota & cetak ulang struk',
    },
    {
      id: 'stok',
      path: '/stok',
      label: 'Stok & Kulakan',
      icon: Package,
      badge: lowStockCount,
      badgeColor: 'bg-rose-600 text-white',
      description: 'Inventaris & order grosir',
    },
    {
      id: 'kasbon',
      path: '/kasbon',
      label: 'Buku Kasbon',
      icon: BookOpen,
      badge: unpaidKasbonCount,
      badgeColor: 'bg-amber-950 text-amber-100',
      description: 'Catatan piutang warga',
    },
    {
      id: 'backup',
      path: '/backup',
      label: 'Backup Data',
      icon: Database,
      description: 'Cadangan & restore data',
    },
  ];

  const isKasirRole = currentUser?.role === 'kasir';

  const visibleNavItems = navItems.filter((item) => {
    if (isKasirRole) {
      // Kasir can only access POS, Riwayat Transaksi, and Kasbon
      return item.id === 'pos' || item.id === 'transactions' || item.id === 'kasbon';
    }
    return true;
  });

  return (
    <>
      {/* Backdrop overlay for mobile & tablet screens */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-amber-400 border-r border-amber-500/50 text-slate-900 flex flex-col justify-between shadow-xl lg:shadow-none transition-transform duration-300 ease-in-out select-none print:hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top: Original Brand Logo & Close button */}
        <div className="p-4 border-b border-amber-500/40">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-white border border-amber-500/50 shadow-xs shrink-0 flex items-center justify-center">
                <img
                  src={logoPath}
                  alt="Logo Warung Sembako RM"
                  className="w-full h-full object-cover scale-110"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold text-slate-900 leading-tight truncate">
                  Warung Sembako
                </h1>
                <p className="text-[11px] font-semibold text-slate-800/80 flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-800 shrink-0"></span>
                  <span className="truncate">Cipeucang, Cileungsi</span>
                </p>
              </div>
            </div>

            {/* Close button: user clicks to close sidebar */}
            <button
              onClick={onClose}
              className="p-1.5 text-slate-800 hover:text-slate-950 hover:bg-amber-300/80 rounded-lg transition-colors cursor-pointer"
              title="Tutup Sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Center: Main Navigation Menu */}
        <div className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          <div className="px-3 flex items-center justify-between mb-2">
            <p className="text-[10px] font-bold text-amber-900/80 uppercase tracking-wider">
              Menu Operasional
            </p>
            <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-amber-500/30 text-amber-950 uppercase">
              {isKasirRole ? 'Akses Kasir' : 'Akses Penuh'}
            </span>
          </div>

          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              (item.id === 'stok' && location.pathname === '/produk') ||
              (activeTab === item.id && (location.pathname === '/' || location.pathname === ''));

            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.path, item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all text-left cursor-pointer group ${
                  isActive
                    ? 'bg-slate-900 text-amber-400 font-bold shadow-sm'
                    : 'text-slate-900 hover:bg-amber-300/80 font-semibold'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`p-1.5 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-amber-400/20 text-amber-400'
                        : 'text-slate-800 group-hover:text-slate-950'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <p className="text-xs leading-none">{item.label}</p>
                    <p
                      className={`text-[10px] mt-1 truncate ${
                        isActive ? 'text-amber-300/80' : 'text-slate-700/80'
                      }`}
                    >
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 ml-2">
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-extrabold rounded-full tabular-nums ${item.badgeColor}`}
                    >
                      {item.badge}
                    </span>
                  )}
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform ${
                      isActive ? 'text-amber-400 translate-x-0.5' : 'text-slate-700/50'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom: User Card and Logout Action */}
        <div className="p-3 border-t border-amber-500/40 bg-amber-400/90 space-y-2">
          {/* User/Owner Info */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-300/60 border border-amber-500/30">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-slate-900 text-amber-400 flex items-center justify-center font-bold text-xs shrink-0">
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'N'}
              </div>
              <div className="text-[11px] leading-tight truncate">
                <p className="font-bold text-slate-900 truncate">
                  {currentUser?.name || 'Ibu Nurvelina'}
                </p>
                <p className="text-[10px] text-slate-800 font-medium truncate">
                  {currentUser?.role === 'pemilik' ? 'Pemilik Toko' : 'Kasir Toko'}
                </p>
              </div>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0"></span>
          </div>

          {/* Full-width clean Logout Action */}
          <button
            onClick={onLogout}
            title="Keluar dari Akun Kasir"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-bold text-rose-800 bg-rose-50 hover:bg-rose-100 hover:text-rose-900 rounded-xl border border-rose-200 transition-colors cursor-pointer shadow-2xs"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-700" />
            <span>Keluar dari Akun</span>
          </button>

          <p className="text-[10px] text-center text-slate-800/70 pt-0.5 font-medium">
            SIM-POS Warung &middot; v1.0.0
          </p>
        </div>
      </aside>
    </>
  );
};
