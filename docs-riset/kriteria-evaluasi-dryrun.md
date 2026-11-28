# Kriteria Evaluasi Dry Run / Paper Forward Trading — FutureSol

Disusun oleh Spesialis Riset FutureSol, 20 Nov 2026. Semua angka rekomendasi berasal dari sumber terbuka yang dicantumkan; rentang ditampilkan apa adanya bila sumber berbeda pendapat. Bagian terakhir adalah usulan operasional untuk run yang sedang aktif di FutureSol.

---

## 1. Berapa lama dry run dianggap cukup?

**Kesimpulan lintas sumber: tidak ada satu angka resmi; yang dominan adalah JUMLAH TRADE, bukan minggu.** Kalender hanya lantai operasional minimum.

| Sumber | Rekomendasi |
|---|---|
| Dokumentasi Freqtrade (Configuration) | Dry run adalah langkah awal yang dianjurkan sebelum live ("We recommend starting the bot in the Dry-run mode"); tidak memberi durasi angka. Fee dry run/backtest memakai fee default exchange. https://www.freqtrade.io/en/2024.8/configuration/ |
| Panduan setup Freqtrade (XCryptoBot, 2026) | Dry run dengan uang palsu **2+ minggu**, lalu live dengan stake minimum. https://xcryptobot.com/blog/freqtrade-setup-guide-2026 |
| Cryptohopper (dikutip ForecastsPro) | **2–4 minggu DAN 20–30 trade selesai** bila memungkinkan. https://forecastspro.com/blog/how-long-should-you-paper-trade |
| Tessera Trades (praktisi algo) | Patokan = trade, bukan minggu: **paper tahap 1 lolos pada ≥30 trade** dan mencakup semua sesi/hari yang diperdagangkan; strategi 2 trade/minggu butuh ±15 minggu untuk 30 trade, ±25 minggu untuk 50 trade. https://www.tesseratrades.com/learn/how-long-to-paper-trade-a-strategy |
| TradingSim (dikutip ForecastsPro) | **≥100 trade tercatat** untuk satu metode; pada latihan harian itu setara 6–12 minggu. https://forecastspro.com/blog/how-long-should-you-paper-trade |
| Gobi (praktisi) | **≥100 trade selesai, ekspektasi positif, kepatuhan aturan ≥90%, drawdown di dalam batas tertulis, mencakup ≥2 rezim pasar.** "Empat minggu di demo tidak cukup." https://www.hellogobi.com/blog/when-should-you-start-live-trading-after-paper-trading |
| Studi Alpaca atas pelanggannya (dikutip ForecastsPro) | Kebanyakan trader live-nya membutuhkan **30–60 hari** paper trading. https://forecastspro.com/blog/how-long-should-you-paper-trade |
| Hummingbot (praktik paper trade) | Paper connector mensimulasikan order terhadap order book live tanpa API key; hasil paper adalah **uji fungsional konfigurasi, bukan bukti return live** (fill simulasi tidak memodelkan posisi antrean, tier fee, dan latensi). Panduan praktisi Hummingbot memakai **72 jam** hanya untuk validasi fill/stabilitas market-making frekuensi tinggi — tidak relevan sebagai patokan strategi harian. https://www.ithub.directory/trading-market-analytics/hummingbot ; https://decryptebot.com/en/blog/hummingbot-tutorial-2026-install-configure-market-maker/ |

**Terjemahan untuk dua jenis strategi FutureSol:**
- **Strategi timeframe harian:** lantai operasional 2 minggu (Freqtrade) hanya membuktikan bot jalan. Penilaian performa menunggu jumlah trade: ambang awal 20–30 trade (Cryptohopper/Tessera), kuat pada 100 trade (TradingSim/Gobi).
- **Strategi selektif (maks 3 entri/hari + gerbang rezim):** frekuensi trade rendah menurut desain, jadi kalender memanjang otomatis. Patokan yang dipakai = jumlah trade + cakupan rezim, bukan tanggal. Hari tanpa posisi adalah data (gerbang bekerja), bukan kegagalan.

## 2. Metrik lolos vs gagal

Sumber sepakat penilaian harus multi-metrik; win rate sendirian menyesatkan (Bybit; TradingWyckoff). Urutan pemeriksaan yang dianjurkan praktisi: drawdown dulu (survival), lalu expectancy dan profit factor (edge).

| Metrik | Definisi / ambang dari sumber |
|---|---|
| **Profit factor (PF)** | Gross profit ÷ gross loss. >1,0 = di atas impas; strategi algo yang layak umumnya **>1,5**, unggul >2,0 (Backtrex). Fortraders: "PF di atas 1,5 pada 100+ trade adalah edge yang bisa dipakai." https://backtrex.com/en/blog/evaluate-crypto-bot-backtest-metrics ; https://fortraders.com/blog/ultimate-guide-to-trading-performance-metrics |
| **Expectancy** | (Win rate × rata-rata menang) − (loss rate × rata-rata kalah); harus **positif** dan rata-rata profit per trade harus **melebihi biaya eksekusi** (fee + slippage), kalau tidak strategi tidak viable (Bybit; TradingWyckoff). https://www.bybit.com/en/learn/strategies/how-to-evaluate-trading-strategies ; https://tradingwyckoff.com/en/algorithmic-trading/algorithmic-trading-metrics/ |
| **Win rate** | Kontekstual terhadap rasio risk:reward; signifikansinya tergantung jumlah trade — di bawah ±30 trade belum bisa disimpulkan, 100+ baru kokoh (TradingWyckoff, dalil limit pusat). |
| **Max drawdown (DD)** | Penurunan puncak-ke-lembah terbesar. Backtrex: DD backtest >25% tergolong terlalu agresif untuk modal berarti. Untuk forward: DD live dibandingkan terhadap **DD maksimum backtest** (lihat Bagian 3). |
| **Konsistensi sinyal vs backtest** | Tujuan utama paper tahap 1 menurut Tessera: "membuktikan bot berperilaku persis seperti backtest" — trade forward harus **cocok dengan trade backtest/replay pada periode yang sama**, aturan manajemen posisi terpicu dengan benar, dan hasil tidak jatuh di bawah **pita ekspektasi** (expectation band) backtest. Jatuh di bawah tepi bawah pita setelah ≥30 trade = berhenti dan investigasi. https://www.tesseratrades.com/learn/how-long-to-paper-trade-a-strategy |
| **Selisih forward vs backtest** | Bukan membandingkan kurva ekuitas titik-demi-titik, melainkan hasil forward terhadap **rentang ekspektasi** backtest (Tessera). Freqtrade sendiri menyebut dry run "forward testing": indikator potensi yang lebih andal daripada backtest historis, tetapi tetap tidak mereproduksi semua fill produksi (Decentralised News merangkum dokumentasi Freqtrade). https://decentralised.news/crypto-backtest-to-live-gap-2027 |
| **Kepatuhan aturan & cakupan rezim** | Rule adherence ≥90% dan ≥2 rezim pasar terlewati (Gobi). |

**Rumusan lolos/gagal yang dipakai praktisi:**
- **LOLOS (tahap paper):** jumlah trade mencapai ambang, trade cocok dengan replay periode sama, expectancy positif setelah fee, hasil di dalam/di atas pita ekspektasi, DD di dalam batas tertulis.
- **GAGAL:** hasil di bawah tepi bawah pita ekspektasi setelah ≥30 trade, atau DD menembus batas henti (Bagian 3), atau perilaku bot menyimpang dari backtest.

## 3. Tanda bahaya yang harus memicu penghentian

1. **Drawdown menembus kelipatan DD maksimum backtest.** Dua rumusan praktisi:
   - Aturan 1,5× (Breakout Trading Academy): DD live > **1,5 × DD maks backtest** → matikan, tanpa debat. Syarat: keputusan performa apa pun menunggu **minimum 20 trade**. https://breakouttradingacademy.com/how-to-stop-losing-money-trading-failing-strategies/
   - Aturan pelanggaran batas historis (Monks of Market): strategi "mati" bila menembus batas historisnya sendiri — kedalaman DD maks, durasi DD maks, atau losing streak terpanjang — **sebesar 20–30%** → berhenti, post-mortem, putuskan pensiun/sesuaikan/lanjut dengan bukti. https://www.monksofmarket.com/articles/when-to-quit-a-strategy/
   - KJ Trading Systems mencatat kelipatan 150% atau 200% DD historis sama-sama dipakai sebagai titik berhenti. https://kjtradingsystems.com/strategy-breakdown-ahead.html
2. **Kecepatan drawdown:** DD mencapai kedalaman mirip backtest dalam waktu jauh lebih singkat daripada profil historisnya = bendera merah besar, meski ambang kedalaman belum tembus (Breakout Trading Academy).
3. **Sinyal tidak konsisten dengan backtest:** trade forward tidak cocok dengan replay pada candle yang sama, aturan exit/manajemen tidak terpicu sebagaimana mestinya → menurut Tessera itu kegagalan tujuan paper itu sendiri; berhenti dan investigasi sebelum menilai performa apa pun.
4. **Bug eksekusi / lookahead:** Freqtrade mendokumentasikan risiko kode strategi mengakses candle masa depan di backtest yang tidak ada di dry/live, dan keterlambatan pemrosesan sinyal setelah candle buka; dry run yang fill-nya memakai harga yang belum diketahui saat keputusan = sampel terkontaminasi (Decentralised News merangkum dokumentasi Freqtrade lookahead-analysis & recursive-analysis). https://decentralised.news/crypto-backtest-to-live-gap-2027
5. **Downtime evaluasi:** siklus evaluasi yang terlewat membuat sampel tidak lagi mewakili strategi (celah data = keputusan yang tidak pernah diambil). Hummingbot menekankan stabilitas operasional (tanpa crash, tanpa rate-limit, tanpa clock drift) sebagai salah satu hal yang justru divalidasi paper run. https://decryptebot.com/en/blog/hummingbot-tutorial-2026-install-configure-market-maker/
6. **Hasil di bawah pita ekspektasi setelah ≥30 trade** (Tessera) dan **losing streak menembus rekor historis +20–30%** (Monks of Market).

---

## 4. Usulan kriteria untuk FutureSol — run Mode Selektif SOL (AKTIF)

**Run yang dinilai:** pemenang Mode Selektif SOL (ADX ketat + Exit Bollinger), dibuat 20 Nov 2026 ±18:10 WITA, modal virtual $1.000, ukuran posisi 100%, compounding aktif. Sinyal 1 jam + gerbang rezim harian, maks 3 entri/hari.

**Angka acuan dari backtest tersimpan konfigurasi ini (hasil terverifikasi di Space):** total +283,4%, APR +41,3%, win rate 70,2%, max DD −42,0%, 359 trade dalam 1.420 hari (±0,25 trade/hari ≈ 1,8 trade/minggu), hanya 238 dari 1.420 hari yang bertransaksi. Konsekuensi jujurnya: **30 trade forward pada laju historis butuh ±119 hari (±19 Mar 2027); 20 trade ±79 hari (±7 Feb 2027).** Evaluasi tidak boleh dipaksakan lebih cepat dari sampelnya.

### 4.1 Jadwal evaluasi (tiga gerbang)

- **Gerbang Operasional — hari ke-7 (±27 Nov 2026) dan hari ke-14 (±4 Des 2026).** Hanya kesehatan mesin, BUKAN performa: persentase siklus evaluasi yang berjalan terjadwal, nol trade yang tidak bisa dijelaskan, log evaluasi lengkap. Mengacu lantai 2 minggu Freqtrade.
- **Gerbang Sampel Awal — saat 20 trade selesai pertama tercapai** (perkiraan ±Feb 2027; tanggal mengikuti trade, bukan sebaliknya). Ambang minimum sebelum keputusan performa apa pun (Breakout Trading Academy: lantai 20 trade; Cryptohopper: 20–30 trade).
- **Gerbang Evaluasi Penuh — saat 30 trade selesai DAN ≥2 rezim pasar terlewati** (perkiraan ±Mar 2027). Mengacu Tessera (≥30 trade tahap 1) dan Gobi (≥2 rezim). Penilaian "lolos sebagai kandidat" hanya boleh diucapkan di gerbang ini. Target lanjutan 100 trade (TradingSim/Gobi) dicatat sebagai syarat kepercayaan penuh, bukan syarat gerbang ini.

### 4.2 Ambang terukur

**Operasional (setiap gerbang):**
- Ketersediaan evaluasi ≥99% dari jadwal (refresh terjadwal 15 menit di Space); siklus terlewat ≤1% dan semuanya tertandai sebagai terlewat di log. Downtime >24 jam tanpa evaluasi = gerbang gagal operasional.
- Konsistensi sinyal 100%: setiap entri/exit dry run harus cocok dengan replay (getTrades) konfigurasi yang sama pada candle yang sama. Satu saja ketidakcocokan yang tidak bisa dijelaskan = bug, bukan varians.

**Performa (Gerbang Sampel Awal & Penuh):**
- Net PnL setelah fee > 0 dan expectancy per trade > 0 (Bybit/TradingWyckoff).
- Profit factor ≥ 1,0 = tidak gagal; ≥ 1,5 = kuat (Backtrex/Fortraders). PF < 1,0 pada ≥30 trade = gagal performa.
- Win rate di dalam pita ekspektasi backtest: acuan 70,2%; pada n=30 simpangan baku binomial ±8,3 poin, tepi bawah 95% satu sisi ±56%. Win rate forward < 56% pada ≥30 trade = di bawah pita → investigasi/gagal (metode pita ekspektasi Tessera).
- Max DD forward tidak menembus −52,5% (= 1,25 × DD backtest −42,0%; titik tengah rentang pelanggaran 20–30% Monks of Market).

### 4.3 Pemicu berhenti seketika (kapan pun, tanpa menunggu gerbang)

1. DD forward mencapai **−52,5%** (1,25× backtest) → berhenti + post-mortem; mencapai **−63%** (1,5×, aturan Breakout Trading Academy) → run dinyatakan gagal total, tidak dilanjutkan.
2. DD forward mencapai −30% dalam 30 hari pertama (kecepatan drawdown jauh di atas profil backtest yang DD −42%-nya terbentuk lintas 1.420 hari) → berhenti + investigasi.
3. Ketidakcocokan sinyal vs replay, fill pada harga candle yang belum tutup (lookahead), atau fee tidak terpotong pada fill → berhenti seketika berapa pun PnL-nya; sampel dinyatakan terkontaminasi.
4. Evaluasi berhenti >24 jam atau siklus terlewat >5% dalam jendela 7 hari mana pun → jeda & perbaiki; periode celah dikeluarkan dari sampel.
5. Losing streak menembus rekor backtest konfigurasi ini +25% (angka rekor diambil dari panel history trade tersimpan sebelum penilaian pertama) → berhenti + post-mortem.

### 4.4 Keputusan yang mengikuti tiap hasil

- **LOLOS Operasional + LOLOS Performa di Gerbang Penuh:** run DILANJUTKAN menuju 100 trade untuk kepercayaan penuh. Statusnya tetap "kandidat terbukti di paper" — **bukan** izin live. Live tetap ditahan oleh keputusan user sendiri (20 Nov 2026 14:48 WITA); setiap langkah menuju live adalah keputusan baru user, di luar kriteria ini.
- **LOLOS Operasional, GAGAL Performa (PF < 1,0 atau win rate di bawah pita pada ≥30 trade):** run dihentikan, hasil diarsipkan apa adanya, post-mortem membandingkan per trade forward vs backtest; konfigurasi tidak diubah diam-diam — perubahan apa pun = run baru dari nol.
- **GAGAL Operasional / bug / sampel terkontaminasi:** run dihentikan seketika, temuan dilaporkan ke user sebagai cacat sistem (bukan cacat strategi), perbaikan dilakukan, dan bila dijalankan lagi mulai dari trade nol dengan tanggal mulai baru.
- **Sampel belum cukup (yang paling mungkin terjadi berminggu-minggu ke depan):** tidak ada kesimpulan performa yang diucapkan; laporan berkala hanya menyebut jumlah evaluasi, jumlah trade, dan status gerbang berikutnya. Hari tanpa trade dicatat sebagai gerbang rezim bekerja, sesuai desain selektif.

*Catatan kejujuran: ambang gabungan di 4.2–4.3 adalah sintesis dari rentang sumber di atas (1,25× dipilih dari rentang Monks 20–30%; 1,5× BTA sebagai batas gagal total), bukan angka dari satu sumber tunggal. Angka acuan backtest berasal dari hasil tersimpan FutureSol yang sudah terverifikasi sebelumnya di Space.*
