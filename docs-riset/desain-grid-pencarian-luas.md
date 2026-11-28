# Desain Grid Pencarian Luas — FutureSol Bot

*Disusun oleh subagen spesialis Riset, 21 Nov 2026 ±00:10 WITA, menanggapi perintah Ahmad: konfigurasi 1/2/3 indikator sangat jarang di pencarian sekarang, parameter indikator hampir tidak divariasikan. Perintahnya: coba RSI-only dulu dengan parameter berbeda-beda, lalu kombinasi 2, 3, dst dengan parameter berbeda-beda juga, begitu juga exit-nya — hasilkan variasi konfigurasi sebanyak-banyaknya.*

*Semua angka di dokumen ini bisa diverifikasi dari tabel varian di Bagian 1 — tidak ada angka yang diambil dari luar.*

---

## 0. Masalah pada pencarian sekarang (sebagai pembanding)

Pencarian lama: 511 subset × **3 varian** × 15 exit = **22.995 backtest** per aset–timeframe. Dua cacat strukturalnya:

1. **Varian lama melekat pada subset, bukan pada modul.** Satu subset ukuran 5 hanya dicoba dalam 3 rasa ("std/fast/wide") yang seragam — parameter RSI dan MACD di dalamnya **tidak bisa bergerak sendiri-sendiri**. Kombinasi "RSI lambat + MACD cepat" tidak pernah ada.
2. **Subset kecil tenggelam.** Dari 1.533 kombinasi konfigurasi lama, ukuran 1 hanya 27 (1,8%) dan ukuran ≤3 hanya 387 (25,2%). Padahal justru konfigurasi 1–3 indikator yang paling tahan overfitting dan paling mudah dijelaskan.

Desain baru ini membalik distribusinya: **91,4% dari seluruh konfigurasi yang dihitung adalah ukuran 1–3**, dan setiap modul membawa grid parameternya sendiri yang dikalikan secara Cartesian.

---

## 1. Grid parameter per modul (sumber semua hitungan)

Sembilan modul yang sama dengan mesin sekarang. Untuk tiap modul: parameter, nilai yang dicoba, dan jumlah varian (hasil kali Cartesian di dalam modul itu sendiri).

### 1.1 EMA — 16 varian
Pasangan (fast, slow), fast ∈ {5, 9, 12, 20} × slow ∈ {26, 50, 100, 200}, semua fast < slow:

| fast \ slow | 26 | 50 | 100 | 200 |
|---|---|---|---|---|
| 5 | ✓ | ✓ | ✓ | ✓ |
| 9 | ✓ | ✓ | ✓ | ✓ |
| 12 | ✓ | ✓ | ✓ | ✓ |
| 20 | ✓ | ✓ | ✓ | ✓ |

4 × 4 = **16 varian**.

### 1.2 RSI — 16 varian
Periode ∈ {7, 10, 14, 21} × pasangan ambang (oversold/overbought) ∈ {(20,80), (25,75), (30,70), (35,65)}:

4 × 4 = **16 varian**. Inilah jawaban langsung untuk "RSI-only dengan parameter berbeda-beda": RSI sendirian menyumbang 16 konfigurasi, bukan 3.

### 1.3 MACD — 18 varian
(fast, slow, signal): fast ∈ {5, 8, 12} × slow ∈ {21, 26, 35} × signal ∈ {5, 9}:

3 × 3 × 2 = **18 varian**. Termasuk klasik (12,26,9) dan agresif (5,35,5) dari hasil lama.

### 1.4 Bollinger — 18 varian
Periode ∈ {10, 20, 30} × deviasi ∈ {1,5; 2,0; 2,5} × mode ∈ {reversi (mean-reversion), breakout}:

3 × 3 × 2 = **18 varian**. Mode dipisah karena Bollinger reversi dan Bollinger breakout adalah dua strategi yang berlawanan arah; mencampurnya dalam satu varian mengaburkan hasil.

### 1.5 Stochastic — 16 varian
%K ∈ {5, 9, 14, 21} × %D ∈ {3, 5} × ambang ∈ {(20,80), (25,75)}:

4 × 2 × 2 = **16 varian**.

### 1.6 ADX — 9 varian
Periode ∈ {10, 14, 20} × ambang kekuatan tren ∈ {20, 25, 30}:

3 × 3 = **9 varian**.

### 1.7 ATR — 9 varian
Periode ∈ {10, 14, 20} × kelipatan ∈ {1,5; 2; 3} (untuk stop/channel berbasis volatilitas):

3 × 3 = **9 varian**. Catatan jujur: ATR sendirian adalah pengukur volatilitas, bukan pembangkit sinyal arah — konfigurasi ATR-only diperkirakan lemah, tapi tetap dihitung karena perintahnya enumerasi penuh; nilai ATR yang sebenarnya muncul di kombinasi dan di exit berbasis ATR (Bagian 3F).

### 1.8 Volume — 9 varian
Periode SMA ∈ {10, 20, 30} × ambang lonjakan ∈ {1,5×; 2×; 3×}:

3 × 3 = **9 varian**. Sama seperti ATR: lemah sendirian, berguna sebagai syarat pendamping.

### 1.9 Supertrend — 9 varian
Periode ∈ {7, 10, 14} × kelipatan ∈ {2, 3, 4}:

3 × 3 = **9 varian**.

### Ringkasan Bagian 1

| Modul | Varian (v) | v² | v³ |
|---|---:|---:|---:|
| EMA | 16 | 256 | 4.096 |
| RSI | 16 | 256 | 4.096 |
| MACD | 18 | 324 | 5.832 |
| Bollinger | 18 | 324 | 5.832 |
| Stochastic | 16 | 256 | 4.096 |
| ADX | 9 | 81 | 729 |
| ATR | 9 | 81 | 729 |
| Volume | 9 | 81 | 729 |
| Supertrend | 9 | 81 | 729 |
| **Jumlah (Σ)** | **120** | **1.740** | **26.868** |

---

## 2. Skema enumerasi subset

### 2.1 Ukuran 1–3: enumerasi PENUH, hasil kali Cartesian antar-modul

Setiap modul dalam subset membawa **seluruh grid parameternya sendiri**, dan semua kombinasinya dicoba. Tidak ada heuristik, tidak ada pemangkasan.

**Ukuran 1** — jumlah = Σv = **120 konfigurasi**.
(RSI-only 16, EMA-only 16, MACD-only 18, dst. — masing-masing berdiri sebagai tabel hasil tersendiri.)

**Ukuran 2** — jumlah = ( (Σv)² − Σv² ) / 2 = (14.400 − 1.740) / 2 = **6.330 konfigurasi**.
Rincian per kelompok nilai varian (modul bervarian 16 ada 3, bervarian 18 ada 2, bervarian 9 ada 4):

| Pasangan kelompok | Jumlah pasangan modul | Hasil kali | Subtotal |
|---|---:|---:|---:|
| 16 × 16 | 3 | 256 | 768 |
| 18 × 18 | 1 | 324 | 324 |
| 9 × 9 | 6 | 81 | 486 |
| 16 × 18 | 6 | 288 | 1.728 |
| 16 × 9 | 12 | 144 | 1.728 |
| 18 × 9 | 8 | 162 | 1.296 |
| **Total ukuran 2** | **36 subset** | | **6.330** |

**Ukuran 3** — jumlah = ( (Σv)³ − 3·(Σv)·(Σv²) + 2·Σv³ ) / 6 = (1.728.000 − 626.400 + 53.736) / 6 = **192.556 konfigurasi**.
Rincian per kelompok (agar bisa dicek silang):

| Triple kelompok | Jumlah triple modul | Hasil kali | Subtotal |
|---|---:|---:|---:|
| 16·16·16 | 1 | 4.096 | 4.096 |
| 9·9·9 | 4 | 729 | 2.916 |
| 16·16·18 | 6 | 4.608 | 27.648 |
| 16·16·9 | 12 | 2.304 | 27.648 |
| 18·18·16 | 3 | 5.184 | 15.552 |
| 18·18·9 | 4 | 2.916 | 11.664 |
| 9·9·16 | 18 | 1.296 | 23.328 |
| 9·9·18 | 12 | 1.458 | 17.496 |
| 16·18·9 | 24 | 2.592 | 62.208 |
| **Total ukuran 3** | **84 subset** | | **192.556** |

**Total ukuran 1–3 penuh: 120 + 6.330 + 192.556 = 199.006 konfigurasi.**

### 2.2 Ukuran 4–9: jauh lebih luas dari sekarang, tapi dibatasi secara eksplisit

Grid penuh untuk ukuran 4–9 tidak mungkin (lihat Bagian 4.2). Skema yang diusulkan: untuk subset ukuran ≥4, tiap modul dibatasi pada **2 varian inti** — satu konservatif, satu agresif — yang dipilih dari grid Bagian 1:

| Modul | Varian inti A (konservatif) | Varian inti B (agresif) |
|---|---|---|
| EMA | (12, 50) | (20, 200) |
| RSI | (14, 30/70) | (7, 25/75) |
| MACD | (12, 26, 9) | (5, 35, 5) |
| Bollinger | (20, 2,0, reversi) | (20, 2,5, breakout) |
| Stochastic | (14, 3, 20/80) | (9, 3, 25/75) |
| ADX | (14, 25) | (20, 20) |
| ATR | (14, 2×) | (10, 3×) |
| Volume | (20, 2×) | (10, 1,5×) |
| Supertrend | (10, 3) | (7, 2) |

Subset ukuran k menyumbang C(9,k) × 2^k konfigurasi:

| Ukuran | Jumlah subset C(9,k) | 2^k | Konfigurasi |
|---:|---:|---:|---:|
| 4 | 126 | 16 | 2.016 |
| 5 | 126 | 32 | 4.032 |
| 6 | 84 | 64 | 5.376 |
| 7 | 36 | 128 | 4.608 |
| 8 | 9 | 256 | 2.304 |
| 9 | 1 | 512 | 512 |
| **Total ukuran 4–9** | **382 subset** | | **18.848** |

Perbandingan kejujuran: pencarian lama memberi tiap subset besar hanya 3 kombinasi seragam; skema ini memberi subset ukuran 5 sebanyak 32 kombinasi dengan parameter tiap modul bergerak sendiri, dan subset ukuran 9 sebanyak 512. Total ukuran 4–9 naik dari ±1.146 kombinasi lama (382 subset × 3) menjadi **18.848** — ±16 kali lebih luas, dengan batas yang jelas.

**Fase B (opsional, penyempurnaan lokal):** 10 subset ukuran 4–6 dengan hasil terbaik dari skema di atas dijalankan ulang dengan **3 varian per modul** (2 inti + varian "std" lama). Batas atasnya: 10 × 3⁶ × 31 exit = 225.990 backtest. Fase B hanya untuk ukuran ≤6 agar batasnya tetap terkendali.

### 2.3 Total konfigurasi indikator (sebelum exit)

199.006 (ukuran 1–3 penuh) + 18.848 (ukuran 4–9 terbatas) = **217.854 konfigurasi** per aset–timeframe.

---

## 3. Grid exit yang diperluas — 31 aturan

Exit lama 15 aturan. Grid baru 31, dikelompokkan per keluarga:

| Keluarga | Isi | Jumlah |
|---|---|---:|
| A. TP/SL persen tetap | Pasangan (TP, SL): (10,5), (15,5), (15,10), (20,10), (20,15), (25,10), (25,15), (30,15), (30,20), (50,20) — dalam % | 10 |
| B. Flip sinyal | Keluar saat sinyal berbalik arah | 1 |
| C. Exit pembalikan indikator | RSI memotong balik ambangnya; MACD memotong berlawanan; Supertrend berbalik; harga memotong EMA lambat; harga memotong garis tengah Bollinger | 5 |
| D. Trailing stop | Aktivasi ∈ {+15%, +25%, +40%} × jarak ∈ {10%, 15%, 20%} (bila mesin mendukung trailing pada mode ini) | 9 |
| E. Batas waktu | Tahan maksimum ∈ {7, 14, 30} hari (disesuaikan proporsional untuk timeframe intraday) | 3 |
| F. Stop berbasis ATR | Kelipatan ATR ∈ {1,5×; 2×; 3×} | 3 |
| **Total exit** | | **31** |

Catatan penerapan: keluarga C dan F hanya bermakna bila modul terkait ada di konfigurasi (exit pembalikan RSI untuk konfigurasi tanpa RSI runtuh menjadi setara flip). Di implementasi, kombinasi yang runtuh seperti itu dideduplikasi — jadi total backtest di Bagian 4 adalah **batas atas**; angka efektifnya sedikit lebih kecil.

---

## 4. Total keseluruhan & penilaian kelayakan yang jujur

### 4.1 Total per satu aset – satu timeframe

| Blok | Konfigurasi | × 31 exit | Backtest |
|---|---:|---:|---:|
| Ukuran 1 | 120 | ×31 | 3.720 |
| Ukuran 2 | 6.330 | ×31 | 196.230 |
| Ukuran 3 | 192.556 | ×31 | 5.969.236 |
| **Ukuran 1–3 penuh** | **199.006** | | **6.169.186** |
| Ukuran 4–9 terbatas | 18.848 | ×31 | 584.288 |
| **TOTAL USULAN** | **217.854** | | **6.753.474** |

Itu **±294 kali** total pencarian lama (22.995). Untuk 11 aset × timeframe harian saja: ±74,3 juta backtest.

### 4.2 Ledakan kombinatorial: di mana batas dipaksa

Bila ukuran 4–9 juga dipaksa memakai grid penuh Bagian 1, total seluruh ukuran menjadi:

Π(1 + vᵢ) − 1 = 17 × 17 × 19 × 19 × 17 × 10 × 10 × 10 × 10 − 1 = **17.735.929.999 konfigurasi** (±17,7 miliar), × 31 exit ≈ **549,8 miliar backtest** per aset–timeframe.

Itu bukan soal optimasi kode — itu mustahil secara fisik untuk proyek ini. Di sinilah batas dipaksa, dan batas yang saya usulkan adalah yang di Bagian 2.2 (2 varian inti per modul untuk ukuran ≥4, plus Fase B terbatas). **Yang tidak dikorbankan: ukuran 1–3 tetap PENUH dengan grid parameter kaya** — sesuai tuntutan inti Ahmad — karena di situlah nilai informasinya paling besar dan risiko overfitting-nya paling kecil.

### 4.3 Biaya hitung yang realistis

Biaya per backtest tergantung jumlah candle dan kecepatan mesin. Skenario untuk timeframe **harian** (±1.418 candle SOL 2023–2026), total 6.753.474 backtest:

| Asumsi biaya/backtest | Waktu per aset–timeframe harian |
|---:|---:|
| 1 ms (sinyal semua varian dihitung sekali di muka, loop sangat ramping) | ±1,9 jam |
| 5 ms | ±9,4 jam |
| 20 ms | ±37,5 jam |

Syarat agar skenario murah tercapai:
- **Pra-hitung 120 seri varian** per aset–timeframe satu kali; backtest hanya menggabungkan sinyal yang sudah jadi, tidak menghitung ulang indikator.
- **Dua tahap penilaian** (diungkapkan terbuka seperti label heuristik yang lama): Tahap A menilai SEMUA 6,75 juta kombinasi pada jendela dipersingkat (mis. 2023–2024); Tahap B menilai ±5.000 terbaik pada jendela penuh 2023–2026. Semua kombinasi tetap dihitung — tidak ada yang dibuang sebelum dinilai — tapi yang mahal hanya yang lolos.
- **Kalibrasi dulu:** ukur throughput nyata pada sampel 10.000 backtest sebelum menjanjikan jadwal apa pun.

Per timeframe:
- **Harian:** skema penuh di atas layak (dengan dua tahap).
- **1 jam** (±25× candle dari harian): skema yang sama hanya layak dengan dua tahap yang ketat; tanpa itu ±47–940 jam per aset.
- **15 menit** (±100× candle dari harian): skema penuh TIDAK layak. Usulan Tier C khusus 15m: ukuran 1–2 penuh (6.450 konfigurasi × 31 = 199.950 backtest) + ukuran 3 dengan grid inti 3 varian per modul (84 subset × 27 × 31 = 70.308 backtest) + ukuran 4–9 hanya subset yang sudah terbukti di harian/1 jam (transfer lintas timeframe). Total Tier C ≈ 270.258 backtest sebelum transfer.

Penyimpanan hasil: simpan **seluruh hasil ukuran 1** (3.720 baris — kecil, dan membuat tabel "RSI-only vs EMA-only vs …" selalu bisa diaudit), plus top 2.000 per aset–timeframe untuk ukuran lainnya (naik dari top 500 sekarang).

### 4.4 Peringatan overfitting (wajib dibaca bersama angka besar ini)

6,75 juta kombinasi berarti ribuan "pemenang" akan muncul **karena kebetulan semata**. Grid yang lebih luas menaikkan risiko ini, bukan menurunkannya. Karena itu grid ini hanya aman bila dipasangkan dengan gerbang yang sudah ada dan terbukti di FutureSol: konsistensi positif lintas tahun, uji lintas aset (pemenang TRX lama hanya lolos di 1 dari 11 aset — pelajaran itu jangan dibuang), dan penilaian forward lewat Dry Run. Angka APR pemenang dari grid sebesar ini harus selalu dibaca sebagai batas atas yang optimistis, bukan janji.

---

## 5. Urutan pengerjaan yang direkomendasikan

1. **Kalibrasi mesin** — benchmark 10.000 backtest di SOL harian; tetapkan biaya nyata per backtest sebelum melangkah.
2. **SOL harian, skema penuh** — aset utama, data terpanjang dan terbersih, dan pembanding terkaya terhadap hasil lama (termasuk membuktikan tabel ukuran 1: RSI-only 16 varian × 31 exit tampil sebagai hasil tersendiri).
3. **BTC & ETH harian** — likuiditas tertinggi berikutnya; sekaligus uji lintas aset awal untuk pemenang SOL.
4. **Delapan aset harian sisanya** — DOGE, XRP, PEPE, SUI, XAUUSD (proksi PAXG), NEAR, TRX, HYPE (jendela HYPE lebih pendek — catat sebagai caveat, jangan disamakan).
5. **Timeframe 1 jam** untuk SOL, BTC, ETH (dua tahap ketat).
6. **15 menit Tier C** untuk SOL dulu; aset lain hanya bila hasil SOL 15m menunjukkan sesuatu yang layak dikejar — mengingat hasil 15m sejauh ini selalu negatif setelah fee, jangan bakar hitungan di sana lebih dulu.

---

## Ringkasan angka kunci

| Angka | Nilai |
|---|---:|
| Varian parameter per modul | EMA 16 · RSI 16 · MACD 18 · Bollinger 18 · Stochastic 16 · ADX 9 · ATR 9 · Volume 9 · Supertrend 9 (Σ 120) |
| Konfigurasi ukuran 1 (penuh) | 120 |
| Konfigurasi ukuran 2 (penuh) | 6.330 |
| Konfigurasi ukuran 3 (penuh) | 192.556 |
| Konfigurasi ukuran 4–9 (2 varian inti/modul) | 18.848 |
| Total konfigurasi per aset–timeframe | 217.854 |
| Aturan exit | 31 (dari 15) |
| **Total backtest per aset–timeframe** | **6.753.474** (±294× pencarian lama) |
| Total bila dipaksa penuh semua ukuran | 17.735.929.999 konfigurasi ≈ 549,8 miliar backtest — mustahil; di sinilah batas 2 varian inti untuk ukuran ≥4 dipasang |
