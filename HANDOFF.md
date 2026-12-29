# HANDOFF — pindah tampilan ke React + Vite

Catatan progres pindah frontend Catet Duit dari HtmlService (Apps Script) ke **React + Vite + TypeScript**
(folder `frontend/`, di-hosting di **Vercel**, kode di GitHub). Apps Script tetap jadi backend lewat `src/server/Api.js`.
UI lama (`doGet` di `Web.js`) **tetap jalan** sampai semua halaman pindah.

Terakhir diupdate: 29 Desember 2026 (kode di GitHub, hosting pindah ke Vercel)

## Status tahap

- [x] **Tahap 1 — Fondasi**
  - `src/server/Api.js`: `doPost` + daftar fungsi yang boleh dipanggil (`AKSI_API`) + `configPublik()`
  - `frontend/`: React 19.3 + Vite 8.4 + TypeScript 7.1 (`npm audit`: 0 kerentanan)
  - Login, daftar, cek sesi, logout, menu dari sheet, sidebar desktop, drawer + bottom bar HP, routing `#/key`
  - Hosting: awalnya GitHub Pages (workflow `.github/workflows/frontend.yml`), 29 Des pindah ke **Vercel** → workflow dihapus
- [x] **Tahap 2 — Semua halaman** (struktur modular, lihat `frontend/README.md`)
  - [x] Dashboard (`dashboard`)
  - [x] Transaksi + baca struk (`transaksi`)
  - [x] Analisa Keuangan: Simulasi DCA, Cek Bunga Kredit Kendaraan, Simulasi KPR (+ akses tanpa login dari layar login)
  - [x] Reksadana (`reksadanatransaksi`): portfolio, tambah record, screenshot, upload Excel
  - [x] Saham (`sahamtransaksi`): tambah record, screenshot order, upload Excel
  - [x] Data Master (`datamaster`)
  - [x] Kelola Menu (`manageMenu`), Kelola User (`manageUser`)
  - [x] Setup (`setup`) — tampilan aja, `Setup.js` nggak diubah
- [ ] **Tahap 3 — Rapihin**: PWA (bisa di-install), matiin UI lama (`doGet`, folder `pages/`, `shared/`, `login/`, `register/`), hapus `shared/debug-js.html`

## Langkah berikutnya

1. Lu: **hapus folder `frontend/src/komponen/`** (sisa struktur lama; `App.tsx`, `styles.css`, `halaman/`, `lib/` udah kehapus).
   Isinya masih import `../lib/...` yang udah nggak ada, jadi `npm run build` (dan build di GitHub Actions) gagal.
   `npm run dev` tetap jalan, makanya nggak kelihatan. Gua nggak bisa ngehapus file di laptop lu.
2. Lu: `npm run dev` → coba semua menu pakai data asli, desktop + HP. Nggak perlu `clasp push` / deploy ulang:
   semua fungsi server yang dipanggil udah ada di `AKSI_API`.
3. Gua (abis lu cek): tahap 3 — PWA, matiin UI lama, hapus debug-js.
4. Lu: perbaikan baca struk (di bawah) butuh **`clasp push` + versi deployment baru**, baru kepakai di `/exec`.
   Frontend-nya (`transaksi`) jalan di versi server lama juga (tipe dianggap Pengeluaran kalau server belum ngirim).
5. Lu: benerin data yang ketemu di analisa (transfer gaji yang kesimpen Pengeluaran, VA yang kesimpen 2x,
   kategori yang salah klik) **di sheet transaksi dan di Log Baca** (hapus barisnya / benerin kolom "hasil akhir").
6. Lu: repo udah di GitHub. Hosting pindah ke Vercel: hapus folder `.github` (workflow GitHub Pages), commit + sync,
   terus import repo di Vercel (lihat "GitHub + Vercel" di bawah).
7. Berikutnya (saran): peringatan dobel pas Simpan → halaman Statistik Belajar → tebak kategori pas ngetik manual.

## Analisa Log Baca struk (29 Des 2026)

Dari Log Baca yang lu kirim: 22 baris (21 struk beda), 18 & 28 Des. Data cuma dianalisa di sesi Claude, nggak disimpen ke project.
Sampelnya kecil, jadi angka di bawah cuma gambaran.

- Jumlah: 18/22 bener waktu itu. Pakai `Struk.js` sekarang 20/22. Sisa salah: "TOTAL" kebaca "TO AL" (yang keambil uang dibayar),
  dan ",00" nempel (contoh "5.432.10000"; yang keambil tahun 2026).
- Tanggal: 21/22 (1 struk tanggalnya kepotong OCR).
- Kategori: 13/22. Riwayat 3/3, kata kunci 5/6, model 5/9, 4 struk nggak ketebak.
  Semua tebakan model yang salah: struk transfer BCA, yakin 87–100%.
  Penyebab: kata template layar BCA (TRANSFER, REKENING, PENERIMA, BERITA, DES, dst.) dianggap petunjuk,
  dan catatan yang lu ketik di transfer (huruf kecil) nggak dibedain.
- Model nyala otomatis karena akurasinya seri sama aturan (`>=` di `statusModelKategori_`), padahal sebelum itu model belum pernah mutusin apa-apa.
- `samarkanTeks_`: nama di baris "Nama Penerima" / kasir belum disamarin; tanggal+jam ShopeePay kebaca jadi `[NOMOR]`.
- Data yang perlu lu cek: ada 1 transfer masuk (payroll) yang kesimpen sebagai Pengeluaran, 1 struk VA yang kesimpen 2x
  (no. referensi sama), 1 kategori yang mungkin salah klik. Ngubah transaksi nggak ngubah Log Baca,
  jadi baris Log Baca-nya juga perlu dibenerin / dihapus biar model nggak belajar dari yang salah.

## Perbaikan baca struk layar bank (29 Des 2026)

- `Struk.js`
  - Layar m-banking dikenalin (`layarBankStruk_`): transfer, VA, QRIS, top up, m-Transfer.
  - Keterangan di layar bank diambil dari catatan / berita yang lu ketik (baris huruf kecil), terus baris gaji,
    nama produk yang dikenal (SPAYLATER, TOKOPEDIA), "Top Up X", terakhir jenis transaksi ("Pembayaran QRIS").
    Bukan "BCA" / "SCA" / "PAN" lagi.
  - Tebak tipe: "+ Rp", gaji/payroll, dana/transfer masuk → Pemasukan (kategori Gaji kalau ada di daftar).
  - Jumlah: "TO AL" = TOTAL, ",00" yang nempel (contoh "5.432.10000"), angka di baris tanggal nggak dipakai jadi nominal.
  - Nebak kategori di layar bank cuma pakai catatan + tujuan (`teksKategoriStruk_`), tulisan template dibuang.
- `BelajarTransaksi.js`
  - Kata template bank, nama bulan/hari, logo BCA yang kebaca OCR nggak dihitung.
  - Model nyala otomatis kalau hybrid **lebih** akurat dari aturan dan udah minimal 3x mutusin beda (`MIN_BEDA`).
    Seri nggak cukup lagi.
  - Struk uang masuk nggak dinilai & nggak jadi bahan belajar. Log Baca nyatet tebakan tipe, dan field "tipe" ikut dinilai.
- `BelajarUmum.js` (`samarkanTeks_`)
  - Nama setelah label kasir / penerima / operator disamarin, nama huruf besar di layar bank juga.
  - Tanggal + jam nggak ketutup `[NOMOR]` lagi. Screenshot saham / reksadana nggak kena penyamaran nama layar bank.
  - Belum bisa: nama yang kepisah dari labelnya di struk biasa (3 dari 17 nama di Log Baca lu masih kebaca).
- Frontend `transaksi`: form ikut tipe hasil baca (Pemasukan / Pengeluaran), status nyebut "uang masuk".
- Hasil cek pakai Log Baca lu (dijalanin di sesi Claude doang, data nggak disimpen ke project; model cuma dari log,
  tanpa riwayat transaksi): jumlah 22/22 (dulu 18/22), tipe ketebak buat transfer gaji, tebakan model yang salah
  tapi yakin ≥70%: 1 (dulu 5; sisanya Family Mart isi kopi, padahal Family Mart sebelumnya lu catat Belanja).
  Gantinya, transfer dengan catatan yang belum pernah dipakai sekarang dikosongin (lu pilih sendiri) sampai
  modelnya pernah lihat catatan / keterangan serupa.

## Yang perlu dilakuin (sekali)

**Apps Script**
1. `clasp push` (ketik `y` kalau ditanya). File baru: `src/server/Api.js`.
2. Bikin **versi deployment baru** (Deploy → Manage deployments → pensil → Version: New version → Deploy).
   `doPost` baru kepakai di `/exec` setelah ada versi baru. Akses tetap **Anyone**.
3. Tes cepat dari browser (buka tab mana aja → DevTools → Console):
   ```js
   fetch('URL_/exec_LU', { method: 'POST', headers: { 'Content-Type': 'text/plain' },
     body: JSON.stringify({ aksi: 'configPublik' }) }).then((r) => r.json()).then(console.log)
   ```
   Harusnya keluar `{ ok: true, data: { registerBuka: ..., minPassword: ... } }`.

**Laptop**
1. `cd frontend` → `npm install` → salin `.env.example` jadi `.env.local` → isi `VITE_API_URL` → `npm run dev`.

**GitHub + Vercel**
1. Udah (29 Des): repo `ihsan2k17/Catet-duit` branch `main` (commit pertama `39e6f04`). `.gitignore` bikin
   `node_modules/`, `dist/`, `.env.local`, `.clasprc.json` nggak ikut. `frontend/.env.example` isinya contoh.
2. GitHub Pages nggak dipakai: hapus folder `.github` (biar workflow-nya nggak jalan & gagal tiap push), commit, sync.
   Variable `VITE_API_URL` di GitHub boleh dihapus (nggak kepakai lagi).
3. vercel.com → login pakai GitHub → Add New → Project → Import `Catet-duit`.
4. Root Directory: **`frontend`**. Framework: Vite. Build `npm run build`, output `dist` (bawaan).
   Environment Variables: `VITE_API_URL` = URL `/exec`. → Deploy → situs di `https://<project>.vercel.app`.
5. Seterusnya tiap push ke `main` otomatis deploy. Ganti `VITE_API_URL` → harus Redeploy.
- Repo boleh private (Vercel gratis bisa baca repo private, setahu gua; cek lagi di halaman harga Vercel).
- Kode Apps Script tetap dikirim pakai `clasp push` + versi deployment baru; GitHub/Vercel nggak nyentuh Apps Script.
- Contoh angka di komentar kode & HANDOFF udah diganti angka karangan (bukan dari struk lu).

## File yang berubah / baru

**Pindah hosting ke Vercel**
- `frontend/README.md` (bagian "Online (Vercel)"), `frontend/vite.config.ts` (komentar), `HANDOFF.md`
- Dihapus manual sama lu: `.github/` (workflow GitHub Pages)

**Persiapan GitHub**
- `.gitignore` (baru, folder utama)
- `src/server/Struk.js`, `src/server/BelajarTransaksi.js`: contoh di komentar diganti angka / kode karangan
- `HANDOFF.md`

**Perbaikan baca struk layar bank**
- `src/server/Struk.js`, `src/server/BelajarTransaksi.js`, `src/server/BelajarUmum.js`
- `frontend/src/modules/transaksi/transaksi.types.ts`, `frontend/src/modules/transaksi/pages/TransaksiPage.tsx`
- `HANDOFF.md`

**Tahap 2 — Semua halaman + struktur modular** (frontend aja, server `src/` nggak berubah)
- `frontend/src/` disusun ulang:
  - `main.tsx` (diubah), `app/` (App, Kerangka, routes, app.css)
  - `shared/` (api/client, auth, types, ui, hooks, utils, styles)
  - `modules/` (auth, dashboard, transaksi, analisa-keuangan, reksadana, saham, data-master, kelola-menu, kelola-user, setup)
- Dihapus / diganti (hapus manual di laptop): `src/App.tsx`, `src/styles.css`, `src/halaman/`, `src/komponen/`, `src/lib/`
- `frontend/tsconfig.json` (alias `@/` → `src/`), `frontend/vite.config.ts` (`resolve.tsconfigPaths`), `frontend/README.md` (panduan struktur)

**Tahap 1 — Fondasi**
- `src/server/Api.js` (baru)
- `frontend/` (baru): `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`,
  `.env.example`, `.gitignore`, `README.md`, `public/favicon.svg`, `src/**`
- `frontend/github-pages.yml` (baru; dipindah ke `.github/workflows/frontend.yml`, terus dihapus pas pindah ke Vercel)
- `HANDOFF.md` (baru)

## Commit terakhir

`39e6f04` "first commit" (29 Des 2026): semua kode (Apps Script `src/` + `frontend/` + workflow), 176 file,
udah di-push ke GitHub `ihsan2k17/Catet-duit` branch `main`. Email commit pakai noreply GitHub.
Dicek dari `.git/index`: `node_modules`, `dist`, `.env.local` nggak ikut.

## Catatan teknis

- Request ke Apps Script pakai `Content-Type: text/plain` dan tanpa header tambahan, karena Apps Script nggak bisa
  ngejawab preflight CORS. Token login dikirim sebagai argumen pertama (sama kayak `google.script.run`).
- Fungsi server yang bisa dipanggil cuma yang ada di `AKSI_API` (Api.js). Fungsi baru → tambahin namanya di situ.
- Halaman disimpen di hash URL (`#/dashboard`) biar jalan di hosting statis mana aja (Vercel / GitHub Pages) tanpa aturan
  rewrite, dan tombol Back jalan.
- Di versi React, halaman di-scroll biasa (nggak ada kotak scroll di dalam halaman), jadi masalah HP di versi lama
  (pita putih dari iframe Google, tombol susah dipencet) harusnya hilang. Ini dites di emulasi Chrome, belum di HP lu.
- Tes lokal pakai mock server yang ngejalanin kode Apps Script asli (`Api.js` + semua file `src/server`).
- Struktur & aturan modul: `frontend/README.md`. Intinya: halaman nggak manggil API langsung, selalu lewat `<fitur>.service.ts`;
  modul nggak import modul lain; yang dipakai bareng taruh di `shared/`.
- Data diambil lewat `useMuat` / hook modul yang ngebuang jawaban telat. Sesi habis diurus `panggilSesi()` → app balik ke login.
- Tiap halaman dimuat pas pertama dibuka (`lazy`): JS awal ~75 KB gzip, tiap halaman 2–6 KB.
- Pembuat Excel (template & hasil upload) ada di `shared/utils/excel.ts` (dulu dobel di saham & reksadana).
- Popup pakai `shared/ui/Modal.tsx`: Esc / klik area gelap / × buat nutup, isi di belakangnya nggak bisa diklik,
  di HP muncul sebagai lembar dari bawah.
- Dashboard dibuka ulang dari menu → mulai lagi dari Harian, hari ini (sama kayak versi lama).
