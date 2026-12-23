# Security Specification for SIM-POS Warung Sembako RM Firestore Database

## 1. Data Invariants
1. `Barang`: Must contain a non-empty name (`namaBarang`), valid code (`kodeBarang`), positive prices (`hargaBeli >= 0`, `hargaJual >= 0`), and non-negative stock (`stok >= 0`).
2. `Kategori`: Must have `idKategori` and non-empty `namaKategori`.
3. `Transaksi`: Must have valid `invoiceNo`, positive `totalHarga`, valid `metodePembayaran` ('TUNAI' or 'KASBON'), and consistent details.
4. `Kasbon`: Must have valid `idPelanggan`, `namaPelanggan`, `jumlahKasbon > 0`, `sisaPiutang >= 0`, and status in ['BELUM_LUNAS', 'LUNAS'].
5. `Pelanggan`: Must have `namaPelanggan` and `noHP`.
6. `Pengguna`: Must have `username`, `nama`, `role` in ['pemilik', 'kasir'], and hashed credentials.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Ghost Field Injection**: Adding `isAdmin: true` or `shadowField: "exploit"` to `Barang`.
2. **Negative Stock Exploit**: Setting `stok: -9999` to break inventory calculations.
3. **Negative Price Exploit**: Setting `hargaJual: -50000` to manipulate profit calculations.
4. **ID Poisoning Attack**: Passing oversized document IDs or invalid characters in path parameters.
5. **Denial of Wallet Exploit**: Submitting 10MB string payloads in `namaBarang` or `catatan`.
6. **Kasbon Negative Balance**: Setting `sisaPiutang: -100000`.
7. **Kasbon Overpayment Exploit**: Setting `sisaPiutang` below 0 or larger than `jumlahKasbon`.
8. **Invalid Enum Attack**: Submitting `metodePembayaran: "BITCOIN"` in `Transaksi`.
9. **Role Escalation Attack**: Submitting `role: "super_admin"` in `Pengguna`.
10. **Orphan Transaction Attack**: Submitting transactions with empty item details or zero invoice numbers.
11. **Type Confusion Attack**: Submitting `hargaBeli: "seribu"` as a string instead of number.
12. **Blanket Query Scraping**: Attempting unauthorized query operations without proper schema keys.
