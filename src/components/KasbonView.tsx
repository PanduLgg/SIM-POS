import React, { useState, useMemo } from 'react';
import { Kasbon, Pelanggan, UserSession } from '../types';
import { formatRupiah, formatDate, getLocalDateString, toLocalDateKey } from '../utils/formatters';
import { validateKasbonPayment, validateKasbonCreation } from '../utils/srsValidators';
import { 
  BookOpen, 
  Plus, 
  Search, 
  CheckCircle, 
  Clock, 
  MessageCircle, 
  Trash2, 
  X, 
  Phone, 
  MapPin, 
  AlertCircle,
  AlertTriangle,
  Check,
  CreditCard,
  History,
  ChevronDown,
  ChevronUp,
  Users,
  Edit3
} from 'lucide-react';

interface KasbonViewProps {
  kasbonList: Kasbon[];
  pelangganList?: Pelanggan[];
  currentUser?: UserSession | null;
  onAddKasbon: (newKasbon: {
    namaPelanggan: string;
    customerName?: string;
    phone?: string;
    address?: string;
    itemsSummary?: string;
    jumlahKasbon: number;
    totalDebt?: number;
    dueDate?: string;
  }) => void;
  onPaymentKasbon?: (kasbonId: string, nominal: number, catatan?: string) => void;
  onSettleKasbon: (kasbonId: string) => void;
  onDeleteKasbon: (kasbonId: string) => void;
  onSavePelanggan?: (pelanggan: Pelanggan, isEdit?: boolean) => void;
}

export const KasbonView: React.FC<KasbonViewProps> = ({
  kasbonList,
  pelangganList = [],
  currentUser,
  onAddKasbon,
  onPaymentKasbon,
  onSettleKasbon,
  onDeleteKasbon,
  onSavePelanggan,
}) => {
  const isPemilik = !currentUser || currentUser.role === 'pemilik';
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'BELUM_LUNAS' | 'LUNAS'>('BELUM_LUNAS');
  
  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPelangganModal, setShowPelangganModal] = useState(false);
  const [editingPelanggan, setEditingPelanggan] = useState<Pelanggan | null>(null);
  const [pelangganForm, setPelangganForm] = useState({ namaPelanggan: '', noHP: '', alamat: '' });
  const [pelangganError, setPelangganError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteConfirmKasbon, setDeleteConfirmKasbon] = useState<Kasbon | null>(null);

  // Partial Payment Modal State (UT-16, UT-17, UT-18)
  const [paymentTargetKasbon, setPaymentTargetKasbon] = useState<Kasbon | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number | ''>('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentError, setPaymentError] = useState('');

  // Expandable History Log per card
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  const toggleHistory = (id: string) => {
    setExpandedHistoryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getDefaultDueDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return getLocalDateString(d);
  };

  // Form State for Add Kasbon
  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    address: 'Griya Cipeucang Indah',
    itemsSummary: '',
    totalDebt: '',
    dueDate: getDefaultDueDate(),
  });

  const [formError, setFormError] = useState('');

  // Calculations
  const unpaidList = useMemo(
    () => kasbonList.filter((k) => k.status === 'BELUM_LUNAS' || (k.sisaPiutang ?? k.totalDebt) > 0),
    [kasbonList]
  );
  const paidList = useMemo(
    () => kasbonList.filter((k) => k.status === 'LUNAS' && (k.sisaPiutang ?? k.totalDebt) <= 0),
    [kasbonList]
  );
  
  const totalUnpaidAmount = useMemo(
    () => unpaidList.reduce((acc, curr) => acc + (curr.sisaPiutang ?? curr.totalDebt ?? 0), 0),
    [unpaidList]
  );

  // Total paid includes both fully settled kasbon AND partial installments already collected
  const totalPaidAmount = useMemo(
    () =>
      kasbonList.reduce((acc, curr) => {
        const principal = curr.jumlahKasbon ?? curr.totalDebt ?? 0;
        const sisa = curr.status === 'LUNAS' ? 0 : (curr.sisaPiutang ?? principal);
        return acc + Math.max(0, principal - sisa);
      }, 0),
    [kasbonList]
  );

  // Filtered List
  const filteredList = useMemo(() => {
    return kasbonList.filter((k) => {
      const custName = k.namaPelanggan || k.customerName || '';
      const items = k.itemsSummary || '';
      const matchesSearch =
        custName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        items.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (k.phone && k.phone.includes(searchQuery));

      if (!matchesSearch) return false;

      const isLunas = k.status === 'LUNAS' && (k.sisaPiutang ?? k.totalDebt) <= 0;
      if (statusFilter === 'BELUM_LUNAS') return !isLunas;
      if (statusFilter === 'LUNAS') return isLunas;
      return true;
    });
  }, [kasbonList, searchQuery, statusFilter]);

  // Handle Add Kasbon Submit (UT-15)
  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const debtNum = Number(formData.totalDebt);
    const validation = validateKasbonCreation(formData.customerName, debtNum);

    if (!validation.valid) {
      setFormError(validation.error || 'Data kasbon tidak valid.');
      return;
    }

    onAddKasbon({
      namaPelanggan: formData.customerName.trim(),
      customerName: formData.customerName.trim(),
      phone: formData.phone.trim() || '-',
      address: formData.address.trim() || 'Cipeucang Indah',
      itemsSummary: formData.itemsSummary.trim() || 'Belanja Warung',
      jumlahKasbon: debtNum,
      totalDebt: debtNum,
      dueDate: formData.dueDate,
    });

    setFormData({
      customerName: '',
      phone: '',
      address: 'Griya Cipeucang Indah',
      itemsSummary: '',
      totalDebt: '',
      dueDate: getDefaultDueDate(),
    });
    setShowAddModal(false);
  };

  // Open Payment Modal
  const handleOpenPayment = (k: Kasbon) => {
    setPaymentTargetKasbon(k);
    const sisa = k.sisaPiutang ?? k.totalDebt ?? 0;
    setPaymentAmount(sisa);
    setPaymentNote('');
    setPaymentError('');
  };

  // Submit Payment / Installment (UT-16, UT-17, UT-18)
  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTargetKasbon) return;

    const nominal = typeof paymentAmount === 'number' ? paymentAmount : Number(paymentAmount);
    const currentSisa = paymentTargetKasbon.sisaPiutang ?? paymentTargetKasbon.totalDebt ?? 0;

    const validation = validateKasbonPayment(nominal, currentSisa);
    if (!validation.valid) {
      setPaymentError(validation.error || 'Nominal pembayaran tidak valid');
      return;
    }

    const kId = paymentTargetKasbon.idKasbon || paymentTargetKasbon.id;

    if (onPaymentKasbon) {
      onPaymentKasbon(kId, nominal, paymentNote.trim() || undefined);
    } else {
      onSettleKasbon(kId);
    }

    setPaymentTargetKasbon(null);
  };

  // Quick Copy Reminder Message for WhatsApp
  const handleCopyReminder = (k: Kasbon) => {
    const custName = k.namaPelanggan || k.customerName;
    const sisa = k.sisaPiutang ?? k.totalDebt ?? 0;
    const text = `Halo Bapak/Ibu ${custName}, kami dari Warung Sembako RM mengingatkan catatan belanja warung sebesar ${formatRupiah(
      sisa
    )} dengan tanggal jatuh tempo ${formatDate(k.dueDate)}. Terima kasih banyak 🙏`;
    navigator.clipboard.writeText(text);
    setCopiedId(k.idKasbon || k.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Handle Save Pelanggan (SRS Class Diagram: Pelanggan.tambah & Pelanggan.ubah)
  const handleSubmitPelanggan = (e: React.FormEvent) => {
    e.preventDefault();
    setPelangganError('');
    const nama = pelangganForm.namaPelanggan.trim();
    if (!nama) {
      setPelangganError('Nama pelanggan wajib diisi.');
      return;
    }
    if (!onSavePelanggan) return;

    const payload: Pelanggan = {
      idPelanggan: editingPelanggan ? editingPelanggan.idPelanggan : `pel-${Date.now()}`,
      namaPelanggan: nama,
      noHP: pelangganForm.noHP.trim() || '-',
      alamat: pelangganForm.alamat.trim() || 'Griya Cipeucang Indah',
    };
    onSavePelanggan(payload, !!editingPelanggan);
    setEditingPelanggan(null);
    setPelangganForm({ namaPelanggan: '', noHP: '', alamat: '' });
  };

  return (
    <div className="space-y-5">
      {/* Top Banner KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-1">
            <span>Sisa Piutang Warga (Aktif)</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatRupiah(totalUnpaidAmount)}
          </p>
          <p className="text-[11px] text-amber-700 mt-0.5">
            {unpaidList.length} orang warga belum lunas
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-1">
            <span>Sudah Dilunasi</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(totalPaidAmount)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {paidList.length} catatan riwayat selesai
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-1">
            <span>Aksi Cepat</span>
            <BookOpen className="w-4 h-4 text-slate-600" />
          </div>
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => setShowAddModal(true)}
              className="flex-1 py-2.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Kasbon</span>
            </button>
            {onSavePelanggan && (
              <button
                onClick={() => {
                  setEditingPelanggan(null);
                  setPelangganForm({ namaPelanggan: '', noHP: '', alamat: '' });
                  setPelangganError('');
                  setShowPelangganModal(true);
                }}
                title="Kelola Data Pelanggan"
                className="py-2.5 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Pelanggan ({pelangganList.length})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-3 sm:p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama warga, barang, HP..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-amber-400 bg-slate-50/50"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          <button
            onClick={() => setStatusFilter('BELUM_LUNAS')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              statusFilter === 'BELUM_LUNAS'
                ? 'bg-amber-500 text-slate-900 shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Belum Lunas ({unpaidList.length})
          </button>
          <button
            onClick={() => setStatusFilter('LUNAS')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              statusFilter === 'LUNAS'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Sudah Lunas ({paidList.length})
          </button>
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              statusFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Semua ({kasbonList.length})
          </button>
        </div>
      </div>

      {/* Kasbon Records List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredList.map((k) => {
          const kId = k.idKasbon || k.id;
          const custName = k.namaPelanggan || k.customerName;
          const sisa = k.sisaPiutang ?? k.totalDebt ?? 0;
          const totalAwal = k.jumlahKasbon ?? k.totalDebt ?? sisa;
          const isLunas = k.status === 'LUNAS' || sisa <= 0;
          const dueDateKey = k.dueDate ? toLocalDateKey(k.dueDate) : '';
          const isOverdue = !isLunas && Boolean(dueDateKey) && dueDateKey < getLocalDateString();
          const history = k.riwayatPembayaran || [];
          const isHistoryExpanded = !!expandedHistoryIds[kId];

  return (
            <div
              key={kId}
              className={`bg-white rounded-xl border p-4 shadow-xs flex flex-col justify-between transition-all ${
                isLunas
                  ? 'border-emerald-200/80 bg-emerald-50/20'
                  : isOverdue
                  ? 'border-rose-300 bg-rose-50/20'
                  : 'border-slate-200/90 hover:border-amber-400'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{custName}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{k.address || 'Cipeucang'}</span>
                      {k.phone && k.phone !== '-' && (
                        <>
                          <span>&middot;</span>
                          <span className="font-mono">{k.phone}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase tracking-wider shrink-0 ${
                      isLunas
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : isOverdue
                        ? 'bg-rose-100 text-rose-800 border border-rose-200'
                        : 'bg-amber-100 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {isLunas ? 'Lunas' : isOverdue ? 'Jatuh Tempo' : 'Belum Lunas'}
                  </span>
                </div>

                {/* Items Summary */}
                <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-700">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-0.5">
                    Rincian Barang yang Diambil:
                  </span>
                  <p className="font-medium text-slate-800 line-clamp-2">{k.itemsSummary}</p>
                </div>

                {/* Dates */}
                <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                  <span>Dicatat: {formatDate(k.tanggalKasbon || k.createdAt)}</span>
                  <span>Jatuh Tempo: <strong className="text-slate-800">{formatDate(k.dueDate)}</strong></span>
                </div>

                {/* Payment History Log (UT-16, UT-18) */}
                {history.length > 0 && (
                  <div className="mt-3 border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={() => toggleHistory(kId)}
                      className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-600 hover:text-slate-900 py-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-amber-600" />
                        <span>Riwayat Pembayaran ({history.length}x cicilan)</span>
                      </div>
                      {isHistoryExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {isHistoryExpanded && (
                      <div className="mt-2 space-y-1.5 pl-2 border-l-2 border-amber-300 text-[11px]">
                        {history.map((h, idx) => (
                          <div key={idx} className="flex items-center justify-between text-slate-700">
                            <div>
                              <span className="font-semibold">{formatRupiah(h.nominal)}</span>
                              <span className="text-[10px] text-slate-400 ml-1.5">
                                ({formatDate(h.tanggalBayar)})
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-500 italic truncate max-w-[120px]">
                              {h.catatan || 'Cicilan'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[10px] text-slate-500">Sisa Piutang:</span>
                    <span className="text-base font-extrabold text-slate-900 tabular-nums">
                      {formatRupiah(sisa)}
                    </span>
                  </div>
                  {totalAwal !== sisa && (
                    <span className="text-[10px] text-slate-400 block">
                      Total Awal: {formatRupiah(totalAwal)}
                    </span>
                  )}
                </div>

                <div className="flex items-center flex-wrap gap-1.5 shrink-0">
                  {!isLunas && (
                    <>
                      <button
                        onClick={() => handleCopyReminder(k)}
                        title="Salin Pesan Pengingat WA"
                        className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-slate-100 rounded-md border border-slate-200 transition-colors cursor-pointer"
                      >
                        {copiedId === kId ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <MessageCircle className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {/* Button Catat Cicilan / Bayar (UT-16) */}
                      <button
                        onClick={() => handleOpenPayment(k)}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-2xs"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Cicil / Bayar</span>
                      </button>

                      {/* Direct Full Settle Button */}
                      <button
                        onClick={() => onSettleKasbon(kId)}
                        title="Langsung lunasi seluruh tagihan"
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-xs"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Lunasi</span>
                      </button>
                    </>
                  )}

                  {isLunas && (
                    <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1 px-2 py-1 bg-emerald-50 rounded-md border border-emerald-200">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Lunas Selesai</span>
                    </span>
                  )}

                  {isPemilik && (
                    <button
                      onClick={() => setDeleteConfirmKasbon(k)}
                      title="Hapus Kasbon"
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredList.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 space-y-2">
          <BookOpen className="w-10 h-10 mx-auto text-slate-300" />
          <p className="text-sm font-semibold text-slate-600">Tidak ada catatan kasbon</p>
          <p className="text-xs text-slate-400">
            {statusFilter === 'BELUM_LUNAS'
              ? 'Hebat! Semua kasbon pelanggan saat ini sudah lunas.'
              : 'Gunakan tombol + Catat Kasbon Baru untuk membuat catatan piutang.'}
          </p>
        </div>
      )}

      {/* MODAL 1: Catat Pembayaran / Cicilan Kasbon (UT-16, UT-17, UT-18) */}
      {paymentTargetKasbon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            <div className="px-5 py-3.5 bg-amber-400 text-slate-900 flex items-center justify-between shrink-0 font-bold text-sm">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                <span>Catat Pembayaran Kasbon</span>
              </div>
              <button
                onClick={() => setPaymentTargetKasbon(null)}
                className="text-slate-800 hover:text-slate-950 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-5 space-y-3.5 text-xs">
              {paymentError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{paymentError}</span>
                </div>
              )}

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <p className="font-bold text-slate-900 text-sm">
                  {paymentTargetKasbon.namaPelanggan || paymentTargetKasbon.customerName}
                </p>
                <div className="flex justify-between text-slate-500">
                  <span>Sisa Piutang Saat Ini:</span>
                  <span className="font-extrabold text-slate-900 tabular-nums">
                    {formatRupiah(paymentTargetKasbon.sisaPiutang ?? paymentTargetKasbon.totalDebt ?? 0)}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Nominal Pembayaran (Rp) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={paymentTargetKasbon.sisaPiutang ?? paymentTargetKasbon.totalDebt ?? 0}
                    value={paymentAmount}
                    onChange={(e) => {
                      setPaymentError('');
                      setPaymentAmount(e.target.value === '' ? '' : Number(e.target.value));
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 font-bold tabular-nums"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentAmount(paymentTargetKasbon.sisaPiutang ?? paymentTargetKasbon.totalDebt ?? 0);
                      setPaymentError('');
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded hover:bg-amber-200 cursor-pointer"
                  >
                    Lunasi Penuh
                  </button>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Catatan Pembayaran (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Cicilan mingguan, transfer via Pak RT..."
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentTargetKasbon(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-lg cursor-pointer shadow-xs"
                >
                  Simpan Pembayaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Catat Kasbon Baru (UT-15) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-slate-900">
                Catat Kasbon / Piutang Pelanggan Baru
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdd} className="p-5 space-y-3.5 text-xs overflow-y-auto">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Nama Warga / Pelanggan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  list="pelanggan-kasbon-list"
                  placeholder="Contoh: Bu Hj. Marni / Pak Joko"
                  value={formData.customerName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const matched = pelangganList.find(
                      (p) => p.namaPelanggan.trim().toLowerCase() === val.trim().toLowerCase()
                    );
                    setFormData({
                      ...formData,
                      customerName: val,
                      ...(matched
                        ? {
                            phone: matched.noHP && matched.noHP !== '-' ? matched.noHP : formData.phone,
                            address: matched.alamat || formData.address,
                          }
                        : {}),
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                  required
                />
                <datalist id="pelanggan-kasbon-list">
                  {pelangganList.map((p) => (
                    <option key={p.idPelanggan} value={p.namaPelanggan} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    No. WhatsApp / HP
                  </label>
                  <input
                    type="text"
                    placeholder="0812-..."
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Jatuh Tempo <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Alamat / Blok Rumah
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Blok E1 No. 35"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Rincian Barang Kasbon <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 1x Beras 5kg, 1x Minyak 2L, 5x Indomie"
                  value={formData.itemsSummary}
                  onChange={(e) => setFormData({ ...formData, itemsSummary: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Total Nominal Kasbon (Rp) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  placeholder="0"
                  value={formData.totalDebt}
                  onChange={(e) => setFormData({ ...formData, totalDebt: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-amber-400 bg-white font-bold tabular-nums"
                  required
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-lg cursor-pointer shadow-xs"
                >
                  Simpan Catatan Kasbon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Konfirmasi Hapus Kasbon */}
      {deleteConfirmKasbon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-5 text-xs space-y-3">
            <h3 className="text-sm font-bold text-rose-600 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Hapus Catatan Kasbon?</span>
            </h3>
            <p className="text-slate-600">
              Apakah Anda yakin ingin menghapus catatan kasbon warga atas nama{' '}
              <strong>{deleteConfirmKasbon.namaPelanggan || deleteConfirmKasbon.customerName}</strong>?
            </p>
            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setDeleteConfirmKasbon(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  onDeleteKasbon(deleteConfirmKasbon.idKasbon || deleteConfirmKasbon.id);
                  setDeleteConfirmKasbon(null);
                }}
                className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL 4: Kelola Data Pelanggan (SRS Class Diagram: Pelanggan.tambah & Pelanggan.ubah) */}
      {showPelangganModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Kelola Data Pelanggan
                </h3>
              </div>
              <button
                onClick={() => setShowPelangganModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
              {pelangganError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{pelangganError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitPelanggan} className="space-y-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <p className="font-bold text-slate-800">
                  {editingPelanggan ? `Ubah Data: ${editingPelanggan.namaPelanggan}` : 'Tambah Pelanggan Baru'}
                </p>
                <input
                  type="text"
                  placeholder="Nama Pelanggan *"
                  value={pelangganForm.namaPelanggan}
                  onChange={(e) => setPelangganForm({ ...pelangganForm, namaPelanggan: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-amber-400"
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="No. HP / WhatsApp"
                    value={pelangganForm.noHP}
                    onChange={(e) => setPelangganForm({ ...pelangganForm, noHP: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    placeholder="Alamat / Blok"
                    value={pelangganForm.alamat}
                    onChange={(e) => setPelangganForm({ ...pelangganForm, alamat: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  {editingPelanggan && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPelanggan(null);
                        setPelangganForm({ namaPelanggan: '', noHP: '', alamat: '' });
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      Batal Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-lg cursor-pointer"
                  >
                    {editingPelanggan ? 'Simpan Perubahan' : '+ Tambah Pelanggan'}
                  </button>
                </div>
              </form>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {pelangganList.length === 0 ? (
                  <p className="p-4 text-center text-slate-400">Belum ada data pelanggan terdaftar.</p>
                ) : (
                  pelangganList.map((p) => (
                    <div key={p.idPelanggan} className="p-3 flex items-center justify-between gap-2 hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{p.namaPelanggan}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {p.noHP || '-'} &middot; {p.alamat || '-'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPelanggan(p);
                          setPelangganForm({
                            namaPelanggan: p.namaPelanggan,
                            noHP: p.noHP === '-' ? '' : p.noHP,
                            alamat: p.alamat || '',
                          });
                          setPelangganError('');
                        }}
                        className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded cursor-pointer shrink-0"
                        title="Ubah Data Pelanggan"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
