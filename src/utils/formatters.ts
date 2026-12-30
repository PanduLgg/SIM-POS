export function formatRupiah(amount: number): string {
  if (isNaN(amount)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  if (!dateStr || !dateStr.trim()) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function formatDateTime(dateStr: string): string {
  if (!dateStr || !dateStr.trim()) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function generateInvoiceNo(): string {
  const now = new Date();
  const year = now.getFullYear().toString().slice(-2);
  const month = (now.getMonth() + 1).toString().padStart(2, '0');
  const day = now.getDate().toString().padStart(2, '0');
  const random = Math.floor(1000 + Math.random() * 9000);
  return `TRX-${year}${month}${day}-${random}`;
}

/**
 * Returns local calendar date string YYYY-MM-DD (avoids UTC offset bug for WIB/WITA/WIT)
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Converts an ISO timestamp or YYYY-MM-DD string to local YYYY-MM-DD for accurate date filtering
 */
export function toLocalDateKey(dateStr: string): string {
  if (!dateStr) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return dateStr.split('T')[0];
  return getLocalDateString(parsed);
}

/**
 * Resolves display name for operator/cashier from idPengguna
 */
export function resolveCashierName(idPengguna?: string): string {
  if (!idPengguna) return 'Ibu Nurvelina';
  if (idPengguna === 'usr-2' || idPengguna === 'PGN-002' || idPengguna.toLowerCase().includes('kasir')) {
    return 'Kasir Toko (Kasir 1)';
  }
  if (idPengguna === 'usr-1' || idPengguna === 'PGN-001') {
    return 'Ibu Nurvelina';
  }
  return idPengguna;
}
