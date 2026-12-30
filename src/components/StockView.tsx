import React, { useState, useMemo, useEffect } from 'react';
import { Product } from '../types';
import { formatRupiah, formatDate } from '../utils/formatters';
import { 
  validateBarang, 
  validateRestock, 
  validateCategory, 
  isLowStock 
} from '../utils/srsValidators';
import { 
  Search, 
  Plus, 
  Edit3, 
  Trash2, 
  AlertTriangle, 
  PackagePlus, 
  Tags, 
  Filter, 
  Check, 
  X, 
  Printer, 
  Layers, 
  ArrowUpDown, 
  ChevronLeft, 
  ChevronRight, 
  Barcode 
} from 'lucide-react';

interface StockViewProps {
  products: Product[];
  categories: string[];
  onAddProduct: (product: Omit<Product, 'id' | 'idBarang'>) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onRestockProduct?: (productId: string, stokTambahan: number, newCostPrice?: number) => void;
  onAddCategory: (categoryName: string) => void;
  onRenameCategory?: (oldName: string, newName: string) => void;
  onDeleteCategory: (categoryName: string) => void;
  initialRestockProduct?: Product | null;
  onClearInitialRestock?: () => void;
}

export const StockView: React.FC<StockViewProps> = ({
  products,
  categories,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onRestockProduct,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  initialRestockProduct,
  onClearInitialRestock,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  
  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [restockProduct, setRestockProduct] = useState<Product | null>(initialRestockProduct || null);
  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState<Product | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showShoppingListModal, setShowShoppingListModal] = useState(false);

  // New Category & Edit Category state (Kategori.tambah & Kategori.ubah)
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingCategoryValue, setEditingCategoryValue] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [restockError, setRestockError] = useState('');

  // Form state for Add/Edit
  const [formData, setFormData] = useState({
    name: '',
    category: 'Sembako & Beras',
    costPrice: '',
    sellPrice: '',
    stock: '',
    minStock: '5',
    unit: 'bungkus',
    expDate: '',
    barcode: '',
  });

  const [formError, setFormError] = useState('');

  // Restock form state (pre-fill cost price when opened via Quick Restock from Dashboard)
  const [restockQty, setRestockQty] = useState<number | ''>(10);
  const [restockNewCostPrice, setRestockNewCostPrice] = useState<number | ''>(() =>
    initialRestockProduct ? (initialRestockProduct.hargaBeli ?? initialRestockProduct.costPrice ?? '') : ''
  );

  useEffect(() => {
    if (initialRestockProduct) {
      setRestockProduct(initialRestockProduct);
      setRestockQty(10);
      setRestockNewCostPrice(initialRestockProduct.hargaBeli ?? initialRestockProduct.costPrice ?? '');
      setRestockError('');
    }
  }, [initialRestockProduct]);

  // Filtered products list (case-insensitive search & nullish-safe minStock)
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const cat = p.category || p.idKategori;
      const matchCat = selectedCategory === 'Semua' || cat === selectedCategory;
      const nameText = (p.namaBarang || p.name || '').toLowerCase();
      const codeText = (p.barcode || p.kodeBarang || '').toLowerCase();
      const matchQuery = !q || nameText.includes(q) || codeText.includes(q);

      if (!matchCat || !matchQuery) return false;

      const curStock = p.stok ?? p.stock ?? 0;
      const minStk = p.batasStokMinimum ?? p.minStock ?? 5;
      if (stockFilter === 'low') {
        return curStock > 0 && curStock <= minStk;
      }
      if (stockFilter === 'out') {
        return curStock <= 0;
      }
      return true;
    });
  }, [products, selectedCategory, searchQuery, stockFilter]);

  // Low stock products count
  const lowStockCount = useMemo(() => {
    return products.filter((p) => {
      const curStock = p.stok ?? p.stock ?? 0;
      const minStk = p.batasStokMinimum ?? p.minStock ?? 5;
      return curStock > 0 && curStock <= minStk;
    }).length;
  }, [products]);

  const outOfStockCount = useMemo(() => {
    return products.filter((p) => (p.stok ?? p.stock ?? 0) <= 0).length;
  }, [products]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * itemsPerPage;
    return filteredProducts.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredProducts, safeCurrentPage, itemsPerPage]);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setCurrentPage(1);
  };

  const handleCategoryChange = (val: string) => {
    setSelectedCategory(val);
    setCurrentPage(1);
  };

  const handleFilterChange = (filter: 'all' | 'low' | 'out') => {
    setStockFilter(filter);
    setCurrentPage(1);
  };

  // Handle open Add Modal
  const handleOpenAdd = () => {
    setFormData({
      name: '',
      category: categories.find((c) => c !== 'Semua') || 'Sembako & Beras',
      costPrice: '',
      sellPrice: '',
      stock: '',
      minStock: '5',
      unit: 'bungkus',
      expDate: '',
      barcode: '',
    });
    setFormError('');
    setShowAddModal(true);
  };

  // Handle open Edit Modal
  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setFormData({
      name: p.name,
      category: p.category,
      costPrice: p.costPrice.toString(),
      sellPrice: p.sellPrice.toString(),
      stock: p.stock.toString(),
      minStock: p.minStock.toString(),
      unit: p.unit,
      expDate: p.expDate || '',
      barcode: p.barcode || '',
    });
    setFormError('');
  };

  // Submit Add or Edit Form
  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();

    if (
      formData.costPrice.trim() === '' ||
      formData.sellPrice.trim() === '' ||
      formData.stock.trim() === ''
    ) {
      setFormError('Semua data barang wajib diisi secara lengkap');
      return;
    }

    const costNum = Number(formData.costPrice);
    const sellNum = Number(formData.sellPrice);
    const stockNum = Number(formData.stock);
    const minStockNum = formData.minStock.trim() === '' ? 5 : Number(formData.minStock);

    const targetId = editingProduct ? (editingProduct.idBarang || editingProduct.id) : undefined;
    const validation = validateBarang(
      {
        kodeBarang: formData.barcode.trim(),
        namaBarang: formData.name.trim(),
        idKategori: formData.category,
        category: formData.category,
        satuan: formData.unit.trim(),
        unit: formData.unit.trim(),
        hargaBeli: costNum,
        hargaJual: sellNum,
        stok: stockNum,
        batasStokMinimum: minStockNum,
      },
      products,
      !!editingProduct,
      targetId
    );

    if (!validation.valid) {
      setFormError(validation.error || 'Data barang tidak valid.');
      return;
    }

    if (sellNum < costNum) {
      if (!confirm('Peringatan: Harga jual lebih rendah dari harga modal (akan rugi). Tetap simpan?')) {
        return;
      }
    }

    if (editingProduct) {
      // Update
      onUpdateProduct({
        ...editingProduct,
        name: formData.name.trim(),
        namaBarang: formData.name.trim(),
        category: formData.category,
        idKategori: formData.category,
        costPrice: costNum,
        hargaBeli: costNum,
        sellPrice: sellNum,
        hargaJual: sellNum,
        stock: stockNum,
        stok: stockNum,
        minStock: minStockNum,
        batasStokMinimum: minStockNum,
        unit: formData.unit.trim() || 'pcs',
        satuan: formData.unit.trim() || 'pcs',
        expDate: formData.expDate || undefined,
        barcode: formData.barcode.trim() || undefined,
        kodeBarang: formData.barcode.trim() || editingProduct.kodeBarang || `BRG-${Date.now().toString().slice(-4)}`,
      });
      setEditingProduct(null);
    } else {
      // Add
      onAddProduct({
        name: formData.name.trim(),
        namaBarang: formData.name.trim(),
        category: formData.category,
        idKategori: formData.category,
        costPrice: costNum,
        hargaBeli: costNum,
        sellPrice: sellNum,
        hargaJual: sellNum,
        stock: stockNum,
        stok: stockNum,
        minStock: minStockNum,
        batasStokMinimum: minStockNum,
        unit: formData.unit.trim() || 'pcs',
        satuan: formData.unit.trim() || 'pcs',
        expDate: formData.expDate || undefined,
        barcode: formData.barcode.trim() || undefined,
        kodeBarang: formData.barcode.trim() || `BRG-${Date.now().toString().slice(-4)}`,
      });
      setShowAddModal(false);
    }
  };

  // Submit Restock (UT-09)
  const handleOpenRestock = (p: Product) => {
    setRestockProduct(p);
    setRestockQty(10);
    setRestockNewCostPrice(p.costPrice);
    setRestockError('');
  };

  const handleConfirmRestock = () => {
    if (!restockProduct) return;
    setRestockError('');
    const addQty = typeof restockQty === 'number' ? restockQty : 0;
    const restockValidation = validateRestock(addQty);
    if (!restockValidation.valid) {
      setRestockError(restockValidation.error || 'Jumlah stok masuk harus lebih dari 0.');
      return;
    }

    const updatedCost =
      typeof restockNewCostPrice === 'number' && !isNaN(restockNewCostPrice) && restockNewCostPrice >= 0
        ? restockNewCostPrice
        : undefined;

    const pId = restockProduct.idBarang || restockProduct.id;
    if (onRestockProduct) {
      onRestockProduct(pId, addQty, updatedCost);
    } else {
      onUpdateProduct({
        ...restockProduct,
        stock: (restockProduct.stok ?? restockProduct.stock) + addQty,
        stok: (restockProduct.stok ?? restockProduct.stock) + addQty,
        ...(updatedCost !== undefined ? { costPrice: updatedCost, hargaBeli: updatedCost } : {}),
      });
    }

    setRestockProduct(null);
    if (onClearInitialRestock) onClearInitialRestock();
  };

  // Add Category Handler (UT-04)
  const handleAddCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryError('');
    const catValidation = validateCategory(newCategoryName, categories);
    if (!catValidation.valid) {
      setCategoryError(catValidation.error || 'Nama kategori tidak valid.');
      return;
    }
    onAddCategory(newCategoryName.trim());
    setNewCategoryName('');
  };

  // Edit Category Handler (SRS Class Diagram: Kategori.ubah)
  const handleSaveRenameCategory = (oldName: string) => {
    setCategoryError('');
    const trimmed = editingCategoryValue.trim();
    if (trimmed === oldName) {
      setEditingCategory(null);
      return;
    }
    const otherCategories = categories.filter((c) => c !== oldName);
    const catValidation = validateCategory(trimmed, otherCategories);
    if (!catValidation.valid) {
      setCategoryError(catValidation.error || 'Nama kategori tidak valid.');
      return;
    }
    if (onRenameCategory) {
      onRenameCategory(oldName, trimmed);
    }
    setEditingCategory(null);
    setEditingCategoryValue('');
  };

  return (
    <div className="space-y-5">
      {/* Top Action & Summary Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Manajemen Data Barang &amp; Inventaris Toko
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            onClick={() => setShowCategoryModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <Tags className="w-3.5 h-3.5" />
            <span>Kategori Produk</span>
          </button>

          <button
            onClick={() => setShowShoppingListModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-lg border border-amber-300 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Daftar Belanja Kulakan ({lowStockCount + outOfStockCount})</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Tambah Barang Baru</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Ribbon */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search box */}
          <div className="md:col-span-5 lg:col-span-4 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama barang atau kode barcode..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-amber-400 bg-slate-50/50"
            />
          </div>

          {/* Category Filter */}
          <div className="md:col-span-3 lg:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-amber-400 bg-slate-50/50 font-medium text-slate-700 cursor-pointer"
            >
              {['Semua', ...categories.filter((c) => c !== 'Semua')].map((c) => (
                <option key={c} value={c}>
                  Kategori: {c}
                </option>
              ))}
            </select>
          </div>

          {/* Low Stock Status Filter Buttons (Gambar 4 fix: single line, uniform height, clean pill counter) */}
          <div className="md:col-span-4 lg:col-span-5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              onClick={() => handleFilterChange('all')}
              className={`flex-1 min-h-[38px] py-1.5 px-3 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                stockFilter === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>Semua</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                stockFilter === 'all' ? 'bg-slate-800 text-amber-400' : 'bg-slate-200 text-slate-700'
              }`}>
                {products.length}
              </span>
            </button>

            <button
              onClick={() => handleFilterChange('low')}
              className={`flex-1 min-h-[38px] py-1.5 px-3 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                stockFilter === 'low'
                  ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/70'
              }`}
            >
              <span>Menipis</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                stockFilter === 'low' ? 'bg-amber-400 text-slate-950' : 'bg-amber-200/90 text-amber-900'
              }`}>
                {lowStockCount}
              </span>
            </button>

            <button
              onClick={() => handleFilterChange('out')}
              className={`flex-1 min-h-[38px] py-1.5 px-3 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                stockFilter === 'out'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/70'
              }`}
            >
              <span>Habis</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                stockFilter === 'out' ? 'bg-rose-700 text-white' : 'bg-rose-200/90 text-rose-900'
              }`}>
                {outOfStockCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-slate-100/80 text-slate-600 border-b border-slate-200 font-semibold tracking-wider uppercase text-[11px]">
                <th className="py-3 px-4">Nama Produk</th>
                <th className="py-3 px-3">Kode Barcode</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3 text-right">Harga Modal</th>
                <th className="py-3 px-3 text-right">Harga Jual</th>
                <th className="py-3 px-3 text-right">Margin Laba</th>
                <th className="py-3 px-3 text-center">Stok Terkini</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedProducts.map((p) => {
                const profitMargin = p.sellPrice - p.costPrice;
                const isOutOfStock = p.stock <= 0;
                const isLowStock = p.stock > 0 && p.stock <= (p.minStock || 5);

                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-[11px] text-slate-500 font-medium">
                        Satuan: {p.unit}
                      </div>
                    </td>

                    {/* Dedicated Barcode column (Gambar 2 fix) */}
                    <td className="py-3 px-3">
                      {p.barcode ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 px-2 py-0.5 rounded border border-slate-200 select-all tracking-wide">
                          <Barcode className="w-3 h-3 text-slate-400" />
                          <span>{p.barcode}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs italic">-</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-slate-600">
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-[11px] text-slate-700">
                        {p.category}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right font-medium text-slate-700 tabular-nums">
                      {formatRupiah(p.costPrice)}
                    </td>

                    <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                      {formatRupiah(p.sellPrice)}
                    </td>

                    <td className="py-3 px-3 text-right font-semibold text-emerald-600 tabular-nums">
                      +{formatRupiah(profitMargin)}
                    </td>

                    <td className="py-3 px-3 text-center font-bold tabular-nums text-slate-800">
                      {p.stock} {p.unit}
                    </td>

                    <td className="py-3 px-3 text-center">
                      {isOutOfStock ? (
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-700">
                          Habis
                        </span>
                      ) : isLowStock ? (
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          Stok Menipis (&le;{p.minStock})
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700">
                          Aman
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenRestock(p)}
                          title="Restock / Kulakan Tambah Stok"
                          className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          + Kulakan
                        </button>
                        <button
                          onClick={() => handleOpenEdit(p)}
                          title="Edit Rincian Barang"
                          className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmProduct(p)}
                          title="Hapus Barang"
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Bar */}
        {filteredProducts.length > 0 && (
          <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="text-slate-500 text-center sm:text-left">
              Menampilkan <span className="font-semibold text-slate-800">{(safeCurrentPage - 1) * itemsPerPage + 1}</span> -{' '}
              <span className="font-semibold text-slate-800">
                {Math.min(safeCurrentPage * itemsPerPage, filteredProducts.length)}
              </span>{' '}
              dari <span className="font-semibold text-slate-800">{filteredProducts.length}</span> barang inventaris
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={safeCurrentPage === 1}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-colors ${
                  safeCurrentPage === 1
                    ? 'border-slate-200 text-slate-300 bg-slate-50 cursor-not-allowed'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer shadow-2xs'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      safeCurrentPage === page
                        ? 'bg-slate-900 text-amber-400 shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={safeCurrentPage === totalPages}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-colors ${
                  safeCurrentPage === totalPages
                    ? 'border-slate-200 text-slate-300 bg-slate-50 cursor-not-allowed'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer shadow-2xs'
                }`}
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {filteredProducts.length === 0 && (
          <div className="py-12 text-center text-slate-400 space-y-2">
            <p className="text-sm font-semibold text-slate-600">Tidak ada produk yang cocok</p>
            <p className="text-xs text-slate-400">Silakan ubah filter atau tambahkan barang baru.</p>
          </div>
        )}
      </div>

      {/* MODAL 1: Tambah / Edit Barang (UC-01 Main Flow) */}
      {(showAddModal || editingProduct) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-slate-900">
                {editingProduct ? 'Edit Data Barang' : 'Formulir Tambah Barang Baru (UC-01)'}
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingProduct(null);
                }}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitProduct} className="p-5 space-y-3.5 text-xs overflow-y-auto flex-1">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Nama Produk <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Beras Ramos Setra 5kg"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Kategori <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                  >
                    {categories
                      .filter((c) => c !== 'Semua')
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Satuan Barang
                  </label>
                  <input
                    type="text"
                    placeholder="bungkus / kg / pouch / renceng"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Harga Beli / Modal (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    placeholder="Modal kulakan..."
                    value={formData.costPrice}
                    onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white tabular-nums font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Harga Jual Kasir (Rp) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    placeholder="Harga jual..."
                    value={formData.sellPrice}
                    onChange={(e) => setFormData({ ...formData, sellPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white tabular-nums font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Jumlah Stok <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Stok saat ini..."
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white tabular-nums font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Batas Minimum Stok (Alert)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.minStock}
                    onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Tanggal Kadaluarsa (Jika ada)
                  </label>
                  <input
                    type="date"
                    value={formData.expDate}
                    onChange={(e) => setFormData({ ...formData, expDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">
                      Kode Barang / Barcode <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          barcode: `BRG-${Date.now().toString().slice(-5)}`,
                        })
                      }
                      className="text-[10px] font-bold text-amber-700 hover:text-amber-900 cursor-pointer"
                    >
                      Auto-Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Contoh: BRG-001 atau scan barcode..."
                    value={formData.barcode}
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white font-mono"
                    required
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingProduct(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-lg cursor-pointer shadow-xs"
                >
                  {editingProduct ? 'Perbarui Data Barang' : 'Simpan Barang Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Restock / Kulakan Tambah Stok (A1) */}
      {restockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-amber-500 text-slate-900 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <PackagePlus className="w-4 h-4" />
                <h3 className="text-sm font-bold">Catat Kulakan / Tambah Stok</h3>
              </div>
              <button
                onClick={() => {
                  setRestockProduct(null);
                  if (onClearInitialRestock) onClearInitialRestock();
                }}
                className="text-slate-800 hover:text-slate-950 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
              {restockError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{restockError}</span>
                </div>
              )}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <p className="font-bold text-sm text-slate-900">{restockProduct.name}</p>
                <div className="flex justify-between text-slate-500 mt-1">
                  <span>Stok Sekarang:</span>
                  <span className="font-bold text-slate-800 tabular-nums">
                    {restockProduct.stock} {restockProduct.unit}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500 mt-0.5">
                  <span>Harga Modal Lama:</span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {formatRupiah(restockProduct.costPrice)}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Jumlah Tambahan Kulakan (+{restockProduct.unit})
                </label>
                <input
                  type="number"
                  min={1}
                  value={restockQty}
                  onChange={(e) =>
                    setRestockQty(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 font-bold tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Harga Beli / Modal Kulakan Baru (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={restockNewCostPrice}
                  onChange={(e) =>
                    setRestockNewCostPrice(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 font-semibold tabular-nums"
                />
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Bisa diubah jika harga dari agen/grosir naik atau turun.
                </span>
              </div>

              {/* Total Calculation */}
              {typeof restockQty === 'number' && restockQty > 0 && (
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 space-y-1">
                  <div className="flex justify-between text-slate-700">
                    <span>Estimasi Modal Dikeluarkan:</span>
                    <span className="font-bold text-amber-900 tabular-nums">
                      {formatRupiah(
                        (typeof restockNewCostPrice === 'number' && restockNewCostPrice > 0
                          ? restockNewCostPrice
                          : restockProduct.costPrice) * restockQty
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>Total Stok Baru Nanti:</span>
                    <span className="font-bold text-emerald-700 tabular-nums">
                      {restockProduct.stock + restockQty} {restockProduct.unit}
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRestockProduct(null);
                    if (onClearInitialRestock) onClearInitialRestock();
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRestock}
                  className="px-4 py-2 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-lg cursor-pointer shadow-xs"
                >
                  Simpan Tambahan Stok
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Konfirmasi Hapus Barang (A2) */}
      {deleteConfirmProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-5 text-xs space-y-3">
            <h3 className="text-sm font-bold text-rose-600 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Hapus Data Produk?</span>
            </h3>
            <p className="text-slate-600">
              Apakah Anda yakin ingin menghapus <strong>{deleteConfirmProduct.name}</strong> dari daftar produk?
            </p>
            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setDeleteConfirmProduct(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  onDeleteProduct(deleteConfirmProduct.id);
                  setDeleteConfirmProduct(null);
                }}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Kelola Kategori (A3) */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-slate-900">
                Kelola Kategori Produk (A3)
              </h3>
              <button
                onClick={() => setShowCategoryModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
              {categoryError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{categoryError}</span>
                </div>
              )}

              <form onSubmit={handleAddCategorySubmit} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Kategori baru (contoh: Snack &amp; Biskuit)..."
                  value={newCategoryName}
                  onChange={(e) => {
                    setNewCategoryName(e.target.value);
                    setCategoryError('');
                  }}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-slate-900 text-amber-400 font-bold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Tambah
                </button>
              </form>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {categories.filter((c) => c !== 'Semua').map((cat) => (
                  <div
                    key={cat}
                    className="p-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                  >
                    {editingCategory === cat ? (
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingCategoryValue}
                          onChange={(e) => setEditingCategoryValue(e.target.value)}
                          className="flex-1 px-2.5 py-1 rounded border border-amber-400 bg-white text-slate-900 font-medium focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRenameCategory(cat)}
                          className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                          title="Simpan Perubahan"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategory(null);
                            setCategoryError('');
                          }}
                          className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                          title="Batal"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="font-semibold text-slate-800">{cat}</span>
                        <div className="flex items-center gap-1">
                          {onRenameCategory && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategory(cat);
                                setEditingCategoryValue(cat);
                                setCategoryError('');
                              }}
                              className="text-slate-400 hover:text-amber-700 p-1 cursor-pointer"
                              title="Ubah Nama Kategori"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteCategory(cat)}
                            className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                            title="Hapus Kategori"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Daftar Belanja Kulakan Siap Cetak (A4) */}
      {showShoppingListModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs print:static print:inset-auto print:block print:p-0 print:bg-white">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full overflow-hidden max-h-[90vh] flex flex-col print:max-w-none print:max-h-none print:overflow-visible print:shadow-none print:rounded-none">
            <div className="px-5 py-3.5 bg-amber-400 text-slate-900 flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4" />
                <h3 className="text-sm font-bold">Daftar Rekomendasi Belanja Kulakan Grosir</h3>
              </div>
              <button
                onClick={() => setShowShoppingListModal(false)}
                className="text-slate-900 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div id="shopping-list-print" className="p-5 overflow-y-auto flex-1 space-y-3 text-xs print:overflow-visible print:p-0">
              <div className="hidden print:block pb-2 border-b border-slate-300 mb-2">
                <h2 className="text-base font-bold text-slate-900">WARUNG SEMBAKO RM — Daftar Belanja Kulakan</h2>
                <p className="text-xs text-slate-600">Dicetak pada: {formatDate(new Date().toISOString())}</p>
              </div>
              <p className="text-slate-600">
                Daftar barang yang stoknya berada di bawah ambang batas minimum (&le; batas minimum), siap dicetak atau dibawa ke agen grosir:
              </p>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                {products
                  .filter((p) => p.stock <= (p.minStock || 5))
                  .map((p, idx) => {
                    const recommendedBuy = Math.max(5, (p.minStock || 5) * 2 - p.stock);
                    const estimatedCost = recommendedBuy * p.costPrice;

                    return (
                      <div key={p.id} className="p-3 flex items-center justify-between bg-white hover:bg-slate-50">
                        <div>
                          <span className="font-bold text-slate-900">{idx + 1}. {p.name}</span>
                          <div className="text-slate-500 mt-0.5">
                            Stok sisa: <strong className="text-rose-600">{p.stock}</strong> / Min: {p.minStock} {p.unit}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            Beli: +{recommendedBuy} {p.unit}
                          </span>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Est: {formatRupiah(estimatedCost)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 print:hidden">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 text-amber-400 font-bold rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Lembar Kulakan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
