import React, { useState } from 'react';
import { Transaction } from '../types';
import { formatRupiah, formatDateTime, resolveCashierName } from '../utils/formatters';
import { Printer, Copy, Check, X, FileDown } from 'lucide-react';

interface ThermalReceiptModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  transaction,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [paperSize, setPaperSize] = useState<'58mm' | '80mm'>('58mm');

  if (!transaction) return null;

  const handlePrint = (asPdf = false) => {
    const prevTitle = document.title;
    if (asPdf) {
      document.title = `Struk-${transaction.invoiceNo}`;
      const restoreTitle = () => {
        document.title = prevTitle;
      };
      window.addEventListener('afterprint', restoreTitle, { once: true });
      setTimeout(restoreTitle, 3000);
    }
    window.print();
  };

  const getPlainTextReceipt = () => {
    const divider = '================================';
    const dashed = '--------------------------------';
    const itemList = transaction.details || transaction.items || [];
    const cashierName = resolveCashierName(transaction.idPengguna);
    const totalAmount = transaction.totalHarga ?? transaction.totalAmount ?? 0;
    const method = transaction.metodePembayaran || transaction.paymentMethod || 'TUNAI';
    const cash = transaction.jumlahBayar ?? transaction.cashReceived ?? 0;
    const change = transaction.kembalian ?? transaction.change ?? 0;
    const custName = transaction.namaPelanggan || transaction.customerName;

    const lines = [
      '        WARUNG SEMBAKO RM',
      '   (Warung Sembako Mama Ridho)',
      'Jl. Griya Cipeucang Indah Blk E1 No.31',
      '       Cileungsi, Kab. Bogor',
      '        WA: 0813-8862-1166',
      divider,
      `No. Struk : ${transaction.invoiceNo}`,
      `Tanggal   : ${formatDateTime(transaction.tanggalTransaksi || transaction.date)}`,
      `Kasir     : ${cashierName}`,
      `Pelanggan : ${custName || 'Pelanggan Umum'}`,
      dashed,
    ];

    itemList.forEach((item) => {
      const name = item.namaBarang || item.name;
      const qty = item.jumlah ?? item.qty;
      const price = item.hargaSatuan ?? item.sellPrice;
      const sub = item.subtotal;
      lines.push(`${name}`);
      lines.push(`  ${qty} x ${formatRupiah(price)} = ${formatRupiah(sub)}`);
    });

    lines.push(dashed);
    lines.push(`TOTAL BELANJA : ${formatRupiah(totalAmount)}`);
    lines.push(`METODE BAYAR  : ${method}`);

    if (method === 'TUNAI') {
      lines.push(`DITERIMA      : ${formatRupiah(cash)}`);
      lines.push(`KEMBALIAN     : ${formatRupiah(change)}`);
    } else if (custName) {
      lines.push(`KASBON ATAS NAMA : ${custName}`);
      lines.push(`STATUS        : BELUM LUNAS (DICATAT)`);
    }

    lines.push(divider);
    lines.push('   TERIMA KASIH TELAH BERBELANJA');
    lines.push('   Semoga Berkah & Datang Kembali');
    lines.push('================================');

    return lines.join('\n');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(getPlainTextReceipt());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs print:static print:inset-auto print:block print:p-0 print:bg-white">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col max-h-[92vh] print:max-w-none print:max-h-none print:overflow-visible print:shadow-none print:rounded-none">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Struk Pembayaran Thermal
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setPaperSize('58mm')}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  paperSize === '58mm' ? 'bg-amber-400 text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => setPaperSize('80mm')}
                className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                  paperSize === '80mm' ? 'bg-amber-400 text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                80mm
              </button>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Thermal Receipt Paper Card (styled as 58mm/80mm thermal receipt) */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-50 flex justify-center print:p-0 print:overflow-visible print:bg-white print:block">
          <div
            id="thermal-receipt-print"
            data-paper={paperSize}
            className={`w-full ${paperSize === '58mm' ? 'max-w-[260px]' : 'max-w-[340px]'} bg-white border border-slate-200 p-4 rounded-lg shadow-sm font-mono text-xs text-slate-800 leading-relaxed transition-all`}
          >
            {/* Store Header */}
            <div className="text-center pb-3 border-b border-dashed border-slate-300">
              <h2 className="text-sm font-bold tracking-tight text-slate-900">
                WARUNG SEMBAKO RM
              </h2>
              <p className="text-[11px] text-slate-600 mt-0.5">
                (Warung Sembako Mama Ridho)
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Griya Cipeucang Indah Blk E1 No.31
              </p>
              <p className="text-[10px] text-slate-500">
                Cileungsi, Kab. Bogor · WA: 0813-8862-1166
              </p>
            </div>

            {/* Meta Info */}
            <div className="py-2.5 border-b border-dashed border-slate-300 text-[11px] space-y-0.5">
              <div className="flex justify-between">
                <span className="text-slate-500">No. Nota:</span>
                <span className="font-semibold">{transaction.invoiceNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Waktu:</span>
                <span>{formatDateTime(transaction.tanggalTransaksi || transaction.date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kasir:</span>
                <span>{resolveCashierName(transaction.idPengguna)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pelanggan:</span>
                <span className="font-semibold text-slate-900">{transaction.customerName || transaction.namaPelanggan || 'Pelanggan Umum'}</span>
              </div>
            </div>

            {/* Purchased Items */}
            <div className="py-3 border-b border-dashed border-slate-300 space-y-2 text-[11px]">
              {(transaction.details || transaction.items || []).map((item, index) => (
                <div key={index} className="space-y-0.5">
                  <div className="font-medium text-slate-900">{item.namaBarang || item.name}</div>
                  <div className="flex justify-between text-slate-600">
                    <span>
                      {item.jumlah ?? item.qty} x {formatRupiah(item.hargaSatuan ?? item.sellPrice)}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Payment Summary */}
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
              <div className="flex justify-between text-xs font-bold text-slate-900">
                <span>TOTAL BELANJA</span>
                <span>{formatRupiah(transaction.totalHarga ?? transaction.totalAmount ?? 0)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Metode Pembayaran</span>
                <span className="font-semibold">{transaction.metodePembayaran || transaction.paymentMethod}</span>
              </div>

              {(transaction.metodePembayaran || transaction.paymentMethod) === 'TUNAI' ? (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>Tunai Diterima</span>
                    <span>{formatRupiah(transaction.jumlahBayar ?? transaction.cashReceived ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold text-emerald-700 pt-0.5">
                    <span>KEMBALIAN</span>
                    <span>{formatRupiah(transaction.kembalian ?? transaction.change ?? 0)}</span>
                  </div>
                </>
              ) : (
                <div className="bg-amber-50 p-2 rounded text-amber-800 text-[10px] mt-1 border border-amber-200">
                  Dicatat sebagai <strong>Piutang/Kasbon Warga</strong>. Jatuh tempo sesuai kesepakatan.
                </div>
              )}
            </div>

            {/* Struk Footer */}
            <div className="text-center pt-3 text-[10px] text-slate-500 space-y-0.5">
              <p className="font-semibold text-slate-700">
                *** TERIMA KASIH ***
              </p>
              <p>Barang yang sudah dibeli tidak dapat ditukar</p>
              <p>Semoga Berkah &amp; Datang Kembali</p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap gap-2 justify-end print:hidden">
          <button
            onClick={handleCopyText}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Teks Struk</span>
              </>
            )}
          </button>

          <button
            onClick={() => handlePrint(true)}
            title="Simpan struk sebagai berkas PDF melalui dialog cetak"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Simpan PDF</span>
          </button>

          <button
            onClick={() => handlePrint(false)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak ({paperSize})</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-amber-500 hover:bg-amber-600 rounded-lg transition-colors cursor-pointer shadow-sm"
          >
            Transaksi Baru
          </button>
        </div>
      </div>
    </div>
  );
};
