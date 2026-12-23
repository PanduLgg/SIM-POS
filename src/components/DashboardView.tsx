import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Barang, Transaksi, Kasbon, ActiveTab } from '../types';
import { formatRupiah, formatDateTime, getLocalDateString } from '../utils/formatters';
import { generateLaporanRingkasan, isLowStock } from '../utils/srsValidators';
import { 
  Wallet, 
  TrendingUp, 
  Receipt, 
  ShoppingBag, 
  AlertTriangle, 
  ArrowRight, 
  PlusCircle, 
  Printer, 
  PackageCheck,
  Calendar,
  Filter,
  Info
} from 'lucide-react';

interface DashboardViewProps {
  products: Barang[];
  transactions: Transaksi[];
  kasbonList: Kasbon[];
  setActiveTab?: (tab: ActiveTab) => void;
  onSelectTransactionReceipt: (trx: Transaksi) => void;
  onQuickRestock?: (product: Barang) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  products,
  transactions,
  kasbonList,
  setActiveTab,
  onSelectTransactionReceipt,
  onQuickRestock,
}) => {
  const navigate = useNavigate();

  const handleNavigateToStock = () => {
    navigate('/stok');
    if (setActiveTab) setActiveTab('stok');
  };

  const handleNavigateToPos = () => {
    navigate('/kasir');
    if (setActiveTab) setActiveTab('pos');
  };

  const handleNavigateToTransactions = () => {
    navigate('/riwayat');
    if (setActiveTab) setActiveTab('transactions');
  };

  // Today's local date string YYYY-MM-DD (WIB/local safe)
  const todayStr = getLocalDateString();

  // Date Range Filter State (UT-19, UT-20, UT-21)
  const [periodeAwal, setPeriodeAwal] = useState<string>(todayStr);
  const [periodeAkhir, setPeriodeAkhir] = useState<string>(todayStr);
  const [activePreset, setActivePreset] = useState<'today' | '7days' | 'month' | 'custom'>('today');

  // Quick Preset Handlers
  const handleSetToday = () => {
    setPeriodeAwal(todayStr);
    setPeriodeAkhir(todayStr);
    setActivePreset('today');
  };

  const handleSet7Days = () => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    setPeriodeAwal(getLocalDateString(d));
    setPeriodeAkhir(todayStr);
    setActivePreset('7days');
  };

  const handleSetThisMonth = () => {
    const d = new Date();
    const firstDay = new Date(d.getFullYear(), d.getMonth(), 1);
    setPeriodeAwal(getLocalDateString(firstDay));
    setPeriodeAkhir(todayStr);
    setActivePreset('month');
  };

  // Generate Report Summary based on selected date range (UT-19, UT-20, UT-21)
  const laporan = useMemo(() => {
    return generateLaporanRingkasan(transactions, periodeAwal, periodeAkhir);
  }, [transactions, periodeAwal, periodeAkhir]);

  // Total Unpaid Kasbon
  const unpaidKasbon = useMemo(
    () => kasbonList.filter((k) => k.status === 'BELUM_LUNAS' || (k.sisaPiutang ?? k.totalDebt) > 0),
    [kasbonList]
  );
  const totalPiutang = useMemo(
    () => unpaidKasbon.reduce((acc, curr) => acc + (curr.sisaPiutang ?? curr.totalDebt ?? 0), 0),
    [unpaidKasbon]
  );

  // Low Stock Items (UT-10)
  const lowStockProducts = useMemo(() => {
    return products.filter((p) => isLowStock(p));
  }, [products]);

  // Recent transactions sorted newest first
  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.tanggalTransaksi || b.date).getTime() - new Date(a.tanggalTransaksi || a.date).getTime())
      .slice(0, 5);
  }, [transactions]);

  return (
    <div className="space-y-6">
      {/* Date Range Filter Bar (SRS Bab 4 & UT-19/20/21) */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
              Periode Rekapitulasi &amp; Laporan Laba
            </h2>
            <p className="text-[11px] text-slate-500">
              Laporan pendapatan &amp; laba bersih berbasis rentang tanggal transaksi
            </p>
          </div>
        </div>

        {/* Date Inputs & Quick Presets */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Quick Presets */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={handleSetToday}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activePreset === 'today'
                  ? 'bg-amber-400 text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={handleSet7Days}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activePreset === '7days'
                  ? 'bg-amber-400 text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={handleSetThisMonth}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                activePreset === 'month'
                  ? 'bg-amber-400 text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bulan Ini
            </button>
          </div>

          {/* Date Pickers */}
          <div className="flex items-center gap-1.5 text-xs">
            <input
              type="date"
              value={periodeAwal}
              onChange={(e) => {
                setPeriodeAwal(e.target.value);
                setActivePreset('custom');
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium focus:outline-none focus:border-amber-400"
            />
            <span className="text-slate-400">&ndash;</span>
            <input
              type="date"
              value={periodeAkhir}
              onChange={(e) => {
                setPeriodeAkhir(e.target.value);
                setActivePreset('custom');
              }}
              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>
      </div>

      {/* Empty State Banner when no transactions found in selected period (UT-21) */}
      {!laporan.hasData && (
        <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-center justify-between gap-2 animate-in fade-in">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="font-semibold">{laporan.message || 'Tidak ada data pada periode ini'}</span>
          </div>
          <span className="text-[11px] text-amber-700/80 hidden sm:inline">
            Rentang: {periodeAwal} s.d. {periodeAkhir}
          </span>
        </div>
      )}

      {/* 3 Metric Cards with fluid responsive typography */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-5">
        
        {/* Card 1: TOTAL PENDAPATAN (UT-19) */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-xs hover:border-amber-300 transition-all flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-slate-500 uppercase truncate">
                TOTAL PENDAPATAN ({activePreset === 'today' ? 'HARI INI' : 'PERIODE'})
              </p>
              <h2 className="text-xl sm:text-2xl xl:text-3xl font-extrabold text-slate-900 mt-1.5 tracking-tight tabular-nums truncate">
                {formatRupiah(laporan.totalPendapatan)}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-1 font-medium">
                {laporan.jumlahTransaksi} transaksi tercatat
              </p>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
        </div>

        {/* Card 2: ESTIMASI LABA BERSIH (UT-20) */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-xs hover:border-emerald-300 transition-all flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-slate-500 uppercase truncate">
                ESTIMASI LABA BERSIH (PERIODE)
              </p>
              <h2 className="text-xl sm:text-2xl xl:text-3xl font-extrabold text-emerald-600 mt-1.5 tracking-tight tabular-nums truncate">
                {formatRupiah(laporan.estimasiLaba)}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-1 font-medium truncate">
                SUM((hargaJual &minus; hargaBeli) &times; qty)
              </p>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
        </div>

        {/* Card 3: TOTAL PIUTANG KASBON */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-xs hover:border-rose-300 transition-all flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-slate-500 uppercase truncate">
                TOTAL SISA PIUTANG KASBON
              </p>
              <h2 className="text-xl sm:text-2xl xl:text-3xl font-extrabold text-amber-700 mt-1.5 tracking-tight tabular-nums truncate">
                {formatRupiah(totalPiutang)}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-1 font-medium">
                {unpaidKasbon.length} warga belum lunas
              </p>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
        </div>

      </div>

      {/* 2 Main Sections Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 items-start">
        
        {/* Section 1: Rekomendasi Belanja Kulakan (UT-10) */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-white">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight truncate">
                Rekomendasi Belanja Kulakan
              </h3>
            </div>
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
              Stok &le; Batas Minimum
            </span>
          </div>

          <div className="p-3 sm:p-4">
            {lowStockProducts.length === 0 ? (
              <div className="py-8 text-center text-slate-500 space-y-2">
                <PackageCheck className="w-10 h-10 mx-auto text-emerald-500" />
                <p className="text-sm font-medium text-slate-700">Stok Barang Terjaga Aman</p>
                <p className="text-xs text-slate-500">Tidak ada barang yang berada di bawah batas minimum.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {lowStockProducts.map((product) => {
                  const pId = product.idBarang || product.id;
                  const pName = product.namaBarang || product.name;
                  const pStock = product.stok ?? product.stock ?? 0;
                  const pMin = product.batasStokMinimum ?? product.minStock ?? 5;
                  const pUnit = product.satuan || product.unit || 'pcs';
                  const pCost = product.hargaBeli ?? product.costPrice ?? 0;
                  const pCat = product.category || product.idKategori;
                  const shortage = Math.max(0, pMin * 2 - pStock);

                  return (
                    <div
                      key={pId}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 hover:bg-slate-50/80 rounded-lg px-2 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                          {pName}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                          <span className="text-slate-600 truncate">{pCat}</span>
                          <span>&middot;</span>
                          <span className="shrink-0">Modal: {formatRupiah(pCost)}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-1 sm:pt-0">
                        <div className="text-left sm:text-right">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded border border-rose-100 tabular-nums">
                            Sisa: {pStock} {pUnit}
                          </span>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            Saran beli: +{shortage || 5} {pUnit}
                          </p>
                        </div>
                        {onQuickRestock && (
                          <button
                            type="button"
                            onClick={() => onQuickRestock(product)}
                            className="px-2.5 py-1 text-[11px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors cursor-pointer shrink-0"
                            title="Tambah Stok Barang Ini"
                          >
                            + Kulakan
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs text-slate-500">
                Total {lowStockProducts.length} item perlu segera dikulak
              </span>
              <button
                onClick={handleNavigateToStock}
                className="text-xs font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>Kelola Inventaris Lengkap</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: Riwayat Transaksi Terakhir */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-white">
            <div className="flex items-center gap-2 min-w-0">
              <Receipt className="w-4 h-4 text-slate-700 shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight truncate">
                Riwayat Transaksi Terakhir
              </h3>
            </div>
            <button
              onClick={handleNavigateToPos}
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-md border border-amber-200 transition-colors shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+ Transaksi Baru</span>
            </button>
          </div>

          <div className="p-3 sm:p-4">
            {recentTransactions.length === 0 ? (
              <div className="py-8 text-center text-slate-500 space-y-2">
                <ShoppingBag className="w-10 h-10 mx-auto text-slate-300" />
                <p className="text-sm font-medium text-slate-700">Belum Ada Transaksi</p>
                <p className="text-xs text-slate-500">Tekan tombol Kasir POS untuk mulai mencatat transaksi.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentTransactions.map((trx) => {
                  const tId = trx.idTransaksi || trx.id;
                  const tDate = trx.tanggalTransaksi || trx.date;
                  const tItems = trx.details || trx.items || [];
                  const tTotal = trx.totalHarga ?? trx.totalAmount ?? 0;
                  const tProfit = trx.profit ?? 0;
                  const tMethod = trx.metodePembayaran || trx.paymentMethod;

                  return (
                    <div
                      key={tId}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 hover:bg-slate-50/80 rounded-lg px-2 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 font-mono">
                            {trx.invoiceNo}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              tMethod === 'TUNAI'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {tMethod}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-700 truncate max-w-[140px] sm:max-w-xs">
                            {trx.customerName || trx.namaPelanggan || 'Pelanggan Umum'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {formatDateTime(tDate)} &middot; {tItems.length} macam barang
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-1 sm:pt-0">
                        <div className="text-left sm:text-right">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                            {formatRupiah(tTotal)}
                          </p>
                          <p className="text-[10px] sm:text-[11px] font-medium text-emerald-600 tabular-nums">
                            +Laba {formatRupiah(tProfit)}
                          </p>
                        </div>

                        <button
                          onClick={() => onSelectTransactionReceipt(trx)}
                          title="Lihat Struk Thermal"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md border border-slate-200 transition-colors cursor-pointer shrink-0"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <button
                onClick={handleNavigateToTransactions}
                className="text-xs font-bold text-amber-800 hover:text-amber-900 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>Lihat Semua Riwayat ({transactions.length})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleNavigateToPos}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>Buka Mesin Kasir POS</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
