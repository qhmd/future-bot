# Prompt: Siapkan Repo FutureSol-Bot untuk GitHub — Sama Persis dengan Space Muse

> Tempel prompt ini ke AI coding di laptop (Antigravity / Claude / Codex / model lokal).
> Repo: `D:\Coding\FutureSol-Bot` (Bun + TypeScript). Bot backtest futures — paper/backtest
> saja, TIDAK ada live trading.
>
> TUJUAN: repo ini akan di-upload ke GitHub, lalu teman user clone dan masukkan ke
> Muse (sebagai Space baru). Jadi repo harus SAMA PERSIS dengan Space Muse milik
> user — kode, data, dan pengaturan jadwalnya — supaya Space teman user berperilaku
> sama. Ini BUKAN soal paralelisasi worker dan BUKAN soal menjalankan pencarian
> luas di laptop. Ini soal menyamakan repo dengan Space.

## Fakta dasar (terverifikasi Beeps, 29 Nov 2026 ~01:24 WITA)

- Tiga file yang terakhir di-port dari laptop ke Space (29 Nov ~00:54 WITA) sudah
  byte-identik di kedua sisi — JANGAN ubah isinya:
  - `client/src/App.tsx` — SHA256 `7e9775d538eee4d41551117f36ee4fac0bad9b48e29e13617df1c504ab54c6e5`
  - `client/src/theme.css` — SHA256 `b75f57f6d025076be9e911ea52dd1dead3265a9e16b0eab9aa93dd424acb27e5`
  - `server/src/actions.ts` — SHA256 `58f7cb9152328fc2ca3da50049b316bcf5dc8846314a6fd393ffeee3e6a305d8`
  - Cek ulang hash ketiganya sebelum commit; bila ada yang berbeda, tanyakan dulu
    ke user (Space adalah sumber kebenaran untuk ketiga file ini).
- Versi laptop ini punya: mode `top3` (Top3View + aksi `getTop3`), dukungan emas
  XAUUSD, dan UI tanpa stage "Uji". Itu semua SUDAH ada di Space — jangan
  dihapus atau diubah.
- `package.json` menunjuk `file:./vendor/space-sdk.tgz` dan `vendor/space-sdk.tgz`
  ada di repo — ini yang membuat repo portabel (jalan di laptop MAUPUN di Muse).
  Jangan kembalikan ke path `/opt/hatch/...` (hanya ada di server Muse user).
- `app.db` di repo adalah snapshot 28 Nov 2026 (~33 MB, muat di batas 100 MB
  GitHub). Space Muse sudah maju lebih jauh sejak itu (run pencarian luas id 3:
  snapshot ~78,4 jt kombinasi, Space sudah 81.743.108 per 29 Nov 01:15 WITA).
  Snapshot ini tetap titik lanjut yang valid — run teman user akan melanjutkan
  dari cursor snapshot, bukan dari nol. Tulis perbedaan ini dengan jujur di
  `SETUP-MUSE.md`, jangan berpura-pura snapshot-nya sama baru dengan Space.

## Pengaturan jadwal di Space (harus didokumentasikan persis — cron tidak ikut ke git)

Tulis file baru `SETUP-MUSE.md` di root repo yang berisi langkah SETUP Space dari
repo ini, termasuk dua cron ini PERSIS (nama, aksi, argumen, interval):

1. `futuresol-dryrun-refresh-15m` — space_action `refreshDryRun`, args `{}`, tiap 15 menit.
2. `futuresol-wide-advance-5m` — space_action `advanceWideSearch`, args `{"budgetMs": 60000}`, tiap 2 menit.
   - Riwayat angka ini (tulis di doc): awalnya 5 menit / budget 45.000 ms; 29 Nov
     01:19 WITA diubah ke 2 menit / 60.000 ms karena chunk 9 menit (540.000 ms)
     GAGAL — infrastruktur aksi Space memutus panggilan setelah 120 detik dan
     kerja chunk hilang (progres baru disimpan di akhir chunk). Kecepatan ukur
     ~570 kombinasi/detik; chunk 45 detik = +25.600, chunk 60 detik ≈ +34.000.
   - Jangan sarankan angka lain — teman user harus memakai angka yang sama.

`SETUP-MUSE.md` juga harus berisi: cara import kode ke Space Muse baru, cara
memulihkan `app.db`, cara membuat kedua cron di atas, dan cara verifikasi
(`getLatest` mengembalikan dry run; `getWideLatest` mengembalikan run id 3 yang
melanjutkan dari cursor snapshot).

## Yang harus dilakukan

1. Verifikasi hash ketiga file di atas; laporkan bila ada yang tidak cocok.
2. Buat `.gitignore`: `node_modules/`, `client/dist-local/`, `.bun-cache/`,
   `*.db-shm`, `*.db-wal`, `backup-appdb-*/`, `audits/` (boleh dikeluarkan supaya
   repo ramping — bukan kebutuhan Space). JANGAN abaikan `app.db` (33 MB, muat di
   GitHub) dan JANGAN abaikan `vendor/` atau `space.json`.
3. Tulis `SETUP-MUSE.md` seperti di atas (bahasa Indonesia, langkah konkret,
   tanpa menebak cara import Muse yang tidak kamu ketahui — bila ada langkah yang
   tidak bisa kamu pastikan, tulis sebagai "tanyakan/cek di Muse" dengan jelas).
4. `git init` di `D:\Coding\FutureSol-Bot`, commit pertama berisi semua file repo.
   JANGAN push — remote GitHub belum ada; tanyakan URL remote ke user dulu.
   JANGAN menebak nama repo/organisasi.
5. Jangan ubah mesin hitung, grid, metrik, fee (0,05%), funding (0,02%/hari),
   leverage (1), client, atau skema database. Jangan sentuh logika dry run,
   demo, top3, atau mode lain. Jangan pernah menjalankan live trading.

## Verifikasi (wajib)

1. `bun run typecheck` harus LOLOS (client + server).
2. `git status` bersih setelah commit (kecuali file yang memang di-ignore);
   `git ls-files` menampilkan `app.db`, `vendor/space-sdk.tgz`, `space.json`,
   `SETUP-MUSE.md`, dan ketiga file yang hash-nya diverifikasi.
3. Laporkan ukuran repo dan daftar file terbesar (top 10) supaya user tahu apa
   yang akan naik ke GitHub.
4. Bila ada yang tidak jelas (misalnya cara import repo ke Muse), tanya dulu
   sebelum mengarang langkah — jangan menebak.
