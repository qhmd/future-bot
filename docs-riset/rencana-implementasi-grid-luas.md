# Rencana Implementasi Grid Luas FutureSol — Kelayakan & Rancangan

Peran: Pengembang/QA (subagen spesialis) · Tanggal: 21 Nov 2026 · Sifat: rencana saja, Space TIDAK diubah
Perintah Ahmad 21 Nov 2026 00:10 WITA: indikator tunggal dengan banyak varian parameter, kombinasi
2/3/dst dengan parameter bervariasi, exit bervariasi — variasi sebanyak-banyaknya, enumerasi
sungguhan untuk ukuran kecil.
Dokumen pendamping: `audit-pencarian-saat-ini.md` (Analis, 21 Nov 2026) — diagnosis & syarat
kuota/kategori yang dirujuk rencana ini.

## Fakta dasar (terverifikasi dari snapshot `getlatest`, run id 92)

- Mesin: 9 modul (EMA, RSI, MACD, Bollinger, Stochastic, ADX, ATR, Volume, Supertrend),
  saat ini 3 varian parameter per modul → `variantSignals: 27`. Sinyal tiap varian dihitung
  SEKALI per aset-timeframe lalu dipakai ulang semua konfigurasi (ini kunci biaya di bawah).
- Pencarian sekarang bertahap: totalConfigs 3.798 (tahap A 817 → B 2.701 → C 280) dari ruang
  penuh varian-saat-ini (4^9 − 1) × 15 exit ≈ 3,93 juta → yang diuji hanya ±0,1%.
- Skema konfigurasi tersimpan: `comboKey` = `modul:varian+modul:varian|exitKey`
  (mis. `rsi:std+macd:fast+stochastic:fast+supertrend:std|tp20sl10`), plus `moduleCount`,
  objek `exit` {key, mode: flip/flat/indicator, tpPct, slPct, indicator}, dan metrik
  {apr, finalEquity, maxDrawdown, ret2023–2026, sharpe, trades}.
- Jumlah candle nyata per aset-timeframe (dari metadata run tersimpan):
  **1d = 1.420** · **1h = 34.064** · **15m = 136.226** (rentang 2023–2026; aset seperti HYPE
  lebih pendek — jumlah candle per run harus dibaca dari metadata run itu sendiri, jangan diasumsikan).
- Penyimpanan sekarang: top 500 global satu papan → kategori 1 indikator = 0 baris (lihat audit).
- Dry Run aktif: 2 run berjalan (Run A selektif SOL, Run B pemenang pencarian run id 92),
  refresh terjadwal tiap 15 menit, membaca konfigurasi tersimpan. Payload `getlatest` saat ini
  sudah ±558 KB — ukuran payload adalah kendala nyata, bukan teori.

## 1. Estimasi biaya hitung

### Model & asumsi (eksplisit — angka ini MODEL, bukan pengukuran)

1. Berkat sinyal varian yang dihitung sekali, biaya per konfigurasi ≈ menggabungkan sinyal
   (subset) + simulasi trade sepanjang deret candle: **biaya ≈ k × jumlah candle**, dengan
   k = biaya per candle per konfigurasi di runtime JavaScript/TypeScript Space.
2. k diasumsikan **0,3–1,5 µs/candle** (aritmetika sederhana + loop trade bercabang, tanpa
   hitung ulang indikator). Nilai tengah perencanaan **±0,85 µs/candle**.
3. Throughput perencanaan yang dipakai di semua tabel (dibulatkan, konservatif):
   **1d ≈ 800 konfigurasi/detik** (rentang 500–2.500) ·
   **1h ≈ 35/detik** (rentang 20–100) ·
   **15m ≈ 9/detik** (rentang 5–25).
4. Yang TIDAK diketahui dan tidak akan dikarang: batas waktu eksekusi satu pemanggilan aksi
   di runtime Space, dan throughput terukur mesin ini. Karena itu **Tahap 0 (§3) wajib
   mengukur** — tabel di bawah adalah angka perencanaan untuk memutuskan urutan kerja,
   bukan janji. Bila hasil ukur Tahap 0 di luar rentang di atas, tabel dihitung ulang
   sebelum tahap besar apa pun dimulai.
5. Waktu di tabel = waktu hitung murni. Eksekusi terpotong-potong (§2.4) menambah overhead
   kalender; waktu kalender nyata akan lebih panjang.

### Waktu per skenario (per satu aset-timeframe)

| Kombinasi | 1d (1.420 candle) | 1h (34.064 candle) | 15m (136.226 candle) |
|---|---|---|---|
| 100 ribu | ±2 menit (0,7–3,3 mnt) | ±48 menit (17 mnt–1,4 jam) | ±3,1 jam (1,1–5,6 jam) |
| 500 ribu | ±10 menit (3,3–17 mnt) | ±4,0 jam (1,4–6,9 jam) | ±15,4 jam (5,6–27,8 jam) |
| 1 juta | ±21 menit (6,7–33 mnt) | ±7,9 jam (2,8–13,9 jam) | ±30,9 jam (11,1–55,6 jam) |

### Ukuran grid yang direncanakan (§2) dalam angka ini

- Enumerasi penuh ukuran 1–3 dengan 6 varian/modul dan grid exit §2.2: **±466 ribu konfigurasi
  per aset-timeframe** ≈ baris "500 ribu" di atas → 1d ±10 menit, 1h ±3,7 jam, 15m ±14 jam.
- Seluruh 11 aset pada 1d: ±5,1 juta konfigurasi ≈ **±1,8 jam hitung** — layak.
- Seluruh 11 aset pada 1h: ±44 jam hitung — TIDAK layak sebagai satu gelombang; harus
  diprioritaskan per aset dan dicicil (lihat §3).
- 15m: hanya untuk aset daftar-pendek dan/atau grid exit dipersempit; keputusan eksplisit
  Ahmad diperlukan sebelum run 15m panjang (gerbang §3).

## 2. Rancangan perubahan implementasi (untuk agen pembangun platform)

### 2.1 Ruang enumerasi ukuran 1–3 (enumerasi sungguhan, bukan heuristik)

- Varian parameter diperluas **3 → 6 per modul** (nama terbaca manusia; 3 nama lama dipertahankan
  persis agar konfigurasi tersimpan lama tetap sah, 3 nama baru ditambahkan membentang
  cepat↔lambat dan longgar↔ketat; daftar nilai persis per modul ditetapkan saat build dan
  dicatat di panel Info). Total sinyal varian per aset-timeframe: 54.
- Jumlah (subset × varian) per ukuran, sebelum exit:
  ukuran 1: C(9,1)×6 = **54** · ukuran 2: C(9,2)×6² = **1.296** · ukuran 3: C(9,3)×6³ = **18.144**
  → total **19.494**.
- Generator enumerasi deterministik (urutan leksikografik: ukuran → subset → tupel varian →
  exit) adalah SATU-SATUNYA sumber daftar kerja. `combos_planned` = jumlah yang dihasilkan
  generator; tidak ada rumus kedua yang ditulis tangan di tempat lain (sumber kebenaran tunggal).

### 2.2 Grid exit diperluas (15 → ±30 aturan berlaku)

- Grid inti (berlaku untuk semua subset): 15 exit lama + ±6 TP/SL baru
  (mis. tp15sl10, tp25sl10, tp20sl7, tp30sl10, tp40sl20, tp15sl5 pada mode flip/datar)
  → 21 exit inti. 19.494 × 21 = **409.374** konfigurasi.
- Exit indikator (satu per modul, mis. `ind-bollinger`): berlaku hanya bila modulnya ada di
  subset. Sumbangannya: per modul 6 + 288 + 6.048 = 6.342 → ×9 modul = **57.078**.
- Total terencana **±466 ribu** per aset-timeframe. Angka `planned` eksak datang dari
  generator (§2.1), bukan dari hitungan tangan dokumen ini.

### 2.3 Ukuran 4+ (ekspansi terbatas, dilabeli jujur sebagai heuristik)

Enumerasi penuh ukuran 4 = C(9,4)×6⁴ = 163.296 per exit → ±3,9 juta per aset-timeframe:
tidak dienumerasi. Perlakuan:
- **Ekspansi maju dari pemenang ukuran 3**: ambil 200 tripel (konfigurasi, exit) teratas
  hasil ukuran 3, tambahkan satu modul tersisa (6 modul × 6 varian = 36) → **7.200** konfigurasi ukuran 4.
- Ukuran 5: dari 100 teratas ukuran 4 × 5 modul tersisa × 6 varian → **3.000** konfigurasi.
- Total ekspansi ±10 ribu — murah. Di metadata & panel Info, kategori 4+ WAJIB dilabeli
  "ekspansi dari pemenang ukuran 3 (bukan enumerasi penuh)"; klaim "dienumerasi" hanya
  berlaku untuk ukuran 1–3.

### 2.4 Eksekusi terpotong & dapat dilanjutkan (chunking)

- Satu pemanggilan aksi memproses irisan terbatas: target ≤ ±60–120 detik ATAU ≤ 5.000
  konfigurasi (mana yang tercapai duluan), lalu menyimpan: kursor posisi di urutan generator,
  `combos_executed`, dan tumpukan top per kategori (§2.5). Pemanggilan berikutnya melanjutkan.
- Idempoten: mengulang irisan yang sama menghasilkan penggabungan yang sama
  (kunci dedupe = `comboKey` lengkap termasuk exit).
- Penggerak lanjutan memakai pola yang sudah terbukti di Space ini (refresh terjadwal
  15 menit ala Dry Run) atau rantai pemanggilan dari UI; status run selalu terlihat:
  `planned / executed / status`.
- Cache sinyal varian (54 deret) dibangun sekali per run dan dipakai semua irisan dalam run
  yang sama bila runtime memungkinkan; bila tidak, pembangunan cache per irisan dihitung
  sebagai overhead dan diukur di Tahap 0.

### 2.5 Skema penyimpanan hasil (top per kategori, bukan top global)

- Tabel run baru `search_runs`: {id, coin, timeframe, gridSpec (varian per modul, daftar exit,
  ukuran yang dienumerasi), combos_planned, combos_executed, tested_per_category,
  started_at, updated_at, status}. Baris ini adalah bukti jumlah eksekusi (§3).
- Hasil disimpan per (run, kategori jumlah indikator 1/2/3/4/5+): **top 100 per kategori**,
  dengan pagar komposisi di dalam kategori: **tidak ada satu exit > 40% isi kategori**
  (syarat audit) dan keadilan antar-exit dijaga saat memangkas tumpukan.
- Format baris hasil TIDAK berubah: `comboKey`, `modules`, `moduleCount` (= kategori),
  objek `exit`, metrik yang sama. Field tambahan bersifat aditif saja.
- Baris hasil lama (termasuk run id 92) TIDAK diubah, TIDAK dihapus, TIDAK ditimpa —
  run baru menulis baris baru dengan `run_id` baru. Papan lama tetap dapat dibaca.
- `getlatest`/aksi baca harus tetap terlingkup per aset-timeframe & mode (payload sekarang
  sudah ±558 KB); jangan pernah mengembalikan semua papan semua aset sekaligus.

### 2.6 Kompatibilitas mode yang ada (skema konfigurasi tidak boleh rusak)

- **Dry Run**: membaca konfigurasi tersimpan (payload konfigurasi + objek exit). Karena format
  baris tidak berubah dan baris lama tidak disentuh, kedua run aktif (A: selektif SOL;
  B: pemenang run id 92) tidak terpengaruh. Pencarian baru dilarang menulis ke tabel dry run.
- **Demo**: memilih konfigurasi tersimpan — baris kategori baru otomatis bisa dipilih karena
  formatnya sama; regresi wajib: putaran Demo dari konfigurasi run id 92 menghasilkan angka
  akhir yang sama persis seperti sebelum perubahan.
- **Mode Selektif**: tabel & logika sendiri, tidak disentuh. Pemenang selektif tersimpan
  (`adx:strict|ind-bollinger`) membuktikan format konfigurasi kecil sudah sah di mesin.
- **getTrades (replay)**: bekerja dari payload konfigurasi; konfigurasi kategori 1–3 hasil
  grid baru harus bisa di-replay tanpa perubahan kode replay.

### 2.7 Perubahan tampilan (minimal)

- Di mode Pencarian: pemilih kategori jumlah indikator di atas tabel peringkat —
  chip **Semua · 1 · 2 · 3 · 4 · 5+**, masing-masing dengan jumlah tersimpan; bawaan "Semua"
  (papan gabungan: pemenang global + terbaik tiap kategori).
- Label cakupan jujur di papan: "Diuji: N konfigurasi" dari `combos_executed` run itu,
  dan penanda kategori 4+ sebagai ekspansi (bukan enumerasi).
- Panel Info diperbarui: teks "pencarian bertahap/heuristik" diganti deskripsi per kategori
  yang benar (1–3 enumerasi penuh dengan 6 varian; 4+ ekspansi terbatas) + jumlah uji.
  Label lama akan menjadi SALAH setelah perubahan ini — memperbaruinya adalah bagian dari build.
- Tidak ada perubahan tema, struktur satu-alur, atau mode lain.

## 3. Rencana eksekusi bertahap (aman untuk Dry Run yang sedang aktif)

Prinsip pengaman menyeluruh: pencarian menulis HANYA ke tabel run/hasil baru; Dry Run membaca
tabelnya sendiri + konfigurasi tersimpan lama. Irisan pencarian pendek (≤ ±2 menit) dan
idempoten, sehingga refresh Dry Run 15 menit tidak pernah menunggu lama. **Prioritas selalu
Dry Run**: bila refresh Dry Run melaporkan error selama tahap pencarian berjalan, pencarian
dihentikan dulu, Dry Run yang diperiksa.

- **Tahap 0 — Kalibrasi (wajib, sebelum komitmen apa pun).**
  Jalankan tepat **2.000 konfigurasi enumerasi** pada SOL untuk masing-masing 1d, 1h, 15m,
  dengan pencatatan waktu per irisan. Hasil: throughput TERUKUR menggantikan model §1.
  Gerbang: throughput terukur dalam rentang model (atau tabel §1 dihitung ulang dan
  dilaporkan ke Ahmad bila meleset jauh); `combos_executed` tersimpan = tepat 2.000.
- **Tahap 1 — SOL 1d penuh (ukuran 1–3, ±466 ribu, ±10 menit hitung).**
  Gerbang verifikasi (semua harus lulus):
  1. `combos_executed == combos_planned` dari generator — bukti enumerasi tidak dipangkas diam-diam.
  2. `tested_per_category` tercatat; kategori 1 teruji = hitungan tuntasnya
     (54 × exit yang berlaku) — termasuk kasus uji eksplisit Ahmad: **RSI saja tampil dengan
     ke-6 varian parameternya** dan bisa dibandingkan berdampingan.
  3. Kuota kategori audit terisi (lantai kategori 1/2/3 tidak kosong; setiap modul muncul
     ≥1× di kategori 1; tidak ada exit > 40% isi kategori mana pun).
  4. Mesin tidak berubah: replay konfigurasi pemenang run id 92 mereproduksi APR 1,7344 /
     198 trade persis.
- **Tahap 2 — SOL 1h penuh (±466 ribu, ±3,7 jam hitung, dicicil per irisan), lalu 1d untuk
  10 aset lain (±10 menit hitung per aset).** Gerbang per aset sama dengan Tahap 1
  (executed == planned + kuota kategori). Urutan aset mengikuti nilai: ETH, BTC, lalu sisanya.
- **Tahap 3 — Ekspansi ukuran 4+ (§2.3) untuk SOL 1d & 1h; 1h untuk aset prioritas;
  15m HANYA untuk aset daftar-pendek** dengan keputusan eksplisit Ahmad setelah melihat
  angka Tahap 0–2 (satu run 15m penuh ±14 jam hitung tidak dimulai diam-diam).
  Gerbang: label ekspansi tampil benar; tidak ada klaim enumerasi untuk 4+.

Di semua tahap: tidak ada penghapusan baris lama, tidak ada perubahan config Space,
tidak ada sentuhan pada jadwal refresh Dry Run.

## 4. Risiko utama + mitigasi

1. **Batas runtime & waktu kalender.** Batas waktu satu pemanggilan aksi tidak diketahui;
   run jutaan konfigurasi sebagai satu panggilan pasti gagal. Mitigasi: chunking §2.4 +
   Tahap 0. Sisa risiko: waktu kalender membengkak karena pencicilan — diterima secara
   sadar, status run selalu transparan (planned/executed).
2. **Memori.** Cache 54 deret sinyal × 136.226 candle (15m): ±7 MB sebagai array sinyal
   int8, sampai ±59 MB bila nilai indikator float64 ikut disimpan — aman, tapi cache harus
   berlingkup per run/aset dan dibebaskan antar-aset. Hasil TIDAK pernah ditampung seluruhnya
   di memori: hanya tumpukan top-100 per kategori (±500 baris per run).
3. **Payload & basis data.** 33 papan potensial (11 aset × 3 timeframe) × 500 baris ≈ 16,5 ribu
   baris — basis data sanggup; yang rapuh adalah payload baca. Mitigasi §2.5: baca selalu
   terlingkup per aset-timeframe.
4. **Overfitting — risiko terbesar, dan ia TUMBUH bersama perintah ini.**
   Catatan jujur yang wajib disampaikan apa adanya: makin banyak konfigurasi diuji pada
   jendela data yang sama, makin besar peluang konfigurasi terbaik adalah **pemenang semu**
   — yang menang bukan yang punya keunggulan, melainkan yang paling beruntung di data ini.
   Dengan ±466 ribu uji, nilai maksimum dari deretan angka yang sebagian besar derau naik
   kira-kira sebanding σ×√(2 ln N) ≈ **5,1σ** di atas rata-rata: papan atas grid raksasa
   secara konstruksi dipenuhi keberuntungan, bukan bukti. Grid ini menghasilkan **daftar
   pendek untuk divalidasi**, bukan kebenaran yang ditemukan. Pagar yang layak dipasang:
   - **Holdout yang tidak disentuh pencarian**: sisihkan segmen terakhir (mis. 2026 s.d.
     sekarang, atau 15% candle terakhir) dari pencarian; finalis dinilai ulang HANYA di holdout.
   - **Konsistensi antar-tahun**: finalis wajib positif (atau nyaris) di mayoritas tahun —
     kriteria yang sama yang membuat pemenang TRX dulu bisa dipercaya sebagian.
   - **Jumlah trade minimum** (mis. ≥ 50) sebelum konfigurasi boleh memuncaki kategori —
     kemenangan dari 8 trade tidak sebanding dengan yang dari 200 trade.
   - **Uji dataran parameter (plateau)**: varian tetangga (±1 langkah) dari pemenang harus
     ikut lumayan; puncak tunggal yang terisolasi = tersangka utama pemenang semu.
   - **Sharpe terdeflasi / koreksi pengujian berganda** (Deflated Sharpe Ratio ala
     Bailey–López de Prado; secara praktis: ambang signifikansi diperketat sebanding jumlah
     uji — Bonferroni pada 466 ribu uji berarti α efektif ±10⁻⁷, jadi jangan pernah
     menyebut pemenang "signifikan" dari peringkat backtest saja).
   - **Validasi lintas aset** (aksi yang sudah ada) untuk finalis: keunggulan sungguhan
     jarang hanya hidup di satu aset.
   - **Transparansi jumlah uji**: setiap papan menampilkan "terbaik dari N yang diuji"
     (§2.7) agar angka pemenang selalu terbaca bersama ukuran pencariannya.
   - Catatan tambahan: jendela 2023–2026 yang sama sudah dipakai berulang kali oleh semua
     pencarian sampai hari ini — jendela itu sendiri ikut terkikis (data snooping lintas
     pencarian). Dry Run forward adalah satu-satunya wasit yang tidak bisa diakali grid,
     dan gerbang evaluasinya sudah ada di `kriteria-evaluasi-dryrun.md`.
5. **Mengganggu Dry Run.** Risiko tabrakan sumber daya (refresh 15 menit melambat saat
   irisan pencarian berjalan). Mitigasi: irisan pendek, tabel terpisah, aturan prioritas
   di §3, dan pencarian tidak pernah menulis/menghapus baris yang dirujuk run aktif.

## Kesimpulan kelayakan

**Layak, dengan urutan yang benar.** Enumerasi penuh ukuran 1–3 (±466 ribu konfigurasi per
aset-timeframe) murah di 1d (±10 menit hitung; seluruh 11 aset ±1,8 jam), terjangkau di 1h
untuk aset prioritas (±3,7 jam per aset, dicicil), dan mahal di 15m (±14 jam per aset —
hanya daftar-pendek, atas keputusan eksplisit). Syarat mutlaknya tiga: (1) Tahap 0 mengukur
throughput nyata sebelum angka model dipakai berkomitmen; (2) eksekusi terpotong dengan
`combos_executed == combos_planned` sebagai bukti enumerasi; (3) pagar overfitting §4.4
dipasang sejak Tahap 1 — tanpa itu, grid sebesar ini menghasilkan pemenang yang lebih
meyakinkan tampilannya dan lebih lemah kebenarannya daripada pencarian kecil sekarang.
