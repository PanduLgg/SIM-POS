import { Barang, Kategori, Transaksi, LaporanRingkasan, DetailTransaksi } from '../types';
import { toLocalDateKey } from './formatters';

/**
 * UT-04: Validasi penambahan kategori produk
 */
export function validateCategory(
  namaKategori: string,
  existingCategories: (string | Kategori)[]
): { valid: boolean; error?: string } {
  const trimmed = namaKategori.trim();
  if (!trimmed) {
    return { valid: false, error: 'Nama kategori tidak boleh kosong' };
  }

  const normalized = trimmed.toLowerCase();
  const isDuplicate = existingCategories.some((cat) => {
    if (typeof cat === 'string') {
      return cat.toLowerCase() === normalized;
    }
    return cat.namaKategori.toLowerCase() === normalized;
  });

  if (isDuplicate) {
    return { valid: false, error: 'Kategori sudah ada' };
  }

  return { valid: true };
}

/**
 * UT-05 & UT-06: Validasi data barang (kelengkapan field & keunikan kodeBarang)
 */
export function validateBarang(
  barang: Partial<Barang>,
  existingBarang: Barang[],
  isEdit = false,
  currentId?: string
): { valid: boolean; error?: string } {
  // Required fields check
  const kode = (barang.kodeBarang || barang.barcode || '').trim();
  const nama = (barang.namaBarang || barang.name || '').trim();
  const kategori = (barang.idKategori || barang.category || '').trim();
  const satuan = (barang.satuan || barang.unit || '').trim();

  if (!kode || !nama || !kategori || !satuan) {
    return { valid: false, error: 'Semua data barang wajib diisi secara lengkap' };
  }

  const hargaBeli = barang.hargaBeli ?? barang.costPrice;
  const hargaJual = barang.hargaJual ?? barang.sellPrice;
  const stok = barang.stok ?? barang.stock;
  const batasStok = barang.batasStokMinimum ?? barang.minStock;

  if (
    hargaBeli === undefined ||
    hargaJual === undefined ||
    stok === undefined ||
    batasStok === undefined ||
    !Number.isFinite(hargaBeli) ||
    !Number.isFinite(hargaJual) ||
    !Number.isFinite(stok) ||
    !Number.isFinite(batasStok)
  ) {
    return { valid: false, error: 'Semua data barang wajib diisi secara lengkap' };
  }

  if (hargaBeli < 0 || hargaJual < 0 || stok < 0 || batasStok < 0) {
    return { valid: false, error: 'Nilai harga dan stok tidak boleh bernilai negatif' };
  }

  if (!Number.isInteger(stok) || !Number.isInteger(batasStok)) {
    return { valid: false, error: 'Stok dan batas stok minimum harus berupa bilangan bulat' };
  }

  // UT-06: Unique kodeBarang check
  const normalizedCode = kode.toLowerCase();
  const isDuplicate = existingBarang.some((b) => {
    const bId = b.idBarang || b.id;
    const bCode = (b.kodeBarang || b.barcode || '').toLowerCase();
    if (isEdit && currentId && bId === currentId) {
      return false;
    }
    return bCode === normalizedCode;
  });

  if (isDuplicate) {
    return { valid: false, error: 'Kode barang sudah digunakan' };
  }

  return { valid: true };
}

/**
 * UT-09: Validasi penambahan stok masuk (restock)
 */
export function validateRestock(stokTambahan: number): { valid: boolean; error?: string } {
  if (isNaN(stokTambahan) || stokTambahan <= 0 || !Number.isInteger(stokTambahan)) {
    return { valid: false, error: 'Jumlah stok masuk harus lebih dari 0 dan berupa bilangan bulat' };
  }
  return { valid: true };
}

/**
 * UT-10: Peringatan stok menipis (stok <= batasStokMinimum)
 */
export function isLowStock(barang: { stok?: number; stock?: number; batasStokMinimum?: number; minStock?: number }): boolean {
  const currentStock = barang.stok ?? barang.stock ?? 0;
  const minThreshold = barang.batasStokMinimum ?? barang.minStock ?? 5;
  return currentStock <= minThreshold;
}

/**
 * UT-11: Perhitungan total harga belanja, modal, dan laba pada keranjang POS
 */
export function calculateCartTotals(
  items: {
    hargaSatuan: number;
    hargaBeli: number;
    jumlah: number;
  }[]
): {
  totalHarga: number;
  totalCost: number;
  estimasiLaba: number;
} {
  let totalHarga = 0;
  let totalCost = 0;

  for (const item of items) {
    totalHarga += item.hargaSatuan * item.jumlah;
    totalCost += item.hargaBeli * item.jumlah;
  }

  return {
    totalHarga,
    totalCost,
    estimasiLaba: totalHarga - totalCost,
  };
}

/**
 * UT-13: Validasi ketersediaan stok saat item dimasukkan / diubah di keranjang POS
 */
export function validateCartStock(itemQty: number, availableStock: number): { valid: boolean; error?: string } {
  if (itemQty <= 0) {
    return { valid: false, error: 'Jumlah barang minimal 1' };
  }
  if (itemQty > availableStock) {
    return { valid: false, error: `Jumlah melebihi stok yang tersedia (Sisa: ${availableStock})` };
  }
  return { valid: true };
}

/**
 * UT-12: Validasi pembayaran tunai dan perhitungan kembalian
 */
export function validatePaymentCash(
  totalHarga: number,
  jumlahBayar: number
): { valid: boolean; kembalian: number; error?: string } {
  if (isNaN(jumlahBayar) || jumlahBayar < totalHarga) {
    return {
      valid: false,
      kembalian: 0,
      error: 'Jumlah pembayaran kurang dari total belanja',
    };
  }

  return {
    valid: true,
    kembalian: jumlahBayar - totalHarga,
  };
}

/**
 * UT-15: Validasi pencatatan kasbon baru
 */
export function validateKasbonCreation(
  namaPelanggan: string,
  jumlahKasbon: number
): { valid: boolean; error?: string } {
  if (!namaPelanggan.trim()) {
    return { valid: false, error: 'Nama pelanggan kasbon wajib diisi' };
  }
  if (isNaN(jumlahKasbon) || jumlahKasbon <= 0) {
    return { valid: false, error: 'Jumlah kasbon harus lebih dari 0' };
  }
  return { valid: true };
}

/**
 * UT-16, UT-17, UT-18: Validasi pembayaran / cicilan kasbon
 */
export function validateKasbonPayment(
  nominal: number,
  sisaPiutang: number
): { valid: boolean; newRemaining: number; isSettled: boolean; error?: string } {
  if (isNaN(nominal) || nominal <= 0) {
    return {
      valid: false,
      newRemaining: sisaPiutang,
      isSettled: false,
      error: 'Nominal pembayaran harus lebih dari 0',
    };
  }

  // UT-17: Pembayaran melebihi sisa piutang
  if (nominal > sisaPiutang) {
    return {
      valid: false,
      newRemaining: sisaPiutang,
      isSettled: false,
      error: 'Nominal pembayaran melebihi sisa piutang',
    };
  }

  const newRemaining = sisaPiutang - nominal;
  // UT-18: Jika sisa piutang = 0, status menjadi LUNAS
  const isSettled = newRemaining === 0;

  return {
    valid: true,
    newRemaining,
    isSettled,
  };
}

/**
 * UT-19, UT-20, UT-21: Penghasil laporan rekapitulasi penjualan & laba bersih berbasis rentang tanggal
 */
export function generateLaporanRingkasan(
  transactions: Transaksi[],
  periodeAwal: string, // YYYY-MM-DD
  periodeAkhir: string // YYYY-MM-DD
): LaporanRingkasan {
  let start = periodeAwal?.trim() || '';
  let end = periodeAkhir?.trim() || '';
  if (start && end && start > end) {
    [start, end] = [end, start];
  }

  const filtered = transactions.filter((t) => {
    const trxDateKey = toLocalDateKey(t.tanggalTransaksi || t.date || '');
    if (!trxDateKey) return false;
    if (start && trxDateKey < start) return false;
    if (end && trxDateKey > end) return false;
    return true;
  });

  // UT-21: Jika tidak ada transaksi pada rentang periode
  if (filtered.length === 0) {
    return {
      periodeAwal,
      periodeAkhir,
      hasData: false,
      totalPendapatan: 0,
      estimasiLaba: 0,
      jumlahTransaksi: 0,
      message: 'Tidak ada data pada periode ini',
    };
  }

  let totalPendapatan = 0;
  let estimasiLaba = 0;

  // UT-19 & UT-20: Total pendapatan dan laba bersih dari SUM((hargaSatuan - hargaBeli) * jumlah)
  for (const trx of filtered) {
    totalPendapatan += trx.totalHarga ?? trx.totalAmount ?? 0;

    const details: DetailTransaksi[] = trx.details || trx.items || [];
    for (const d of details) {
      const hargaSatuan = d.hargaSatuan ?? d.sellPrice ?? 0;
      const hargaBeli = d.hargaBeli ?? d.costPrice ?? 0;
      const jumlah = d.jumlah ?? d.qty ?? 0;
      estimasiLaba += (hargaSatuan - hargaBeli) * jumlah;
    }
  }

  return {
    periodeAwal,
    periodeAkhir,
    hasData: true,
    totalPendapatan,
    estimasiLaba,
    jumlahTransaksi: filtered.length,
  };
}
