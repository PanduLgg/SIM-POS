import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation, Outlet } from 'react-router-dom';
import { Barang, Transaksi, Kasbon, Pelanggan, ActiveTab, UserSession } from './types';
import { 
  INITIAL_PRODUCTS, 
  INITIAL_CATEGORIES, 
  INITIAL_TRANSACTIONS, 
  INITIAL_KASBON,
  INITIAL_PELANGGAN 
} from './data/initialData';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { PosView } from './components/PosView';
import { StockView } from './components/StockView';
import { KasbonView } from './components/KasbonView';
import { TransactionHistoryView } from './components/TransactionHistoryView';
import { BackupView } from './components/BackupView';
import { ThermalReceiptModal } from './components/ThermalReceiptModal';
import { CheckCircle2, LogOut } from 'lucide-react';
import { formatRupiah } from './utils/formatters';
import { isFirebaseConfigured, db } from './lib/firebase';
import {
  ensureInitialSeed,
  subscribeToProducts,
  subscribeToCategories,
  subscribeToTransactions,
  subscribeToKasbon,
  subscribeToPelanggan,
  processPosSaleAtomic,
  saveProductToFirestore,
  deleteProductFromFirestore,
  restockProductInFirestore,
  saveCategoryToFirestore,
  renameCategoryInFirestore,
  deleteCategoryFromFirestore,
  saveKasbonToFirestore,
  deleteKasbonFromFirestore,
  savePelangganToFirestore,
  restoreDatabaseAtomic,
} from './lib/firestoreService';

const STORAGE_KEYS = {
  SIDEBAR: 'simpos_sidebar_open_v2',
  AUTH: 'simpos_auth_user_v2',
  PRODUCTS: 'simpos_products_v2',
  CATEGORIES: 'simpos_categories_v2',
  TRANSACTIONS: 'simpos_transactions_v2',
  KASBON: 'simpos_kasbon_v2',
  PELANGGAN: 'simpos_pelanggan_v2',
};

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  // Authentication State (saved session or null)
  const [currentUser, setCurrentUser] = useState<UserSession | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUTH);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Logout In-App Modal State
  const [showLogoutModal, setShowLogoutModal] = useState<boolean>(false);

  // Persistent Products (Barang)
  const [products, setProducts] = useState<Barang[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
    } catch {
      return INITIAL_PRODUCTS;
    }
  });

  // Persistent Categories (always exclude 'Semua' filter sentinel)
  const [categories, setCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      if (saved) {
        const parsed: string[] = JSON.parse(saved);
        return parsed.filter((c) => c !== 'Semua');
      }
      return INITIAL_CATEGORIES;
    } catch {
      return INITIAL_CATEGORIES;
    }
  });

  // Persistent Transactions
  const [transactions, setTransactions] = useState<Transaksi[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      return saved ? JSON.parse(saved) : INITIAL_TRANSACTIONS;
    } catch {
      return INITIAL_TRANSACTIONS;
    }
  });

  // Persistent Kasbon
  const [kasbonList, setKasbonList] = useState<Kasbon[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.KASBON);
      return saved ? JSON.parse(saved) : INITIAL_KASBON;
    } catch {
      return INITIAL_KASBON;
    }
  });

  // Persistent Pelanggan (SRS Class Diagram: Pelanggan)
  const [pelangganList, setPelangganList] = useState<Pelanggan[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PELANGGAN);
      return saved ? JSON.parse(saved) : INITIAL_PELANGGAN;
    } catch {
      return INITIAL_PELANGGAN;
    }
  });

  // Sidebar Open State
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SIDEBAR);
      if (saved !== null) return JSON.parse(saved);
      return window.innerWidth >= 1024;
    } catch {
      return true;
    }
  });

  // Active Tab View
  const [activeTab, setActiveTab] = useState<ActiveTab>('beranda');

  // Thermal receipt modal state
  const [selectedReceipt, setSelectedReceipt] = useState<Transaksi | null>(null);

  // Jump-to-restock product state
  const [restockTarget, setRestockTarget] = useState<Barang | null>(null);

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cloud Firestore Sync Status: 'offline' when unconfigured, 'connecting', 'connected', or 'error'
  const [firebaseStatus, setFirebaseStatus] = useState<'connected' | 'connecting' | 'offline' | 'error'>(() => {
    return isFirebaseConfigured && db ? 'connecting' : 'offline';
  });

  // Real-time synchronization with Firestore (active when user is logged in)
  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      setFirebaseStatus('offline');
      return;
    }

    if (!currentUser) {
      setFirebaseStatus('offline');
      return;
    }

    let isSubscribed = true;
    let unsubProducts: () => void = () => {};
    let unsubCategories: () => void = () => {};
    let unsubTransactions: () => void = () => {};
    let unsubKasbon: () => void = () => {};
    let unsubPelanggan: () => void = () => {};

    const handleSyncError = (err: unknown) => {
      console.warn('[Firestore Sync Warning]:', err);
      if (isSubscribed) {
        setFirebaseStatus('error');
      }
    };

    async function initRealtimeFirestore() {
      try {
        setFirebaseStatus('connecting');
        // Safe one-time auto-seeding if collection is fresh (Pemilik only)
        if (currentUser?.role === 'pemilik') {
          await ensureInitialSeed();
        }

        if (!isSubscribed) return;

        // 1. Subscribe to Products (Real-time stock & price updates)
        unsubProducts = subscribeToProducts(
          (updatedProducts) => {
            if (isSubscribed) {
              setProducts(updatedProducts);
              setFirebaseStatus('connected');
            }
          },
          handleSyncError
        );

        // 2. Subscribe to Categories
        unsubCategories = subscribeToCategories(
          (updatedCategories) => {
            if (isSubscribed) {
              setCategories(updatedCategories.filter((c) => c !== 'Semua'));
              setFirebaseStatus('connected');
            }
          },
          handleSyncError
        );

        // 3. Subscribe to Transactions
        unsubTransactions = subscribeToTransactions(
          (updatedTransactions) => {
            if (isSubscribed) {
              setTransactions(updatedTransactions);
              setFirebaseStatus('connected');
            }
          },
          handleSyncError
        );

        // 4. Subscribe to Kasbon
        unsubKasbon = subscribeToKasbon(
          (updatedKasbon) => {
            if (isSubscribed) {
              setKasbonList(updatedKasbon);
              setFirebaseStatus('connected');
            }
          },
          handleSyncError
        );

        // 5. Subscribe to Pelanggan
        unsubPelanggan = subscribeToPelanggan(
          (updatedPelanggan) => {
            if (isSubscribed) {
              setPelangganList(updatedPelanggan);
              setFirebaseStatus('connected');
            }
          },
          handleSyncError
        );
      } catch (error) {
        console.warn('Firestore real-time sync initialization failed, operating in local mode:', error);
        if (isSubscribed) {
          setFirebaseStatus('error');
        }
      }
    }

    initRealtimeFirestore();

    return () => {
      isSubscribed = false;
      unsubProducts();
      unsubCategories();
      unsubTransactions();
      unsubKasbon();
      unsubPelanggan();
    };
  }, [currentUser?.idPengguna, currentUser?.role]);

  // LocalStorage synchronizations
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SIDEBAR, JSON.stringify(isSidebarOpen));
    } catch (e) {
      console.error(e);
    }
  }, [isSidebarOpen]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(STORAGE_KEYS.AUTH);
      }
    } catch (e) {
      console.error(e);
    }
  }, [currentUser]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    } catch (e) {
      console.error(e);
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
    } catch (e) {
      console.error(e);
    }
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    } catch (e) {
      console.error(e);
    }
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.KASBON, JSON.stringify(kasbonList));
    } catch (e) {
      console.error(e);
    }
  }, [kasbonList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PELANGGAN, JSON.stringify(pelangganList));
    } catch (e) {
      console.error(e);
    }
  }, [pelangganList]);

  // Synchronize activeTab with current location pathname & clear stale quick-restock target
  useEffect(() => {
    if (location.pathname.startsWith('/dashboard')) setActiveTab('beranda');
    else if (location.pathname.startsWith('/kasir')) setActiveTab('pos');
    else if (location.pathname.startsWith('/riwayat')) setActiveTab('transactions');
    else if (location.pathname.startsWith('/stok') || location.pathname.startsWith('/produk')) setActiveTab('stok');
    else if (location.pathname.startsWith('/kasbon')) setActiveTab('kasbon');
    else if (location.pathname.startsWith('/backup')) setActiveTab('backup');

    if (!location.pathname.startsWith('/stok') && !location.pathname.startsWith('/produk')) {
      setRestockTarget(null);
    }
  }, [location.pathname]);

  // Toast helper (clears previous timer so rapid toasts don't dismiss prematurely)
  const showToast = (msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  // Restore Database Handler (Atomic update across state, localStorage, and Firestore)
  const handleRestoreData = async (restoredData: {
    products: Barang[];
    transactions: Transaksi[];
    kasbon: Kasbon[];
    categories?: string[];
    pelanggan?: Pelanggan[];
  }) => {
    // 1. Update React state immediately
    setProducts(restoredData.products);
    setTransactions(restoredData.transactions);
    setKasbonList(restoredData.kasbon);
    if (restoredData.categories && restoredData.categories.length > 0) {
      setCategories(restoredData.categories);
    }
    if (restoredData.pelanggan && restoredData.pelanggan.length > 0) {
      setPelangganList(restoredData.pelanggan);
    }

    // 2. Persist to localStorage
    try {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(restoredData.products));
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(restoredData.transactions));
      localStorage.setItem(STORAGE_KEYS.KASBON, JSON.stringify(restoredData.kasbon));
      if (restoredData.categories && restoredData.categories.length > 0) {
        localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(restoredData.categories));
      }
      if (restoredData.pelanggan && restoredData.pelanggan.length > 0) {
        localStorage.setItem(STORAGE_KEYS.PELANGGAN, JSON.stringify(restoredData.pelanggan));
      }
    } catch (e) {
      console.error('LocalStorage save failed during restore:', e);
    }

    // 3. Atomically sync to Firestore if configured
    if (isFirebaseConfigured && db) {
      try {
        await restoreDatabaseAtomic(restoredData);
        setFirebaseStatus('connected');
      } catch (err) {
        console.warn('Atomic restore to Firestore failed (operating with local state):', err);
        setFirebaseStatus('error');
        throw err;
      }
    }
  };

  // Auth Handlers: Login & Logout
  const handleLogin = (session: UserSession) => {
    setCurrentUser(session);
    showToast(`Selamat datang kembali, ${session.name}!`);
    // RBAC: kasir goes straight to /kasir, pemilik goes to /dashboard
    if (session.role === 'kasir') {
      navigate('/kasir');
    } else {
      navigate('/dashboard');
    }
  };

  const executeLogout = () => {
    setShowLogoutModal(false);
    setCurrentUser(null);
    showToast('Anda telah berhasil keluar dari sistem kasir.');
    navigate('/login');
  };

  // Complete Sale Handler (POS)
  const handleCompleteSale = (
    newTransaction: Transaksi,
    updatedProducts: Barang[],
    newKasbon?: Kasbon
  ) => {
    setSelectedReceipt(newTransaction);
    // Instant UI state update
    setTransactions((prev) => [newTransaction, ...prev]);
    setProducts(updatedProducts);

    if (newKasbon) {
      setKasbonList((prev) => {
        const kId = newKasbon.idKasbon || newKasbon.id;
        const index = prev.findIndex((k) => (k.idKasbon || k.id) === kId);
        if (index >= 0) {
          const updated = [...prev];
          updated[index] = newKasbon;
          return updated;
        }
        return [newKasbon, ...prev];
      });
      // Keep Pelanggan directory synchronized with new kasbon customer from POS
      const kasbonCustName = (newKasbon.namaPelanggan || newKasbon.customerName || '').trim();
      if (kasbonCustName) {
        const existsInPelanggan = pelangganList.some(
          (p) => p.namaPelanggan.trim().toLowerCase() === kasbonCustName.toLowerCase()
        );
        if (!existsInPelanggan) {
          const newPel: Pelanggan = {
            idPelanggan: newKasbon.idPelanggan || `pel-${Date.now()}`,
            namaPelanggan: kasbonCustName,
            noHP: newKasbon.phone || '-',
            alamat: newKasbon.address || 'Griya Cipeucang Indah',
          };
          setPelangganList((prev) => [newPel, ...prev]);
          savePelangganToFirestore(newPel).catch((err) => {
            console.warn('Firestore save pelanggan from POS failed:', err);
          });
        }
      }
      showToast(`Transaksi ${newTransaction.invoiceNo} dicatat sebagai kasbon ${newKasbon.namaPelanggan || newKasbon.customerName}.`);
    } else {
      const buyerName = newTransaction.customerName || 'Pelanggan Umum';
      showToast(`Transaksi ${newTransaction.invoiceNo} (${buyerName}) berhasil diselesaikan!`);
    }

    // Atomic Cloud Firestore synchronization (Transaction + Stock Deductions + Kasbon in single batch)
    processPosSaleAtomic(newTransaction, updatedProducts, newKasbon).catch((err) => {
      console.warn('Atomic POS sync to Firestore failed (operating with local state):', err);
      setFirebaseStatus('error');
    });
  };

  // Stock Actions (CRUD & Restock)
  const handleAddProduct = (productData: Omit<Barang, 'id' | 'idBarang'>) => {
    const newId = `prod-${Date.now()}`;
    const code = productData.kodeBarang || productData.barcode || `BRG-${Date.now().toString().slice(-4)}`;
    const name = productData.namaBarang || productData.name;
    const cat = productData.category || productData.idKategori;
    const unit = productData.satuan || productData.unit;
    const cost = productData.hargaBeli ?? productData.costPrice;
    const sell = productData.hargaJual ?? productData.sellPrice;
    const stk = productData.stok ?? productData.stock;
    const minStk = productData.batasStokMinimum ?? productData.minStock ?? 5;

    const newBarang: Barang = {
      ...productData,
      idBarang: newId,
      id: newId,
      kodeBarang: code,
      barcode: code,
      namaBarang: name,
      name,
      idKategori: cat,
      category: cat,
      satuan: unit,
      unit,
      hargaBeli: cost,
      costPrice: cost,
      hargaJual: sell,
      sellPrice: sell,
      stok: stk,
      stock: stk,
      batasStokMinimum: minStk,
      minStock: minStk,
    };

    setProducts((prev) => [newBarang, ...prev]);
    saveProductToFirestore(newBarang).catch((err) => {
      console.warn('Firestore save product failed:', err);
      setFirebaseStatus('error');
    });
    showToast(`Produk "${name}" berhasil ditambahkan.`);
  };

  const handleUpdateProduct = (updated: Barang) => {
    const targetId = updated.idBarang || updated.id;
    let savedItem: Barang | null = null;
    setProducts((prev) =>
      prev.map((p) => {
        const pId = p.idBarang || p.id;
        if (pId === targetId) {
          const code = updated.kodeBarang || updated.barcode || p.kodeBarang;
          const name = updated.namaBarang || updated.name;
          const cat = updated.category || updated.idKategori;
          const unit = updated.satuan || updated.unit;
          const cost = updated.hargaBeli ?? updated.costPrice;
          const sell = updated.hargaJual ?? updated.sellPrice;
          const stk = updated.stok ?? updated.stock;
          const minStk = updated.batasStokMinimum ?? updated.minStock ?? 5;

          const updatedProd: Barang = {
            ...p,
            ...updated,
            idBarang: pId,
            id: pId,
            kodeBarang: code,
            barcode: code,
            namaBarang: name,
            name,
            idKategori: cat,
            category: cat,
            satuan: unit,
            unit,
            hargaBeli: cost,
            costPrice: cost,
            hargaJual: sell,
            sellPrice: sell,
            stok: stk,
            stock: stk,
            batasStokMinimum: minStk,
            minStock: minStk,
          };
          savedItem = updatedProd;
          return updatedProd;
        }
        return p;
      })
    );
    if (savedItem) {
      saveProductToFirestore(savedItem).catch((err) => {
        console.warn('Firestore update product failed:', err);
        setFirebaseStatus('error');
      });
    }
    showToast(`Data produk "${updated.namaBarang || updated.name}" berhasil diperbarui.`);
  };

  const handleDeleteProduct = (productId: string) => {
    const target = products.find((p) => (p.idBarang || p.id) === productId);
    setProducts((prev) => prev.filter((p) => (p.idBarang || p.id) !== productId));
    deleteProductFromFirestore(productId).catch((err) => {
      console.warn('Firestore delete product failed:', err);
      setFirebaseStatus('error');
    });
    showToast(`Produk "${target?.namaBarang || target?.name || ''}" berhasil dihapus.`);
  };

  // UT-09: Restock product (optionally updating wholesale cost price if changed)
  const handleRestockProduct = (productId: string, stokTambahan: number, newCostPrice?: number) => {
    let restockedItem: Barang | null = null;
    setProducts((prev) =>
      prev.map((p) => {
        const pId = p.idBarang || p.id;
        if (pId === productId) {
          const newStock = (p.stok ?? p.stock ?? 0) + stokTambahan;
          const updatedCost =
            typeof newCostPrice === 'number' && !isNaN(newCostPrice) && newCostPrice >= 0
              ? newCostPrice
              : p.hargaBeli ?? p.costPrice;
          const updated: Barang = {
            ...p,
            stok: newStock,
            stock: newStock,
            hargaBeli: updatedCost,
            costPrice: updatedCost,
          };
          restockedItem = updated;
          return updated;
        }
        return p;
      })
    );
    if (restockedItem) {
      const saved = restockedItem as Barang;
      restockProductInFirestore(productId, saved.stok, newCostPrice).catch((err) => {
        console.warn('Firestore restock save failed:', err);
        setFirebaseStatus('error');
      });
    }
    const target = products.find((p) => (p.idBarang || p.id) === productId);
    showToast(`Stok "${target?.namaBarang || target?.name}" berhasil ditambah +${stokTambahan}.`);
  };

  const handleAddCategory = (categoryName: string) => {
    if (!categories.includes(categoryName)) {
      setCategories((prev) => [...prev, categoryName]);
      saveCategoryToFirestore(categoryName).catch((err) => {
        console.warn('Firestore save category failed:', err);
        setFirebaseStatus('error');
      });
      showToast(`Kategori "${categoryName}" berhasil ditambahkan.`);
    }
  };

  // SRS Class Diagram: Kategori.ubah()
  const handleRenameCategory = (oldName: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed || oldName === trimmed) return;

    setCategories((prev) => prev.map((c) => (c === oldName ? trimmed : c)));
    // Keep existing products synchronized with renamed category
    const affectedProducts: Barang[] = [];
    setProducts((prev) =>
      prev.map((p) => {
        if (p.category === oldName || p.idKategori === oldName) {
          const updated = { ...p, category: trimmed, idKategori: trimmed };
          affectedProducts.push(updated);
          return updated;
        }
        return p;
      })
    );

    renameCategoryInFirestore(oldName, trimmed).catch((err) => {
      console.warn('Firestore rename category failed:', err);
      setFirebaseStatus('error');
    });
    affectedProducts.forEach((prod) => {
      saveProductToFirestore(prod).catch((err) => {
        console.warn('Firestore update product category failed:', err);
      });
    });
    showToast(`Kategori "${oldName}" diubah menjadi "${trimmed}".`);
  };

  const handleDeleteCategory = (categoryName: string) => {
    setCategories((prev) => prev.filter((c) => c !== categoryName));
    deleteCategoryFromFirestore(categoryName).catch((err) => {
      console.warn('Firestore delete category failed:', err);
      setFirebaseStatus('error');
    });
    showToast(`Kategori "${categoryName}" berhasil dihapus.`);
  };

  // SRS Class Diagram: Pelanggan.tambah() & Pelanggan.ubah()
  const handleSavePelanggan = (pelanggan: Pelanggan, isEdit = false) => {
    setPelangganList((prev) => {
      const exists = prev.some((p) => p.idPelanggan === pelanggan.idPelanggan);
      if (exists) {
        return prev.map((p) => (p.idPelanggan === pelanggan.idPelanggan ? pelanggan : p));
      }
      return [pelanggan, ...prev];
    });
    savePelangganToFirestore(pelanggan).catch((err) => {
      console.warn('Firestore save pelanggan failed:', err);
      setFirebaseStatus('error');
    });
    showToast(
      isEdit
        ? `Data pelanggan "${pelanggan.namaPelanggan}" berhasil diperbarui.`
        : `Pelanggan "${pelanggan.namaPelanggan}" berhasil ditambahkan.`
    );
  };

  // Kasbon Actions (Add, Installment / Pay, Delete)
  const handleAddKasbon = (data: {
    namaPelanggan: string;
    customerName?: string;
    phone?: string;
    address?: string;
    itemsSummary?: string;
    jumlahKasbon: number;
    totalDebt?: number;
    dueDate?: string;
  }) => {
    const newId = `ksb-${Date.now()}`;
    const amount = data.jumlahKasbon || data.totalDebt || 0;
    const custName = (data.namaPelanggan || data.customerName || 'Warga').trim();
    const now = new Date().toISOString();

    const matchedPelanggan = pelangganList.find(
      (p) => p.namaPelanggan.trim().toLowerCase() === custName.toLowerCase()
    );
    const pelangganId = matchedPelanggan?.idPelanggan || `pel-${Date.now()}`;

    const newKasbon: Kasbon = {
      idKasbon: newId,
      id: newId,
      idPelanggan: pelangganId,
      namaPelanggan: custName,
      customerName: custName,
      phone: data.phone || matchedPelanggan?.noHP || '-',
      address: data.address || matchedPelanggan?.alamat || '-',
      itemsSummary: data.itemsSummary || 'Belanja Warung',
      jumlahKasbon: amount,
      totalDebt: amount,
      sisaPiutang: amount,
      tanggalKasbon: now,
      createdAt: now,
      dueDate: data.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      status: 'BELUM_LUNAS',
      riwayatPembayaran: [],
    };

    setKasbonList((prev) => [newKasbon, ...prev]);
    saveKasbonToFirestore(newKasbon).catch((err) => {
      console.warn('Firestore save kasbon failed:', err);
      setFirebaseStatus('error');
    });

    if (!matchedPelanggan && custName) {
      const newPel: Pelanggan = {
        idPelanggan: pelangganId,
        namaPelanggan: custName,
        noHP: data.phone || '-',
        alamat: data.address || 'Griya Cipeucang Indah',
      };
      setPelangganList((prev) => [newPel, ...prev]);
      savePelangganToFirestore(newPel).catch((err) => {
        console.warn('Firestore save pelanggan from Kasbon failed:', err);
      });
    }
    showToast(`Kasbon ${custName} sebesar ${formatRupiah(amount)} berhasil dicatat.`);
  };

  // UT-16, UT-17, UT-18: Installment Payment
  const handlePaymentKasbon = (kasbonId: string, nominal: number, catatan?: string) => {
    let savedKasbon: Kasbon | null = null;
    setKasbonList((prev) =>
      prev.map((k) => {
        const kId = k.idKasbon || k.id;
        if (kId === kasbonId) {
          const currentSisa = k.sisaPiutang ?? k.totalDebt ?? 0;
          const newSisa = Math.max(0, currentSisa - nominal);
          const isSettled = newSisa === 0;

          const paymentEntry = {
            idPembayaran: `byr-${Date.now()}`,
            idKasbon: kasbonId,
            tanggalBayar: new Date().toISOString(),
            nominal,
            catatan: catatan || (isSettled ? 'Pelunasan Kasbon' : 'Cicilan Kasbon'),
          };

          const principal = k.jumlahKasbon ?? k.totalDebt ?? currentSisa;
          const updated: Kasbon = {
            ...k,
            jumlahKasbon: principal,
            totalDebt: principal,
            sisaPiutang: newSisa,
            status: isSettled ? ('LUNAS' as const) : ('BELUM_LUNAS' as const),
            settledAt: isSettled ? new Date().toISOString() : k.settledAt,
            riwayatPembayaran: [paymentEntry, ...(k.riwayatPembayaran || [])],
          };
          savedKasbon = updated;
          return updated;
        }
        return k;
      })
    );
    if (savedKasbon) {
      saveKasbonToFirestore(savedKasbon).catch((err) => {
        console.warn('Firestore update kasbon failed:', err);
        setFirebaseStatus('error');
      });
    }
    showToast(`Pembayaran kasbon sebesar ${formatRupiah(nominal)} berhasil dicatat.`);
  };

  const handleSettleKasbon = (kasbonId: string) => {
    const target = kasbonList.find((k) => (k.idKasbon || k.id) === kasbonId);
    if (!target) return;
    const sisa = target.sisaPiutang ?? target.totalDebt ?? 0;
    handlePaymentKasbon(kasbonId, sisa, 'Pelunasan Penuh Langsung');
  };

  const handleDeleteKasbon = (kasbonId: string) => {
    setKasbonList((prev) => prev.filter((k) => (k.idKasbon || k.id) !== kasbonId));
    deleteKasbonFromFirestore(kasbonId).catch((err) => {
      console.warn('Firestore delete kasbon failed:', err);
      setFirebaseStatus('error');
    });
    showToast('Data catatan kasbon berhasil dihapus.');
  };

  // Quick Restock jump from Dashboard to Stock View
  const handleQuickRestockFromDashboard = (product: Barang) => {
    setRestockTarget(product);
    navigate('/stok');
  };

  // Derived counts for badges
  const lowStockCount = products.filter((p) => (p.stok ?? p.stock) <= (p.batasStokMinimum ?? p.minStock ?? 5)).length;
  const unpaidKasbonCount = kasbonList.filter((k) => (k.status === 'BELUM_LUNAS' || (k.sisaPiutang ?? k.totalDebt) > 0)).length;
  const existingKasbonCustomers = Array.from(new Set(kasbonList.map((k) => k.namaPelanggan || k.customerName)));

  return (
    <>
      <Routes>
        {/* Login Route at /login */}
        <Route
          path="/login"
          element={
            currentUser ? (
              <Navigate to={currentUser.role === 'kasir' ? '/kasir' : '/dashboard'} replace />
            ) : (
              <>
                <LoginView onLogin={handleLogin} />
                {toastMessage && (
                  <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900 text-amber-400 px-4 py-2.5 rounded-xl shadow-lg border border-slate-700 text-xs font-semibold animate-in fade-in duration-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>{toastMessage}</span>
                  </div>
                )}
              </>
            )
          }
        />

        {/* Protected App Routes Layout */}
        <Route
          element={
            !currentUser ? (
              <Navigate to="/login" replace />
            ) : (
              <div className="min-h-screen bg-slate-50/70 flex text-slate-900 font-sans">
                {/* Amber Collapsible Sidebar */}
                <Sidebar
                  isOpen={isSidebarOpen}
                  onClose={() => setIsSidebarOpen(false)}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  lowStockCount={lowStockCount}
                  unpaidKasbonCount={unpaidKasbonCount}
                  currentUser={currentUser}
                  onLogout={() => setShowLogoutModal(true)}
                />

                {/* Main Content Area */}
                <div
                  className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
                    isSidebarOpen ? 'lg:pl-64' : 'lg:pl-0'
                  } ${selectedReceipt ? 'print:hidden' : ''}`}
                >
                  {/* Clean Sticky TopBar with Hamburger Toggle */}
                  <div className="print:hidden">
                    <TopBar
                      onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
                      isSidebarOpen={isSidebarOpen}
                      activeTab={activeTab}
                      firebaseStatus={firebaseStatus}
                    />
                  </div>

                  {/* Viewport Content with wide container */}
                  <main className="flex-1 w-full max-w-[1720px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 py-5 pb-16 print:p-0 print:m-0">
                    <Outlet />
                  </main>

                  {/* Footer */}
                  <footer className="border-t border-slate-200 bg-white py-4 px-3 sm:px-6 lg:px-8 xl:px-10 text-xs text-slate-500 print:hidden">
                    <div className="max-w-[1720px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
                      <p className="text-[11px] text-slate-400">
                        Warung Sembako RM &middot; Kapulaga Squad
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Role Aktif: <strong className="text-slate-700 capitalize">{currentUser.role === 'pemilik' ? 'Pemilik Toko (Full Access)' : 'Kasir Toko (Restricted)'}</strong>
                      </p>
                    </div>
                  </footer>
                </div>

                {/* In-App Logout Confirmation Modal (UT-03) */}
                {showLogoutModal && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-slate-200 animate-in zoom-in-95 duration-200">
                      <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
                        <LogOut className="w-6 h-6" />
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          Keluar dari Sesi Kasir?
                        </h3>
                        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                          Sesi transaksi aktif Anda akan diakhiri dan dialihkan kembali ke formulir halaman login.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowLogoutModal(false)}
                          className="py-2.5 px-4 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={executeLogout}
                          className="py-2.5 px-4 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-98 rounded-xl transition-all cursor-pointer shadow-sm"
                        >
                          Ya, Keluar
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Thermal Receipt Modal (POS) */}
                <ThermalReceiptModal
                  transaction={selectedReceipt}
                  onClose={() => setSelectedReceipt(null)}
                />

                {/* Floating Toast Notification */}
                {toastMessage && (
                  <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-slate-900 text-amber-400 px-4 py-2.5 rounded-xl shadow-lg border border-slate-700 text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-200 print:hidden">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>{toastMessage}</span>
                  </div>
                )}
              </div>
            )
          }
        >
          {/* Dashboard Route (Pemilik only, blocked for kasir) */}
          <Route
            path="/dashboard"
            element={
              currentUser?.role === 'kasir' ? (
                <Navigate to="/kasir" replace />
              ) : (
                <DashboardView
                  products={products}
                  transactions={transactions}
                  kasbonList={kasbonList}
                  setActiveTab={setActiveTab}
                  onSelectTransactionReceipt={(trx) => setSelectedReceipt(trx)}
                  onQuickRestock={handleQuickRestockFromDashboard}
                />
              )
            }
          />

          {/* POS Cashier Route (Accessible by both Pemilik & Kasir) */}
          <Route
            path="/kasir"
            element={
              <PosView
                products={products}
                categories={categories}
                onCompleteSale={handleCompleteSale}
                existingKasbonCustomers={existingKasbonCustomers}
                kasbonList={kasbonList}
                pelangganList={pelangganList}
                transactions={transactions}
                currentUser={currentUser}
              />
            }
          />

          {/* Stock & Restock Route (Pemilik only, blocked for kasir) */}
          <Route
            path="/stok"
            element={
              currentUser?.role === 'kasir' ? (
                <Navigate to="/kasir" replace />
              ) : (
                <StockView
                  products={products}
                  categories={categories}
                  onAddProduct={handleAddProduct}
                  onUpdateProduct={handleUpdateProduct}
                  onDeleteProduct={handleDeleteProduct}
                  onRestockProduct={handleRestockProduct}
                  onAddCategory={handleAddCategory}
                  onRenameCategory={handleRenameCategory}
                  onDeleteCategory={handleDeleteCategory}
                  initialRestockProduct={restockTarget}
                  onClearInitialRestock={() => setRestockTarget(null)}
                />
              )
            }
          />
          <Route
            path="/produk"
            element={
              currentUser?.role === 'kasir' ? (
                <Navigate to="/kasir" replace />
              ) : (
                <Navigate to="/stok" replace />
              )
            }
          />

          {/* Kasbon Route (Accessible by both Pemilik & Kasir) */}
          <Route
            path="/kasbon"
            element={
              <KasbonView
                kasbonList={kasbonList}
                pelangganList={pelangganList}
                currentUser={currentUser}
                onAddKasbon={handleAddKasbon}
                onPaymentKasbon={handlePaymentKasbon}
                onSettleKasbon={handleSettleKasbon}
                onDeleteKasbon={handleDeleteKasbon}
                onSavePelanggan={handleSavePelanggan}
              />
            }
          />

          {/* Transaction History Route (Accessible by both Pemilik & Kasir) */}
          <Route
            path="/riwayat"
            element={
              <TransactionHistoryView
                transactions={transactions}
                currentUser={currentUser}
                onSelectTransactionReceipt={(trx) => setSelectedReceipt(trx)}
              />
            }
          />

          {/* Backup & Restore Database Route (Strictly Pemilik Only) */}
          <Route
            path="/backup"
            element={
              currentUser?.role === 'kasir' ? (
                <Navigate to="/kasir" replace />
              ) : (
                <BackupView
                  products={products}
                  transactions={transactions}
                  kasbonList={kasbonList}
                  categories={categories}
                  pelangganList={pelangganList}
                  currentUser={currentUser}
                  firebaseStatus={firebaseStatus}
                  onRestoreData={handleRestoreData}
                  showToast={showToast}
                />
              )
            }
          />

          {/* Default Root Redirect based on Role */}
          <Route
            path="/"
            element={
              <Navigate
                to={currentUser?.role === 'kasir' ? '/kasir' : '/dashboard'}
                replace
              />
            }
          />
          <Route
            path="*"
            element={
              <Navigate
                to={currentUser?.role === 'kasir' ? '/kasir' : '/dashboard'}
                replace
              />
            }
          />
        </Route>
      </Routes>
    </>
  );
}
