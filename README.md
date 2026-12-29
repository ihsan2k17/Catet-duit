# Catet Duit

Aplikasi catat keuangan. Satu repo, dua bagian:

| Bagian | Folder | Jalan di | Cara ngirim perubahan |
|---|---|---|---|
| Tampilan (React + Vite + TypeScript) | `frontend/` | Vercel | Commit + push ke `main` → otomatis deploy |
| API + data (Apps Script + Google Sheet) | `src/` | Web app Apps Script (`/exec`) | `clasp push` + versi deployment baru |

Apps Script **nggak punya tampilan HTML lagi**: semua lewat API (`src/core/api.router.js`). Buka URL `/exec` di browser
cuma nampilin JSON "API aktif" (buat ngecek hidup). Panduan frontend: `frontend/README.md`.

## Struktur

Server-nya dipecah **per fitur** (sama kayak `frontend/src/modules/`), tiap fitur 3 lapisan:
**controller → service → repository**.

```
frontend/                         tampilan React (lihat frontend/README.md)
src/                              yang di-push clasp (rootDir di .clasp.json)
├── appsscript.json               manifest (Drive API buat OCR, setting web app)
├── config/
│   ├── config.js                 CONFIG: id spreadsheet, nama & kolom tiap sheet, menu awal
│   └── settings.config.js        isi default sheet "settings"
├── core/                         dipakai semua modul
│   ├── api.router.js             doPost + RUTE_API (nama aksi → controller)
│   ├── web.controller.js         doGet (cek hidup)
│   ├── sheet.repository.js       buka spreadsheet / sheet, baca tabel, bikin sheet
│   ├── settings.repository.js    baca sheet "settings"
│   ├── drive.repository.js       OCR gambar & baca Excel sementara (Drive API)
│   ├── util.js                   helper kecil (id, teks aman, kunci script, dll.)
│   └── teks.util.js              baca tanggal / angka dari teks & sel Excel
└── modules/
    ├── auth/                     login, register, sesi, hash password
    ├── user/                     kelola user
    ├── menu/                     menu dari sheet "menu" + cek akses, kelola menu
    ├── setup/                    bikin & format semua sheet (setupSpreadsheet)
    ├── transaksi/                transaksi + baca struk (struk.parser.js) + data contoh
    ├── belajar/                  Log Baca + model kategori Naive Bayes (kategori.model.js) + laporan
    ├── dashboard/                rekap harian / bulanan / tahunan
    ├── saham/                    transaksi saham (+ screenshot, upload Excel)
    ├── reksadana/                portfolio & transaksi reksadana (+ screenshot, upload Excel)
    ├── data-master/              data master (kode saham, jenis & produk reksadana, jenis transaksi)
    └── analisa-keuangan/         simulasi DCA, kredit kendaraan, KPR (tanpa login)
```

Isi 1 folder modul, misal `modules/saham/`:

| File | Isinya |
|---|---|
| `saham.controller.js` | Dipanggil router. Cek login & akses (`AuthService.wajibAkses`), terus manggil service |
| `saham.service.js` | Aturan & hitungan: validasi, susun data, alur simpan / upload |
| `saham.repository.js` | Baca & tulis sheet (SpreadsheetApp). Cuma lapisan ini yang nyentuh sheet |
| `saham-screenshot.parser.js` | Fungsi murni buat baca teks OCR (gampang dites) |

## Cara kerja API

Frontend kirim `POST` ke `/exec` (Content-Type `text/plain`, biar nggak kena preflight CORS):

```json
{ "aksi": "ambilDashboard", "args": ["<token>", "bulanan", "2026-12"] }
```

Balikannya `{ "ok": true, "data": ... }` atau `{ "ok": false, "error": "pesan" }`.
Cuma aksi yang ada di `RUTE_API` (`src/core/api.router.js`) yang bisa dipanggil. Token dari `login` dikirim sebagai
argumen pertama, dan tiap controller ngecek aksesnya sendiri (`AuthService.wajibAkses(token, 'keymenu')`).
Alurnya: router → controller → service → repository → sheet.

## Aturan main (server)

1. **Satu lapisan, satu tugas.**
   - Controller: cek login / akses, terus panggil service. Nggak ada hitungan, nggak nyentuh sheet.
   - Service: aturan & hitungan. Boleh baca tabel lewat repository, tapi **nulis ke sheet wajib lewat repository**.
   - Repository: satu-satunya yang manggil `SpreadsheetApp`, `CacheService`, `DriveApp` / `Drive`, `PropertiesService`.
2. **Tiap lapisan = 1 objek** (`const SahamService = { ... }`). Manggil fungsi lain pakai nama objeknya
   (`SahamRepository.tambah(isi)`), jangan pakai `this`.
3. **Semua file berbagi variabel global** dan urutan file Apps Script nggak pasti. Jadi:
   - jangan ada nama `const` / objek / fungsi yang sama di dua file;
   - jangan pakai objek file lain di luar fungsi (pas file dimuat), cuma di dalam fungsi.
4. **Fungsi yang dijalanin dari editor** (dropdown Run) harus `function` biasa di level atas, ada di file controller:
   `setupSpreadsheet`, `hashPasswordBaru`, `laporanBelajar`, `laporanBelajarSaham`, `laporanBelajarReksadana`,
   `isiContohTransaksi`, `hapusContohTransaksi`.
5. Kode server nggak bisa pakai `document` / `window`. Semua tampilan ada di `frontend/`.

## Nambah fitur baru

1. Server: bikin folder `src/modules/<fitur>/` isi `<fitur>.controller.js`, `<fitur>.service.js`,
   `<fitur>.repository.js`. Controller jaga pakai `AuthService.wajibAkses(token, 'keymenu')`.
   Daftarin aksinya di `RUTE_API` (`src/core/api.router.js`). Nama sheet & kolomnya di `src/config/config.js`.
2. `clasp push` → editor Apps Script → Deploy → Manage deployments → **pensil** di deployment yang ada →
   Version: New version → Deploy. (Jangan "New deployment": URL `/exec` ganti.)
3. Frontend: bikin modul baru (lihat "Nambah fitur" di `frontend/README.md`), coba pakai `npm run dev`.
4. Daftarin menunya di sheet **menu** (atau halaman Kelola Menu): `key` sama persis kayak di frontend.
5. Commit + push → Vercel deploy. Urutannya selalu **server dulu**, baru frontend.

## Sheet yang bisa diubah tanpa clasp push

| Sheet | Isinya |
|---|---|
| `settings` | Lama sesi, batas salah password, aturan daftar (`Register:*`), `Transaksi:Bersama`, dll. |
| `menu` | Menu apa aja yang muncul, urutan, dan role yang boleh lihat |
| `users` | Akun login (abis nambah user, run `hashPasswordBaru` dari editor) |

## Login & register

Layar login & daftar muncul sebelum login, jadi nggak diatur sheet menu. Register diatur dari sheet `settings`:

| key | arti |
|---|---|
| `Register:Buka` | TRUE = link "Daftar" muncul & orang boleh daftar. FALSE = ditutup |
| `Register:LangsungAktif` | TRUE = akun baru langsung bisa login. FALSE = nunggu admin centang `isactive` |
| `Register:RoleDefault` | Role akun baru (default `user`) |
| `Auth:MinPassword` | Panjang minimal password |

Halaman lain baru bisa dibuka setelah login, dan **wajib terdaftar di sheet menu**.
Analisa Keuangan (DCA, kredit kendaraan, KPR) juga bisa dibuka tanpa login dari layar login.

## Sheet Transaksi & dashboard

Rekap harian, bulanan, tahunan **nggak punya sheet sendiri**: semuanya dihitung langsung dari sheet `Transaksi`
tiap dashboard dibuka. Jadi cukup satu sumber data, dan angkanya nggak mungkin beda-beda.

| Kolom | Isi |
|---|---|
| Tanggal | Tanggal transaksi |
| Keterangan | Mis. "Nasi padang" |
| Kategori | Dropdown dari sheet Kategori |
| Tipe | Pemasukan / Pengeluaran |
| Jumlah | Angka > 0 (Rupiah) |
| Akun | Mis. Cash, BCA, GoPay |
| Catatan | Bebas |
| Email | Pemilik transaksi (email login). **Wajib**, kalau kosong nggak muncul di dashboard siapa pun |
| ID | Kode unik, buat ubah/hapus |
| Dibuat | Kapan dicatat, buat urutan log harian |

`Transaksi:Bersama` di sheet settings: FALSE = tiap user cuma lihat transaksinya sendiri,
TRUE = semua user lihat semua transaksi (dompet bareng).

Mau nyoba dashboard tanpa ngetik data: run `isiContohTransaksi` dari editor (file modules/transaksi/contoh.controller).
Udahannya, hapus pakai `hapusContohTransaksi` — yang dihapus cuma baris yang Catatan-nya `contoh`.

Transaksi:
- User cuma bisa ngubah/hapus transaksinya sendiri. Role `admin` bisa semua.
- Teks yang diawali `=`, `+`, `-`, `@` disimpan sebagai teks biasa (bukan rumus), biar aman.
- Transaksi yang diketik manual di sheet dapet ID otomatis tiap `setupSpreadsheet` di-run,
  jadi bisa diubah/hapus dari web juga.

## Sheet menu & setupSpreadsheet

`setupSpreadsheet` nambahin menu dari `CONFIG.MENU_AWAL` yang **key-nya belum ada** di sheet menu.
Menu yang udah ada (termasuk yang label/urutannya lu ubah) nggak disentuh.
Mau nyembunyiin menu? Jangan hapus barisnya, cukup hilangin centang `aktif`.

Struktur menu diatur dari kolom `parent` (tanpa clasp push). Desktop: sidebar, sub menu di bawah menu utamanya.
HP: drawer (tombol ☰) + bottom bar berisi sub menu dari grup yang lagi aktif.

| key | label | icon | role | urutan | aktif | parent |
|---|---|---|---|---|---|---|
| keuangan | Keuangan | 💰 | | 1 | ☑ | |
| dashboard | Dashboard | 🏠 | | 1 | ☑ | keuangan |
| transaksi | Transaksi | ✏️ | | 2 | ☑ | keuangan |

- Menu yang punya sub menu = **grup**. Cuma **1 tingkat**: sub menu nggak bisa punya sub menu lagi.
- `urutan` berlaku di antara menu yang se-level.
- Grup nonaktif, atau role-nya nggak boleh → semua sub menu-nya ikut ilang.
- Parent salah ketik → menu itu tampil sebagai menu utama (biar halamannya nggak ilang).
