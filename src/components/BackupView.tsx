import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Barang, Transaksi, Kasbon, Pelanggan, UserSession } from '../types';
import { 
  exportDatabaseToJSON, 
  exportTransactionsCSV, 
  exportProductsCSV, 
  exportKasbonCSV, 
  validateBackupJSON, 
  ValidationResult 
} from '../utils/backupExport';
import { 
  Database, 
  Download, 
  Upload, 
  FileSpreadsheet, 
  AlertTriangle, 
  CheckCircle2, 
  Cloud, 
  CloudOff, 
  ShieldAlert, 
  Clock, 
  FileText, 
  RefreshCw, 
  ArrowRight,
  HardDriveDownload,
  Info,
  Package,
  Receipt,
  BookOpen,
  FolderTree
} from 'lucide-react';

interface BackupViewProps {
  products: Barang[];
  transactions: Transaksi[];
  kasbonList: Kasbon[];
  categories: string[];
  pelangganList?: Pelanggan[];
  currentUser: UserSession | null;
  firebaseStatus: 'connected' | 'connecting' | 'offline' | 'error';
  onRestoreData: (restoredData: {
    products: Barang[];
    transactions: Transaksi[];
    kasbon: Kasbon[];
    categories?: string[];
    pelanggan?: Pelanggan[];
  }) => Promise<void>;
  showToast: (msg: string) => void;
}

const BACKUP_STORAGE_KEY = 'simpos_last_backup_time';

export const BackupView: React.FC<BackupViewProps> = ({
  products,
  transactions,
  kasbonList,
  categories,
  pelangganList = [],
  currentUser,
  firebaseStatus,
  onRestoreData,
  showToast,
}) => {
  const navigate = useNavigate();
  const isPemilik = currentUser?.role === 'pemilik';

  // Last backup timestamp from localStorage
  const [lastBackupTime, setLastBackupTime] = useState<string | null>(() => {
    return localStorage.getItem(BACKUP_STORAGE_KEY);
  });

  // Restore file state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [hasAgreedWarning, setHasAgreedWarning] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);

  // If not Pemilik, show access restricted screen (defensive fallback)
  if (!isPemilik) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-4 shadow-sm">
        <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Akses Dibatasi: Khusus Pemilik Toko
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          Menu <strong>Backup &amp; Pemulihan Database</strong> memuat data rahasia dan tindakan berisiko tinggi sehingga hanya dapat diakses oleh akun Pemilik Toko (Owner).
        </p>
        <div className="pt-2">
          <button
            onClick={() => navigate('/kasir')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-xl transition-all cursor-pointer shadow-2xs"
          >
            <span>Kembali ke Kasir POS</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Handle Full JSON Backup Download
  const handleDownloadJSON = () => {
    if (!currentUser) return;

    try {
      const filename = exportDatabaseToJSON({
        products,
        transactions,
        kasbon: kasbonList,
        categories,
        pelanggan: pelangganList,
        currentUser,
        isCloudConnected: firebaseStatus === 'connected',
      });

      const nowISO = new Date().toISOString();
      localStorage.setItem(BACKUP_STORAGE_KEY, nowISO);
      setLastBackupTime(nowISO);
      showToast(`Berkas cadangan "${filename}" berhasil diunduh!`);
    } catch (err) {
      console.error(err);
      showToast('Gagal membuat berkas backup JSON.');
    }
  };

  // Handle CSV Exports
  const handleExportTransactionsCSV = () => {
    try {
      const filename = exportTransactionsCSV(transactions, true);
      showToast(`Riwayat transaksi diekspor ke "${filename}".`);
    } catch (err) {
      console.error(err);
      showToast('Gagal mengekspor riwayat transaksi.');
    }
  };

  const handleExportProductsCSV = () => {
    try {
      const filename = exportProductsCSV(products, true);
      showToast(`Data stok & kulakan diekspor ke "${filename}".`);
    } catch (err) {
      console.error(err);
      showToast('Gagal mengekspor data stok produk.');
    }
  };

  const handleExportKasbonCSV = () => {
    try {
      const filename = exportKasbonCSV(kasbonList);
      showToast(`Buku kasbon piutang diekspor ke "${filename}".`);
    } catch (err) {
      console.error(err);
      showToast('Gagal mengekspor buku kasbon.');
    }
  };

  // Handle File Input Change for Restore
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setSelectedFile(file);
    setIsParsing(true);
    setValidationResult(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const result = validateBackupJSON(content);
      setValidationResult(result);
      setIsParsing(false);
    };
    reader.onerror = () => {
      setValidationResult({
        isValid: false,
        error: 'Gagal membaca berkas dari perangkat Anda.',
      });
      setIsParsing(false);
    };
    reader.readAsText(file);
  };

  // Execute Restore
  const handleExecuteRestore = async () => {
    if (!validationResult?.isValid || !validationResult.data) return;

    setIsRestoring(true);
    try {
      await onRestoreData({
        products: validationResult.data.products,
        transactions: validationResult.data.transactions,
        kasbon: validationResult.data.kasbon,
        categories: validationResult.data.categories,
        pelanggan: validationResult.data.pelanggan,
      });

      setShowConfirmModal(false);
      setSelectedFile(null);
      setValidationResult(null);
      setHasAgreedWarning(false);
      showToast('Database berhasil dipulihkan secara aman!');
    } catch (err) {
      console.error(err);
      showToast(`Gagal memulihkan database: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsRestoring(false);
    }
  };

  // Format last backup time display
  const formattedLastBackup = lastBackupTime
    ? new Date(lastBackupTime).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Belum pernah diunduh';

  return (
    <div className="space-y-6">
      {/* Top Banner & Metadata */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2.5 bg-amber-400 text-slate-900 rounded-xl shadow-2xs shrink-0">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                  Backup &amp; Pemulihan Database Warung
                </h1>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                  Akses Khusus Pemilik
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Unduh salinan cadangan lengkap, ekspor format Excel/Spreadsheet, dan pulihkan data toko secara aman.
              </p>
            </div>
          </div>

          {/* Sync & Backup Metadata Badge */}
          <div className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-200 p-3 rounded-xl text-xs">
            <div className="flex items-center gap-2">
              {firebaseStatus === 'connected' ? (
                <span className="flex items-center gap-1.5 font-bold text-emerald-700">
                  <Cloud className="w-4 h-4 text-emerald-600" />
                  <span>Cloud Firestore Terhubung</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 font-bold text-amber-800">
                  <CloudOff className="w-4 h-4 text-amber-600" />
                  <span>Mode Penyimpanan Lokal</span>
                </span>
              )}
            </div>
            <span className="text-slate-300 hidden sm:inline">&bull;</span>
            <div className="flex items-center gap-1.5 text-slate-600">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Backup Terakhir: <strong className="text-slate-800">{formattedLastBackup}</strong></span>
            </div>
          </div>
        </div>

        {/* Database Stats Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50/70 border border-slate-100">
            <Package className="w-4 h-4 text-blue-600" />
            <div>
              <span className="text-slate-500 text-[10px] uppercase font-bold block">Produk &amp; Stok</span>
              <span className="font-bold text-slate-900 tabular-nums">{products.length} Barang</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50/70 border border-slate-100">
            <Receipt className="w-4 h-4 text-emerald-600" />
            <div>
              <span className="text-slate-500 text-[10px] uppercase font-bold block">Riwayat Transaksi</span>
              <span className="font-bold text-slate-900 tabular-nums">{transactions.length} Nota</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50/70 border border-slate-100">
            <BookOpen className="w-4 h-4 text-amber-600" />
            <div>
              <span className="text-slate-500 text-[10px] uppercase font-bold block">Buku Kasbon</span>
              <span className="font-bold text-slate-900 tabular-nums">{kasbonList.length} Catatan</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50/70 border border-slate-100">
            <FolderTree className="w-4 h-4 text-purple-600" />
            <div>
              <span className="text-slate-500 text-[10px] uppercase font-bold block">Kategori Barang</span>
              <span className="font-bold text-slate-900 tabular-nums">{categories.length} Kategori</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Main Functional Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* CARD 1: Full Database Backup (.JSON) */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <HardDriveDownload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 leading-tight">
                1. Unduh Backup Database (.JSON)
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Snapshot lengkap seluruh data operasional toko (stok, harga modal, riwayat nota transaksi, cicilan kasbon, dan kategori) dalam satu berkas terstruktur.
              </p>
            </div>

            <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200/70 text-[11px] text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                Format Rekomendasi
              </p>
              <p className="text-amber-800/90 leading-relaxed">
                Gunakan berkas ini untuk memulihkan seluruh data secara instan jika Anda berpindah perangkat atau mengganti database.
              </p>
            </div>
          </div>

          <div className="pt-5 mt-4 border-t border-slate-100">
            <button
              onClick={handleDownloadJSON}
              className="w-full py-2.5 px-4 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 active:scale-98 rounded-xl transition-all cursor-pointer shadow-xs flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Unduh File Backup JSON</span>
            </button>
            <p className="text-[10px] text-slate-400 text-center mt-2">
              Nama berkas: backup-warung-rm-YYYY-MM-DD_HH-mm.json
            </p>
          </div>
        </div>

        {/* CARD 2: Excel / Spreadsheet CSV Exports */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 leading-tight">
                2. Ekspor Spreadsheet (.CSV)
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Ekspor tabel data terpisah yang kompatibel dengan Microsoft Excel dan Google Sheets (dilengkapi header UTF-8 BOM agar rapi dan tidak berantakan).
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <button
                onClick={handleExportTransactionsCSV}
                className="w-full text-left py-2 px-3 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Receipt className="w-3.5 h-3.5 text-slate-500" />
                  <span>Riwayat Transaksi &amp; Laba</span>
                </div>
                <Download className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                onClick={handleExportProductsCSV}
                className="w-full text-left py-2 px-3 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Package className="w-3.5 h-3.5 text-slate-500" />
                  <span>Data Stok &amp; Harga Modal</span>
                </div>
                <Download className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                onClick={handleExportKasbonCSV}
                className="w-full text-left py-2 px-3 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                  <span>Buku Kasbon &amp; Piutang</span>
                </div>
                <Download className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          </div>

          <div className="pt-4 mt-3 border-t border-slate-100">
            <p className="text-[10px] text-slate-500 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Memuat seluruh rincian modal dan laba khusus akun Pemilik.</span>
            </p>
          </div>
        </div>

        {/* CARD 3: Restore Database (.JSON) */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 leading-tight">
                3. Pulihkan Data dari JSON
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Unggah berkas backup JSON yang pernah diunduh sebelumnya untuk memulihkan seluruh katalog barang, transaksi, dan kasbon.
              </p>
            </div>

            {/* File Dropzone / Selector */}
            <div className="pt-1">
              <label className="border-2 border-dashed border-slate-300 hover:border-amber-400 bg-slate-50 hover:bg-amber-50/30 rounded-xl p-3.5 flex flex-col items-center justify-center cursor-pointer transition-colors text-center">
                <Upload className="w-6 h-6 text-slate-400 mb-1" />
                <span className="text-xs font-bold text-slate-800">
                  {selectedFile ? selectedFile.name : 'Pilih Berkas Backup (.json)'}
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">
                  Klik untuk mencari berkas di perangkat Anda
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {/* Validation State & Preview Summary */}
            {isParsing && (
              <div className="p-3 bg-slate-50 rounded-xl text-center text-xs text-slate-600 flex items-center justify-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
                <span>Memvalidasi struktur berkas...</span>
              </div>
            )}

            {validationResult && !validationResult.isValid && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Berkas Tidak Valid</span>
                </div>
                <p className="text-[11px] text-rose-700 leading-relaxed">
                  {validationResult.error}
                </p>
              </div>
            )}

            {validationResult && validationResult.isValid && validationResult.counts && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 space-y-2">
                <div className="font-bold flex items-center gap-1.5 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Struktur Berkas Valid &amp; Siap</span>
                </div>
                <div className="grid grid-cols-2 gap-1 text-[11px] text-emerald-800/90 pt-1 border-t border-emerald-200">
                  <div>&bull; Produk: <strong>{validationResult.counts.products}</strong></div>
                  <div>&bull; Transaksi: <strong>{validationResult.counts.transactions}</strong></div>
                  <div>&bull; Kasbon: <strong>{validationResult.counts.kasbon}</strong></div>
                  <div>&bull; Kategori: <strong>{validationResult.counts.categories}</strong></div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100">
            <button
              onClick={() => setShowConfirmModal(true)}
              disabled={!validationResult?.isValid || isRestoring}
              className="w-full py-2.5 px-4 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 active:scale-98 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer shadow-xs flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${isRestoring ? 'animate-spin' : ''}`} />
              <span>Lanjutkan Pemulihan Data</span>
            </button>
            <p className="text-[10px] text-slate-400 text-center mt-2">
              Membutuhkan konfirmasi ganda sebelum eksekusi
            </p>
          </div>
        </div>

      </div>

      {/* Double Confirmation Modal for Restore */}
      {showConfirmModal && validationResult?.isValid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-left space-y-4 border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Konfirmasi Pemulihan Database
                </h3>
                <p className="text-xs text-rose-600 font-semibold mt-0.5">
                  Tindakan penting &amp; berdampak menyeluruh
                </p>
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1.5 leading-relaxed">
              <p className="font-bold">Perhatian Pemilik Toko:</p>
              <p>
                Pemulihan data akan memperbarui katalog produk, riwayat nota transaksi, dan catatan kasbon yang ada dengan isi berkas backup:{' '}
                <strong>{selectedFile?.name}</strong>.
              </p>
              <p className="text-[11px] text-rose-800">
                Data yang sedang aktif akan disinkronkan langsung ke Cloud Firestore &amp; penyimpanan lokal.
              </p>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
              <span className="font-bold text-slate-700 block">Rincian Data yang Akan Dipulihkan:</span>
              <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600">
                <span>&bull; Produk: {validationResult.counts?.products} barang</span>
                <span>&bull; Transaksi: {validationResult.counts?.transactions} nota</span>
                <span>&bull; Kasbon: {validationResult.counts?.kasbon} catatan</span>
                <span>&bull; Kategori: {validationResult.counts?.categories} kategori</span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 cursor-pointer text-xs text-slate-700">
              <input
                type="checkbox"
                checked={hasAgreedWarning}
                onChange={(e) => setHasAgreedWarning(e.target.checked)}
                className="mt-0.5 rounded text-amber-500 focus:ring-amber-400"
              />
              <span>
                Saya telah memahami risiko ini dan memastikan berkas cadangan ini adalah data yang benar.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmModal(false);
                  setHasAgreedWarning(false);
                }}
                disabled={isRestoring}
                className="py-2.5 px-4 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                Batalkan
              </button>
              <button
                type="button"
                onClick={handleExecuteRestore}
                disabled={!hasAgreedWarning || isRestoring}
                className="py-2.5 px-4 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-98 rounded-xl transition-all cursor-pointer shadow-sm disabled:bg-slate-300 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
              >
                {isRestoring ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Memulihkan...</span>
                  </>
                ) : (
                  <span>Ya, Pulihkan Sekarang</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
