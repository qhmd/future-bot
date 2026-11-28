# Audit Pencarian FutureSol — Kenapa Konfigurasi 1/2/3 Indikator Hampir Tidak Ada

Peran: Analis (subagen spesialis) · Tanggal: 21 Nov 2026 · Sifat: baca-saja, Space tidak diubah
Sumber bukti: aksi `getlatest` Space `futuresol-bot`, snapshot pencarian run id 92
(SOL, timeframe 1d, data Coinbase SOL-USD harian 2023-01-01 s.d. 2026-11-20, 1.420 candle,
dijalankan 20 Nov 2026 09:45 UTC).

## 1. Angka nyata komposisi hasil tersimpan (500 konfigurasi)

Distribusi menurut jumlah indikator (moduleCount):

| Jumlah indikator | Tersimpan | % dari 500 |
|---|---|---|
| 1 | **0** | 0,0% |
| 2 | 7 | 1,4% |
| 3 | 31 | 6,2% |
| 4 | 84 | 16,8% |
| 5 | 243 | 48,6% |
| 6 | 95 | 19,0% |
| 7 | 40 | 8,0% |
| 8–9 | 0 | 0,0% |

Kategori 1–3 indikator digabung hanya 38 dari 500 (7,6%). Klaim Ahmad terkonfirmasi penuh:
konfigurasi indikator tunggal **tidak ada satu pun** yang tersimpan.

Fakta pendukung dari snapshot yang sama:

- **MACD ada di 500 dari 500** konfigurasi tersimpan; Supertrend 495; Stochastic 411;
  RSI 338; ADX 326; ATR 227; Bollinger 210; **EMA hanya 1**; **Volume 0 (tidak pernah muncul)**.
  Top-500 praktis berisi satu keluarga: "MACD + Supertrend + pendamping".
- Varian parameter yang muncul juga menyempit: EMA hanya pernah tampil sebagai `ema:slow`;
  varian lain EMA tidak ada di hasil tersimpan mana pun.
- 7 konfigurasi 2-indikator yang selamat semuanya berpasangan dengan `macd:fast`
  (terbaik: `macd:fast+stochastic:fast|flip`, APR 0,8658). Tidak ada pasangan tanpa MACD.
- Exit sangat timpang: `flip` mengisi 350 dari 500 (70%); exit lain masing-masing ≤20
  (tp20sl10 20, tp20sl10-flat 20, flat 20, tp15sl7 20, tp30sl15 20, tp10sl10 20,
  tp20sl5 16, ind-macd 8, tp10sl5 6). Enam exit dari 15 tidak muncul sama sekali.
- APR terbaik per kategori naik seiring jumlah indikator di hasil tersimpan:
  2 ind. 0,8658 · 3 ind. 1,2860 · 4 ind. 1,7344 (pemenang global) · 5 ind. 1,4137 ·
  6 ind. 1,5055 · 7 ind. 1,2744.
- Metadata pencarian: totalConfigs 3.798, tahap A 817, tahap B 2.701, tahap C 280,
  variantSignals 27 (= 9 modul × 3 varian), exitConfigs 15.
  Ruang penuhnya: (4^9 − 1) = 262.143 kombinasi modul×varian × 15 exit ≈ 3,93 juta konfigurasi.
  Yang benar-benar diuji hanya 3.798 ≈ **0,1%** dari ruang penuh.
- Pembanding penting: di snapshot **mode selektif**, pemenang tersimpannya justru konfigurasi
  1 indikator (`adx:strict|ind-bollinger`, APR 0,5109) dan ada pula 2-indikator
  (`rsi:std+bollinger:std|ind-rsi`). Mesinnya terbukti mampu menilai & menyimpan konfigurasi
  kecil — yang menyingkirkan mereka di pencarian utama adalah tahap seleksi/penyimpanannya.

## 2. Diagnosis — terbukti vs dugaan

### Terbukti dari data snapshot

1. **Penyimpanan top-500 global berdasarkan peringkat return/APR mentah memang menyingkirkan
   konfigurasi sederhana.** Buktinya pola di atas: 0 tunggal, 92,4% berisi ≥4 indikator,
   dan APR terbaik per kategori (di dalam hasil tersimpan) memang lebih tinggi pada kategori
   besar. Pada SOL harian 2023–2026 yang trennya kuat, menambah indikator tren (MACD,
   Supertrend) cenderung menaikkan return mentah backtest — jadi peringkat global satu papan
   secara struktural memenangkan kombinasi besar dan mendorong kategori 1–3 keluar dari 500
   kursi yang tersedia. Ini bukan bug acak; ini konsekuensi desain "satu papan peringkat".
2. **Pencarian memang bertahap/heuristik dan cakupannya sempit secara absolut.**
   3.798 konfigurasi teruji dari ±3,93 juta kemungkinan (0,1%), dengan corong
   817 → 2.701 → 280. Dengan corong seketat itu, mayoritas kombinasi modul×varian×exit
   tidak pernah dievaluasi sama sekali — termasuk hampir semua varian parameter untuk
   indikator tunggal di luar yang kebetulan lolos tahap awal.
3. **Tiga varian parameter per modul terlalu sempit untuk menjawab pertanyaan Ahmad.**
   variantSignals hanya 27 (9 × 3). Untuk indikator tunggal, itu berarti mis. RSI hanya
   pernah diuji dalam 3 rasa parameter — dan karena tak satu pun konfigurasi tunggal
   tersimpan, dari snapshot bahkan tidak bisa diketahui rasa mana yang paling dekat lolos.

### Dugaan (konsisten dengan data, tapi tidak bisa dibuktikan hanya dari snapshot)

4. **Subset kecil kemungkinan dipangkas lebih awal di tahap A/B.** Corong tahap dan hilangnya
   EMA (1 kemunculan) serta Volume (0) mengarah ke sana: modul yang sinyal tunggalnya lemah
   di tahap awal tidak pernah mendapat kesempatan dalam kombinasi, dan sebaliknya konfigurasi
   kecil tidak dibawa ke tahap akhir. Membuktikannya perlu log per-tahap atau kode mesin
   pencari — snapshot tersimpan tidak merekam konfigurasi yang gugur.
5. **Dominasi exit `flip` (70%)** diduga karena tahap akhir menyimpan per-exit dengan kuota
   tak seimbang atau karena flip memang menang return di mayoritas kombinasi besar; snapshot
   tidak membedakan kedua penjelasan itu.

### Yang BUKAN penyebab

- Bukan karena konfigurasi 1–3 indikator "tidak ada yang bagus": mode selektif membuktikan
  `adx:strict` tunggal bisa jadi pemenang di rezim berbeda, dan 3-indikator terbaik tersimpan
  mencapai APR 1,2860 — layak tampil, hanya kalah kursi dari 462 konfigurasi yang lebih besar.

## 3. Kebutuhan desain perbaikan (untuk dikerjakan Pengembang)

### A. Papan peringkat per kategori jumlah indikator (wajib)
- Pisahkan peringkat & penyimpanan menurut kategori: **1, 2, 3, 4, 5+ indikator**.
- Setiap kategori punya papan sendiri; UI menampilkan bagian "Terbaik per jumlah indikator"
  agar pemenang 1/2/3 indikator selalu terlihat berdampingan dengan pemenang global.
- Pemenang global tetap ditampilkan, tapi tidak lagi menelan seluruh ruang simpan.

### B. Kuota penyimpanan per kategori (wajib)
- Dari total kursi simpan (sekarang 500), jamin minimum per kategori, mis.:
  1 ind. ≥ 60 · 2 ind. ≥ 80 · 3 ind. ≥ 100 · 4 ind. ≥ 100 · 5+ ind. ≥ 160 (total 500).
  Kuota adalah lantai, bukan plafon: kursi tak terpakai boleh dipinjam kategori lain,
  tapi kategori kecil tidak boleh di bawah lantainya selama kandidatnya ada.
- Terapkan kuota serupa per exit di dalam tiap kategori agar satu exit (kasus `flip` 70%)
  tidak memonopoli: tidak ada exit > 40% dari isi satu kategori.

### C. Cakupan uji per kategori (wajib)
- **Indikator tunggal dievaluasi tuntas**: 9 modul × semua varian parameter yang tersedia
  × semua exit — tidak boleh dipangkas tahap heuristik. Dengan varian diperluas
  (lihat D), ini tetap murah: ratusan, bukan jutaan, backtest.
- **Pasangan (2) dan tripel (3) dievaluasi sistematis**, bukan hanya yang lolos corong dari
  tahap sinyal tunggal: semua subset ukuran 2 dan 3 × varian × exit yang terpilih oleh
  peringkat per-kategori di tahap awal kategori itu sendiri.
- Kategori 4+ boleh tetap bertahap/heuristik, asal kuota B melindungi kategori kecil.

### D. Varian parameter diperluas (sesuai perintah Ahmad)
- Per modul, sediakan lebih dari 3 varian (target 5–8 rasa parameter per modul, mis. RSI:
  periode 7/14/21 × ambang longgar/standar/ketat), dengan nama varian yang tetap terbaca
  manusia. Perluasan varian berlaku dulu untuk kategori 1–3 agar jumlah uji tetap terkendali.
- Exit ikut divariasikan per kategori: 15 exit yang ada diterapkan merata (lihat kuota exit B).

### E. Metadata & transparansi
- Snapshot menyimpan `configsTested` **per kategori** dan per tahap, supaya audit berikutnya
  bisa membuktikan cakupan, bukan menebak dari hasil akhir.
- UI memberi label jujur bila suatu kategori diisi lewat peminjaman kursi kuota.

## 4. Syarat verifikasi (perbaikan dianggap terbukti bila semua terpenuhi)

1. Setelah pencarian baru dijalankan (aset/timeframe apa pun), distribusi hasil tersimpan
   menunjukkan kategori 1, 2, dan 3 **terisi sampai lantainya masing-masing** (≥60/≥80/≥100
   pada contoh kuota di atas) — nol kategori kecil yang kosong seperti snapshot run id 92.
2. Untuk indikator tunggal: setiap modul (termasuk EMA dan Volume) muncul minimal sekali
   di kategori 1, dan setiap modul tampil dengan ≥3 varian parameter berbeda di kategori 1.
3. Ada konfigurasi 1-indikator untuk **RSI saja** dengan beberapa varian parameter berbeda
   yang bisa dibandingkan berdampingan (kasus uji eksplisit dari perintah Ahmad).
4. Tidak ada satu exit yang melebihi 40% isi kategori mana pun.
5. `configsTested` per kategori tercatat di metadata snapshot dan jumlah uji kategori 1
   sama dengan hitungan tuntasnya (modul × varian × exit) — bukti tidak ada pemangkasan diam-diam.
6. Angka pemenang global lama (run id 92: APR 1,7344, 198 trade) tetap dapat direproduksi
   dari konfigurasi tersimpannya — perbaikan penyimpanan tidak mengubah mesin backtest.

---
*Audit ini hanya membaca snapshot tersimpan dan menulis berkas ini. Tidak ada aksi tulis ke Space.*
