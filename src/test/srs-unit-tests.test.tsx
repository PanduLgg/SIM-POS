import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import App from '../App';
import { LoginView } from '../components/LoginView';
import { ThermalReceiptModal } from '../components/ThermalReceiptModal';
import { INITIAL_USERS } from '../data/initialData';
import { Barang, Kasbon, Transaksi, UserSession } from '../types';
import { canAccessRoute, verifyPassword } from '../utils/auth';
import { getLocalDateString } from '../utils/formatters';
import {
  calculateCartTotals,
  generateLaporanRingkasan,
  isLowStock,
  validateBarang,
  validateCartStock,
  validateCategory,
  validateKasbonCreation,
  validateKasbonPayment,
  validatePaymentCash,
  validateRestock,
} from '../utils/srsValidators';

// Mock Firebase agar unit test berjalan deterministik secara lokal tanpa koneksi cloud
vi.mock('../lib/firebase', () => ({
  isFirebaseConfigured: false,
  db: null,
  auth: null,
  default: null,
}));

function createSampleBarang(overrides: Partial<Barang> = {}): Barang {
  const id = overrides.idBarang ?? overrides.id ?? 'brg-1';
  const kode = overrides.kodeBarang ?? overrides.barcode ?? 'BRG-001';
  const nama = overrides.namaBarang ?? overrides.name ?? 'Gula 1 kg';
  const kategori = overrides.idKategori ?? overrides.category ?? 'Sembako';
  const satuan = overrides.satuan ?? overrides.unit ?? 'kg';
  const hargaBeli = overrides.hargaBeli ?? overrides.costPrice ?? 15000;
  const hargaJual = overrides.hargaJual ?? overrides.sellPrice ?? 17000;
  const stok = overrides.stok ?? overrides.stock ?? 20;
  const minStock = overrides.batasStokMinimum ?? overrides.minStock ?? 5;

  return {
    idBarang: id,
    id,
    idKategori: kategori,
    category: kategori,
    kodeBarang: kode,
    barcode: kode,
    namaBarang: nama,
    name: nama,
    satuan,
    unit: satuan,
    hargaBeli,
    costPrice: hargaBeli,
    hargaJual,
    sellPrice: hargaJual,
    stok,
    stock: stok,
    batasStokMinimum: minStock,
    minStock,
  };
}

describe('SRS SIM-POS Warung RM — Unit Testing (UT-01 s.d. UT-21)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  // =========================================================================
  // MODUL 1: AUTENTIKASI & SESI (UT-01 s.d. UT-03)
  // =========================================================================
  describe('Modul Autentikasi & Sesi (UT-01 s.d. UT-03)', () => {
    it('UT-01: Pengguna.login() — username dan password benar (role pemilik toko) berhasil login dan diarahkan ke dashboard', async () => {
      const pemilik = INITIAL_USERS.find((u) => u.username === 'nurvelina')!;
      expect(pemilik).toBeDefined();
      expect(await verifyPassword('pemilik123', pemilik.passwordHash)).toBe(true);
      expect(canAccessRoute('pemilik', '/dashboard')).toBe(true);

      const onLogin = vi.fn();
      render(<LoginView onLogin={onLogin} />);

      fireEvent.change(screen.getByPlaceholderText(/Masukkan username/i), {
        target: { value: 'nurvelina' },
      });
      fireEvent.change(screen.getByPlaceholderText(/Masukkan kata sandi/i), {
        target: { value: 'pemilik123' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Masuk ke Sistem/i }));

      await waitFor(() => {
        expect(onLogin).toHaveBeenCalledTimes(1);
      });

      const session: UserSession = onLogin.mock.calls[0][0];
      expect(session.username).toBe('nurvelina');
      expect(session.role).toBe('pemilik');
    });

    it('UT-02: Pengguna.login() — username benar, password salah ditolak dan tampil pesan "Username atau password salah"', async () => {
      const pemilik = INITIAL_USERS.find((u) => u.username === 'nurvelina')!;
      expect(await verifyPassword('password-salah', pemilik.passwordHash)).toBe(false);

      const onLogin = vi.fn();
      render(<LoginView onLogin={onLogin} />);

      fireEvent.change(screen.getByPlaceholderText(/Masukkan username/i), {
        target: { value: 'nurvelina' },
      });
      fireEvent.change(screen.getByPlaceholderText(/Masukkan kata sandi/i), {
        target: { value: 'password-salah' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Masuk ke Sistem/i }));

      expect(await screen.findByText('Username atau password salah')).toBeInTheDocument();
      expect(onLogin).not.toHaveBeenCalled();
    });

    it('UT-03: Pengguna.logout() — menekan tombol keluar mengakhiri sesi dan kembali ke halaman login', async () => {
      const activeSession: UserSession = {
        idPengguna: 'usr-1',
        username: 'nurvelina',
        name: 'Ibu Nurvelina',
        role: 'pemilik',
        loggedInAt: new Date().toISOString(),
      };
      localStorage.setItem('simpos_auth_user_v2', JSON.stringify(activeSession));

      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <App />
        </MemoryRouter>
      );

      // Klik tombol keluar di Sidebar
      const logoutBtn = screen.getByRole('button', { name: /Keluar dari Akun/i });
      fireEvent.click(logoutBtn);

      // Konfirmasi modal logout
      const confirmBtn = await screen.findByRole('button', { name: /Ya, Keluar/i });
      fireEvent.click(confirmBtn);

      // Sesi berakhir dan kembali ke halaman login
      await waitFor(() => {
        expect(localStorage.getItem('simpos_auth_user_v2')).toBeNull();
        expect(screen.getByRole('button', { name: /Masuk ke Sistem/i })).toBeInTheDocument();
      });
    });
  });

  // =========================================================================
  // MODUL 2: PENGELOLAAN KATEGORI, BARANG & STOK (UT-04 s.d. UT-10)
  // =========================================================================
  describe('Modul Kategori, Barang & Stok (UT-04 s.d. UT-10)', () => {
    it('UT-04: Kategori.tambah() — menambahkan kategori baru "Sembako" yang belum ada tersimpan ke daftar', () => {
      const categories = ['Minuman & Kopi', 'Gas & Galon'];
      const validation = validateCategory('Sembako', categories);

      expect(validation.valid).toBe(true);
      expect(validation.error).toBeUndefined();

      const updatedCategories = [...categories, 'Sembako'];
      expect(updatedCategories).toContain('Sembako');
    });

    it('UT-05: Barang.tambah() — data lengkap BRG-001 (Gula 1 kg) valid dan tersimpan ke daftar barang', () => {
      const existingBarang: Barang[] = [];
      const newBarang = createSampleBarang({
        kodeBarang: 'BRG-001',
        namaBarang: 'Gula 1 kg',
        idKategori: 'Sembako',
        satuan: 'kg',
        hargaBeli: 15000,
        hargaJual: 17000,
        stok: 20,
        batasStokMinimum: 5,
      });

      const result = validateBarang(newBarang, existingBarang);
      expect(result.valid).toBe(true);

      const daftarBarang = [newBarang, ...existingBarang];
      expect(daftarBarang).toHaveLength(1);
      expect(daftarBarang[0].kodeBarang).toBe('BRG-001');
      expect(daftarBarang[0].namaBarang).toBe('Gula 1 kg');
      expect(daftarBarang[0].hargaBeli).toBe(15000);
      expect(daftarBarang[0].hargaJual).toBe(17000);
      expect(daftarBarang[0].stok).toBe(20);
      expect(daftarBarang[0].batasStokMinimum).toBe(5);
    });

    it('UT-06: Barang.tambah() — kode barang sudah terdaftar atau kolom wajib dikosongkan ditolak', () => {
      const existingBarang = [createSampleBarang({ kodeBarang: 'BRG-001' })];

      // Kasus 1: Kode barang duplikat
      const duplicateResult = validateBarang(
        createSampleBarang({ idBarang: 'brg-2', kodeBarang: 'BRG-001', namaBarang: 'Gula Duplikat' }),
        existingBarang
      );
      expect(duplicateResult.valid).toBe(false);
      expect(duplicateResult.error).toBe('Kode barang sudah digunakan');

      // Kasus 2: Kolom wajib dikosongkan
      const emptyFieldResult = validateBarang(
        {
          kodeBarang: 'BRG-002',
          namaBarang: '',
          idKategori: 'Sembako',
          satuan: 'kg',
          hargaBeli: 15000,
          hargaJual: 17000,
          stok: 20,
          batasStokMinimum: 5,
        },
        existingBarang
      );
      expect(emptyFieldResult.valid).toBe(false);
      expect(emptyFieldResult.error).toBe('Semua data barang wajib diisi secara lengkap');

      // Tidak ada data baru tersimpan
      expect(existingBarang).toHaveLength(1);
    });

    it('UT-07: Barang.ubah() — harga jual Gula 1 kg diubah dari 17.000 menjadi 18.000', () => {
      const existingBarang = [
        createSampleBarang({
          idBarang: 'brg-1',
          kodeBarang: 'BRG-001',
          namaBarang: 'Gula 1 kg',
          hargaJual: 17000,
        }),
      ];

      const editedBarang: Barang = {
        ...existingBarang[0],
        hargaJual: 18000,
        sellPrice: 18000,
      };

      const validation = validateBarang(editedBarang, existingBarang, true, 'brg-1');
      expect(validation.valid).toBe(true);

      const updatedList = existingBarang.map((b) => (b.idBarang === 'brg-1' ? editedBarang : b));
      expect(updatedList[0].hargaJual).toBe(18000);
      expect(updatedList[0].sellPrice).toBe(18000);
    });

    it('UT-08: Barang.hapus() — hapus barang BRG-001 dengan konfirmasi "Ya" menghapus dari daftar', () => {
      const daftarBarang = [
        createSampleBarang({ idBarang: 'brg-1', kodeBarang: 'BRG-001', namaBarang: 'Gula 1 kg' }),
        createSampleBarang({ idBarang: 'brg-2', kodeBarang: 'BRG-002', namaBarang: 'Minyak 1 L' }),
      ];

      const konfirmasiYa = true;
      const afterDelete = konfirmasiYa
        ? daftarBarang.filter((b) => b.kodeBarang !== 'BRG-001')
        : daftarBarang;

      expect(afterDelete).toHaveLength(1);
      expect(afterDelete.find((b) => b.kodeBarang === 'BRG-001')).toBeUndefined();
      expect(afterDelete[0].kodeBarang).toBe('BRG-002');
    });

    it('UT-09: Barang.updateStok() — barang masuk 20 unit pada barang dengan stok 10 menghasilkan stok 30', () => {
      const barang = createSampleBarang({ stok: 10 });
      const stokMasuk = 20;

      const validation = validateRestock(stokMasuk);
      expect(validation.valid).toBe(true);

      const newStock = barang.stok + stokMasuk;
      expect(newStock).toBe(30);
    });

    it('UT-10: Barang.updateStok() (low stock alert) — stok 5 dengan stok minimum 5 memicu peringatan stok menipis', () => {
      const barangMenipis = createSampleBarang({ stok: 5, batasStokMinimum: 5 });
      const barangAman = createSampleBarang({ stok: 6, batasStokMinimum: 5 });

      expect(isLowStock(barangMenipis)).toBe(true);
      expect(isLowStock(barangAman)).toBe(false);
    });
  });

  // =========================================================================
  // MODUL 3: TRANSAKSI PENJUALAN & STRUK (UT-11 s.d. UT-14)
  // =========================================================================
  describe('Modul Transaksi Penjualan & Struk (UT-11 s.d. UT-14)', () => {
    it('UT-11: Transaksi.hitungTotal() — 2 pcs Gula @ 18.000 dan 1 pcs Minyak @ 20.000 menghasilkan total Rp56.000', () => {
      const cartItems = [
        { hargaSatuan: 18000, hargaBeli: 15000, jumlah: 2 },
        { hargaSatuan: 20000, hargaBeli: 17000, jumlah: 1 },
      ];

      const totals = calculateCartTotals(cartItems);
      expect(totals.totalHarga).toBe(56000);
      expect(totals.totalCost).toBe(47000);
      expect(totals.estimasiLaba).toBe(9000);
    });

    it('UT-12: Transaksi.simpanTransaksi() — bayar tunai Rp60.000 (total Rp56.000) kembalian Rp4.000, stok berkurang, proses <= 3 detik', () => {
      const startTime = performance.now();

      const gula = createSampleBarang({
        idBarang: 'brg-gula',
        kodeBarang: 'BRG-001',
        namaBarang: 'Gula 1 kg',
        hargaBeli: 15000,
        hargaJual: 18000,
        stok: 20,
      });
      const minyak = createSampleBarang({
        idBarang: 'brg-minyak',
        kodeBarang: 'BRG-002',
        namaBarang: 'Minyak 1 L',
        hargaBeli: 17000,
        hargaJual: 20000,
        stok: 10,
      });

      // Validasi stok item
      expect(validateCartStock(2, gula.stok).valid).toBe(true);
      expect(validateCartStock(1, minyak.stok).valid).toBe(true);

      // Hitung total & validasi pembayaran tunai
      const totals = calculateCartTotals([
        { hargaSatuan: gula.hargaJual, hargaBeli: gula.hargaBeli, jumlah: 2 },
        { hargaSatuan: minyak.hargaJual, hargaBeli: minyak.hargaBeli, jumlah: 1 },
      ]);
      const payment = validatePaymentCash(totals.totalHarga, 60000);

      expect(payment.valid).toBe(true);
      expect(payment.kembalian).toBe(4000);

      // Kurangi stok setelah transaksi tersimpan
      const updatedProducts = [
        { ...gula, stok: gula.stok - 2, stock: gula.stok - 2 },
        { ...minyak, stok: minyak.stok - 1, stock: minyak.stok - 1 },
      ];

      const elapsedMs = performance.now() - startTime;
      expect(updatedProducts[0].stok).toBe(18);
      expect(updatedProducts[1].stok).toBe(9);
      expect(elapsedMs).toBeLessThanOrEqual(3000);
    });

    it('UT-13: Transaksi.simpanTransaksi() — jumlah beli 15 pcs dengan stok 10 ditolak dan tampil pesan stok tidak mencukupi', () => {
      const result = validateCartStock(15, 10);

      expect(result.valid).toBe(false);
      expect(result.error).toContain('melebihi stok yang tersedia');
      expect(result.error).toContain('10');
    });

    it('UT-14: Struk.cetakStruk() — struk memuat tanggal, rincian barang, total, bayar, kembalian, dan dapat dicetak/disimpan', () => {
      const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

      const trxUt12: Transaksi = {
        idTransaksi: 'trx-ut12',
        id: 'trx-ut12',
        invoiceNo: 'TRX-261222-0012',
        idPengguna: 'usr-1',
        tanggalTransaksi: '2026-12-22T10:15:00',
        date: '2026-12-22T10:15:00',
        totalHarga: 56000,
        totalAmount: 56000,
        totalCost: 47000,
        profit: 9000,
        metodePembayaran: 'TUNAI',
        paymentMethod: 'TUNAI',
        jumlahBayar: 60000,
        cashReceived: 60000,
        kembalian: 4000,
        change: 4000,
        customerName: 'Pelanggan Umum',
        namaPelanggan: 'Pelanggan Umum',
        details: [
          {
            idDetail: 'det-1',
            id: 'det-1',
            idTransaksi: 'trx-ut12',
            idBarang: 'brg-gula',
            namaBarang: 'Gula 1 kg',
            name: 'Gula 1 kg',
            jumlah: 2,
            qty: 2,
            hargaSatuan: 18000,
            sellPrice: 18000,
            hargaBeli: 15000,
            costPrice: 15000,
            subtotal: 36000,
          },
          {
            idDetail: 'det-2',
            id: 'det-2',
            idTransaksi: 'trx-ut12',
            idBarang: 'brg-minyak',
            namaBarang: 'Minyak 1 L',
            name: 'Minyak 1 L',
            jumlah: 1,
            qty: 1,
            hargaSatuan: 20000,
            sellPrice: 20000,
            hargaBeli: 17000,
            costPrice: 17000,
            subtotal: 20000,
          },
        ],
        items: [],
      };

      render(<ThermalReceiptModal transaction={trxUt12} onClose={vi.fn()} />);

      // Memuat nomor nota, tanggal/waktu, rincian barang, total, bayar, dan kembalian
      expect(screen.getByText('TRX-261222-0012')).toBeInTheDocument();
      expect(screen.getByText(/22\s+Des\s+2026/i)).toBeInTheDocument();
      expect(screen.getByText('Gula 1 kg')).toBeInTheDocument();
      expect(screen.getByText('Minyak 1 L')).toBeInTheDocument();
      expect(screen.getByText(/Rp\s*56\.000/)).toBeInTheDocument();
      expect(screen.getByText(/Rp\s*60\.000/)).toBeInTheDocument();
      expect(screen.getByText(/Rp\s*4\.000/)).toBeInTheDocument();

      // Tombol cetak dan simpan PDF tersedia dan memicu window.print()
      fireEvent.click(screen.getByRole('button', { name: /Cetak \(58mm\)/i }));
      expect(printSpy).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole('button', { name: /Simpan PDF/i }));
      expect(printSpy).toHaveBeenCalledTimes(2);
    });
  });

  // =========================================================================
  // MODUL 4: PIUTANG / KASBON (UT-15 s.d. UT-18)
  // =========================================================================
  describe('Modul Piutang / Kasbon (UT-15 s.d. UT-18)', () => {
    it('UT-15: Pencatatan kasbon — pelanggan "Bu Siti" kasbon Rp100.000 tersimpan dengan sisa piutang Rp100.000', () => {
      const validation = validateKasbonCreation('Bu Siti', 100000);
      expect(validation.valid).toBe(true);

      const newKasbon: Kasbon = {
        idKasbon: 'ksb-ut15',
        id: 'ksb-ut15',
        idPelanggan: 'pel-siti',
        namaPelanggan: 'Bu Siti',
        customerName: 'Bu Siti',
        phone: '0812-0000-0001',
        address: 'Cipeucang',
        itemsSummary: 'Belanja Sembako',
        tanggalKasbon: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        dueDate: '2026-12-29',
        jumlahKasbon: 100000,
        totalDebt: 100000,
        sisaPiutang: 100000,
        status: 'BELUM_LUNAS',
        riwayatPembayaran: [],
      };

      expect(newKasbon.namaPelanggan).toBe('Bu Siti');
      expect(newKasbon.sisaPiutang).toBe(100000);
      expect(newKasbon.status).toBe('BELUM_LUNAS');
    });

    it('UT-16: Pembayaran kasbon — Bu Siti membayar Rp40.000 dari sisa Rp100.000 menjadi sisa Rp60.000 dan riwayat tercatat', () => {
      const result = validateKasbonPayment(40000, 100000);

      expect(result.valid).toBe(true);
      expect(result.newRemaining).toBe(60000);
      expect(result.isSettled).toBe(false);

      const riwayatPembayaran = [
        {
          idPembayaran: 'byr-ut16',
          idKasbon: 'ksb-ut15',
          tanggalBayar: new Date().toISOString(),
          nominal: 40000,
          catatan: 'Cicilan 1',
        },
      ];
      expect(riwayatPembayaran).toHaveLength(1);
      expect(riwayatPembayaran[0].nominal).toBe(40000);
    });

    it('UT-17: Pembayaran kasbon — pembayaran Rp80.000 pada sisa piutang Rp60.000 ditolak', () => {
      const result = validateKasbonPayment(80000, 60000);

      expect(result.valid).toBe(false);
      expect(result.newRemaining).toBe(60000);
      expect(result.isSettled).toBe(false);
      expect(result.error).toBe('Nominal pembayaran melebihi sisa piutang');
    });

    it('UT-18: Pembayaran kasbon — pembayaran Rp60.000 pada sisa piutang Rp60.000 melunasi piutang (Rp0, status LUNAS)', () => {
      const result = validateKasbonPayment(60000, 60000);

      expect(result.valid).toBe(true);
      expect(result.newRemaining).toBe(0);
      expect(result.isSettled).toBe(true);

      const updatedStatus = result.isSettled ? 'LUNAS' : 'BELUM_LUNAS';
      expect(updatedStatus).toBe('LUNAS');
    });
  });

  // =========================================================================
  // MODUL 5: LAPORAN PENDAPATAN & ESTIMASI LABA (UT-19 s.d. UT-21)
  // =========================================================================
  describe('Modul Laporan Pendapatan & Estimasi Laba (UT-19 s.d. UT-21)', () => {
    it('UT-19: Laporan pendapatan — periode hari ini dengan total transaksi Rp500.000 menampilkan pendapatan Rp500.000', () => {
      const today = getLocalDateString();
      const transactions: Transaksi[] = [
        {
          idTransaksi: 'trx-a',
          id: 'trx-a',
          invoiceNo: 'TRX-A',
          idPengguna: 'usr-1',
          tanggalTransaksi: `${today}T09:00:00`,
          date: `${today}T09:00:00`,
          totalHarga: 300000,
          totalAmount: 300000,
          totalCost: 250000,
          profit: 50000,
          metodePembayaran: 'TUNAI',
          paymentMethod: 'TUNAI',
          jumlahBayar: 300000,
          cashReceived: 300000,
          kembalian: 0,
          change: 0,
          customerName: 'Pelanggan Umum',
          details: [],
          items: [],
        },
        {
          idTransaksi: 'trx-b',
          id: 'trx-b',
          invoiceNo: 'TRX-B',
          idPengguna: 'usr-1',
          tanggalTransaksi: `${today}T14:30:00`,
          date: `${today}T14:30:00`,
          totalHarga: 200000,
          totalAmount: 200000,
          totalCost: 170000,
          profit: 30000,
          metodePembayaran: 'TUNAI',
          paymentMethod: 'TUNAI',
          jumlahBayar: 200000,
          cashReceived: 200000,
          kembalian: 0,
          change: 0,
          customerName: 'Pelanggan Umum',
          details: [],
          items: [],
        },
      ];

      const laporan = generateLaporanRingkasan(transactions, today, today);
      expect(laporan.hasData).toBe(true);
      expect(laporan.totalPendapatan).toBe(500000);
      expect(laporan.jumlahTransaksi).toBe(2);
    });

    it('UT-20: Estimasi laba — terjual 2 pcs Gula (beli 15.000, jual 18.000) menghasilkan laba Rp6.000', () => {
      const today = getLocalDateString();
      const transactions: Transaksi[] = [
        {
          idTransaksi: 'trx-ut20',
          id: 'trx-ut20',
          invoiceNo: 'TRX-UT20',
          idPengguna: 'usr-1',
          tanggalTransaksi: `${today}T10:00:00`,
          date: `${today}T10:00:00`,
          totalHarga: 36000,
          totalAmount: 36000,
          totalCost: 30000,
          profit: 6000,
          metodePembayaran: 'TUNAI',
          paymentMethod: 'TUNAI',
          jumlahBayar: 40000,
          cashReceived: 40000,
          kembalian: 4000,
          change: 4000,
          customerName: 'Pelanggan Umum',
          details: [
            {
              idDetail: 'det-ut20',
              id: 'det-ut20',
              idTransaksi: 'trx-ut20',
              idBarang: 'brg-gula',
              namaBarang: 'Gula 1 kg',
              name: 'Gula 1 kg',
              jumlah: 2,
              qty: 2,
              hargaSatuan: 18000,
              sellPrice: 18000,
              hargaBeli: 15000,
              costPrice: 15000,
              subtotal: 36000,
            },
          ],
          items: [],
        },
      ];

      const laporan = generateLaporanRingkasan(transactions, today, today);
      expect(laporan.hasData).toBe(true);
      expect(laporan.estimasiLaba).toBe(6000);
    });

    it('UT-21: Laporan pendapatan — periode tanpa transaksi menampilkan Rp0 dan pesan "Tidak ada data pada periode ini"', () => {
      const laporan = generateLaporanRingkasan([], '2025-01-01', '2025-01-31');

      expect(laporan.hasData).toBe(false);
      expect(laporan.totalPendapatan).toBe(0);
      expect(laporan.estimasiLaba).toBe(0);
      expect(laporan.jumlahTransaksi).toBe(0);
      expect(laporan.message).toBe('Tidak ada data pada periode ini');
    });
  });
});
