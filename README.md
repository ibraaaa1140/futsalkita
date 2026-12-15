# FutsalKita — Aplikasi Manajemen & Booking Lapangan Futsal

Aplikasi web modern (PWA) dan Android APK untuk operasional lapangan futsal, lengkap dengan portal booking pelanggan, kasir kantin & lapangan, timer lapangan dengan alarm, pembayaran QRIS Dinamis (nominal otomatis terisi), serta dashboard pemantauan Owner.

## Fitur Utama

- **3 Peran Pengguna (Role-Based Access):**
  - **Owner:** Memantau jadwal, status lapangan live, laporan keuangan (Laba/Rugi, PDF, Excel, CSV), log aktivitas, kinerja kasir, member, serta **kontrol penuh menu Kelola** (Profil Venue, Logo, Foto Latar, Foto per Lapangan, QRIS Toko, Akun User, Backup & Restore).
  - **Kasir:** Operasional harian lengkap — Booking & anti-bentrok, Kasir Kantin (POS), Multi-pembayaran (campuran QRIS + Tunai + Transfer tanpa saling menimpa), Timer Lapangan + Alarm, serta pengelolaan **Stok Kantin & Pelanggan**.
  - **Pelanggan:** Cek jadwal kosong langsung dari foto lapangan, registrasi akun mandiri, booking jadwal, dan pembayaran QRIS Dinamis.
- **QRIS Dinamis Otomatis (EMVCo + CRC16-CCITT):** Upload gambar QRIS statis resmi toko sekali di menu **Kelola → QRIS Toko**, lalu aplikasi otomatis menghasilkan QRIS dengan nominal tagihan terkunci untuk setiap transaksi.
- **Validasi Waktu Real-Time:** Jam yang sudah lewat dari waktu saat ini otomatis terkunci dan tidak dapat dibooking.
- **Timer Multi-Lapangan & Alarm:** Countdown independen per lapangan dengan akurasi jam sistem dan alarm berulang saat waktu bermain habis.
- **Kartu Digital & WhatsApp:** Ekspor Struk Digital PNG (dengan logo venue) dan Jadwal Slot Kosong PNG siap bagikan ke WhatsApp.
- **Tema Terang & Gelap:** Mendukung mode Light & Dark di seluruh halaman termasuk halaman utama.

## Akun Admin Awal (Pertama Kali Buka)

Saat aplikasi pertama kali dijalankan, sistem membuat 1 akun Owner awal:
- **Username:** `owner`
- **Password:** `owner123`

> **Penting:** Segera login sebagai Owner lalu buka menu **Kelola** untuk:
> 1. Mengganti password akun `owner` di tab **Akun User** dan membuat akun **Kasir**.
> 2. Mengatur nama lapangan, alamat, WhatsApp, **Logo**, dan **Foto Latar Utama** di tab **Profil & Foto**.
> 3. Mengupload **QRIS resmi toko** di tab **QRIS Toko**.
> 4. Mengatur tarif & **Foto masing-masing lapangan** di tab **Lapangan & Foto**.

## Pengembangan Lokal

```bash
npm install
npm run dev
```

Pengujian unit & build produksi:

```bash
npm test
npm run build
```

Sinkronisasi ke Android (Capacitor):

```bash
npm run cap:sync
```

## Hosting Gratis (GitHub Pages & Vercel)

- **GitHub Pages:** Sudah dilengkapi workflow otomatis di `.github/workflows/deploy.yml`. Setelah push ke branch `main`, aktifkan **Settings → Pages → Source: GitHub Actions**.
- **Vercel:** Sudah dilengkapi `vercel.json`. Impor repositori ini di [Vercel](https://vercel.com) untuk deployment otomatis gratis berbasis HTTPS.

---

© 2026 by IbraDev
