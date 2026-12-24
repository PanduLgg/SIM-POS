import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  onSnapshot,
  query,
  where,
  limit,
  Unsubscribe,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { 
  Barang, 
  Transaksi, 
  Kasbon, 
  Kategori, 
  Pelanggan, 
  Pengguna,
  DetailTransaksi,
  PembayaranKasbon,
} from '../types';
import {
  INITIAL_PRODUCTS,
  INITIAL_CATEGORIES_DATA,
  INITIAL_TRANSACTIONS,
  INITIAL_KASBON,
  INITIAL_PELANGGAN,
  INITIAL_USERS,
} from '../data/initialData';

export const COLLECTIONS = {
  BARANG: 'barang',
  KATEGORI: 'kategori',
  TRANSAKSI: 'transaksi',
  KASBON: 'kasbon',
  PELANGGAN: 'pelanggan',
  PENGGUNA: 'pengguna',
  SYSTEM_META: 'system_meta',
};

// ============================================================================
// RECURSIVE SANITIZER: Strip 'undefined' values from any Firestore payload
// ============================================================================
export function cleanPayload<T>(data: T): T {
  if (data === null || data === undefined) {
    return null as unknown as T;
  }
  if (Array.isArray(data)) {
    return data.map((item) => cleanPayload(item)) as unknown as T;
  }
  if (typeof data === 'object') {
    const clean: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        clean[key] = cleanPayload(value);
      }
    }
    return clean as T;
  }
  return data;
}

// ============================================================================
// 1. SAFE ONE-TIME SEEDING (Auto-Seeding with atomic system_meta lock)
// ============================================================================
export async function ensureInitialSeed(): Promise<boolean> {
  if (!db || !isFirebaseConfigured) return false;

  try {
    const metaRef = doc(db, COLLECTIONS.SYSTEM_META, 'seeded');
    const metaSnap = await getDoc(metaRef);

    if (metaSnap.exists() && metaSnap.data()?.seeded) {
      return false; // Already seeded, skip
    }

    const batch = writeBatch(db);

    // 1. Seed Products (Barang)
    for (const prod of INITIAL_PRODUCTS) {
      const prodId = prod.idBarang || prod.id;
      const prodRef = doc(db, COLLECTIONS.BARANG, prodId);
      const productPayload = cleanPayload({
        idBarang: prodId,
        idKategori: prod.idKategori || 'KAT-SEMBAKO',
        kodeBarang: prod.kodeBarang || prodId,
        namaBarang: prod.namaBarang || prod.name || 'Barang',
        satuan: prod.satuan || prod.unit || 'pcs',
        hargaBeli: prod.hargaBeli ?? prod.costPrice ?? 0,
        hargaJual: prod.hargaJual ?? prod.sellPrice ?? 0,
        stok: prod.stok ?? prod.stock ?? 0,
        batasStokMinimum: prod.batasStokMinimum ?? prod.minStock ?? 5,
        // UI compatibility aliases
        id: prodId,
        name: prod.namaBarang || prod.name || 'Barang',
        category: prod.category || 'Sembako',
        costPrice: prod.hargaBeli ?? prod.costPrice ?? 0,
        sellPrice: prod.hargaJual ?? prod.sellPrice ?? 0,
        stock: prod.stok ?? prod.stock ?? 0,
        minStock: prod.batasStokMinimum ?? prod.minStock ?? 5,
        unit: prod.satuan || prod.unit || 'pcs',
        barcode: prod.barcode || '',
        expDate: prod.expDate || '',
      });
      batch.set(prodRef, productPayload);
    }

    // 2. Seed Categories
    for (const cat of INITIAL_CATEGORIES_DATA) {
      const catRef = doc(db, COLLECTIONS.KATEGORI, cat.idKategori);
      batch.set(catRef, cleanPayload({
        idKategori: cat.idKategori,
        namaKategori: cat.namaKategori,
      }));
    }

    // 3. Seed Transactions
    for (const trx of INITIAL_TRANSACTIONS) {
      const trxId = trx.idTransaksi || trx.id;
      const trxRef = doc(db, COLLECTIONS.TRANSAKSI, trxId);
      const sanitizedDetails = (trx.details || trx.items || []).map((det: DetailTransaksi) =>
        cleanPayload({
          idDetail: det.idDetail || det.id || `det-${Date.now()}`,
          idTransaksi: trxId,
          idBarang: det.idBarang || det.id,
          namaBarang: det.namaBarang || det.name || 'Item',
          jumlah: det.jumlah ?? det.qty ?? 1,
          hargaSatuan: det.hargaSatuan ?? det.sellPrice ?? 0,
          hargaBeli: det.hargaBeli ?? det.costPrice ?? 0,
          subtotal: det.subtotal ?? ((det.jumlah ?? det.qty ?? 1) * (det.hargaSatuan ?? det.sellPrice ?? 0)),
          id: det.idDetail || det.id || `det-${Date.now()}`,
          name: det.namaBarang || det.name || 'Item',
          qty: det.jumlah ?? det.qty ?? 1,
          sellPrice: det.hargaSatuan ?? det.sellPrice ?? 0,
          costPrice: det.hargaBeli ?? det.costPrice ?? 0,
        })
      );

      batch.set(trxRef, cleanPayload({
        idTransaksi: trxId,
        invoiceNo: trx.invoiceNo || trxId,
        idPengguna: trx.idPengguna || 'PGN-001',
        tanggalTransaksi: trx.tanggalTransaksi || trx.date || new Date().toISOString(),
        totalHarga: trx.totalHarga ?? trx.totalAmount ?? 0,
        totalCost: trx.totalCost ?? 0,
        profit: trx.profit ?? 0,
        metodePembayaran: trx.metodePembayaran || trx.paymentMethod || 'TUNAI',
        jumlahBayar: trx.jumlahBayar ?? trx.cashReceived ?? 0,
        kembalian: trx.kembalian ?? trx.change ?? 0,
        details: sanitizedDetails,
        idPelanggan: trx.idPelanggan || '',
        namaPelanggan: trx.namaPelanggan || trx.customerName || '',
      }));
    }

    // 4. Seed Kasbon
    for (const ksb of INITIAL_KASBON) {
      const ksbId = ksb.idKasbon || ksb.id;
      const ksbRef = doc(db, COLLECTIONS.KASBON, ksbId);
      const sanitizedRiwayat = (ksb.riwayatPembayaran || []).map((p: PembayaranKasbon) =>
        cleanPayload({
          idPembayaran: p.idPembayaran,
          idKasbon: ksbId,
          tanggalBayar: p.tanggalBayar,
          nominal: p.nominal,
          catatan: p.catatan || '',
        })
      );

      batch.set(ksbRef, cleanPayload({
        idKasbon: ksbId,
        idPelanggan: ksb.idPelanggan || 'PLG-001',
        namaPelanggan: ksb.namaPelanggan || ksb.customerName || 'Pelanggan',
        idTransaksi: ksb.idTransaksi || '',
        tanggalKasbon: ksb.tanggalKasbon || ksb.createdAt || new Date().toISOString(),
        jumlahKasbon: ksb.jumlahKasbon ?? ksb.totalDebt ?? 0,
        sisaPiutang: ksb.sisaPiutang ?? ksb.totalDebt ?? 0,
        status: ksb.status || 'BELUM_LUNAS',
        riwayatPembayaran: sanitizedRiwayat,
        phone: ksb.phone || '',
        address: ksb.address || '',
        itemsSummary: ksb.itemsSummary || '',
      }));
    }

    // 5. Seed Pelanggan
    for (const pel of INITIAL_PELANGGAN) {
      const pelRef = doc(db, COLLECTIONS.PELANGGAN, pel.idPelanggan);
      batch.set(pelRef, cleanPayload({
        idPelanggan: pel.idPelanggan,
        namaPelanggan: pel.namaPelanggan,
        noHP: pel.noHP || '',
        alamat: pel.alamat || '',
      }));
    }

    // 6. Seed Synthetic Pengguna Accounts (username + SHA-256 passwordHash)
    for (const user of INITIAL_USERS) {
      const userRef = doc(db, COLLECTIONS.PENGGUNA, user.idPengguna);
      batch.set(userRef, cleanPayload({
        idPengguna: user.idPengguna,
        nama: user.nama,
        username: user.username.toLowerCase(),
        passwordHash: user.passwordHash,
        role: user.role,
      }));
    }

    // 7. Atomic Lock: Write system_meta/seeded
    batch.set(metaRef, cleanPayload({
      seeded: true,
      seededAt: new Date().toISOString(),
      appVersion: '1.0.0',
    }));

    await batch.commit();
    return true;
  } catch (error) {
    console.warn('Auto-seed check/write skipped or failed:', error);
    return false;
  }
}

// ============================================================================
// 2. REAL-TIME SUBSCRIPTIONS (onSnapshot with graceful error handling)
// ============================================================================

export function subscribeToProducts(
  onUpdate: (products: Barang[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) return () => {};

  try {
    const q = query(collection(db, COLLECTIONS.BARANG), limit(250));
    return onSnapshot(
      q,
      (snapshot) => {
        const products: Barang[] = [];
        snapshot.forEach((d) => {
          const data = d.data() as Partial<Barang>;
          const id = data.idBarang || d.id;
          const namaBarang = data.namaBarang || data.name || 'Barang';
          const kodeBarang = data.kodeBarang || id;
          const hargaBeli = data.hargaBeli ?? data.costPrice ?? 0;
          const hargaJual = data.hargaJual ?? data.sellPrice ?? 0;
          const stok = data.stok ?? data.stock ?? 0;
          const batasStokMinimum = data.batasStokMinimum ?? data.minStock ?? 5;
          const satuan = data.satuan || data.unit || 'pcs';
          const idKategori = data.idKategori || 'KAT-SEMBAKO';
          const category = data.category || 'Sembako';

          products.push({
            idBarang: id,
            idKategori,
            kodeBarang,
            namaBarang,
            satuan,
            hargaBeli,
            hargaJual,
            stok,
            batasStokMinimum,
            id,
            name: namaBarang,
            category,
            costPrice: hargaBeli,
            sellPrice: hargaJual,
            stock: stok,
            minStock: batasStokMinimum,
            unit: satuan,
            barcode: data.barcode || '',
            expDate: data.expDate || '',
          });
        });
        onUpdate(products);
      },
      (error) => {
        console.warn('Real-time products subscription issue:', error);
        onError?.(error);
      }
    );
  } catch (err) {
    console.warn('Failed to attach products listener:', err);
    onError?.(err instanceof Error ? err : new Error(String(err)));
    return () => {};
  }
}

export function subscribeToCategories(
  onUpdate: (categories: string[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) return () => {};

  try {
    const q = query(collection(db, COLLECTIONS.KATEGORI), limit(50));
    return onSnapshot(
      q,
      (snapshot) => {
        const names: string[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          if (data.namaKategori && data.namaKategori !== 'Semua') {
            names.push(data.namaKategori);
          }
        });
        onUpdate(names);
      },
      (error) => {
        console.warn('Real-time categories subscription issue:', error);
        onError?.(error);
      }
    );
  } catch (err) {
    console.warn('Failed to attach categories listener:', err);
    onError?.(err instanceof Error ? err : new Error(String(err)));
    return () => {};
  }
}

export function subscribeToTransactions(
  onUpdate: (transactions: Transaksi[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) return () => {};

  try {
    const q = query(collection(db, COLLECTIONS.TRANSAKSI), limit(200));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: Transaksi[] = [];
        snapshot.forEach((d) => {
          const data = d.data() as Partial<Transaksi>;
          const id = data.idTransaksi || d.id;
          const details = (data.details || data.items || []).map((det: DetailTransaksi) => ({
            idDetail: det.idDetail || det.id || `det-${Date.now()}`,
            idTransaksi: id,
            idBarang: det.idBarang || det.id,
            namaBarang: det.namaBarang || det.name || 'Item',
            jumlah: det.jumlah ?? det.qty ?? 1,
            hargaSatuan: det.hargaSatuan ?? det.sellPrice ?? 0,
            hargaBeli: det.hargaBeli ?? det.costPrice ?? 0,
            subtotal: det.subtotal ?? ((det.jumlah ?? det.qty ?? 1) * (det.hargaSatuan ?? det.sellPrice ?? 0)),
            id: det.idDetail || det.id || `det-${Date.now()}`,
            name: det.namaBarang || det.name || 'Item',
            qty: det.jumlah ?? det.qty ?? 1,
            sellPrice: det.hargaSatuan ?? det.sellPrice ?? 0,
            costPrice: det.hargaBeli ?? det.costPrice ?? 0,
          }));

          list.push({
            idTransaksi: id,
            invoiceNo: data.invoiceNo || id,
            idPengguna: data.idPengguna || 'PGN-001',
            tanggalTransaksi: data.tanggalTransaksi || data.date || new Date().toISOString(),
            totalHarga: data.totalHarga ?? data.totalAmount ?? 0,
            totalCost: data.totalCost ?? 0,
            profit: data.profit ?? 0,
            metodePembayaran: (data.metodePembayaran || data.paymentMethod || 'TUNAI') as 'TUNAI' | 'KASBON',
            jumlahBayar: data.jumlahBayar ?? data.cashReceived ?? 0,
            kembalian: data.kembalian ?? data.change ?? 0,
            details,
            idPelanggan: data.idPelanggan || data.customerId || '',
            namaPelanggan: data.namaPelanggan || data.customerName || 'Pelanggan Umum',
            customerId: data.customerId || data.idPelanggan || null,
            customerPhone: data.customerPhone || null,
            id,
            date: data.tanggalTransaksi || data.date || new Date().toISOString(),
            items: details,
            totalAmount: data.totalHarga ?? data.totalAmount ?? 0,
            paymentMethod: (data.metodePembayaran || data.paymentMethod || 'TUNAI') as 'TUNAI' | 'KASBON',
            cashReceived: data.jumlahBayar ?? data.cashReceived ?? 0,
            change: data.kembalian ?? data.change ?? 0,
            customerName: data.customerName || data.namaPelanggan || 'Pelanggan Umum',
          });
        });
        // Sort newest first
        list.sort((a, b) => new Date(b.tanggalTransaksi).getTime() - new Date(a.tanggalTransaksi).getTime());
        onUpdate(list);
      },
      (error) => {
        console.warn('Real-time transactions subscription issue:', error);
        onError?.(error);
      }
    );
  } catch (err) {
    console.warn('Failed to attach transactions listener:', err);
    onError?.(err instanceof Error ? err : new Error(String(err)));
    return () => {};
  }
}

export function subscribeToKasbon(
  onUpdate: (kasbonList: Kasbon[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) return () => {};

  try {
    const q = query(collection(db, COLLECTIONS.KASBON), limit(150));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: Kasbon[] = [];
        snapshot.forEach((d) => {
          const data = d.data() as Partial<Kasbon>;
          const id = data.idKasbon || d.id;
          const riwayat = (data.riwayatPembayaran || []).map((p: PembayaranKasbon) => ({
            idPembayaran: p.idPembayaran,
            idKasbon: id,
            tanggalBayar: p.tanggalBayar,
            nominal: p.nominal,
            catatan: p.catatan || '',
          }));

          list.push({
            idKasbon: id,
            idPelanggan: data.idPelanggan || 'PLG-001',
            namaPelanggan: data.namaPelanggan || data.customerName || 'Pelanggan',
            idTransaksi: data.idTransaksi || '',
            tanggalKasbon: data.tanggalKasbon || data.createdAt || new Date().toISOString(),
            jumlahKasbon: data.jumlahKasbon ?? data.totalDebt ?? 0,
            sisaPiutang: data.sisaPiutang ?? data.totalDebt ?? 0,
            status: (data.status || 'BELUM_LUNAS') as 'BELUM_LUNAS' | 'LUNAS',
            riwayatPembayaran: riwayat,
            id,
            customerName: data.namaPelanggan || data.customerName || 'Pelanggan',
            phone: data.phone || '',
            address: data.address || '',
            itemsSummary: data.itemsSummary || '',
            totalDebt: data.jumlahKasbon ?? data.totalDebt ?? 0,
            createdAt: data.tanggalKasbon || data.createdAt || new Date().toISOString(),
            dueDate: data.dueDate || '',
            settledAt: data.settledAt || '',
            transactionId: data.transactionId || data.idTransaksi || '',
          });
        });
        // Sort newest first
        list.sort((a, b) => new Date(b.tanggalKasbon).getTime() - new Date(a.tanggalKasbon).getTime());
        onUpdate(list);
      },
      (error) => {
        console.warn('Real-time kasbon subscription issue:', error);
        onError?.(error);
      }
    );
  } catch (err) {
    console.warn('Failed to attach kasbon listener:', err);
    onError?.(err instanceof Error ? err : new Error(String(err)));
    return () => {};
  }
}

// ============================================================================
// 3. ATOMIC POS SALE CHECKOUT (writeBatch: transaction + stock decrements + kasbon)
// ============================================================================

export async function processPosSaleAtomic(
  transaction: Transaksi,
  updatedProducts: Barang[],
  newKasbon?: Kasbon
): Promise<void> {
  if (!db || !isFirebaseConfigured) return;

  try {
    const batch = writeBatch(db);

    // 1. Save Transaction Doc
    const trxId = transaction.idTransaksi || transaction.id;
    const trxRef = doc(db, COLLECTIONS.TRANSAKSI, trxId);
    const sanitizedDetails = (transaction.details || transaction.items || []).map((det) =>
      cleanPayload({
        idDetail: det.idDetail || det.id || `det-${Date.now()}`,
        idTransaksi: trxId,
        idBarang: det.idBarang || det.id,
        namaBarang: det.namaBarang || det.name || 'Barang',
        jumlah: det.jumlah ?? det.qty ?? 1,
        hargaSatuan: det.hargaSatuan ?? det.sellPrice ?? 0,
        hargaBeli: det.hargaBeli ?? det.costPrice ?? 0,
        subtotal: det.subtotal ?? ((det.jumlah ?? det.qty ?? 1) * (det.hargaSatuan ?? det.sellPrice ?? 0)),
        id: det.idDetail || det.id || `det-${Date.now()}`,
        name: det.namaBarang || det.name || 'Barang',
        qty: det.jumlah ?? det.qty ?? 1,
        sellPrice: det.hargaSatuan ?? det.sellPrice ?? 0,
        costPrice: det.hargaBeli ?? det.costPrice ?? 0,
      })
    );

    const customerDisplayName = (transaction.customerName || transaction.namaPelanggan || 'Pelanggan Umum').trim() || 'Pelanggan Umum';
    batch.set(trxRef, cleanPayload({
      idTransaksi: trxId,
      invoiceNo: transaction.invoiceNo,
      idPengguna: transaction.idPengguna || 'PGN-001',
      tanggalTransaksi: transaction.tanggalTransaksi || transaction.date,
      totalHarga: transaction.totalHarga ?? transaction.totalAmount ?? 0,
      totalCost: transaction.totalCost ?? 0,
      profit: transaction.profit ?? 0,
      metodePembayaran: transaction.metodePembayaran || transaction.paymentMethod || 'TUNAI',
      jumlahBayar: transaction.jumlahBayar ?? transaction.cashReceived ?? 0,
      kembalian: transaction.kembalian ?? transaction.change ?? 0,
      details: sanitizedDetails,
      customerName: customerDisplayName,
      namaPelanggan: customerDisplayName,
      customerId: transaction.customerId || transaction.idPelanggan || null,
      customerPhone: transaction.customerPhone || null,
      idPelanggan: transaction.idPelanggan || transaction.customerId || '',
    }));

    // 2. Atomically update inventory stock ONLY for purchased items
    const purchasedIds = new Set(
      (transaction.details || transaction.items || []).map((det) => det.idBarang || det.id)
    );
    for (const prod of updatedProducts) {
      const prodId = prod.idBarang || prod.id;
      if (!purchasedIds.has(prodId)) continue;
      const prodRef = doc(db, COLLECTIONS.BARANG, prodId);
      const newStock = prod.stok ?? prod.stock ?? 0;
      batch.update(prodRef, cleanPayload({
        stok: newStock,
        stock: newStock,
      }));
    }

    // 3. If Kasbon method, create/update Kasbon Doc atomically in same batch
    if (newKasbon) {
      const ksbId = newKasbon.idKasbon || newKasbon.id;
      const ksbRef = doc(db, COLLECTIONS.KASBON, ksbId);
      batch.set(ksbRef, cleanPayload({
        idKasbon: ksbId,
        idPelanggan: newKasbon.idPelanggan || 'PLG-001',
        namaPelanggan: newKasbon.namaPelanggan || newKasbon.customerName || customerDisplayName,
        customerName: newKasbon.customerName || newKasbon.namaPelanggan || customerDisplayName,
        idTransaksi: newKasbon.idTransaksi || trxId,
        tanggalKasbon: newKasbon.tanggalKasbon || newKasbon.createdAt || new Date().toISOString(),
        jumlahKasbon: newKasbon.jumlahKasbon ?? newKasbon.totalDebt ?? 0,
        sisaPiutang: newKasbon.sisaPiutang ?? newKasbon.totalDebt ?? 0,
        totalDebt: newKasbon.totalDebt ?? newKasbon.jumlahKasbon ?? 0,
        status: newKasbon.status || 'BELUM_LUNAS',
        riwayatPembayaran: (newKasbon.riwayatPembayaran || []).map((p) => cleanPayload({
          idPembayaran: p.idPembayaran,
          idKasbon: ksbId,
          tanggalBayar: p.tanggalBayar,
          nominal: p.nominal,
          catatan: p.catatan || '',
        })),
        phone: newKasbon.phone || '',
        address: newKasbon.address || '',
        itemsSummary: newKasbon.itemsSummary || '',
        dueDate: newKasbon.dueDate || '',
      }), { merge: true });
    }

    await batch.commit();
  } catch (error) {
    console.warn('Atomic POS transaction failed to commit to Firestore:', error);
    throw error;
  }
}

// ============================================================================
// 4. ATOMIC & SAFE CRUD OPERATIONS
// ============================================================================

export async function saveProductToFirestore(product: Barang): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  const docId = product.idBarang || product.id;
  try {
    const ref = doc(db, COLLECTIONS.BARANG, docId);
    await setDoc(ref, cleanPayload({
      idBarang: docId,
      idKategori: product.idKategori || 'KAT-SEMBAKO',
      kodeBarang: product.kodeBarang || docId,
      namaBarang: product.namaBarang || product.name || 'Barang',
      satuan: product.satuan || product.unit || 'pcs',
      hargaBeli: product.hargaBeli ?? product.costPrice ?? 0,
      hargaJual: product.hargaJual ?? product.sellPrice ?? 0,
      stok: product.stok ?? product.stock ?? 0,
      batasStokMinimum: product.batasStokMinimum ?? product.minStock ?? 5,
      // UI aliases
      id: docId,
      name: product.namaBarang || product.name || 'Barang',
      category: product.category || 'Sembako',
      costPrice: product.hargaBeli ?? product.costPrice ?? 0,
      sellPrice: product.hargaJual ?? product.sellPrice ?? 0,
      stock: product.stok ?? product.stock ?? 0,
      minStock: product.batasStokMinimum ?? product.minStock ?? 5,
      unit: product.satuan || product.unit || 'pcs',
      barcode: product.barcode || '',
      expDate: product.expDate || '',
    }));
  } catch (err) {
    console.warn(`Firestore save product [${docId}] failed:`, err);
    throw err;
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    const ref = doc(db, COLLECTIONS.BARANG, productId);
    await deleteDoc(ref);
  } catch (err) {
    console.warn(`Firestore delete product [${productId}] failed:`, err);
    throw err;
  }
}

export async function restockProductInFirestore(
  productId: string,
  newStock: number,
  newCostPrice?: number
): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    const ref = doc(db, COLLECTIONS.BARANG, productId);
    const payload: Record<string, number> = {
      stok: newStock,
      stock: newStock,
    };
    if (typeof newCostPrice === 'number' && !isNaN(newCostPrice) && newCostPrice >= 0) {
      payload.hargaBeli = newCostPrice;
      payload.costPrice = newCostPrice;
    }
    await setDoc(ref, cleanPayload(payload), { merge: true });
  } catch (err) {
    console.warn(`Firestore restock [${productId}] failed:`, err);
    throw err;
  }
}

export async function renameCategoryInFirestore(oldName: string, newName: string): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  const oldId = oldName.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const newId = newName.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  try {
    const batch = writeBatch(db);
    if (oldId !== newId) {
      batch.delete(doc(db, COLLECTIONS.KATEGORI, oldId));
    }
    batch.set(doc(db, COLLECTIONS.KATEGORI, newId), cleanPayload({
      idKategori: newId,
      namaKategori: newName,
    }));
    await batch.commit();
  } catch (err) {
    console.warn(`Firestore rename category [${oldName} -> ${newName}] failed:`, err);
    throw err;
  }
}

export function subscribeToPelanggan(
  onUpdate: (pelangganList: Pelanggan[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) return () => {};
  try {
    const q = query(collection(db, COLLECTIONS.PELANGGAN), limit(200));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: Pelanggan[] = [];
        snapshot.forEach((d) => {
          const data = d.data() as Partial<Pelanggan>;
          list.push({
            idPelanggan: data.idPelanggan || d.id,
            namaPelanggan: data.namaPelanggan || 'Pelanggan',
            noHP: data.noHP || '',
            alamat: data.alamat || '',
          });
        });
        onUpdate(list);
      },
      (error) => {
        console.warn('Real-time pelanggan subscription issue:', error);
        onError?.(error);
      }
    );
  } catch (err) {
    console.warn('Failed to attach pelanggan listener:', err);
    onError?.(err instanceof Error ? err : new Error(String(err)));
    return () => {};
  }
}

export async function getUserByUsernameFromFirestore(username: string): Promise<Pengguna | null> {
  if (!db || !isFirebaseConfigured || !username) return null;
  try {
    const normalized = username.trim().toLowerCase();
    const q = query(
      collection(db, COLLECTIONS.PENGGUNA),
      where('username', '==', normalized),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const docSnap = snap.docs[0];
    const data = docSnap.data() as Partial<Pengguna>;
    if (!data.role || (data.role !== 'pemilik' && data.role !== 'kasir')) {
      return null;
    }
    return {
      idPengguna: data.idPengguna || docSnap.id,
      nama: data.nama || data.username || 'Pengguna',
      username: data.username || normalized,
      passwordHash: data.passwordHash || '',
      role: data.role,
    };
  } catch (err) {
    console.warn(`Firestore fetch pengguna [${username}] failed, falling back to local synthetic users:`, err);
    return null;
  }
}

export async function savePelangganToFirestore(pelanggan: Pelanggan): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    const ref = doc(db, COLLECTIONS.PELANGGAN, pelanggan.idPelanggan);
    await setDoc(ref, cleanPayload({
      idPelanggan: pelanggan.idPelanggan,
      namaPelanggan: pelanggan.namaPelanggan,
      noHP: pelanggan.noHP || '',
      alamat: pelanggan.alamat || '',
    }));
  } catch (err) {
    console.warn(`Firestore save pelanggan [${pelanggan.idPelanggan}] failed:`, err);
    throw err;
  }
}

export async function saveCategoryToFirestore(name: string): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  const safeId = name.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  try {
    const ref = doc(db, COLLECTIONS.KATEGORI, safeId);
    await setDoc(ref, cleanPayload({
      idKategori: safeId,
      namaKategori: name,
    }));
  } catch (err) {
    console.warn(`Firestore save category [${name}] failed:`, err);
    throw err;
  }
}

export async function deleteCategoryFromFirestore(name: string): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  const safeId = name.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  try {
    const ref = doc(db, COLLECTIONS.KATEGORI, safeId);
    await deleteDoc(ref);
  } catch (err) {
    console.warn(`Firestore delete category [${name}] failed:`, err);
    throw err;
  }
}

export async function saveKasbonToFirestore(kasbon: Kasbon): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  const docId = kasbon.idKasbon || kasbon.id;
  try {
    const ref = doc(db, COLLECTIONS.KASBON, docId);
    const sanitizedRiwayat = (kasbon.riwayatPembayaran || []).map((p) => cleanPayload({
      idPembayaran: p.idPembayaran,
      idKasbon: docId,
      tanggalBayar: p.tanggalBayar,
      nominal: p.nominal,
      catatan: p.catatan || '',
    }));

    await setDoc(ref, cleanPayload({
      idKasbon: docId,
      idPelanggan: kasbon.idPelanggan || 'PLG-001',
      namaPelanggan: kasbon.namaPelanggan || kasbon.customerName || 'Pelanggan',
      idTransaksi: kasbon.idTransaksi || '',
      tanggalKasbon: kasbon.tanggalKasbon || kasbon.createdAt || new Date().toISOString(),
      jumlahKasbon: kasbon.jumlahKasbon ?? kasbon.totalDebt ?? 0,
      sisaPiutang: kasbon.sisaPiutang ?? kasbon.totalDebt ?? 0,
      status: kasbon.status || 'BELUM_LUNAS',
      riwayatPembayaran: sanitizedRiwayat,
      phone: kasbon.phone || '',
      address: kasbon.address || '',
      itemsSummary: kasbon.itemsSummary || '',
    }));
  } catch (err) {
    console.warn(`Firestore save kasbon [${docId}] failed:`, err);
    throw err;
  }
}

export async function deleteKasbonFromFirestore(kasbonId: string): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    const ref = doc(db, COLLECTIONS.KASBON, kasbonId);
    await deleteDoc(ref);
  } catch (err) {
    console.warn(`Firestore delete kasbon [${kasbonId}] failed:`, err);
    throw err;
  }
}

// ============================================================================
// 5. RESTORE FULL DATABASE (writeBatch with cleanPayload)
// ============================================================================

export async function restoreDatabaseAtomic(data: {
  products: Barang[];
  transactions: Transaksi[];
  kasbon: Kasbon[];
  categories?: string[];
}): Promise<void> {
  if (!db || !isFirebaseConfigured) return;

  const batch = writeBatch(db);

  // 1. Restore Products
  for (const prod of data.products) {
    const prodId = prod.idBarang || prod.id;
    const prodRef = doc(db, COLLECTIONS.BARANG, prodId);
    batch.set(prodRef, cleanPayload({
      idBarang: prodId,
      idKategori: prod.idKategori || 'KAT-SEMBAKO',
      kodeBarang: prod.kodeBarang || prodId,
      namaBarang: prod.namaBarang || prod.name || 'Barang',
      satuan: prod.satuan || prod.unit || 'pcs',
      hargaBeli: prod.hargaBeli ?? prod.costPrice ?? 0,
      hargaJual: prod.hargaJual ?? prod.sellPrice ?? 0,
      stok: prod.stok ?? prod.stock ?? 0,
      batasStokMinimum: prod.batasStokMinimum ?? prod.minStock ?? 5,
      id: prodId,
      name: prod.namaBarang || prod.name || 'Barang',
      category: prod.category || 'Sembako',
      costPrice: prod.hargaBeli ?? prod.costPrice ?? 0,
      sellPrice: prod.hargaJual ?? prod.sellPrice ?? 0,
      stock: prod.stok ?? prod.stock ?? 0,
      minStock: prod.batasStokMinimum ?? prod.minStock ?? 5,
      unit: prod.satuan || prod.unit || 'pcs',
      barcode: prod.barcode || '',
      expDate: prod.expDate || '',
    }));
  }

  // 2. Restore Categories
  if (data.categories && data.categories.length > 0) {
    for (const catName of data.categories) {
      const safeId = catName.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
      const catRef = doc(db, COLLECTIONS.KATEGORI, safeId);
      batch.set(catRef, cleanPayload({
        idKategori: safeId,
        namaKategori: catName,
      }));
    }
  }

  // 3. Restore Transactions
  for (const trx of data.transactions) {
    const trxId = trx.idTransaksi || trx.id;
    const trxRef = doc(db, COLLECTIONS.TRANSAKSI, trxId);
    const sanitizedDetails = (trx.details || trx.items || []).map((det) => cleanPayload({
      idDetail: det.idDetail || det.id || `det-${Date.now()}`,
      idTransaksi: trxId,
      idBarang: det.idBarang || det.id,
      namaBarang: det.namaBarang || det.name || 'Item',
      jumlah: det.jumlah ?? det.qty ?? 1,
      hargaSatuan: det.hargaSatuan ?? det.sellPrice ?? 0,
      hargaBeli: det.hargaBeli ?? det.costPrice ?? 0,
      subtotal: det.subtotal ?? ((det.jumlah ?? det.qty ?? 1) * (det.hargaSatuan ?? det.sellPrice ?? 0)),
      id: det.idDetail || det.id || `det-${Date.now()}`,
      name: det.namaBarang || det.name || 'Item',
      qty: det.jumlah ?? det.qty ?? 1,
      sellPrice: det.hargaSatuan ?? det.sellPrice ?? 0,
      costPrice: det.hargaBeli ?? det.costPrice ?? 0,
    }));

    batch.set(trxRef, cleanPayload({
      idTransaksi: trxId,
      invoiceNo: trx.invoiceNo || trxId,
      idPengguna: trx.idPengguna || 'PGN-001',
      tanggalTransaksi: trx.tanggalTransaksi || trx.date || new Date().toISOString(),
      totalHarga: trx.totalHarga ?? trx.totalAmount ?? 0,
      totalCost: trx.totalCost ?? 0,
      profit: trx.profit ?? 0,
      metodePembayaran: trx.metodePembayaran || trx.paymentMethod || 'TUNAI',
      jumlahBayar: trx.jumlahBayar ?? trx.cashReceived ?? 0,
      kembalian: trx.kembalian ?? trx.change ?? 0,
      details: sanitizedDetails,
      customerName: trx.customerName || trx.namaPelanggan || 'Pelanggan Umum',
      namaPelanggan: trx.namaPelanggan || trx.customerName || 'Pelanggan Umum',
      customerId: trx.customerId || trx.idPelanggan || null,
      customerPhone: trx.customerPhone || null,
      idPelanggan: trx.idPelanggan || trx.customerId || '',
    }));
  }

  // 4. Restore Kasbon
  for (const ksb of data.kasbon) {
    const ksbId = ksb.idKasbon || ksb.id;
    const ksbRef = doc(db, COLLECTIONS.KASBON, ksbId);
    const sanitizedRiwayat = (ksb.riwayatPembayaran || []).map((p) => cleanPayload({
      idPembayaran: p.idPembayaran,
      idKasbon: ksbId,
      tanggalBayar: p.tanggalBayar,
      nominal: p.nominal,
      catatan: p.catatan || '',
    }));

    batch.set(ksbRef, cleanPayload({
      idKasbon: ksbId,
      idPelanggan: ksb.idPelanggan || 'PLG-001',
      namaPelanggan: ksb.namaPelanggan || ksb.customerName || 'Pelanggan',
      idTransaksi: ksb.idTransaksi || '',
      tanggalKasbon: ksb.tanggalKasbon || ksb.createdAt || new Date().toISOString(),
      jumlahKasbon: ksb.jumlahKasbon ?? ksb.totalDebt ?? 0,
      sisaPiutang: ksb.sisaPiutang ?? ksb.totalDebt ?? 0,
      status: ksb.status || 'BELUM_LUNAS',
      riwayatPembayaran: sanitizedRiwayat,
      phone: ksb.phone || '',
      address: ksb.address || '',
      itemsSummary: ksb.itemsSummary || '',
    }));
  }

  // 5. Update system_meta
  const metaRef = doc(db, COLLECTIONS.SYSTEM_META, 'seeded');
  batch.set(metaRef, cleanPayload({
    seeded: true,
    restoredAt: new Date().toISOString(),
    appVersion: '1.0.0',
  }), { merge: true });

  await batch.commit();
}

