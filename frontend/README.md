# Catet Duit — frontend (React + Vite + TypeScript)

Tampilan baru Catet Duit. Datanya tetap dari Apps Script: semua permintaan lewat `src/server/Api.js` (`doPost`).

## Jalanin di laptop

Butuh Node.js 20.19+ (saran: Node 22 LTS).

```bash
cd frontend
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
# isi VITE_API_URL di .env.local pakai URL /exec web app Apps Script
npm run dev                  # buka alamat yang muncul (biasanya http://localhost:5173)
```

- `npm run cek` — cek TypeScript aja
- `npm run build` — bikin versi jadi di `dist/`

## Struktur (modular monolith)

Satu aplikasi, tapi dipecah per fitur. Tiap fitur punya folder sendiri di `modules/`, isinya selalu pola yang sama.
Yang dipakai bareng banyak fitur ada di `shared/`. Kerangka aplikasinya di `app/`.

```
src/
  main.tsx                    titik mulai: pasang CSS dasar + <App />
  app/                        KERANGKA APLIKASI
    App.tsx                   layar memuat / login / daftar / app, sesi login, halaman dari hash (#/dashboard)
    Kerangka.tsx              sidebar (desktop), drawer + bottom bar (HP)
    routes.ts                 key menu → halaman (gabungan semua modul)
    app.css
  shared/                     DIPAKAI BARENG SEMUA MODUL
    api/client.ts             SATU-SATUNYA pintu ke Apps Script: panggil() / panggilSesi() (token otomatis)
    auth/                     simpan token + useSesi() (user, menu, keluar, …)
    types/                    tipe umum: User, MenuItem, HasilAksi, HasilUpload, …
    ui/                       komponen umum: Modal, TabelPanjang, InputRupiah, TombolYakin,
                              KotakBacaGambar (struk/screenshot), ModalUploadExcel, …
    hooks/                    useMuat (ambil data), useFileMasuk (seret/tempel file), useHash, useLayarHp
    utils/                    format angka, periode/tanggal, file gambar, pembuat Excel (.xlsx)
    styles/                   base.css (warna, tombol, isian) + ui.css (komponen umum)
  modules/                    1 FOLDER = 1 FITUR
    <fitur>/
      <fitur>.service.ts      ← HIT API (cuma file ini yang manggil server)
      <fitur>.types.ts        ← MODEL / TIPE DATA (bentuk data dari server)
      pages/                  ← HALAMAN (.tsx) yang nyambung ke menu
      components/             ← potongan tampilan (.tsx) khusus fitur ini
      hooks/ utils/           ← logika khusus fitur ini (kalau perlu)
      <fitur>.css             ← gaya khusus fitur ini
      index.ts                ← daftar halaman fitur ini: { keyMenu: Halaman }
```

| Modul | Key menu | Server (src/server) |
| --- | --- | --- |
| `auth` | (layar login & daftar) | Auth.js, Register.js, Menu.js |
| `dashboard` | `dashboard` | Dashboard.js |
| `transaksi` | `transaksi` | Transaksi.js, Struk.js |
| `analisa-keuangan` | `simulasidca`, `kreditkendaraan`, `simulasikpr` (juga bisa tanpa login) | AnalisaKeuangan.js |
| `reksadana` | `reksadanatransaksi` | ReksadanaTransaksi.js |
| `saham` | `sahamtransaksi` | SahamTransaksi.js |
| `data-master` | `datamaster` | DataMaster.js |
| `kelola-menu` | `manageMenu` | ManageMenu.js |
| `kelola-user` | `manageUser` | ManageUser.js |
| `setup` | `setup` | SetupWeb.js (+ Setup.js) |

### Aturan

1. Halaman **nggak pernah** manggil `fetch` / `panggil()` langsung. Selalu lewat `xxxService` di `<fitur>.service.ts`.
2. Modul boleh import dari `shared/`, tapi **jangan** import dari modul lain. Butuh di 2 modul → pindahin ke `shared/`.
3. Import pakai alias `@/` = `src/`, mis. `import { Modal } from '@/shared/ui/Modal'`.
4. Sesi habis nggak perlu diurus di halaman: `panggilSesi()` otomatis bikin app balik ke layar login.
5. Halaman dimuat pas pertama dibuka (`lazy` di `index.ts`), jadi HP nggak download semua halaman di awal.

## Nambah fitur / halaman baru

1. Bikin folder `src/modules/<fitur>/` dengan `<fitur>.types.ts`, `<fitur>.service.ts`, `pages/NamaPage.tsx`.
2. Di `src/modules/<fitur>/index.ts`:
   ```ts
   import { lazy } from 'react';
   import type { DaftarHalaman } from '@/app/routes';
   export const halamanFitur: DaftarHalaman = { keymenu: lazy(() => import('./pages/NamaPage')) };
   ```
3. Gabungin di `src/app/routes.ts`: `...halamanFitur`.
4. Bikin menunya di halaman Kelola Menu (key sama persis kayak `keymenu`).
5. Fungsi server baru → tambahin namanya di `AKSI_API` di `src/server/Api.js`, terus `clasp push` + deploy versi baru.

## Online (Vercel)

Vercel ambil kode dari GitHub, build, terus pasang. Tiap push ke `main` otomatis ke-deploy ulang.

| Setting di Vercel | Isi |
|---|---|
| Root Directory | `frontend` (wajib: repo-nya juga berisi kode Apps Script di `src/`) |
| Framework Preset | Vite (biasanya kedeteksi otomatis) |
| Build Command / Output | `npm run build` / `dist` (bawaan) |
| Environment Variable | `VITE_API_URL` = URL web app Apps Script yang `/exec` |

`VITE_API_URL` dibaca pas build, jadi abis ngubah nilainya harus **Redeploy** (Deployments → ⋯ → Redeploy).
Halaman pakai hash (`#/dashboard`), jadi nggak perlu `vercel.json` / aturan rewrite.
