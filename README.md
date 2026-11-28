# FutureSol Bot

Aplikasi web untuk backtest strategi futures (11 aset, 3 timeframe: `15m`, `1h`, `1d`) dan simulasi *paper trading* (**Demo** & **Dry Run** uang virtual). Tidak ada *live trading* atau koneksi order ke exchange.

---

## Fitur Utama

1. **1. Cari**
   - **Pencarian:** pencarian bertahap cepat untuk mencari kombinasi indikator dan aturan keluar terbaik per aset & timeframe. Hasil tersimpan otomatis di `app.db` (`backtest_cache`).
   - **Pencarian Luas:** pencarian grid parameter penuh per kategori jumlah indikator (`1` sampai `5+`), dijalankan bertahap.
2. **2. Simulasi**
   - **Demo:** memutar ulang trade tersimpan di atas modal virtual; titik masuk di grafik bisa diklik untuk langsung menyorot trade-nya di tabel *History trade*.
   - **Dry Run:** simulasi *forward* dengan uang virtual berdasarkan candle terbaru yang sudah tutup.
3. **Top 3**
   - Papan permanen 3 strategi terbaik dari setiap **Pencarian** dan **Pencarian Luas** per aset & timeframe, lengkap dengan filter **Aset / Timeframe / Sumber**, penjelasan **Masuk Long / Masuk Short / Kapan keluar**, **History trade**, dan tombol **Jadikan Dry Run**.

---

## Cara Menjalankan di Laptop (Lokal)

> Syarat: [Bun](https://bun.sh) sudah terpasang. Paket `@hatch/space-sdk` sudah tersedia secara portabel di `vendor/space-sdk.tgz` (`package.json` menunjuk ke `file:./vendor/space-sdk.tgz`).

1. Install dependensi:
   ```bash
   bun install
   ```
2. **Cara cepat di Windows:** jalankan `JALANKAN-LOKAL.bat` (otomatis build tampilan lalu menyalakan server lokal).
   **Atau manual di terminal:**
   ```bash
   bun local-build.mjs
   bun local-server.ts
   ```
3. Buka browser ke:
   ```
   http://127.0.0.1:4174/
   ```
4. Untuk cek tipe TypeScript (klien + server):
   ```bash
   bun run typecheck
   ```

> Catatan: run baru membutuhkan koneksi internet untuk mengunduh data candle dari Binance / Coinbase / KuCoin / Hyperliquid / Yahoo.

---

## Cara Setup di Space Muse Baru

Jika Anda meng-clone repo ini untuk dipasang ke **Space Muse baru**, ikuti panduan lengkap di [SETUP-MUSE.md](./SETUP-MUSE.md) (mencakup pemulihan `app.db`, dua pengaturan cron `futuresol-dryrun-refresh-15m` dan `futuresol-wide-advance-5m`, serta cara verifikasinya).
