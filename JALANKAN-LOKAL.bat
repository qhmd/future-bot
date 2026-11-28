@echo off
cd /d D:\Coding\FutureSol-Bot
echo Membangun tampilan lokal...
bun local-build.mjs
if errorlevel 1 goto gagal
echo.
echo FutureSol lokal jalan di http://127.0.0.1:4174/
echo Buka alamat itu di browser. Jangan tutup jendela ini selama memakai aplikasi.
echo.
bun local-server.ts
goto selesai
:gagal
echo Build gagal. Periksa pesan error di atas.
pause
exit /b 1
:selesai
pause
