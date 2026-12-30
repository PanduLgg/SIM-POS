import { Barang, Transaksi, Kasbon, Pelanggan, UserSession } from '../types';
import { formatDate, formatDateTime, resolveCashierName } from './formatters';

// Helper to format date strings for filenames (YYYY-MM-DD_HH-mm)
export function getFormattedTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}_${hours}-${minutes}`;
}

export function getFormattedDate(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  return `${year}-${month}-${day}`;
}

// Browser file download trigger
export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================================================
// 1. JSON FULL DATABASE BACKUP (Khusus Pemilik Toko)
// ============================================================================

export interface BackupPayload {
  products: Barang[];
  transactions: Transaksi[];
  kasbon: Kasbon[];
  categories: string[];
  pelanggan?: Pelanggan[];
  currentUser: UserSession;
  isCloudConnected: boolean;
}

export function exportDatabaseToJSON(payload: BackupPayload): string {
  const pelanggan = payload.pelanggan ?? [];
  const exportObject = {
    app: 'SIM-POS Warung RM',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    exportedBy: payload.currentUser.name,
    exportedRole: payload.currentUser.role,
    source: payload.isCloudConnected ? 'firestore' : 'local',
    counts: {
      products: payload.products.length,
      transactions: payload.transactions.length,
      kasbon: payload.kasbon.length,
      categories: payload.categories.length,
      pelanggan: pelanggan.length,
    },
    data: {
      products: payload.products,
      categories: payload.categories,
      transactions: payload.transactions,
      kasbon: payload.kasbon,
      pelanggan,
    },
  };

  const jsonString = JSON.stringify(exportObject, null, 2);
  const filename = `backup-warung-rm-${getFormattedTimestamp()}.json`;
  triggerFileDownload(filename, jsonString, 'application/json;charset=utf-8;');
  return filename;
}

// ============================================================================
// 2. CSV EXPORT UTILITY (Excel UTF-8 BOM Compliant)
// ============================================================================

function escapeCSVField(val: string | number | undefined | null): string {
  if (val === null || val === undefined) return '""';
  const str = String(val);
  // If field contains comma, quote, or newline, escape quotes and wrap in quotes
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const BOM = '\uFEFF'; // UTF-8 Byte Order Mark for Microsoft Excel compatibility
  const headerLine = headers.map(escapeCSVField).join(',');
  const rowLines = rows.map((row) => row.map(escapeCSVField).join(',')).join('\n');
  const csvContent = `${BOM}${headerLine}\n${rowLines}`;

  triggerFileDownload(filename, csvContent, 'text/csv;charset=utf-8;');
}

// Preset 1: Riwayat Transaksi CSV (includeProfit = true for Pemilik, false for Kasir)
export function exportTransactionsCSV(transactions: Transaksi[], includeProfit: boolean): string {
  const headers = includeProfit
    ? [
        'No. Nota',
        'Tanggal & Waktu',
        'Metode Bayar',
        'Nama Pelanggan',
        'Kasir / User ID',
        'Total Item',
        'Total Belanja (Rp)',
        'Total Modal (Rp)',
        'Estimasi Laba (Rp)',
        'Rincian Barang',
      ]
    : [
        'No. Nota',
        'Tanggal & Waktu',
        'Metode Bayar',
        'Nama Pelanggan',
        'Kasir / User ID',
        'Total Item',
        'Total Belanja (Rp)',
        'Rincian Barang',
      ];

  const rows = transactions.map((t) => {
    const details = t.details || t.items || [];
    const totalItemQty = details.reduce((sum, item) => sum + (item.jumlah ?? item.qty ?? 1), 0);
    const itemSummary = details
      .map((item) => `${item.namaBarang || item.name} (${item.jumlah ?? item.qty}x)`)
      .join('; ');

    const dateFormatted = formatDateTime(t.tanggalTransaksi || t.date || '');
    const cashierDisplay = resolveCashierName(t.idPengguna);

    if (includeProfit) {
      return [
        t.invoiceNo || t.idTransaksi || t.id,
        dateFormatted,
        t.metodePembayaran || t.paymentMethod,
        t.customerName || t.namaPelanggan || 'Pelanggan Umum',
        cashierDisplay,
        totalItemQty,
        t.totalHarga ?? t.totalAmount ?? 0,
        t.totalCost ?? 0,
        t.profit ?? 0,
        itemSummary,
      ];
    }

    return [
      t.invoiceNo || t.idTransaksi || t.id,
      dateFormatted,
      t.metodePembayaran || t.paymentMethod,
      t.customerName || t.namaPelanggan || 'Pelanggan Umum',
      cashierDisplay,
      totalItemQty,
      t.totalHarga ?? t.totalAmount ?? 0,
      itemSummary,
    ];
  });

  const filename = `laporan-transaksi-warung-rm-${getFormattedDate()}.csv`;
  exportToCSV(filename, headers, rows);
  return filename;
}

// Preset 2: Data Stok & Kulakan CSV
export function exportProductsCSV(products: Barang[], includeCostPrice: boolean): string {
  const headers = includeCostPrice
    ? [
        'Kode Barang',
        'Nama Barang',
        'Kategori',
        'Satuan',
        'Harga Modal (Rp)',
        'Harga Jual (Rp)',
        'Stok Fisik',
        'Stok Minimum',
        'Status Stok',
      ]
    : [
        'Kode Barang',
        'Nama Barang',
        'Kategori',
        'Satuan',
        'Harga Jual (Rp)',
        'Stok Fisik',
        'Stok Minimum',
        'Status Stok',
      ];

  const rows = products.map((p) => {
    const currentStock = p.stok ?? p.stock ?? 0;
    const minStock = p.batasStokMinimum ?? p.minStock ?? 5;
    const statusStok = currentStock <= 0 ? 'Habis' : currentStock <= minStock ? 'Menipis' : 'Aman';

    if (includeCostPrice) {
      return [
        p.kodeBarang || p.idBarang || p.id,
        p.namaBarang || p.name,
        p.category || p.idKategori || 'Sembako',
        p.satuan || p.unit || 'pcs',
        p.hargaBeli ?? p.costPrice ?? 0,
        p.hargaJual ?? p.sellPrice ?? 0,
        currentStock,
        minStock,
        statusStok,
      ];
    }

    return [
      p.kodeBarang || p.idBarang || p.id,
      p.namaBarang || p.name,
      p.category || p.idKategori || 'Sembako',
      p.satuan || p.unit || 'pcs',
      p.hargaJual ?? p.sellPrice ?? 0,
      currentStock,
      minStock,
      statusStok,
    ];
  });

  const filename = `data-stok-warung-rm-${getFormattedDate()}.csv`;
  exportToCSV(filename, headers, rows);
  return filename;
}

// Preset 3: Buku Kasbon CSV
export function exportKasbonCSV(kasbons: Kasbon[]): string {
  const headers = [
    'ID Kasbon',
    'Nama Pelanggan',
    'No. Telepon',
    'Alamat',
    'Tanggal Kasbon',
    'Total Kasbon (Rp)',
    'Sisa Piutang (Rp)',
    'Status',
    'Jumlah Kali Cicilan',
    'Tanggal Jatuh Tempo',
    'Ringkasan Belanja',
  ];

  const rows = kasbons.map((k) => {
    const dateFormatted = formatDate(k.tanggalKasbon || k.createdAt || '');
    const installmentsCount = (k.riwayatPembayaran || []).length;
    const statusText = k.status === 'LUNAS' || (k.sisaPiutang ?? k.totalDebt ?? 0) === 0 ? 'LUNAS' : 'BELUM LUNAS';

    return [
      k.idKasbon || k.id,
      k.namaPelanggan || k.customerName || 'Warga',
      k.phone || '-',
      k.address || '-',
      dateFormatted,
      k.jumlahKasbon ?? k.totalDebt ?? 0,
      k.sisaPiutang ?? k.totalDebt ?? 0,
      statusText,
      installmentsCount,
      k.dueDate || '-',
      k.itemsSummary || 'Belanja Warung',
    ];
  });

  const filename = `buku-kasbon-warung-rm-${getFormattedDate()}.csv`;
  exportToCSV(filename, headers, rows);
  return filename;
}

// ============================================================================
// 3. VALIDASI FILE BACKUP JSON (Untuk Fitur Restore)
// ============================================================================

export interface ValidationResult {
  isValid: boolean;
  error?: string;
  counts?: {
    products: number;
    transactions: number;
    kasbon: number;
    categories: number;
    pelanggan?: number;
  };
  data?: {
    products: Barang[];
    transactions: Transaksi[];
    kasbon: Kasbon[];
    categories: string[];
    pelanggan?: Pelanggan[];
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function validateBackupJSON(fileContent: string): ValidationResult {
  try {
    const parsed = JSON.parse(fileContent);

    if (!isRecord(parsed)) {
      return { isValid: false, error: 'File bukan format JSON yang valid.' };
    }

    // Support both direct structure and wrapped under "data"
    const dataObj = isRecord(parsed.data) ? parsed.data : parsed;

    const rawProducts = Array.isArray(dataObj.products) ? dataObj.products : [];
    const rawTransactions = Array.isArray(dataObj.transactions) ? dataObj.transactions : [];
    const rawKasbon = Array.isArray(dataObj.kasbon) ? dataObj.kasbon : [];
    const rawCategories = Array.isArray(dataObj.categories) ? dataObj.categories : [];
    const rawPelanggan = Array.isArray(dataObj.pelanggan) ? dataObj.pelanggan : [];

    // Strict schema checks to prevent corrupted payloads from crashing the UI
    for (const item of rawProducts) {
      if (
        !isRecord(item) ||
        (typeof item.namaBarang !== 'string' && typeof item.name !== 'string') ||
        !String(item.namaBarang || item.name || '').trim()
      ) {
        return {
          isValid: false,
          error: 'Struktur data produk pada file backup tidak valid atau korup (nama barang kosong).',
        };
      }
    }

    for (const item of rawTransactions) {
      if (
        !isRecord(item) ||
        (!item.idTransaksi && !item.id && !item.invoiceNo) ||
        (!Array.isArray(item.details) && !Array.isArray(item.items))
      ) {
        return {
          isValid: false,
          error: 'Struktur data transaksi pada file backup tidak valid atau korup.',
        };
      }
    }

    for (const item of rawKasbon) {
      if (
        !isRecord(item) ||
        (typeof item.namaPelanggan !== 'string' && typeof item.customerName !== 'string') ||
        !String(item.namaPelanggan || item.customerName || '').trim()
      ) {
        return {
          isValid: false,
          error: 'Struktur data kasbon pada file backup tidak valid atau korup.',
        };
      }
    }

    for (const item of rawPelanggan) {
      if (
        !isRecord(item) ||
        typeof item.namaPelanggan !== 'string' ||
        !item.namaPelanggan.trim()
      ) {
        return {
          isValid: false,
          error: 'Struktur data pelanggan pada file backup tidak valid atau korup.',
        };
      }
    }

    const products = rawProducts as Barang[];
    const transactions = rawTransactions as Transaksi[];
    const kasbon = rawKasbon as Kasbon[];
    const categories = rawCategories.filter(
      (c): c is string => typeof c === 'string' && c.trim().length > 0 && c.trim() !== 'Semua'
    );
    const pelanggan = rawPelanggan as Pelanggan[];

    if (products.length === 0 && transactions.length === 0 && kasbon.length === 0) {
      return {
        isValid: false,
        error: 'File backup tidak memuat data produk, transaksi, maupun kasbon yang valid.',
      };
    }

    return {
      isValid: true,
      counts: {
        products: products.length,
        transactions: transactions.length,
        kasbon: kasbon.length,
        categories: categories.length,
        pelanggan: pelanggan.length,
      },
      data: {
        products,
        transactions,
        kasbon,
        categories,
        pelanggan,
      },
    };
  } catch (err) {
    return {
      isValid: false,
      error: `Gagal membaca isi file JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
