# Riset Mode Dry Run FutureSol — Divisi Research (20 Nov 2026)

Permintaan Ahmad 20 Nov 2026 18:00 WITA: mode dry run lengkap; tim Research bekerja lebih keras di sini.

## Sumber
- Freqtrade bot-basics & dokumentasi dry-run (freqtrade.io) — standar de facto bot open-source.
- dev.to "Why Your Backtest Is Lying to You" — checklist menutup celah backtest→live.
- Analisis dryrun OKX (deepwiki) — contoh ANTI-pola: fill instan di harga sinyal + fee nol.
- Praktik Hummingbot paper connector (tanpa API key, data live).

## Prinsip desain yang diadopsi
1. **Satu mesin, dua mode.** Dry run memakai kode sinyal & aturan exit yang SAMA persis dengan backtest (replay engine yang sudah ada), bukan implementasi kedua — implementasi ganda pasti drift dan hasilnya tidak bisa dibandingkan.
2. **Fee selalu dihitung.** Freqtrade memakai fee exchange tier terendah di dry-run/backtest. Anti-pola yang ditolak: fee nol + fill instan di harga sinyal (memoles hasil). Dry run FutureSol memakai asumsi biaya yang sama dengan backtest-nya (fee per sisi + funding untuk posisi futures sesuai aturan engine).
3. **Tanpa lookahead.** Sinyal hanya dihitung dari candle yang SUDAH TUTUP; eksekusi simulasi pada harga buka candle berikutnya (atau harga candle tutup terakhir yang tersedia saat evaluasi) — tidak pernah harga yang belum diketahui saat keputusan diambil.
4. **Wallet virtual persisten.** Saldo awal dapat diatur (dry_run_wallet di Freqtrade, bawaan contoh 1000). Semua posisi, trade, dan snapshot ekuitas tersimpan di basis data dan selamat dari restart; evaluasi yang terlewat (downtime) ditandai, bukan diisi mundur diam-diam.
5. **Jejak audit penuh.** Setiap siklus evaluasi dicatat (waktu, harga terakhir, sinyal, aksi/tidak aksi + alasan) — termasuk siklus tanpa sinyal. Inilah yang membuat dry run bisa diaudit, bukan sekadar angka akhir.
6. **Pengaman di depan.** Batas diputuskan sebelum jalan: ukuran posisi (money management Demo dipakai ulang), maks posisi bersamaan (mode selektif: maks 3 entri/hari + gerbang rezim), tombol Stop/Kill per run, dan pemisahan keras dari live: TIDAK ada kredensial exchange, TIDAK ada endpoint order — mode ini secara teknis tidak bisa mengirim order sungguhan.
7. **Durasi bermakna.** Rekomendasi komunitas: dry run minimal ±7 hari sebelum menilai apa pun (Freqtrade), sering berminggu-minggu untuk strategi harian. Strategi timeframe harian/selektif akan punya banyak hari datar — itu normal dan harus ditampilkan apa adanya (progres = jumlah evaluasi, bukan jumlah trade).
8. **Kejujuran hasil.** Dry run membuktikan perilaku operasional & konsistensi sinyal, BUKAN kualitas fill live dan BUKAN jaminan profit. Selisih vs backtest pada aset+periode yang sama ditampilkan sebagai bahan penilaian.

## Keputusan Analis untuk FutureSol
- Konfigurasi yang bisa dijalankan: semua konfigurasi tersimpan (Pencarian, Mode Selektif, Grid, Basis) — bawaan yang disarankan: pemenang Mode Selektif SOL (dirancang untuk ritme live: gerbang rezim harian + maks 3 entri/hari).
- Siklus evaluasi mengikuti timeframe strategi (1d → sekali per candle harian tutup; 1h → tiap jam; 15m → tiap 15 menit) lewat refresh terjadwal di dalam Space; evaluasi pertama jalan segera saat run dibuat (dari candle tutup terakhir) supaya status tidak kosong.
- Modal virtual bawaan $1.000, bisa diganti; money management (ukuran posisi % + compounding) mengikuti pengaturan Demo.
- Tampilan: daftar run (status, sejak, evaluasi terakhir/berikutnya), saldo & kurva ekuitas yang tumbuh dari snapshot nyata, posisi terbuka, log trade, log evaluasi, kontrol Mulai/Berhenti/Reset/Hapus.
