# Catet Duit

Yang di-push ke Apps Script cuma isi folder `src/` (diatur `rootDir` di `.clasp.json`).

```
src/
├── appsscript.json          manifest (wajib di dalam src/)
├── index.html               kerangka: manggil semua halaman
├── shared/
│   ├── style.html           CSS bareng
│   └── app-js.html          JS browser bareng (App.buka, App.panggil, token)
├── login/
│   ├── login.html
│   └── login-js.html
├── register/
│   ├── register.html
│   └── register-js.html
├── pages/
│   ├── dashboard/
│   │   ├── dashboard.html
│   │   └── dashboard-js.html
│   └── transaksi/
│       ├── transaksi.html
│       └── transaksi-js.html
└── server/                  kode yang jalan di server Google
    ├── Auth.js              login, sesi, hash password
    ├── Contoh.js            isi / hapus transaksi contoh (run dari editor)
    ├── Dashboard.js         rekap harian / bulanan / tahunan dari sheet Transaksi
    ├── Menu.js              menu dari sheet "menu" + cek akses
    ├── Register.js          daftar akun sendiri
    ├── Settings.js          setting dari sheet "settings"
    ├── Setup.js             bikin & format semua sheet
    ├── Transaksi.js         catat / ubah / hapus transaksi
    └── Web.js               doGet + include_
```

## 3 aturan main

1. **File `.js` = kode server.** Jalan di server Google, nggak bisa pakai `document`/`window`.
   JS buat browser harus di file `.html` yang isinya `<script>...</script>` (contoh: `login-js.html`).
2. **Nama file di Apps Script = path dari `src/` tanpa ekstensi.**
   `src/pages/dashboard/dashboard.html` → `include_('pages/dashboard/dashboard')`.
3. **Semua file `.js` di server berbagi variabel global.** Jangan ada `const` dengan nama sama di dua file.

## Nambah halaman baru (contoh: transaksi)

1. Bikin `src/pages/transaksi/transaksi.html`:
   ```html
   <section class="panel" data-halaman="transaksi" hidden>
     <h1>Transaksi</h1>
   </section>
   ```
2. Bikin `src/pages/transaksi/transaksi-js.html`:
   ```html
   <script>
     (() => {
       document.addEventListener('halaman:transaksi', async () => {
         // const data = await App.panggil('ambilTransaksi', App.token());
       });
     })();
   </script>
   ```
3. Di `src/index.html`, tambahin 2 baris (di tempat yang ada komentarnya):
   ```html
   <?!= include_('pages/transaksi/transaksi') ?>
   <?!= include_('pages/transaksi/transaksi-js') ?>
   ```
4. Fungsi server-nya (kalau perlu) taruh di `src/server/`, dan jaga pakai `wajibAkses_`:
   ```js
   function ambilTransaksi(token) {
     const user = wajibAkses_(token, 'transaksi');
     // ...
   }
   ```
5. `clasp push`, deploy versi baru.
6. Daftarin di sheet **menu**: `key = transaksi`, label, icon, role, urutan, centang aktif,
   dan `parent` (kosong = menu utama, atau key grup kalau mau jadi sub menu).
   **Kalau nggak didaftarin di sheet menu, halamannya nggak muncul dan nggak bisa dibuka.**

## Sheet yang bisa diubah tanpa clasp push

| Sheet | Isinya |
|---|---|
| `settings` | Lama sesi, batas salah password, aturan daftar (`Register:*`), `Transaksi:Bersama`, dll. |
| `menu` | Menu apa aja yang muncul, urutan, dan role yang boleh lihat |
| `users` | Akun login (abis nambah user, run `hashPasswordBaru` dari editor) |

## Login & register vs halaman di menu

`login/` dan `register/` itu **layar sebelum login**, jadi nggak diatur sheet menu (belum ada role).
Register diatur dari sheet `settings`:

| key | arti |
|---|---|
| `Register:Buka` | TRUE = link "Daftar" muncul & orang boleh daftar. FALSE = ditutup |
| `Register:LangsungAktif` | TRUE = akun baru langsung bisa login. FALSE = nunggu admin centang `isactive` |
| `Register:RoleDefault` | Role akun baru (default `user`) |
| `Auth:MinPassword` | Panjang minimal password |

Halaman di `pages/` (dashboard, dll.) baru bisa dibuka setelah login, dan **wajib terdaftar di sheet menu**.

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
| ID | Kode unik, buat edit/hapus nanti |
| Dibuat | Kapan dicatat, buat urutan log harian |

`Transaksi:Bersama` di sheet settings: FALSE = tiap user cuma lihat transaksinya sendiri,
TRUE = semua user lihat semua transaksi (dompet bareng).

Mau nyoba dashboard tanpa ngetik data: run `isiContohTransaksi` dari editor (file server/Contoh).
Udahannya, hapus pakai `hapusContohTransaksi` — yang dihapus cuma baris yang Catatan-nya `contoh`.

## Halaman Transaksi

- Form catat pemasukan/pengeluaran. Email, ID, dan Dibuat diisi otomatis.
- Daftar 50 transaksi terakhir, dengan tombol **Ubah** dan **Hapus** (klik Hapus dua kali buat konfirmasi).
- User cuma bisa ngubah/hapus transaksinya sendiri. Role `admin` bisa semua.
- Teks yang diawali `=`, `+`, `-`, `@` disimpan sebagai teks biasa (bukan rumus), biar aman.
- Transaksi yang diketik manual di sheet dapet ID otomatis tiap `setupSpreadsheet` di-run,
  jadi bisa diubah/hapus dari web juga.

## Sheet menu & setupSpreadsheet

`setupSpreadsheet` nambahin menu dari `CONFIG.MENU_AWAL` yang **key-nya belum ada** di sheet menu.
Menu yang udah ada (termasuk yang label/urutannya lu ubah) nggak disentuh.
Mau nyembunyiin menu? Jangan hapus barisnya, cukup hilangin centang `aktif`.

## Sidebar, drawer & bottom bar

| Layar | Menu utama | Sub menu (child) |
|---|---|---|
| Desktop (≥ 768px) | Sidebar di kiri | Nested di bawah menu utamanya (grup bisa di-collapse) |
| HP (< 768px) | Drawer, buka lewat tombol ☰ | Bottom bar, isinya sub menu dari grup yang lagi aktif |

Strukturnya diatur dari kolom `parent` di sheet menu (tanpa clasp push):

| key | label | icon | role | urutan | aktif | parent |
|---|---|---|---|---|---|---|
| keuangan | Keuangan | 💰 | | 1 | ☑ | |
| dashboard | Dashboard | 🏠 | | 1 | ☑ | keuangan |
| transaksi | Transaksi | ✏️ | | 2 | ☑ | keuangan |

- Menu yang punya sub menu = **grup**. Grup nggak butuh folder halaman: diklik di HP → buka sub menu pertama.
- Cuma **1 tingkat**: sub menu nggak bisa punya sub menu lagi.
- `urutan` berlaku di antara menu yang se-level.
- Grup nonaktif, atau role-nya nggak boleh → semua sub menu-nya ikut ilang.
- Parent salah ketik → menu itu tampil sebagai menu utama (biar halamannya nggak ilang).
- Bottom bar cuma muncul kalau grupnya punya **minimal 2** sub menu.
- Mau tanpa grup? Kosongin semua sel `parent`, terus nonaktifin baris grupnya.

Halaman nyesuaiin lebar pakai `@container konten (...)`, bukan `@media`, karena lebar konten
di desktop udah kepotong sidebar. Pakai itu juga buat halaman baru.

Di HP layoutnya "app shell": bar atas + konten + bottom bar setinggi layar, dan yang di-scroll cuma `<main>`.
Bar atas & bottom bar sengaja nggak pakai `position: fixed`, karena web app Apps Script jalan di dalam
2 lapis iframe dan browser HP suka salah naruh elemen fixed di dalam iframe.
Halaman baru jangan pakai `position: fixed` / `sticky` buat nempel ke bawah layar; taruh di flow biasa.
