import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Product, CartItem, Transaction, Kasbon, Pelanggan, UserSession } from '../types';
import { formatRupiah, generateInvoiceNo, getLocalDateString } from '../utils/formatters';
import { 
  calculateCartTotals, 
  validateCartStock, 
  validatePaymentCash, 
  validateKasbonCreation 
} from '../utils/srsValidators';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  ShoppingBag, 
  Receipt, 
  CreditCard, 
  Banknote, 
  User, 
  AlertCircle,
  CheckCircle,
  Package,
  X,
  ChevronDown,
  Clock,
  MapPin,
  Phone
} from 'lucide-react';

interface PosViewProps {
  products: Product[];
  categories: string[];
  onCompleteSale: (
    newTransaction: Transaction,
    updatedProducts: Product[],
    newKasbon?: Kasbon
  ) => void;
  existingKasbonCustomers?: string[];
  kasbonList?: Kasbon[];
  pelangganList?: Pelanggan[];
  transactions?: Transaction[];
  currentUser?: UserSession | null;
}

export const PosView: React.FC<PosViewProps> = ({
  products,
  categories,
  onCompleteSale,
  existingKasbonCustomers = [],
  kasbonList = [],
  pelangganList = [],
  transactions = [],
  currentUser,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [cart, setCart] = useState<CartItem[]>([]);
  
  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<'TUNAI' | 'KASBON'>('TUNAI');
  const [cashReceived, setCashReceived] = useState<number | ''>('');
  
  // Universal Customer Name State (applies to both TUNAI and KASBON)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [kasbonDueDate, setKasbonDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return getLocalDateString(d);
  });

  // Inline POS validation alert (replaces browser alert())
  const [posAlert, setPosAlert] = useState<string | null>(null);
  const triggerPosAlert = (msg: string) => {
    setPosAlert(msg);
    setTimeout(() => setPosAlert((prev) => (prev === msg ? null : prev)), 4000);
  };

  // Autocomplete / Combobox State
  const [isComboboxOpen, setIsComboboxOpen] = useState(false);
  const customerInputRef = useRef<HTMLInputElement>(null);
  const comboboxRef = useRef<HTMLDivElement>(null);

  // Close combobox when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
        setIsComboboxOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Aggregated unique customer suggestions from Kasbon + Transactions
  const customerSuggestions = useMemo(() => {
    const map = new Map<string, {
      name: string;
      idKasbon?: string;
      idPelanggan?: string;
      phone?: string;
      address?: string;
      activeDebt: number;
      hasActiveKasbon: boolean;
    }>();

    // 1. From Kasbon List (highest priority)
    (kasbonList || []).forEach((k) => {
      const name = (k.namaPelanggan || k.customerName || '').trim();
      if (!name) return;
      const key = name.toLowerCase();
      const debt = k.sisaPiutang ?? k.totalDebt ?? 0;
      const isActive = k.status === 'BELUM_LUNAS' || debt > 0;

      if (!map.has(key)) {
        map.set(key, {
          name,
          idKasbon: k.idKasbon || k.id,
          idPelanggan: k.idPelanggan,
          phone: k.phone && k.phone !== '-' ? k.phone : '',
          address: k.address && k.address !== '-' ? k.address : '',
          activeDebt: debt,
          hasActiveKasbon: isActive,
        });
      } else {
        const existing = map.get(key)!;
        existing.activeDebt += debt;
        if (isActive) existing.hasActiveKasbon = true;
      }
    });

    // 2. From Pelanggan directory (SRS Class Diagram: Pelanggan)
    (pelangganList || []).forEach((pel) => {
      const name = (pel.namaPelanggan || '').trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name,
          idPelanggan: pel.idPelanggan,
          phone: pel.noHP && pel.noHP !== '-' ? pel.noHP : '',
          address: pel.alamat && pel.alamat !== '-' ? pel.alamat : '',
          activeDebt: 0,
          hasActiveKasbon: false,
        });
      } else {
        const existing = map.get(key)!;
        if (!existing.idPelanggan) existing.idPelanggan = pel.idPelanggan;
        if (!existing.phone && pel.noHP && pel.noHP !== '-') existing.phone = pel.noHP;
        if (!existing.address && pel.alamat && pel.alamat !== '-') existing.address = pel.alamat;
      }
    });

    // 3. From Transactions
    (transactions || []).forEach((t) => {
      const name = (t.customerName || t.namaPelanggan || '').trim();
      if (!name || name.toLowerCase() === 'pelanggan umum') return;
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name,
          idPelanggan: t.customerId || t.idPelanggan,
          phone: t.customerPhone && t.customerPhone !== '-' ? t.customerPhone : '',
          address: '',
          activeDebt: 0,
          hasActiveKasbon: false,
        });
      }
    });

    return Array.from(map.values());
  }, [kasbonList, pelangganList, transactions]);

  // Filtered suggestions based on typed input
  const filteredSuggestions = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q) {
      return customerSuggestions.slice(0, 5);
    }
    return customerSuggestions
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [customerSuggestions, customerName]);

  // Check if current typed name matches an existing registered customer
  const matchedCustomer = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q) return null;
    return customerSuggestions.find((c) => c.name.toLowerCase() === q) || null;
  }, [customerSuggestions, customerName]);

  // Filtered Products (case-insensitive name & barcode/kodeBarang search)
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCategory =
        selectedCategory === 'Semua' || (p.category || p.idKategori) === selectedCategory;
      const nameText = (p.namaBarang || p.name || '').toLowerCase();
      const codeText = (p.barcode || p.kodeBarang || '').toLowerCase();
      const matchSearch = !q || nameText.includes(q) || codeText.includes(q);
      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  // Cart Calculations (UT-11: calculateCartTotals)
  const cartTotals = useMemo(() => {
    return calculateCartTotals(
      cart.map((item) => {
        const p = item.product;
        return {
          hargaSatuan: p.hargaJual ?? p.sellPrice ?? 0,
          hargaBeli: p.hargaBeli ?? p.costPrice ?? 0,
          jumlah: item.quantity,
        };
      })
    );
  }, [cart]);

  const totalAmount = cartTotals.totalHarga;
  const totalCost = cartTotals.totalCost;
  const totalProfit = cartTotals.estimasiLaba;

  const totalItemsCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const changeAmount = useMemo(() => {
    if (typeof cashReceived !== 'number' || cashReceived < totalAmount) return 0;
    return cashReceived - totalAmount;
  }, [cashReceived, totalAmount]);

  // Cart Actions (UT-13: validateCartStock)
  const addToCart = (product: Product) => {
    const availableStock = product.stok ?? product.stock ?? 0;
    if (availableStock <= 0) {
      triggerPosAlert(`Stok ${product.namaBarang || product.name} telah habis!`);
      return;
    }

    setCart((prevCart) => {
      const pId = product.idBarang || product.id;
      const existing = prevCart.find((item) => (item.product.idBarang || item.product.id) === pId);
      const nextQty = existing ? existing.quantity + 1 : 1;

      // UT-13 Check
      const stockVal = validateCartStock(nextQty, availableStock);
      if (!stockVal.valid) {
        triggerPosAlert(stockVal.error || `Stok tidak mencukupi! Hanya tersisa ${availableStock}`);
        return prevCart;
      }

      if (existing) {
        return prevCart.map((item) =>
          (item.product.idBarang || item.product.id) === pId
            ? {
                ...item,
                quantity: nextQty,
                subtotal: nextQty * (item.product.hargaJual ?? item.product.sellPrice),
              }
            : item
        );
      }
      return [
        ...prevCart,
        {
          product,
          quantity: 1,
          subtotal: product.hargaJual ?? product.sellPrice,
        },
      ];
    });
  };

  const updateQuantity = (productId: string, newQty: number) => {
    const prod = products.find((p) => (p.idBarang || p.id) === productId);
    if (!prod) return;

    if (newQty <= 0) {
      removeFromCart(productId);
      return;
    }

    const availableStock = prod.stok ?? prod.stock ?? 0;
    // UT-13 Check
    const stockVal = validateCartStock(newQty, availableStock);
    if (!stockVal.valid) {
      triggerPosAlert(stockVal.error || `Stok tidak mencukupi! Hanya tersisa ${availableStock}`);
      return;
    }

    setCart((prevCart) =>
      prevCart.map((item) =>
        (item.product.idBarang || item.product.id) === productId
          ? {
              ...item,
              quantity: newQty,
              subtotal: newQty * (item.product.hargaJual ?? item.product.sellPrice),
            }
          : item
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prevCart) => prevCart.filter((item) => (item.product.idBarang || item.product.id) !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setCashReceived('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setIsComboboxOpen(false);
  };

  // Handle selecting a customer from autocomplete suggestion list
  const handleSelectSuggestion = (suggestion: {
    name: string;
    phone?: string;
    address?: string;
  }) => {
    setCustomerName(suggestion.name);
    if (suggestion.phone) setCustomerPhone(suggestion.phone);
    if (suggestion.address) setCustomerAddress(suggestion.address);
    setIsComboboxOpen(false);
  };

  // Process Transaction (UT-12, UT-13, UT-15)
  const handleSubmitTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    // 0. Re-validate cart quantities against latest live stock before checkout
    for (const item of cart) {
      const itemId = item.product.idBarang || item.product.id;
      const latestProd = products.find((p) => (p.idBarang || p.id) === itemId);
      const latestStock = latestProd ? (latestProd.stok ?? latestProd.stock ?? 0) : 0;
      const stockCheck = validateCartStock(item.quantity, latestStock);
      if (!stockCheck.valid) {
        triggerPosAlert(
          `${item.product.namaBarang || item.product.name}: ${stockCheck.error || `Stok tersisa ${latestStock}`}`
        );
        return;
      }
    }

    const trimmedCustomer = customerName.trim();
    let computedChange = 0;
    let finalCustomerName = 'Pelanggan Umum';

    // 1. Validation based on payment method
    if (paymentMethod === 'TUNAI') {
      const numCash = typeof cashReceived === 'number' ? cashReceived : 0;
      const cashVal = validatePaymentCash(totalAmount, numCash);
      if (!cashVal.valid) {
        triggerPosAlert(cashVal.error || 'Jumlah pembayaran kurang dari total belanja!');
        return;
      }
      computedChange = cashVal.kembalian;
      finalCustomerName = trimmedCustomer || 'Pelanggan Umum';
    } else {
      // UT-15: Kasbon requires customer name
      if (!trimmedCustomer) {
        triggerPosAlert('Mohon masukkan atau pilih nama pelanggan untuk pembayaran kasbon!');
        customerInputRef.current?.focus();
        return;
      }
      finalCustomerName = trimmedCustomer;
    }

    // 2. Prepare updated products (decrease stock)
    const updatedProducts = products.map((prod) => {
      const pId = prod.idBarang || prod.id;
      const cartItem = cart.find((item) => (item.product.idBarang || item.product.id) === pId);
      if (cartItem) {
        const curStock = prod.stok ?? prod.stock ?? 0;
        const newStock = Math.max(0, curStock - cartItem.quantity);
        return {
          ...prod,
          stok: newStock,
          stock: newStock,
        };
      }
      return prod;
    });

    // 3. Prepare transaction record with DetailTransaksi snapshot of hargaBeli
    const invoiceNo = generateInvoiceNo();
    const transactionId = `trx-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const detailList = cart.map((item, idx) => {
      const p = item.product;
      const pId = p.idBarang || p.id;
      const pName = p.namaBarang || p.name;
      const sellPrice = p.hargaJual ?? p.sellPrice;
      const costPrice = p.hargaBeli ?? p.costPrice;

      return {
        idDetail: `det-${Date.now()}-${idx}`,
        idTransaksi: transactionId,
        idBarang: pId,
        namaBarang: pName,
        jumlah: item.quantity,
        hargaSatuan: sellPrice,
        hargaBeli: costPrice, // crucial snapshot for laba calculation
        subtotal: item.subtotal,
        // compatibility aliases
        id: pId,
        name: pName,
        qty: item.quantity,
        sellPrice,
        costPrice,
      };
    });

    const newTransaction: Transaction = {
      idTransaksi: transactionId,
      id: transactionId,
      invoiceNo,
      idPengguna: currentUser?.idPengguna || 'usr-1',
      tanggalTransaksi: nowIso,
      date: nowIso,
      details: detailList,
      items: detailList,
      totalHarga: totalAmount,
      totalAmount,
      totalCost,
      profit: totalProfit,
      metodePembayaran: paymentMethod,
      paymentMethod,
      jumlahBayar: paymentMethod === 'TUNAI' ? (cashReceived as number) : 0,
      cashReceived: paymentMethod === 'TUNAI' ? (cashReceived as number) : 0,
      kembalian: computedChange,
      change: computedChange,
      // Full customer synchronization for both Tunai and Kasbon
      customerName: finalCustomerName,
      namaPelanggan: finalCustomerName,
      customerId: matchedCustomer?.idPelanggan || null,
      customerPhone: customerPhone.trim() || matchedCustomer?.phone || null,
      idPelanggan: matchedCustomer?.idPelanggan || '',
    };

    // 4. Prepare kasbon record if method is KASBON
    let kasbonRecordToSync: Kasbon | undefined;
    if (paymentMethod === 'KASBON') {
      const itemsSummary = cart
        .map((item) => `${item.quantity}x ${item.product.namaBarang || item.product.name}`)
        .join(', ');

      // Find existing unpaid kasbon for this customer name (case-insensitive & trimmed)
      const existingUnpaidKasbon = (kasbonList || []).find(
        (k) =>
          (k.namaPelanggan || k.customerName).trim().toLowerCase() === finalCustomerName.toLowerCase() &&
          (k.status === 'BELUM_LUNAS' || (k.sisaPiutang ?? k.totalDebt ?? 0) > 0)
      );

      if (existingUnpaidKasbon) {
        // Scenario 2: Merge with existing running kasbon debt
        const newPrincipal = (existingUnpaidKasbon.jumlahKasbon ?? existingUnpaidKasbon.totalDebt ?? 0) + totalAmount;
        kasbonRecordToSync = {
          ...existingUnpaidKasbon,
          jumlahKasbon: newPrincipal,
          totalDebt: newPrincipal,
          sisaPiutang: (existingUnpaidKasbon.sisaPiutang ?? existingUnpaidKasbon.totalDebt ?? 0) + totalAmount,
          itemsSummary: existingUnpaidKasbon.itemsSummary
            ? `${existingUnpaidKasbon.itemsSummary}; ${itemsSummary}`
            : itemsSummary,
          status: 'BELUM_LUNAS',
          phone: customerPhone.trim() || existingUnpaidKasbon.phone || '-',
          address: customerAddress.trim() || existingUnpaidKasbon.address || 'Griya Cipeucang Indah',
          dueDate: kasbonDueDate || existingUnpaidKasbon.dueDate,
        };
      } else {
        // Scenario 3: Create new kasbon document for new/settled customer
        const newKasbonId = `ksb-${Date.now()}`;
        kasbonRecordToSync = {
          idKasbon: newKasbonId,
          id: newKasbonId,
          idPelanggan: matchedCustomer?.idPelanggan || `pel-${Date.now()}`,
          namaPelanggan: finalCustomerName,
          customerName: finalCustomerName,
          phone: customerPhone.trim() || matchedCustomer?.phone || '-',
          address: customerAddress.trim() || matchedCustomer?.address || 'Griya Cipeucang Indah',
          itemsSummary,
          jumlahKasbon: totalAmount,
          totalDebt: totalAmount,
          sisaPiutang: totalAmount,
          tanggalKasbon: nowIso,
          createdAt: nowIso,
          dueDate: kasbonDueDate,
          status: 'BELUM_LUNAS',
          riwayatPembayaran: [],
          idTransaksi: transactionId,
          transactionId,
        };
      }
    }

    // 5. Callback to parent App.tsx
    onCompleteSale(newTransaction, updatedProducts, kasbonRecordToSync);

    // 6. Clean reset after checkout
    clearCart();
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6 items-start">
      {/* Left Column: Product Catalog & Fast Grid (7 cols on md/lg, 8 cols on xl) */}
      <div className="md:col-span-7 xl:col-span-8 space-y-4">
        {/* Search & Category Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 sm:p-4 shadow-xs space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari barang sembako, minyak, bumbu, atau barcode..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-amber-400 focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Categories Pill Navigation */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            {['Semua', ...categories.filter((c) => c !== 'Semua')].map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === category
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* Product Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full py-16 text-center bg-white rounded-xl border border-dashed border-slate-200 p-6">
              <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-600">Tidak ada produk ditemukan</p>
              <p className="text-xs text-slate-400 mt-1">
                Coba cari dengan kata kunci lain atau pilih kategori Semua.
              </p>
            </div>
          ) : (
            filteredProducts.map((product) => {
              const currentStock = product.stok ?? product.stock ?? 0;
              const isOut = currentStock <= 0;
              const isLow = currentStock > 0 && currentStock <= (product.batasStokMinimum ?? product.minStock ?? 5);

              return (
                <div
                  key={product.idBarang || product.id}
                  onClick={() => !isOut && addToCart(product)}
                  className={`group relative bg-white rounded-xl border p-3.5 flex flex-col justify-between transition-all select-none ${
                    isOut
                      ? 'border-slate-200 opacity-60 cursor-not-allowed bg-slate-50/50'
                      : 'border-slate-200/90 hover:border-amber-400 hover:shadow-sm cursor-pointer active:scale-[0.98]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1 mb-1.5">
                      <span className="text-[10px] font-semibold text-slate-400 truncate uppercase">
                        {product.category || 'Sembako'}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold tabular-nums shrink-0 ${
                          isOut
                            ? 'bg-rose-100 text-rose-700'
                            : isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isOut ? 'Habis' : `Stok: ${currentStock}`}
                      </span>
                    </div>

                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-amber-800 line-clamp-2 leading-snug">
                      {product.namaBarang || product.name}
                    </h3>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-xs sm:text-sm font-extrabold text-slate-950 tabular-nums">
                        {formatRupiah(product.hargaJual ?? product.sellPrice)}
                      </p>
                      <span className="text-[10px] text-slate-400">/{product.satuan || product.unit}</span>
                    </div>

                    <div className="w-7 h-7 rounded-lg bg-amber-50 group-hover:bg-amber-400 text-amber-700 group-hover:text-slate-950 flex items-center justify-center transition-colors shadow-2xs">
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Column: Checkout & Cart Panel (5 cols on md/lg, 4 cols on xl) */}
      <div className="md:col-span-5 xl:col-span-4 bg-white rounded-xl border border-slate-200/90 shadow-sm flex flex-col overflow-hidden sticky top-20">
        {/* Cart Header */}
        <div className="p-4 bg-amber-400/90 border-b border-amber-500/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-slate-950" />
            <h2 className="text-sm font-bold text-slate-950">Keranjang Kasir</h2>
            {cart.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-slate-950 text-amber-400 text-[10px] font-extrabold tabular-nums">
                {totalItemsCount}
              </span>
            )}
          </div>

          {cart.length > 0 && (
            <button
              onClick={clearCart}
              className="text-[11px] font-semibold text-slate-900 hover:text-rose-700 flex items-center gap-1 transition-colors cursor-pointer"
              title="Kosongkan Keranjang"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Inline Alert Banner (UT-12 / UT-13 / UT-15) */}
        {posAlert && (
          <div className="mx-3 mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{posAlert}</span>
            </div>
            <button
              type="button"
              onClick={() => setPosAlert(null)}
              className="text-rose-500 hover:text-rose-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Cart Items List */}
        <div className="flex-1 p-3 sm:p-4 space-y-2.5 max-h-[320px] overflow-y-auto divide-y divide-slate-100">
          {cart.length === 0 ? (
            <div className="py-12 text-center">
              <ShoppingBag className="w-10 h-10 text-slate-200 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-500">Keranjang masih kosong</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Klik produk di katalog untuk menambahkan belanjaan kasir.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.product.idBarang || item.product.id} className="pt-2.5 first:pt-0 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {item.product.namaBarang || item.product.name}
                  </p>
                  <p className="text-[10px] text-slate-500 tabular-nums">
                    {formatRupiah(item.product.hargaJual ?? item.product.sellPrice)} &times; {item.quantity}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => updateQuantity(item.product.idBarang || item.product.id, item.quantity - 1)}
                    className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold text-slate-900 tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateQuantity(item.product.idBarang || item.product.id, item.quantity + 1)}
                    className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <div className="text-right min-w-[70px]">
                  <p className="text-xs font-bold text-slate-900 tabular-nums">
                    {formatRupiah(item.subtotal)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Checkout Form */}
        {cart.length > 0 && (
          <form onSubmit={handleSubmitTransaction} className="p-4 sm:p-5 bg-white border-t border-slate-100 space-y-3.5">
            {/* Total Display */}
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <div>
                <span className="text-sm font-bold text-slate-900">Total Belanja</span>
                <span className="text-[11px] text-slate-500 block">({totalItemsCount} barang di kasir)</span>
              </div>
              <p className="text-xl sm:text-2xl font-extrabold text-slate-950 tabular-nums">
                {formatRupiah(totalAmount)}
              </p>
            </div>

            {/* UNIVERSAL CUSTOMER NAME INPUT & COMBOBOX (Always visible for both TUNAI and KASBON) */}
            <div ref={comboboxRef} className="relative space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-amber-600" />
                  <span>Nama Pelanggan</span>
                </span>
                {paymentMethod === 'TUNAI' ? (
                  <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                    Opsional
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                    Wajib Kasbon
                  </span>
                )}
              </label>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4 text-amber-600" />
                </div>
                <input
                  ref={customerInputRef}
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setIsComboboxOpen(true);
                  }}
                  onFocus={() => setIsComboboxOpen(true)}
                  placeholder={
                    paymentMethod === 'TUNAI'
                      ? 'Ketik nama pelanggan (kosong = Pelanggan Umum)'
                      : 'Pilih pelanggan atau ketik nama pelanggan baru...'
                  }
                  className={`w-full pl-9 pr-8 py-2 text-xs rounded-lg border bg-white text-slate-900 font-medium transition-all ${
                    paymentMethod === 'KASBON' && !customerName.trim()
                      ? 'border-amber-400 focus:border-rose-500 focus:ring-1 focus:ring-rose-200'
                      : 'border-slate-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-200'
                  }`}
                  autoComplete="off"
                />

                {customerName && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerName('');
                      setCustomerPhone('');
                      setCustomerAddress('');
                      setIsComboboxOpen(false);
                    }}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Kosongkan nama"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Autocomplete Dropdown List */}
              {isComboboxOpen && filteredSuggestions.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden max-h-48 overflow-y-auto">
                  <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                    <span>Saran Pelanggan Terdaftar</span>
                    <span>{filteredSuggestions.length} ditemukan</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {filteredSuggestions.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectSuggestion(item)}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-amber-50/70 transition-colors flex items-center justify-between cursor-pointer group"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="font-bold text-slate-900 group-hover:text-amber-900 truncate">
                            {item.name}
                          </p>
                          {item.phone && (
                            <p className="text-[10px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                              <Phone className="w-2.5 h-2.5" />
                              {item.phone}
                            </p>
                          )}
                        </div>

                        <div className="shrink-0 text-right">
                          {item.hasActiveKasbon ? (
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                              Kasbon: {formatRupiah(item.activeDebt)}
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              Lunas / Baru
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Status Info Badge for Matched Customer or New Kasbon Customer */}
              {matchedCustomer ? (
                <div className="pt-0.5">
                  {matchedCustomer.hasActiveKasbon ? (
                    <div className="p-2 rounded-lg bg-amber-50 border border-amber-200/90 text-[11px] text-amber-950 flex items-center justify-between">
                      <span className="font-medium">Pelanggan Terdaftar</span>
                      <span className="font-bold text-amber-900 tabular-nums">
                        Sisa kasbon aktif: {formatRupiah(matchedCustomer.activeDebt)}
                      </span>
                    </div>
                  ) : (
                    <div className="p-1.5 rounded-md bg-emerald-50 text-emerald-800 text-[11px] font-medium flex items-center gap-1.5">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Pelanggan Terdaftar (Tidak ada tunggakan kasbon)</span>
                    </div>
                  )}
                </div>
              ) : (
                paymentMethod === 'KASBON' && customerName.trim().length > 0 && (
                  <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-900 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>+ Pelanggan kasbon baru akan otomatis ditambahkan ke Buku Kasbon</span>
                  </div>
                )
              )}
            </div>

            {/* Payment Method Switcher */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('TUNAI')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                    paymentMethod === 'TUNAI'
                      ? 'bg-amber-400 border-amber-400 text-slate-950 shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  <span>Tunai</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('KASBON')}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                    paymentMethod === 'KASBON'
                      ? 'bg-amber-400 border-amber-400 text-slate-950 shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Receipt className="w-4 h-4" />
                  <span>Kasbon</span>
                </button>
              </div>
            </div>

            {/* TUNAI Payment Section */}
            {paymentMethod === 'TUNAI' && (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Uang Diterima (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    placeholder="0"
                    value={cashReceived}
                    onChange={(e) =>
                      setCashReceived(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-amber-300 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200 bg-white font-bold tabular-nums text-slate-900"
                  />
                </div>

                {/* Kembalian Banner */}
                <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200/60 text-xs flex items-center justify-between">
                  <span className="font-semibold text-slate-700">
                    {typeof cashReceived === 'number' && cashReceived < totalAmount
                      ? 'Uang Kurang:'
                      : 'Kembalian:'}
                  </span>
                  <span
                    className={`font-extrabold text-sm tabular-nums ${
                      typeof cashReceived === 'number' && cashReceived < totalAmount
                        ? 'text-rose-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    {typeof cashReceived === 'number' && cashReceived < totalAmount
                      ? formatRupiah(totalAmount - cashReceived)
                      : formatRupiah(changeAmount)}
                  </span>
                </div>
              </div>
            )}

            {/* KASBON Additional Fields Section */}
            {paymentMethod === 'KASBON' && (
              <div className="space-y-2.5 bg-amber-50/60 p-3 rounded-xl border border-amber-200/80">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-medium text-amber-900 block mb-0.5">
                      No. WhatsApp/HP (opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="0812-..."
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-300 focus:outline-none bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-amber-900 block mb-0.5">
                      Jatuh Tempo Kasbon
                    </label>
                    <input
                      type="date"
                      value={kasbonDueDate}
                      onChange={(e) => setKasbonDueDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-300 focus:outline-none bg-white text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-amber-900 block mb-0.5">
                    Alamat / Catatan Warga (opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Griya Cipeucang Indah Blok E2"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-amber-300 focus:outline-none bg-white text-slate-900"
                  />
                </div>
              </div>
            )}

            {/* Submit Action */}
            <button
              type="submit"
              disabled={
                paymentMethod === 'TUNAI' &&
                (typeof cashReceived !== 'number' || cashReceived < totalAmount)
              }
              className={`w-full py-3 px-4 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                paymentMethod === 'TUNAI' &&
                (typeof cashReceived !== 'number' || cashReceived < totalAmount)
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-amber-400 hover:bg-amber-500 text-slate-950 active:scale-[0.99]'
              }`}
            >
              <CheckCircle className="w-4 h-4 text-slate-950 stroke-[2.5]" />
              <span>Proses Transaksi &amp; Cetak Struk</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
