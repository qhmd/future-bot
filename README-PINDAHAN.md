# FutureSol Bot — Salinan Lokal (D:\Coding\FutureSol-Bot)

Disalin dari Space Muse "futuresol-bot" pada 28 Nov 2026 ±21:40 WITA, atas perintah Ahmad.
Salinan ini BERDAMPINGAN dengan Space di Muse (dobel, tidak menggantikan) — Space Muse
tetap jalan: refresh Dry Run tiap 15 menit dan Wide Search tiap 5 menit tetap di sana.

## Isi
- `client/` + `server/` — kode aplikasi (Bun + TypeScript + React + SQLite/Drizzle)
- `app.db` — database snapshot konsisten (backup SQLite): cache backtest, 3 dry run,
  26.892 baris wide_results, 3 wide_runs (termasuk run 15m id 3 yang ~74%)
- `audits/` — hasil audit QA
- `docs-riset/` — dokumen desain & riset: grid pencarian luas, audit pencarian,
  kriteria evaluasi dry run, riset dry run, spec mode selektif
- `package.json`, `bun.lock`, `bunfig.toml`, `tsconfig.base.json`, `space.json`,
  `AGENTS.md`, `DATA-PLAN.md`

## Cara install (di laptop ini, Bun 1.4.5 sudah terpasang)
```
cd D:\Coding\FutureSol-Bot
bun install
```
Catatan jujur:
- `node_modules` TIDAK ikut disalin — install ulang dengan `bun install`.
- Server memakai `@hatch/space-sdk` (SDK runtime Muse). Belum teruji jalan di luar
  Muse; `bun install` dan build mungkin butuh penyesuaian. Salinan ini aman dipakai
  sebagai arsip kode + data, dan titik awal kalau mau dihidupkan lokal.
- Jadwal otomatis TIDAK ikut pindah: refresh Dry Run (15 mnt) dan Wide Search (5 mnt)
  tetap jalan di Muse. Kalau mau jalan lokal, jadwalnya harus dibuat sendiri.
- Data di `app.db` ini adalah snapshot 28 Nov 2026 — setelah tanggal itu, data Muse
  dan data lokal berpisah (tidak sinkron otomatis).
