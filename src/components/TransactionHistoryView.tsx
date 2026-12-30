import React, { useState, useMemo } from 'react';
import { Transaksi, UserSession, DetailTransaksi } from '../types';
import { formatRupiah, formatDateTime, getLocalDateString, toLocalDateKey, resolveCashierName } from '../utils/formatters';
import { exportTransactionsCSV } from '../utils/backupExport';
import { 
  Receipt, 
  Calendar, 
  Search, 
  Filter, 
  Download, 
  Printer, 
  Eye, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  TrendingUp, 
  ShoppingBag, 
  Wallet, 
  RotateCcw,
  User,
  Clock,
  CreditCard,
  Package
} from 'lucide-react';

interface TransactionHistoryViewProps {
  transactions: Transaksi[];
  currentUser: UserSession | null;
  onSelectTransactionReceipt: (trx: Transaksi) => void;
}

export const TransactionHistoryView: React.FC<TransactionHistoryViewProps> = ({
  transactions,
  currentUser,
  onSelectTransactionReceipt,
}) => {
  const isPemilik = currentUser?.role === 'pemilik';

  // Date range state (WIB/local safe)
  const todayStr = getLocalDateString();
  const [periodeAwal, setPeriodeAwal] = useState<string>(todayStr);
  const [periodeAkhir, setPeriodeAkhir] = useState<string>(todayStr);
  const [activePreset, setActivePreset] = useState<'today' | '7days' | 'month' | 'all' | 'custom'>('today');

  // Payment method filter: 'SEMUA' | 'TUNAI' | 'KASBON'
  const [filterMetode, setFilterMetode] = useState<'SEMUA' | 'TUNAI' | 'KASBON'>('SEMUA');

  // Search query (invoice, customer name, item name)
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Pagination state (15 items per page)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 15;

  // Selected transaction for Detail Modal
  const [detailTransaction, setDetailTransaction] = useState<Transaksi | null>(null);

  // Quick Preset Handlers
  const handleSetToday = () => {
    setPeriodeAwal(todayStr);
    setPeriodeAkhir(todayStr);
    setActivePreset('today');
    setCurrentPage(1);
  };

  const handleSet7Days = () => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    setPeriodeAwal(getLocalDateString(d));
    setPeriodeAkhir(todayStr);
    setActivePreset('7days');
    setCurrentPage(1);
  };

  const handleSetThisMonth = () => {
    const d = new Date();
    const firstDay = new Date(d.getFullYear(), d.getMonth(), 1);
    setPeriodeAwal(getLocalDateString(firstDay));
    setPeriodeAkhir(todayStr);
    setActivePreset('month');
    setCurrentPage(1);
  };

  const handleSetAll = () => {
    setPeriodeAwal('');
    setPeriodeAkhir('');
    setActivePreset('all');
    setCurrentPage(1);
  };

  const handleCustomDateChange = (start: string, end: string) => {
    setPeriodeAwal(start);
    setPeriodeAkhir(end);
    setActivePreset('custom');
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    handleSetToday();
    setFilterMetode('SEMUA');
    setSearchQuery('');
  };

  const isFilterActive = activePreset !== 'today' || filterMetode !== 'SEMUA' || searchQuery.trim() !== '';

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    let start = periodeAwal;
    let end = periodeAkhir;
    if (start && end && start > end) {
      [start, end] = [end, start];
    }

    return transactions.filter((t) => {
      const trxDateStr = toLocalDateKey(t.tanggalTransaksi || t.date || '');

      // Date filter
      if (activePreset !== 'all') {
        if (start && trxDateStr < start) return false;
        if (end && trxDateStr > end) return false;
      }

      // Payment method filter
      const method = t.metodePembayaran || t.paymentMethod;
      if (filterMetode !== 'SEMUA' && method !== filterMetode) {
        return false;
      }

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const invoiceMatch = (t.invoiceNo || t.idTransaksi || t.id || '').toLowerCase().includes(q);
        const customerMatch = (t.customerName || t.namaPelanggan || 'Pelanggan Umum').toLowerCase().includes(q);
        const details = t.details || t.items || [];
        const itemMatch = details.some((item) =>
          (item.namaBarang || item.name || '').toLowerCase().includes(q)
        );

        if (!invoiceMatch && !customerMatch && !itemMatch) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      const dateA = new Date(a.tanggalTransaksi || a.date).getTime();
      const dateB = new Date(b.tanggalTransaksi || b.date).getTime();
      return dateB - dateA;
    });
  }, [transactions, activePreset, periodeAwal, periodeAkhir, filterMetode, searchQuery]);

  // Dynamic KPI calculations based on filtered transactions
  const kpiData = useMemo(() => {
    let totalOmset = 0;
    let omsetTunai = 0;
    let omsetKasbon = 0;
    let totalItems = 0;
    let totalProfit = 0;
    let totalCost = 0;

    for (const t of filteredTransactions) {
      const amount = t.totalHarga ?? t.totalAmount ?? 0;
      const profit = t.profit ?? 0;
      const cost = t.totalCost ?? (amount - profit);
      const method = t.metodePembayaran || t.paymentMethod;

      totalOmset += amount;
      totalProfit += profit;
      totalCost += cost;

      if (method === 'TUNAI') {
        omsetTunai += amount;
      } else {
        omsetKasbon += amount;
      }

      const details = t.details || t.items || [];
      const itemsInTrx = details.reduce((sum, d) => sum + (d.jumlah ?? d.qty ?? 1), 0);
      totalItems += itemsInTrx;
    }

    const marginPercent = totalOmset > 0 ? ((totalProfit / totalOmset) * 100).toFixed(1) : '0';

    return {
      count: filteredTransactions.length,
      totalOmset,
      omsetTunai,
      omsetKasbon,
      totalItems,
      totalProfit,
      totalCost,
      marginPercent,
    };
  }, [filteredTransactions]);

  // Pagination slicing
  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage) || 1;
  const paginatedTransactions = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredTransactions.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredTransactions, currentPage, itemsPerPage]);

  // Handle Export CSV
  const handleExportCSV = () => {
    // kasir role strictly passes includeProfit = false
    exportTransactionsCSV(filteredTransactions, isPemilik);
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Export Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-amber-100 text-amber-800 rounded-lg">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                Riwayat Transaksi Penjualan
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar nota penjualan kasir, rincian belanja, dan cetak ulang struk thermal
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleExportCSV}
            disabled={filteredTransactions.length === 0}
            title={isPemilik ? 'Ekspor transaksi lengkap beserta laba ke CSV' : 'Ekspor data transaksi ke CSV'}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span>Ekspor Hasil Filter (.CSV)</span>
          </button>
        </div>
      </div>

      {/* KPI Cards: 3 for Kasir, 4 for Pemilik (Estimasi Laba Bersih strictly hidden from Kasir) */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${isPemilik ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
        {/* KPI 1: Total Transaksi */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Transaksi</span>
            <div className="p-2 bg-blue-50 text-blue-700 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {kpiData.count} <span className="text-xs font-normal text-slate-500">Nota</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Transaksi sesuai kriteria filter aktif
          </p>
        </div>

        {/* KPI 2: Total Omset Penjualan */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Nilai Penjualan</span>
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {formatRupiah(kpiData.totalOmset)}
          </p>
          <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-600">
            <span className="text-emerald-700 font-medium">Tunai: {formatRupiah(kpiData.omsetTunai)}</span>
            <span className="text-slate-300">&bull;</span>
            <span className="text-amber-800 font-medium">Kasbon: {formatRupiah(kpiData.omsetKasbon)}</span>
          </div>
        </div>

        {/* KPI 3: Total Barang Terjual */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Barang Terjual</span>
            <div className="p-2 bg-amber-50 text-amber-800 rounded-lg">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {kpiData.totalItems} <span className="text-xs font-normal text-slate-500">Item fisik</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Akumulasi kuantitas produk keluar
          </p>
        </div>

        {/* KPI 4: Estimasi Laba Bersih (KHUSUS PEMILIK TOKO) */}
        {isPemilik && (
          <div className="bg-white rounded-xl border border-amber-300/80 p-4 shadow-2xs relative overflow-hidden bg-gradient-to-br from-amber-50/40 via-white to-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-amber-900">Estimasi Laba Bersih</span>
                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                  Pemilik
                </span>
              </div>
              <div className="p-2 bg-amber-100 text-amber-800 rounded-lg">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-emerald-700 mt-2 tabular-nums">
              {formatRupiah(kpiData.totalProfit)}
            </p>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-600">
              <span className="text-emerald-700 font-semibold">Margin ~{kpiData.marginPercent}%</span>
              <span className="text-slate-300">&bull;</span>
              <span className="text-slate-500">HPP: {formatRupiah(kpiData.totalCost)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Preset Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 mr-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              Periode:
            </span>
            <button
              onClick={handleSetToday}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                activePreset === 'today'
                  ? 'bg-amber-400 text-slate-900 border-amber-500 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Hari Ini
            </button>
            <button
              onClick={handleSet7Days}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                activePreset === '7days'
                  ? 'bg-amber-400 text-slate-900 border-amber-500 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              7 Hari Terakhir
            </button>
            <button
              onClick={handleSetThisMonth}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                activePreset === 'month'
                  ? 'bg-amber-400 text-slate-900 border-amber-500 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Bulan Ini
            </button>
            <button
              onClick={handleSetAll}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                activePreset === 'all'
                  ? 'bg-amber-400 text-slate-900 border-amber-500 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Semua Data
            </button>
          </div>

          {/* Payment Method Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Metode:</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(['SEMUA', 'TUNAI', 'KASBON'] as const).map((method) => (
                <button
                  key={method}
                  onClick={() => {
                    setFilterMetode(method);
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                    filterMetode === method
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {method === 'SEMUA' ? 'Semua' : method}
                </button>
              ))}
            </div>

            {isFilterActive && (
              <button
                onClick={handleResetFilters}
                title="Reset Semua Filter"
                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Date Inputs & Search Query */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
          <div className="sm:col-span-5 flex items-center gap-2">
            <div className="flex-1">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={periodeAwal}
                onChange={(e) => handleCustomDateChange(e.target.value, periodeAkhir)}
                className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white"
              />
            </div>
            <span className="text-slate-400 mt-4">&ndash;</span>
            <div className="flex-1">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={periodeAkhir}
                onChange={(e) => handleCustomDateChange(periodeAwal, e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white"
              />
            </div>
          </div>

          <div className="sm:col-span-7">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Cari No. Nota, Pelanggan, atau Nama Barang
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Ketik nomor nota (TRX-...), nama warga/pembeli, atau nama sembako..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Transaction List: Table for Desktop & Cards for Mobile */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Receipt className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              Tidak Ada Transaksi Ditemukan
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              Tidak ada data penjualan yang cocok dengan filter tanggal, metode pembayaran, atau kata kunci pencarian.
            </p>
            {isFilterActive && (
              <button
                onClick={handleResetFilters}
                className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filter ke Hari Ini</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">No. Nota &amp; Jam</th>
                    <th className="py-3 px-4">Pelanggan</th>
                    <th className="py-3 px-4">Metode Bayar</th>
                    <th className="py-3 px-4">Ringkasan Barang</th>
                    <th className="py-3 px-4 text-right">Total Belanja</th>
                    {isPemilik && (
                      <th className="py-3 px-4 text-right bg-amber-50/50 text-amber-900">
                        Estimasi Laba
                      </th>
                    )}
                    <th className="py-3 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedTransactions.map((trx) => {
                    const invoice = trx.invoiceNo || trx.idTransaksi || trx.id;
                    const dateFormatted = formatDateTime(trx.tanggalTransaksi || trx.date);
                    const customer = trx.customerName || trx.namaPelanggan || 'Pelanggan Umum';
                    const method = trx.metodePembayaran || trx.paymentMethod;
                    const totalAmount = trx.totalHarga ?? trx.totalAmount ?? 0;
                    const profit = trx.profit ?? 0;
                    const details = trx.details || trx.items || [];
                    const itemCount = details.reduce((sum, item) => sum + (item.jumlah ?? item.qty ?? 1), 0);
                    const itemPreview = details
                      .map((item) => `${item.namaBarang || item.name} (${item.jumlah ?? item.qty}x)`)
                      .join(', ');

                    return (
                      <tr key={trx.idTransaksi || trx.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 align-top">
                          <p className="font-bold text-slate-900 font-mono">{invoice}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {dateFormatted}
                          </p>
                        </td>

                        <td className="py-3 px-4 align-top">
                          <div className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-semibold text-slate-800">{customer}</span>
                          </div>
                        </td>

                        <td className="py-3 px-4 align-top">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                              method === 'TUNAI'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {method}
                          </span>
                        </td>

                        <td className="py-3 px-4 align-top max-w-xs">
                          <p className="font-semibold text-slate-800">
                            {itemCount} <span className="font-normal text-slate-500">item total</span>
                          </p>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5" title={itemPreview}>
                            {itemPreview}
                          </p>
                        </td>

                        <td className="py-3 px-4 text-right align-top">
                          <p className="font-bold text-slate-900 tabular-nums">
                            {formatRupiah(totalAmount)}
                          </p>
                          {method === 'TUNAI' && (
                            <p className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                              Kembali: {formatRupiah(trx.kembalian ?? trx.change ?? 0)}
                            </p>
                          )}
                        </td>

                        {isPemilik && (
                          <td className="py-3 px-4 text-right align-top bg-amber-50/30">
                            <p className="font-bold text-emerald-700 tabular-nums">
                              +{formatRupiah(profit)}
                            </p>
                            <p className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                              Modal: {formatRupiah(trx.totalCost ?? (totalAmount - profit))}
                            </p>
                          </td>
                        )}

                        <td className="py-3 px-4 text-center align-top">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => setDetailTransaction(trx)}
                              title="Lihat Detail Item Belanja"
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onSelectTransactionReceipt(trx)}
                              title="Cetak Struk Thermal 58mm/80mm"
                              className="p-1.5 text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 transition-colors cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="block md:hidden divide-y divide-slate-100">
              {paginatedTransactions.map((trx) => {
                const invoice = trx.invoiceNo || trx.idTransaksi || trx.id;
                const dateFormatted = formatDateTime(trx.tanggalTransaksi || trx.date);
                const customer = trx.customerName || trx.namaPelanggan || 'Pelanggan Umum';
                const method = trx.metodePembayaran || trx.paymentMethod;
                const totalAmount = trx.totalHarga ?? trx.totalAmount ?? 0;
                const profit = trx.profit ?? 0;
                const details = trx.details || trx.items || [];
                const itemCount = details.reduce((sum, item) => sum + (item.jumlah ?? item.qty ?? 1), 0);

                return (
                  <div key={trx.idTransaksi || trx.id} className="p-3.5 space-y-2 hover:bg-slate-50">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 font-mono text-xs">{invoice}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          method === 'TUNAI'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {method}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>{dateFormatted}</span>
                      <span className="font-semibold text-slate-800">{customer}</span>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                      <div>
                        <p className="text-[11px] text-slate-500">{itemCount} macam barang</p>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatRupiah(totalAmount)}
                        </p>
                      </div>

                      {isPemilik && (
                        <div className="text-right">
                          <p className="text-[10px] text-slate-500">Estimasi Laba</p>
                          <p className="text-xs font-bold text-emerald-700 tabular-nums">
                            +{formatRupiah(profit)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => setDetailTransaction(trx)}
                        className="py-1.5 px-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Rincian</span>
                      </button>
                      <button
                        onClick={() => onSelectTransactionReceipt(trx)}
                        className="py-1.5 px-2 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Cetak Struk</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Controls */}
            <div className="p-3 border-t border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
              <div>
                Menampilkan <span className="font-bold text-slate-900">{(currentPage - 1) * itemsPerPage + 1}</span> &ndash;{' '}
                <span className="font-bold text-slate-900">
                  {Math.min(currentPage * itemsPerPage, filteredTransactions.length)}
                </span>{' '}
                dari <span className="font-bold text-slate-900">{filteredTransactions.length}</span> transaksi
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 py-1 font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg">
                  Hal {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Detail Transaction Modal */}
      {detailTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-4 bg-amber-400 border-b border-amber-500/40 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Rincian Nota Transaksi
                </h3>
                <p className="text-xs font-mono font-bold text-slate-800 mt-0.5">
                  {detailTransaction.invoiceNo || detailTransaction.idTransaksi || detailTransaction.id}
                </p>
              </div>
              <button
                onClick={() => setDetailTransaction(null)}
                className="p-1 text-slate-800 hover:text-slate-950 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Meta Info */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Waktu Transaksi</span>
                  <span className="font-semibold text-slate-800">
                    {formatDateTime(detailTransaction.tanggalTransaksi || detailTransaction.date)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Metode Pembayaran</span>
                  <span className="font-bold text-slate-900">
                    {detailTransaction.metodePembayaran || detailTransaction.paymentMethod}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Pelanggan</span>
                  <span className="font-semibold text-slate-800">
                    {detailTransaction.customerName || detailTransaction.namaPelanggan || 'Pelanggan Umum'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Operator / Kasir</span>
                  <span className="font-semibold text-slate-800">
                    {resolveCashierName(detailTransaction.idPengguna)}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Daftar Barang Belanjaan
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-600 font-bold text-[10px] uppercase border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Nama Barang</th>
                        <th className="py-2 px-3 text-center">Qty</th>
                        <th className="py-2 px-3 text-right">Harga</th>
                        <th className="py-2 px-3 text-right">Subtotal</th>
                        {isPemilik && (
                          <th className="py-2 px-3 text-right bg-amber-50/80 text-amber-900">
                            Laba
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(detailTransaction.details || detailTransaction.items || []).map((item, idx) => {
                        const qty = item.jumlah ?? item.qty ?? 1;
                        const price = item.hargaSatuan ?? item.sellPrice ?? 0;
                        const cost = item.hargaBeli ?? item.costPrice ?? 0;
                        const subtotal = item.subtotal ?? (qty * price);
                        const itemProfit = (price - cost) * qty;

                        return (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2 px-3">
                              <p className="font-semibold text-slate-900">{item.namaBarang || item.name}</p>
                              {isPemilik && (
                                <p className="text-[10px] text-slate-400">Modal: {formatRupiah(cost)}/item</p>
                              )}
                            </td>
                            <td className="py-2 px-3 text-center tabular-nums">{qty}</td>
                            <td className="py-2 px-3 text-right tabular-nums">{formatRupiah(price)}</td>
                            <td className="py-2 px-3 text-right font-bold text-slate-900 tabular-nums">
                              {formatRupiah(subtotal)}
                            </td>
                            {isPemilik && (
                              <td className="py-2 px-3 text-right font-semibold text-emerald-700 tabular-nums bg-amber-50/40">
                                +{formatRupiah(itemProfit)}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payment Summary */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Total Belanja:</span>
                  <span className="font-bold text-slate-900 text-sm tabular-nums">
                    {formatRupiah(detailTransaction.totalHarga ?? detailTransaction.totalAmount ?? 0)}
                  </span>
                </div>
                {(detailTransaction.metodePembayaran === 'TUNAI' || detailTransaction.paymentMethod === 'TUNAI') && (
                  <>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Uang Diterima:</span>
                      <span className="tabular-nums">
                        {formatRupiah(detailTransaction.jumlahBayar ?? detailTransaction.cashReceived ?? 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Uang Kembalian:</span>
                      <span className="font-semibold text-emerald-700 tabular-nums">
                        {formatRupiah(detailTransaction.kembalian ?? detailTransaction.change ?? 0)}
                      </span>
                    </div>
                  </>
                )}
                {isPemilik && (
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-amber-900 font-bold bg-amber-100/50 -mx-3 -mb-3 p-3 rounded-b-xl">
                    <span>Estimasi Laba Bersih Toko:</span>
                    <span className="text-emerald-700 text-sm tabular-nums">
                      +{formatRupiah(detailTransaction.profit ?? 0)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailTransaction(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const currentTrx = detailTransaction;
                  setDetailTransaction(null);
                  onSelectTransactionReceipt(currentTrx);
                }}
                className="px-4 py-2 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-xl transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Ulang Struk</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
