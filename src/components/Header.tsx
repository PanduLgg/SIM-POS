import React from 'react';
import { Store, ShoppingBag, Package, BookOpen, RefreshCw } from 'lucide-react';
import { ActiveTab } from '../types';

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  lowStockCount: number;
  unpaidKasbonCount: number;
  onResetData: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  lowStockCount,
  unpaidKasbonCount,
  onResetData,
}) => {
  return (
    <header className="bg-amber-400 border-b border-amber-500/40 text-slate-900 shadow-sm sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row items-center justify-between py-3 gap-3">
          
          {/* Brand Identity as shown in reference image */}
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-10 h-10 rounded-xl bg-slate-900/90 text-amber-400 flex items-center justify-center shadow-inner flex-shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 leading-tight">
                Warung Ibu Nurvelina
              </h1>
              <p className="text-xs font-medium text-slate-800/80 flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-slate-800"></span>
                <span>Cipeucang, Cileungsi</span>
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center justify-center gap-1 sm:gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setActiveTab('beranda')}
              className={`flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'beranda'
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'text-slate-800 hover:bg-amber-300/80'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>Beranda</span>
            </button>

            <button
              onClick={() => setActiveTab('pos')}
              className={`flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === 'pos'
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'text-slate-800 hover:bg-amber-300/80'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Kasir POS</span>
            </button>

            <button
              onClick={() => setActiveTab('stok')}
              className={`flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg transition-all relative cursor-pointer ${
                activeTab === 'stok'
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'text-slate-800 hover:bg-amber-300/80'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Stok &amp; Kulakan</span>
              {lowStockCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 text-xs font-bold rounded-full bg-rose-600 text-white leading-none">
                  {lowStockCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('kasbon')}
              className={`flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-lg transition-all relative cursor-pointer ${
                activeTab === 'kasbon'
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'text-slate-800 hover:bg-amber-300/80'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Kasbon</span>
              {unpaidKasbonCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 text-xs font-bold rounded-full bg-amber-900 text-amber-100 leading-none">
                  {unpaidKasbonCount}
                </span>
              )}
            </button>
          </nav>

          {/* Quick controls: Reset Demo Data */}
          <div className="hidden md:flex items-center gap-2">
            <button
              onClick={onResetData}
              title="Reset ke Data Awal Demo"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-800 bg-amber-300/60 hover:bg-amber-300 px-2.5 py-1.5 rounded-md border border-amber-500/30 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Demo</span>
            </button>
          </div>

        </div>
      </div>
    </header>
  );
};
