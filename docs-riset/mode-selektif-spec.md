# Mode Selektif FutureSol Bot — Spesifikasi Build

Disusun 20 Nov 2026 ±15:00 WITA, dari permintaan Ahmad di chat WhatsApp 14:46–14:57 WITA.
Status: SPESIFIKASI SIAP — build ke Space futuresol-bot belum dieksekusi.
Batasan: BACKTEST SAJA. Live DITAHAN Ahmad ("jangan live dlu", 14:48 WITA) dan paper
forward juga masih ditahan sejak pagi — mode ini diuji di backtest 2023–2026, bukan dijalankan live.

## 1. Aturan yang diminta Ahmad (persis kata-katanya)

- "saya ingin trade yang minimal 1x aja dalam 1 hari... tapi bisa juga enggak pasang
  dalam 1 hari kalau gak ada setingan yang cocok" (14:50 WITA)
- Dikoreksi: "maksimal 3 dalam 1 hari" (14:53 WITA)
- "uaa, masukkan di SolFuture" (14:56 WITA) — bangun ke Space FutureSol Bot.

Jadi: **maksimal 3 posisi per hari, dan hari tanpa posisi itu normal/wajar bila tidak
ada setup yang cocok.** Kualitas di atas kuantitas.

## 2. Temuan penting sebelum build — batas 3/hari hampir tidak mengikat di timeframe harian

- Pemenang harian SOL: 130 trade dalam ±3,8 tahun ≈ 1 trade per ~10–11 hari.
  (APR +75,2%, total +782%, WR 47,7%, max DD −54,7%.)
- Pemenang harian TRX: positif 4/4 tahun, APR +70,1%.
- Artinya: di timeframe harian, batas 3 posisi/hari praktis TIDAK PERNAH mengikat.
  Efek selektif yang sesungguhnya datang dari GERBANG KUALITAS/REZIM — aturan yang
  membuat bot duduk diam di hari yang tidak cocok — bukan dari angka 3 itu.
- Batas 3/hari baru mengikat di timeframe intraday (1 jam / 15 menit). Karena itu
  build harus menguji mode selektif di DUA tempat (lihat §4), supaya Ahmad bisa
  melihat apa yang dilakukan gerbang vs apa yang dilakukan batasnya.

## 3. Definisi gerbang kualitas (ditulis terbuka di halaman, sesuai janji ke Ahmad)

Gerbang = syarat tambahan yang harus lolos SEBELUM sinyal indikator boleh jadi posisi.
Usulan default (satu gerbang dulu, supaya efeknya terukur — bukan tiga gerbang sekaligus):

- **Gerbang rezim tren**: posisi long hanya bila harga penutupan harian di atas
  MA-50 harian (tren naik terkonfirmasi); posisi short hanya bila di bawah MA-50.
  Bila harga menempel MA-50 (tidak jelas arah), tidak ada posisi — hari itu kosong.
- Sinyal indikator pemenang yang sudah ada tetap dipakai apa adanya (jangan ubah
  parameter indikator pemenang saat menguji gerbang — satu variabel sekali ubah).

Alternatif bila MA-50 ternyata tidak membantu (uji sebagai varian kedua, bukan
pengganti diam-diam): ADX(14) ≥ 20 sebagai syarat kekuatan tren. Laporkan keduanya
berdampingan, jangan pilih yang hasilnya paling bagus lalu sembunyikan yang lain.

## 4. Yang harus dibangun/diuji

### A. Mode selektif pada 2 pemenang harian (prioritas utama)
- Terapkan ke konfigurasi pemenang harian SOL dan TRX, persis apa adanya +
  gerbang rezim (§3) + batas 3 posisi/hari.
- Data tetap 2023–2026, fee taker seperti backtest sebelumnya (model fee maker
  adalah pekerjaan terpisah — JANGAN dicampur ke uji ini).

### B. Mode selektif pada timeframe 1 jam (supaya batas 3/hari teruji)
- Terapkan aturan yang sama ke konfigurasi 1 jam terbaik yang sudah ada.
- Di sini batas 3/hari benar-benar mengikat, jadi perbandingan dengan/without
  batasnya bermakna.

### C. Tampilan per konfigurasi (wajib ada di halaman)
- Jumlah trade, **hari berisi vs hari kosong** (jumlah + persentase hari tanpa posisi),
  APR, max drawdown, win rate, dan hasil per tahun 2023–2026.
- Tampilkan berdampingan: konfigurasi asli vs konfigurasi + mode selektif,
  supaya Ahmad melihat apa yang berubah karena gerbangnya.
- Definisi gerbang kualitas tertulis terbuka di halaman (bukan tersembunyi).

## 5. Kriteria selesai (untuk Pemantau — item ke-9 daftar periksa FutureSol)

- Build mode selektif di Space futuresol-bot berstatus selesai DAN hasil backtest
  A + B tampil di halaman dengan metrik §4C lengkap.
- Bila hasil menunjukkan mode selektif tidak memperbaiki apa pun (mis. APR turun
  atau DD tidak membaik), itu tetap "selesai" — laporkan hasilnya apa adanya,
  jangan ulangi pencarian sampai ketemu angka bagus.

## 6. Yang TIDAK boleh dilakukan dalam build ini

- Tidak mengaktifkan live atau paper forward (keduanya ditahan Ahmad).
- Tidak mengubah parameter indikator pemenang bersamaan dengan penambahan gerbang.
- Tidak mengubah config/strategi lain di Space.
- Tidak mengklaim mode ini "terbukti" dari satu backtest — sampel dan keterbatasan
  (overfitting, rezim 2023–2025 yang naik) tetap ditulis di halaman.

## Sumber

- Permintaan & koreksi Ahmad: chat WhatsApp 20 Nov 2026 14:46–14:57 WITA
  ("jangan live dlu"; "maksimal 3 dalam 1 hari"; "masukkan di SolFuture").
- Angka pemenang harian SOL/TRX dan vonis scalping/grid/portofolio: ringkasan Beeps
  di chat yang sama, 14:46 WITA.
- Keputusan tahan live + tahan paper forward: chat yang sama, 14:48 WITA.
- Daftar periksa Pemantau kini 9 item (item 9 = mode ini); sebelum build selesai
  FutureSol tercatat 8/9 = 89%, bukan 100%.
