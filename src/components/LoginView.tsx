import React, { useState } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { UserSession } from '../types';
import { INITIAL_USERS } from '../data/initialData';
import { verifyPassword, usernameToAuthEmail } from '../utils/auth';
import logoWarung from '@/asset/logo-warung-rm.png';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import { getUserProfileFromFirestore } from '../lib/firestoreService';
import { Lock, User, Eye, EyeOff, LogIn, AlertCircle, ShieldCheck } from 'lucide-react';

interface LoginViewProps {
  onLogin: (session: UserSession) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const logoPath = logoWarung;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const normalizedUser = username.trim().toLowerCase();
    const inputPassword = password;

    if (!normalizedUser || !inputPassword) {
      setErrorMessage('Username atau password salah');
      return;
    }

    setIsLoading(true);

    try {
      // Mode 1: Firebase Cloud Authentication + Firestore Pengguna Profile (Production)
      if (isFirebaseConfigured && auth) {
        const email = usernameToAuthEmail(normalizedUser);
        const credential = await signInWithEmailAndPassword(auth, email, inputPassword);
        const uid = credential.user.uid;

        const profile = await getUserProfileFromFirestore(uid);
        if (!profile) {
          // Signed in to Firebase Auth, but missing authorized role document in Firestore
          await signOut(auth).catch(() => {});
          setIsLoading(false);
          setErrorMessage(
            'Profil peran akun belum terdaftar di Firestore (koleksi pengguna). Hubungi pemilik toko.'
          );
          return;
        }

        const session: UserSession = {
          idPengguna: uid,
          username: profile.username,
          name: profile.nama,
          role: profile.role,
          loggedInAt: new Date().toISOString(),
        };

        setIsLoading(false);
        onLogin(session);
        return;
      }

      // Mode 2: Local / Offline Fallback (Strict SHA-256 verification, no plaintext match)
      const matched = INITIAL_USERS.find(
        (u) => u.username.toLowerCase() === normalizedUser
      );

      // UT-02: Check valid username and password
      if (!matched) {
        setIsLoading(false);
        setErrorMessage('Username atau password salah');
        return;
      }

      const isValidPassword = await verifyPassword(inputPassword, matched.passwordHash);

      if (!isValidPassword) {
        setIsLoading(false);
        setErrorMessage('Username atau password salah');
        return;
      }

      const session: UserSession = {
        idPengguna: matched.idPengguna,
        username: matched.username,
        name: matched.nama,
        role: matched.role,
        loggedInAt: new Date().toISOString(),
      };

      setIsLoading(false);
      onLogin(session);
    } catch (err: unknown) {
      setIsLoading(false);
      const code = (err as { code?: string })?.code;
      if (code === 'auth/too-many-requests') {
        setErrorMessage('Terlalu banyak percobaan login gagal. Coba beberapa saat lagi.');
      } else if (code === 'auth/operation-not-allowed') {
        setErrorMessage('Autentikasi Email/Password belum diaktifkan di Firebase Console.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMessage('Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.');
      } else {
        setErrorMessage('Username atau password salah');
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/70 via-slate-50 to-amber-100/40 flex flex-col justify-center items-center p-4 sm:p-6 font-sans select-none">
      <div className="w-full max-w-md">
        
        {/* Main Login Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl overflow-hidden p-6 sm:p-8">
          
          {/* Logo Warung Sembako RM */}
          <div className="flex flex-col items-center text-center pb-5 border-b border-slate-100">
            <div className="relative mb-3 flex items-center justify-center">
              <img
                src={logoPath}
                alt="Logo Warung Sembako RM (Mama Ridho)"
                className="w-32 h-32 sm:w-36 sm:h-36 object-contain drop-shadow-sm transition-transform hover:scale-102"
                referrerPolicy="no-referrer"
              />
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Warung Sembako RM
            </h1>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Griya Cipeucang Indah Blk E1 No.31, Cileungsi, Bogor
            </p>
          </div>

          {/* Form Login */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            
            {/* Error Banner (UT-02 compliant) */}
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Username Input */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Nama Pengguna / Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  placeholder="Masukkan username kasir/pemilik..."
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200 bg-slate-50/50 transition-all font-medium"
                  required
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Kata Sandi / Password
                </label>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Masukkan kata sandi..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200 bg-slate-50/50 transition-all font-medium"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                  title={showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 rounded-xl text-sm font-extrabold text-slate-900 bg-amber-400 hover:bg-amber-500 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-70"
              >
                {isLoading ? (
                  <span>Memeriksa kredensial...</span>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>Masuk ke Sistem</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Security notice */}
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {isFirebaseConfigured && auth
                ? 'Akses dilindungi Firebase Authentication & RBAC'
                : 'Mode Lokal — Akses terenkripsi SHA-256 & RBAC'}
            </span>
          </div>

        </div>

        {/* Footer Credit */}
        <div className="text-center mt-6 space-y-1">
          <p className="text-[11px] text-slate-500">
            Kapulaga Squad &middot; Rekayasa Perangkat Lunak 2026
          </p>
        </div>

      </div>
    </div>
  );
};
