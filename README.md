<div align="center">
  <img src="./asset/logo-warung-rm.png" alt="Logo Warung Sembako RM" width="140" />
  <h1>SIM-POS Warung Sembako RM</h1>
  <p>
    <strong>Sistem Informasi Manajemen Toko &amp; Point of Sales (POS)</strong><br />
    Warung Ibu Nurvelina (Mama Ridho) — Cileungsi, Kabupaten Bogor
  </p>
</div>

---

## Tentang Proyek

**SIM-POS Warung Sembako RM** adalah aplikasi web manajemen toko dan kasir (*Point of Sales*) yang dirancang khusus untuk membantu operasional harian **Warung Sembako RM (Mama Ridho)**. Aplikasi ini menggantikan pencatatan manual di buku dengan sistem terkomputerisasi yang cepat, rapi, dan responsif untuk perangkat *desktop*, *tablet*, maupun *smartphone*.

Proyek ini dikembangkan untuk mengatasi permasalahan utama operasional warung sembako, antara lain:
- Risiko kesalahan perhitungan (*human error*) saat transaksi harian.
- Stok barang yang tidak terpantau sehingga rawan kehabisan barang laris atau penumpukan stok.
- Pencatatan piutang (*kasbon*) pelanggan yang tercecer dan sulit ditelusuri.
- Rekapitulasi omzet serta estimasi laba bersih yang memakan waktu lama saat toko tutup.

---

## Fitur Utama

- **Autentikasi & Hak Akses (Role-Based Access)**
  - Mendukung dua peran pengguna: **Pemilik Toko** dan **Kasir**, dengan perlindungan sesi login dan konfirmasi logout di dalam aplikasi.
- **Beranda Ringkasan (Dashboard)**
  - Menampilkan ringkasan omzet penjualan, estimasi laba bersih, jumlah transaksi, peringatan stok menipis (*Low Stock Alert*), dan ringkasan piutang kasbon aktif.
- **Kasir POS Penjualan**
  - Pencarian produk cepat, filter kategori, keranjang belanja interaktif, input nama pelanggan, pembayaran **Tunai** maupun **Kasbon**, serta cetak/simpan struk termal.
- **Riwayat Transaksi Penjualan**
  - Daftar lengkap transaksi penjualan beserta pencarian, filter metode pembayaran, dan pratinjau ulang struk transaksi.
- **Manajemen Barang, Stok & Kulakan**
  - Tambah, ubah, dan hapus data barang beserta kategori produk, pencatatan barang masuk (kulakan/restok), pembaruan stok otomatis saat transaksi, serta indikator batas stok minimum.
- **Buku Kasbon Digital**
  - Pencatatan piutang pelanggan terintegrasi dengan transaksi kasir, pelacakan riwayat pembayaran/cicilan, dan status piutang (`BELUM_LUNAS` / `LUNAS`).
- **Backup & Pemulihan Database (Khusus Pemilik)**
  - Ekspor data toko untuk pencadangan serta fitur pemulihan (*restore*) database secara atomik.
- **Mode Cloud & Offline Fallback**
  - Terintegrasi dengan **Cloud Firestore** untuk sinkronisasi *real-time* (menggunakan autentikasi username & password sintetis terenkripsi SHA-256 pada koleksi `pengguna`), serta otomatis menggunakan `localStorage` jika konfigurasi Firebase tidak diisi.

---

## Teknologi yang Digunakan

| Kategori | Teknologi |
| --- | --- |
| Frontend Framework | React 19, TypeScript, Vite |
| Routing | React Router v7 |
| Styling & UI | Tailwind CSS v4, Lucide React, Motion |
| Backend & Database | Cloud Firestore (opsional, fallback `localStorage`) |
| Pengujian | Vitest, React Testing Library, jsdom |
| Deployment | Vercel (`vercel.json`) |

---

## Struktur Proyek

```text
SIM-POS-Warung-RM/
├── asset/                  # Seluruh aset gambar (logo, diagram) & dokumen proyek (SRS, PDF, security spec)
├── src/
│   ├── components/         # Komponen UI (Dashboard, POS, Stok, Kasbon, Riwayat, Backup, Login, Struk)
│   ├── data/               # Data awal (produk, kategori, pelanggan, transaksi, kasbon, akun default)
│   ├── lib/                # Konfigurasi Firebase & layanan Firestore
│   ├── test/               # Pengujian unit (Vitest & Testing Library)
│   ├── types/              # Definisi tipe TypeScript
│   └── utils/              # Utilitas autentikasi, formatter Rupiah, ekspor backup, dan validator SRS
├── firestore.rules         # Aturan keamanan Cloud Firestore
├── firebase.json           # Konfigurasi Firebase
├── vercel.json             # Konfigurasi routing & security headers Vercel
├── index.html              # Entry HTML
├── package.json            # Daftar dependensi & skrip npm
└── vite.config.ts          # Konfigurasi Vite
```

---

## Cara Menjalankan Proyek

### Prasyarat
- **Node.js** versi 20 atau lebih baru
- **npm** (atau **Bun**)

### 1. Instalasi Dependensi
```bash
npm install
```

### 2. Konfigurasi Lingkungan (Opsional)
Salin file `.env.example` menjadi `.env` jika ingin menghubungkan aplikasi ke proyek Firebase milik Anda:
```bash
cp .env.example .env
```
Isi variabel `VITE_FIREBASE_*` pada file `.env`. Jika dikosongkan, aplikasi tetap dapat berjalan penuh secara lokal menggunakan `localStorage`.

### 3. Menjalankan Server Pengembangan
```bash
npm run dev
```
Aplikasi akan berjalan di `http://localhost:3000`.

### Perintah Lainnya
| Perintah | Keterangan |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Vite |
| `npm run build` | Membangun aplikasi untuk produksi ke folder `dist/` |
| `npm run preview` | Menjalankan pratinjau hasil build produksi |
| `npm run lint` | Memeriksa tipe TypeScript (`tsc --noEmit`) |
| `npm run test` | Menjalankan seluruh unit test dengan Vitest |

---

## Dokumentasi Proyek

Seluruh dokumen spesifikasi dan aset pendukung tersimpan di dalam folder [`asset/`](./asset):
- [`asset/SRS.md`](./asset/SRS.md) — *Software Requirement Specification* (SRS) lengkap
- [`asset/Kapulaga_SRS_RPL_2026_138657fe.pdf`](./asset/Kapulaga_SRS_RPL_2026_138657fe.pdf) — Dokumen SRS versi PDF
- [`asset/security_spec.md`](./asset/security_spec.md) — Spesifikasi keamanan basis data Firestore
- [`asset/logo-warung-rm.png`](./asset/logo-warung-rm.png) — Logo resmi Warung Sembako RM

---

## Tim Pengembang

**Kelompok 6 — Kapulaga Squad** (Mata Kuliah Rekayasa Perangkat Lunak, Program Studi Teknik Informatika)

| No | NIM | Nama Lengkap | Peran |
| :-: | --- | --- | --- |
| 1 | 0110225099 | Muhammad Sultan Ridho | Product Owner |
| 2 | 0110223205 | Anjas Malhaqi | Scrum Master |
| 3 | 0110225043 | Shofie Trihapsari | Media Kreatif |
| 4 | 0110225159 | Rahel Siburian | Media Kreatif |
| 5 | 0110222277 | Pandu Linggar | Developer |
| 6 | 0110225077 | Alfaris Bahtiar | Developer |
| 7 | 0110225057 | Abdul Aziz Alfarizi | Developer |
