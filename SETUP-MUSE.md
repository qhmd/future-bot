# Panduan Setup FutureSol Bot di Space Muse Baru

Dokumen ini menjelaskan cara menyiapkan repo **FutureSol Bot** (hasil clone dari GitHub) ke **Space Muse baru** agar kode, data awal, dan jadwal otomatisnya berjalan sama seperti Space asal.

> Catatan: FutureSol Bot hanya menjalankan backtest historis dan simulasi paper (*Dry Run* dengan uang virtual). Tidak ada *live trading* atau koneksi order ke exchange.

---

## 1. Kondisi Data & Portabilitas Repo

- **SDK Portabel:** `package.json` menunjuk ke `file:./vendor/space-sdk.tgz` (tersedia langsung di folder `vendor/`), bukan path `/opt/hatch/...`. Jangan ubah baris ini agar repo bisa langsung `bun install` baik di laptop maupun di Muse.
- **File `app.db` (Snapshot 28 Nov 2026):**
  - Ukuran sekitar 33 MB (muat di batas 100 MB GitHub) dan disertakan langsung di root repo.
  - **Perbedaan versi data (jujur):** `app.db` di repo ini adalah snapshot per 28 Nov 2026 (run `Pencarian Luas` id `3` berada di sekitar ~78,4 juta kombinasi). Space Muse asal terus berjalan dan per 29 Nov 2026 01:15 WITA sudah mencapai 81.743.108 kombinasi.
  - Space baru yang memakai `app.db` ini akan **melanjutkan dari kursor snapshot (~78,4 juta)**, bukan mengulang dari nol.

---

## 2. Langkah Import Kode & Pemulihan `app.db` ke Space Muse Baru

1. Clone repo GitHub ini ke lingkungan kerja Anda (atau sambungkan langsung jika Muse mendukung import dari GitHub).
2. Buat Space TypeScript baru di Muse.
3. **Cek/tanyakan di Muse** cara resmi mengunggah atau menyalin seluruh isi repo (termasuk `client/`, `server/`, `vendor/space-sdk.tgz`, `space.json`, `package.json`, `bun.lock`, dan `drizzle/` jika ada) ke Space baru, lalu jalankan build Space lewat mekanisme builder Muse (`artifact.edit` / build Space).
4. **Pemulihan `app.db`:** Pastikan file `app.db` dari root repo ini ditempatkan sebagai `app.db` milik Space baru (timpa `app.db` kosong bawaan jika Space baru membuatnya). **Cek/tanyakan di Muse** lokasi persis dan cara mengganti `app.db` pada runtime Space agar tidak tertimpa oleh database kosong saat inisialisasi.
5. Pastikan `bun install` dan `bun run typecheck` lolos sebelum menjalankan Space.

---

## 3. Pengaturan Jadwal (Cron Jobs) — Wajib Dibuat Manual

Pengaturan cron di Muse **tidak ikut terbawa** lewat Git (`space.json` hanya mencantumkan namanya di `managedCronJobs`). Anda **harus membuat dua jadwal cron berikut secara persis** di Space Muse baru:

### Cron 1 — Refresh Dry Run
- **Nama:** `futuresol-dryrun-refresh-15m`
- **Tipe / Aksi:** `space_action` → `refreshDryRun`
- **Argumen (`args`):** `{}`
- **Interval:** Setiap **15 menit**

### Cron 2 — Lanjutkan Pencarian Luas
- **Nama:** `futuresol-wide-advance-5m`
- **Tipe / Aksi:** `space_action` → `advanceWideSearch`
- **Argumen (`args`):** `{"budgetMs": 60000}`
- **Interval:** Setiap **2 menit**

> **Riwayat angka ini (jangan diubah):**
> Awalnya jadwal ini memakai interval 5 menit dengan budget `45.000` ms. Pada 29 Nov 2026 pukul 01:19 WITA diubah menjadi **2 menit** dengan budget **`60.000` ms** karena percobaan chunk 9 menit (`540.000` ms) **gagal**: infrastruktur aksi Space memutus panggilan setelah 120 detik dan seluruh progres chunk hilang (progres baru disimpan di akhir chunk). Pada kecepatan ukur ~570 kombinasi/detik, chunk 45 detik menghasilkan sekitar `+25.600` kombinasi dan chunk 60 detik menghasilkan sekitar `+34.000` kombinasi. Gunakan persis `{"budgetMs": 60000}` setiap **2 menit**.

*(Cek/tanyakan di Muse cara mendaftarkan cron `space_action` pada dashboard atau asisten Space jika Anda belum pernah membuatnya.)*

---

## 4. Verifikasi Setelah Setup

Setelah Space aktif dan `app.db` terpasang:

1. **Verifikasi `getLatest`:**
   Panggil action `getLatest` (dengan `{}`) dan pastikan mengembalikan data `dryRuns` yang tersimpan di snapshot.
2. **Verifikasi `getWideLatest`:**
   Panggil action `getWideLatest` (dengan `{}`) dan pastikan mengembalikan run **id 3** yang melanjutkan progresnya dari kursor snapshot (bukan mulai dari 0).
3. **Verifikasi UI:**
   Buka Space di browser dan pastikan tab **1. Cari**, **2. Simulasi** (Demo & Dry Run), serta **Top 3** tampil normal tanpa error konsol.
