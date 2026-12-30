import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import App from '../App';
import { PosView } from '../components/PosView';
import { StockView } from '../components/StockView';
import { KasbonView } from '../components/KasbonView';
import { Barang, Kasbon, Pelanggan, Transaksi, UserSession } from '../types';
import { formatDate, formatDateTime, getLocalDateString } from '../utils/formatters';
import { generateLaporanRingkasan, validateBarang } from '../utils/srsValidators';
import { validateBackupJSON } from '../utils/backupExport';

vi.mock('../lib/firebase', () => ({
  isFirebaseConfigured: false,
  db: null,
  default: null,
}));

const sampleProduct: Barang = {
  idBarang: 'prod-reg-1',
  id: 'prod-reg-1',
  idKategori: 'kat-1',
  category: 'Sembako & Beras',
  kodeBarang: 'BRG-001',
  barcode: 'BRG-001',
  namaBarang: 'Gula Pasir 1kg',
  name: 'Gula Pasir 1kg',
  satuan: 'bungkus',
  unit: 'bungkus',
  hargaBeli: 15000,
  costPrice: 15000,
  hargaJual: 17250,
  sellPrice: 17250,
  stok: 10,
  stock: 10,
  batasStokMinimum: 5,
  minStock: 5,
};

const samplePelanggan: Pelanggan[] = [
  {
    idPelanggan: 'pel-reg-1',
    namaPelanggan: 'Pak Budi Santoso',
    noHP: '0812-3456-7890',
    alamat: 'Blok E1 No. 10',
  },
];

describe('Regression Tests — Perbaikan Bug Kode & Fitur Demo', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('formatDate & formatDateTime menangani tanggal kosong dan tidak valid secara aman', () => {
    expect(formatDate('')).toBe('-');
    expect(formatDate('   ')).toBe('-');
    expect(formatDate('not-a-date')).toBe('not-a-date');
    expect(formatDateTime('')).toBe('-');
  });

  it('validateBarang menolak NaN / stok desimal dan menerima batasStokMinimum = 0', () => {
    expect(
      validateBarang({ ...sampleProduct, hargaBeli: Number.NaN }, []).valid
    ).toBe(false);

    expect(
      validateBarang({ ...sampleProduct, stok: 2.5 }, []).valid
    ).toBe(false);

    expect(
      validateBarang({ ...sampleProduct, batasStokMinimum: 0, minStock: 0 }, []).valid
    ).toBe(true);
  });

  it('generateLaporanRingkasan menormalisasi rentang tanggal terbalik dan batas kosong', () => {
    const today = getLocalDateString();
    const trx: Transaksi = {
      idTransaksi: 'trx-reg-1',
      id: 'trx-reg-1',
      invoiceNo: 'TRX-REG-1',
      idPengguna: 'usr-1',
      tanggalTransaksi: `${today}T10:00:00`,
      date: `${today}T10:00:00`,
      totalHarga: 34500,
      totalAmount: 34500,
      totalCost: 30000,
      profit: 4500,
      metodePembayaran: 'TUNAI',
      paymentMethod: 'TUNAI',
      jumlahBayar: 35000,
      cashReceived: 35000,
      kembalian: 500,
      change: 500,
      customerName: 'Pelanggan Umum',
      details: [
        {
          idDetail: 'det-1',
          id: 'det-1',
          idTransaksi: 'trx-reg-1',
          idBarang: 'prod-reg-1',
          namaBarang: 'Gula Pasir 1kg',
          name: 'Gula Pasir 1kg',
          jumlah: 2,
          qty: 2,
          hargaSatuan: 17250,
          sellPrice: 17250,
          hargaBeli: 15000,
          costPrice: 15000,
          subtotal: 34500,
        },
      ],
      items: [],
    };

    const reversed = generateLaporanRingkasan([trx], '2099-12-31', '2020-01-01');
    expect(reversed.hasData).toBe(true);
    expect(reversed.totalPendapatan).toBe(34500);
    expect(reversed.estimasiLaba).toBe(4500);

    const openEnded = generateLaporanRingkasan([trx], today, '');
    expect(openEnded.hasData).toBe(true);
    expect(openEnded.jumlahTransaksi).toBe(1);
  });

  it('validateBackupJSON menolak payload korup dan menerima payload valid beserta pelanggan', () => {
    const corrupt = validateBackupJSON(JSON.stringify({ products: [{}] }));
    expect(corrupt.isValid).toBe(false);

    const valid = validateBackupJSON(
      JSON.stringify({
        data: {
          products: [sampleProduct],
          transactions: [],
          kasbon: [],
          categories: ['Sembako & Beras'],
          pelanggan: samplePelanggan,
        },
      })
    );
    expect(valid.isValid).toBe(true);
    expect(valid.counts?.products).toBe(1);
    expect(valid.counts?.pelanggan).toBe(1);
  });

  it('PosView mendukung pencarian barcode case-insensitive, saran dari pelangganList, dan nominal tunai tidak bulat (step=1)', () => {
    const onCompleteSale = vi.fn();
    render(
      <PosView
        products={[sampleProduct]}
        categories={['Sembako & Beras']}
        pelangganList={samplePelanggan}
        kasbonList={[]}
        transactions={[]}
        onCompleteSale={onCompleteSale}
      />
    );

    // Pencarian barcode huruf kecil cocok dengan BRG-001
    const searchInput = screen.getByPlaceholderText(/Cari barang sembako/i);
    fireEvent.change(searchInput, { target: { value: 'brg-001' } });
    expect(screen.getByText('Gula Pasir 1kg')).toBeInTheDocument();

    // Tambah produk ke keranjang
    fireEvent.click(screen.getByText('Gula Pasir 1kg'));

    // Saran pelanggan dari pelangganList muncul saat fokus input nama pelanggan
    const customerInput = screen.getByPlaceholderText(/Ketik nama pelanggan/i);
    fireEvent.focus(customerInput);
    expect(screen.getByText('Pak Budi Santoso')).toBeInTheDocument();

    // Input uang tunai mendukung nominal tidak bulat kelipatan 500 (mis. Rp 17.250)
    const cashInput = screen.getByPlaceholderText('0') as HTMLInputElement;
    expect(cashInput.step).toBe('1');
    fireEvent.change(cashInput, { target: { value: '17250' } });
    fireEvent.click(screen.getByRole('button', { name: /Proses Transaksi/i }));

    expect(onCompleteSale).toHaveBeenCalledTimes(1);
    const createdTrx: Transaksi = onCompleteSale.mock.calls[0][0];
    expect(createdTrx.totalHarga).toBe(17250);
    expect(createdTrx.jumlahBayar).toBe(17250);
    expect(createdTrx.kembalian).toBe(0);
  });

  it('StockView mengisi otomatis harga modal saat dibuka lewat Quick Restock dan mendukung pencarian barcode huruf kecil', () => {
    render(
      <StockView
        products={[sampleProduct]}
        categories={['Sembako & Beras']}
        onAddProduct={vi.fn()}
        onUpdateProduct={vi.fn()}
        onDeleteProduct={vi.fn()}
        onRestockProduct={vi.fn()}
        onAddCategory={vi.fn()}
        onDeleteCategory={vi.fn()}
        initialRestockProduct={sampleProduct}
        onClearInitialRestock={vi.fn()}
      />
    );

    // Modal Kulakan terbuka dengan harga modal lama otomatis terisi (15000)
    expect(screen.getByText('Catat Kulakan / Tambah Stok')).toBeInTheDocument();
    const costInput = screen.getByDisplayValue('15000') as HTMLInputElement;
    expect(costInput).toBeInTheDocument();
    expect(costInput.step).toBe('1');

    // Pencarian barcode huruf kecil di tabel stok
    const stockSearch = screen.getByPlaceholderText(/Cari nama barang atau kode barcode/i);
    fireEvent.change(stockSearch, { target: { value: 'brg-001' } });
    expect(screen.getAllByText('Gula Pasir 1kg').length).toBeGreaterThan(0);
  });

  it('KasbonView menghitung cicilan sebagian dalam KPI Sudah Dilunasi', () => {
    const kasbons: Kasbon[] = [
      {
        idKasbon: 'ksb-a',
        id: 'ksb-a',
        idPelanggan: 'pel-1',
        namaPelanggan: 'Bu Siti',
        customerName: 'Bu Siti',
        phone: '0812-0001',
        address: 'Blok E1',
        itemsSummary: 'Beras',
        jumlahKasbon: 100000,
        totalDebt: 100000,
        sisaPiutang: 60000,
        tanggalKasbon: '2026-12-20T09:00:00',
        createdAt: '2026-12-20T09:00:00',
        dueDate: '2026-12-31',
        status: 'BELUM_LUNAS',
        riwayatPembayaran: [
          {
            idPembayaran: 'byr-1',
            idKasbon: 'ksb-a',
            tanggalBayar: '2026-12-21T09:00:00',
            nominal: 40000,
            catatan: 'Cicilan 1',
          },
        ],
      },
      {
        idKasbon: 'ksb-b',
        id: 'ksb-b',
        idPelanggan: 'pel-2',
        namaPelanggan: 'Bu Dewi',
        customerName: 'Bu Dewi',
        phone: '0812-0002',
        address: 'Blok E2',
        itemsSummary: 'Minyak',
        jumlahKasbon: 50000,
        totalDebt: 50000,
        sisaPiutang: 0,
        tanggalKasbon: '2026-12-18T09:00:00',
        createdAt: '2026-12-18T09:00:00',
        dueDate: '2026-12-25',
        status: 'LUNAS',
        riwayatPembayaran: [],
      },
    ];

    render(
      <KasbonView
        kasbonList={kasbons}
        pelangganList={samplePelanggan}
        onAddKasbon={vi.fn()}
        onPaymentKasbon={vi.fn()}
        onSettleKasbon={vi.fn()}
        onDeleteKasbon={vi.fn()}
      />
    );

    // Total sudah dibayar = 40.000 (cicilan Bu Siti) + 50.000 (lunas Bu Dewi) = Rp 90.000
    expect(screen.getByText(/Rp\s*90\.000/)).toBeInTheDocument();
  });

  it('RBAC App mengarahkan role kasir keluar dari /dashboard dan menyembunyikan menu khusus pemilik', async () => {
    const kasirSession: UserSession = {
      idPengguna: 'usr-2',
      username: 'kasir1',
      name: 'Kasir Toko (Kasir 1)',
      role: 'kasir',
      loggedInAt: new Date().toISOString(),
    };
    localStorage.setItem('simpos_auth_user_v2', JSON.stringify(kasirSession));

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Keranjang Kasir')).toBeInTheDocument();
    });

    expect(screen.queryByText('Backup Data')).not.toBeInTheDocument();
    expect(screen.queryByText('Stok & Kulakan')).not.toBeInTheDocument();
  });
});
