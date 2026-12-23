import { UserRole } from '../types';

export const AUTH_EMAIL_DOMAIN = 'warungrm.local';

/**
 * Convert a username (e.g. "nurvelina") to a Firebase Auth email address.
 * If the input already contains "@", it is returned as-is (lowercased & trimmed).
 */
export function usernameToAuthEmail(usernameOrEmail: string): string {
  const normalized = usernameOrEmail.trim().toLowerCase();
  if (!normalized) return '';
  return normalized.includes('@') ? normalized : `${normalized}@${AUTH_EMAIL_DOMAIN}`;
}

/**
 * Hash plain text password using Web Crypto SHA-256 (strict: no plaintext fallback)
 */
export async function hashPassword(plainText: string): Promise<string> {
  const subtle =
    (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) ||
    (typeof window !== 'undefined' && window.crypto?.subtle);

  if (!subtle) {
    throw new Error('Web Crypto API (SHA-256) tidak tersedia pada lingkungan ini.');
  }

  const encoder = new TextEncoder();
  const data = encoder.encode(plainText);
  const hashBuffer = await subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Precomputed SHA-256 hashes for local/offline fallback credentials only
 */
export const KNOWN_HASHES = {
  PEMILIK: '19412f55c5fec07a10b4702cd19103f93ac1039b6c7a163c05d3b823f497d4ab',
  KASIR: 'f02b7c1e519e4fa436147f7e1399974f9510aa9c8e0cb8be29151eb540f9d214',
};

/**
 * Constant-time string comparison to prevent timing side-channels
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verify plaintext password strictly against a stored SHA-256 hex digest.
 * Never accepts plaintext password matching.
 */
export async function verifyPassword(inputPassword: string, storedHash: string): Promise<boolean> {
  if (!inputPassword || !storedHash || !/^[a-f0-9]{64}$/i.test(storedHash)) {
    return false;
  }
  const computedHash = await hashPassword(inputPassword);
  return timingSafeEqual(computedHash.toLowerCase(), storedHash.toLowerCase());
}

/**
 * RBAC authorization guard: determines if role can access specific route
 * Pemilik: Full access to all menus
 * Kasir: POS, Riwayat Transaksi, and Kasbon only (Dashboard, Stok, and Backup restricted)
 */
export function canAccessRoute(role: UserRole, pathname: string): boolean {
  if (role === 'pemilik') return true;

  if (role === 'kasir') {
    if (
      pathname.startsWith('/dashboard') ||
      pathname.startsWith('/stok') ||
      pathname.startsWith('/produk') ||
      pathname.startsWith('/backup')
    ) {
      return false;
    }
    return true;
  }

  return false;
}
