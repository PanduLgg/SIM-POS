// 10 Data Entities based on SRS_KAPULAGA.md Chapter 4.3 (Class Diagram)
// Includes full support for both strict SRS field names and UI compatibility aliases

export type UserRole = 'pemilik' | 'kasir';

// 1. Class Pengguna
export interface Pengguna {
  idPengguna: string;
  nama: string;
  username: string;
  passwordHash: string;
  role: UserRole;
}

// 2. Class Kategori
export interface Kategori {
  idKategori: string;
  namaKategori: string;
}

// 3. Class Barang (and Product alias)
export interface Barang {
  idBarang: string;
  idKategori: string;
  kodeBarang: string; // Unique identifier / Barcode
  namaBarang: string;
  satuan: string; // bungkus, kg, pouch, renceng, botol, galon, dll.
  hargaBeli: number; // Modal
  hargaJual: number; // Harga Jual
  stok: number; // Jumlah stok fisik saat ini
  batasStokMinimum: number; // Default: 5
  
  // Compatibility aliases for existing UI components
  id: string;
  name: string;
  category: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  unit: string;
  barcode?: string;
  expDate?: string;
}

export type Product = Barang;

// 4. Class DetailTransaksi (and TransactionItem alias)
export interface DetailTransaksi {
  idDetail: string;
  idTransaksi: string;
  idBarang: string;
  namaBarang: string;
  jumlah: number;
  hargaSatuan: number;
  hargaBeli: number; // Snapshot harga modal saat transaksi dibuat (crucial for laba calculation)
  subtotal: number;

  // Compatibility aliases
  id: string;
  name: string;
  qty: number;
  sellPrice: number;
  costPrice: number;
}

export type TransactionItem = DetailTransaksi;

// 5. Class Transaksi (and Transaction alias)
export interface Transaksi {
  idTransaksi: string;
  invoiceNo: string;
  idPengguna: string;
  tanggalTransaksi: string; // ISO string format
  totalHarga: number;
  totalCost: number;
  profit: number; // Laba bersih = totalHarga - totalCost
  metodePembayaran: 'TUNAI' | 'KASBON';
  jumlahBayar: number;
  kembalian: number;
  details: DetailTransaksi[];
  
  // Customer info & relations (backward-compatible, defaults to "Pelanggan Umum")
  customerName: string;
  customerId?: string | null;
  customerPhone?: string | null;
  idPelanggan?: string;
  namaPelanggan?: string;

  // Compatibility aliases
  id: string;
  date: string;
  items: DetailTransaksi[];
  totalAmount: number;
  paymentMethod: 'TUNAI' | 'KASBON';
  cashReceived: number;
  change: number;
}

export type Transaction = Transaksi;

// 6. Class Struk
export interface Struk {
  idStruk: string;
  idTransaksi: string;
  tanggalCetak: string;
  isiStruk?: string;
}

// 7. Class Pelanggan
export interface Pelanggan {
  idPelanggan: string;
  namaPelanggan: string;
  noHP: string;
  alamat?: string;
}

// 8. Class PembayaranKasbon (Cicilan Kasbon)
export interface PembayaranKasbon {
  idPembayaran: string;
  idKasbon: string;
  tanggalBayar: string;
  nominal: number;
  catatan?: string;
}

// 9. Class Kasbon
export interface Kasbon {
  idKasbon: string;
  idPelanggan: string;
  namaPelanggan: string;
  idTransaksi?: string;
  tanggalKasbon: string;
  jumlahKasbon: number;
  sisaPiutang: number;
  status: 'BELUM_LUNAS' | 'LUNAS';
  riwayatPembayaran: PembayaranKasbon[];

  // Compatibility aliases
  id: string;
  customerName: string;
  phone: string;
  address: string;
  itemsSummary: string;
  totalDebt: number;
  createdAt: string;
  dueDate: string;
  settledAt?: string;
  transactionId?: string;
}

// 10. Class LaporanRingkasan
export interface LaporanRingkasan {
  periodeAwal: string; // YYYY-MM-DD
  periodeAkhir: string; // YYYY-MM-DD
  hasData: boolean;
  totalPendapatan: number;
  estimasiLaba: number;
  jumlahTransaksi: number;
  message?: string;
}

// POS Cart Item helper
export interface CartItem {
  product: Barang;
  quantity: number;
  subtotal: number;
}

// Navigation and Session
export type ActiveTab = 'beranda' | 'pos' | 'transactions' | 'stok' | 'kasbon' | 'backup';

export interface UserSession {
  idPengguna: string;
  username: string;
  name: string;
  role: UserRole;
  loggedInAt: string;
}
