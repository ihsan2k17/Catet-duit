/**
 * menu.service.js — menu navigasi (dari sheet "menu") + halaman Kelola Menu.
 *
 * Menu yang punya sub menu = grup. Grup nggak butuh halaman sendiri: diklik → buka sub menu pertama.
 * Cuma 1 tingkat. Kalau parent-nya nggak ketemu, atau parent-nya sendiri sub menu,
 * menu itu dianggap menu utama (biar halaman nggak ilang gara-gara salah ketik).
 * Grup nonaktif / role-nya nggak boleh → semua sub menu-nya ikut ilang.
 *
 * Ubah sheet menu → langsung kepakai pas user login berikutnya, tanpa clasp push.
 * Halaman baru tetap butuh modulnya di frontend (frontend/src/modules/, daftarin di app/routes.ts).
 *
 * Kelola Menu (khusus admin): perubahan yang bikin admin nggak bisa buka Kelola Menu lagi otomatis ditolak.
 */

const KEY_KELOLA_MENU = 'manageMenu';
const KOLOM_MENU = ['key', 'label', 'icon', 'role', 'urutan', 'aktif', 'parent'];
const POLA_KEY_MENU = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;

const MenuService = {
  /** Menu yang boleh dilihat role ini, datar & urut: [{ key, label, icon, parent: '' | key grup, grup }] */
  menuUntukRole(role) {
    const data = MenuRepository.semuaBaris();
    if (!data) return [];
    return MenuService.susunMenu(data, role);
  },

  /**
   * Susun menu dari isi sheet menu (baris pertama = header) buat satu role.
   * Dipisah dari MenuService.menuUntukRole biar Kelola Menu bisa "nyoba" perubahan dulu sebelum disimpan.
   */
  susunMenu(data, role) {
    if (!data || data.length < 2) return [];
    const h = data[0].map((x) => String(x).trim().toLowerCase());
    const ambil = (baris, nama) => (h.indexOf(nama) >= 0 ? baris[h.indexOf(nama)] : '');

    // Key dobel: yang paling atas yang dipakai.
    const perKey = {};
    const semua = [];
    data.slice(1).forEach((r) => {
      const key = String(ambil(r, 'key')).trim();
      if (!key || perKey[key]) return;
      const m = {
        key: key,
        label: String(ambil(r, 'label') || key).trim(),
        icon: String(ambil(r, 'icon') || '').trim(),
        role: String(ambil(r, 'role') || ''),
        urutan: Number(ambil(r, 'urutan')) || 999,
        aktif: Util.isAktif(ambil(r, 'aktif')),
        parent: String(ambil(r, 'parent') || '').trim(),
      };
      perKey[key] = m;
      semua.push(m);
    });

    // Tentuin level. Parent dianggap sah kalau ada dan dia sendiri menu utama.
    const utama = (m) => !m.parent || m.parent === m.key || !perKey[m.parent];
    semua.forEach((m) => {
      m.induk = !utama(m) && utama(perKey[m.parent]) ? m.parent : '';
    });

    const urut = (a, b) => a.urutan - b.urutan; // sort stabil: urutan sama → ikut urutan baris di sheet
    const hasil = [];
    semua
      .filter((m) => !m.induk && m.aktif && MenuService.bolehRole(m.role, role))
      .sort(urut)
      .forEach((m) => {
        const barisAnak = semua.filter((a) => a.induk === m.key);
        const anak = barisAnak.filter((a) => a.aktif && MenuService.bolehRole(a.role, role)).sort(urut);
        if (barisAnak.length && !anak.length) return; // grup tanpa sub menu yang boleh dilihat → disembunyiin

        hasil.push({ key: m.key, label: m.label, icon: m.icon, parent: '', grup: anak.length > 0 });
        anak.forEach((a) => {
          hasil.push({ key: a.key, label: a.label, icon: a.icon, parent: m.key, grup: false });
        });
      });
    return hasil;
  },

  bolehRole(daftar, role) {
    const list = String(daftar)
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return list.length === 0 || list.includes(String(role).trim().toLowerCase());
  },

  /** Semua menu (termasuk yang nonaktif) + daftar role, buat halaman Kelola Menu. */
  daftarAdmin() {
    const { data, kol } = MenuRepository.tabel();
    const sudah = {};
    const menu = [];
    data.slice(1).forEach((r) => {
      const key = String(r[kol.key]).trim();
      if (!key || sudah[key]) return; // key dobel: yang paling atas yang dipakai (sama kayak susunMenu)
      sudah[key] = true;
      menu.push({
        key: key,
        label: String(r[kol.label] || '').trim(),
        icon: String(r[kol.icon] || '').trim(),
        role: MenuService.pecahRole(r[kol.role]),
        urutan: Number(r[kol.urutan]) || 0,
        aktif: Util.isAktif(r[kol.aktif]),
        parent: String(r[kol.parent] || '').trim(),
      });
    });
    return { menu: menu, roles: CONFIG.ROLE };
  },

  /** Tambah menu baru. data: { key, label, icon?, role?: [], urutan?, aktif?, parent? } */
  tambah(admin, data) {
    data = data || {};
    const key = String(data.key || '').trim();
    if (!POLA_KEY_MENU.test(key)) {
      return { ok: false, pesan: 'Key cuma boleh huruf, angka, - dan _, diawali huruf, tanpa spasi (maks 40).' };
    }

    return Util.denganKunci(10000, () => {
      const t = MenuRepository.tabel();
      const rows = t.data;
      const kol = t.kol;
      const mirip = rows.slice(1).find((r) => String(r[kol.key]).trim().toLowerCase() === key.toLowerCase());
      if (mirip) {
        const lama = String(mirip[kol.key]).trim();
        return { ok: false, pesan: lama === key ? 'Key "' + key + '" udah dipakai.' : 'Udah ada key "' + lama + '" (cuma beda huruf besar-kecil). Pakai key lain biar nggak ketuker.' };
      }

      const parent = String(data.parent || '').trim();
      const baris = new Array(rows[0].length).fill('');
      baris[kol.key] = key;
      baris[kol.urutan] = MenuService.urutanBerikut(rows, kol, parent);
      baris[kol.aktif] = true;
      const isi = Object.assign({}, data, { label: String(data.label || '').trim() || key, parent: parent });
      const hasil = MenuService.terapkan(baris, kol, isi, rows, key);
      if (hasil.error) return { ok: false, pesan: hasil.error };

      const kunci = MenuService.cekNggakKekunci(rows.concat([baris]), admin.role);
      if (kunci) return { ok: false, pesan: kunci };

      MenuRepository.tambah(t, baris);
      return { ok: true, pesan: 'Menu "' + String(baris[kol.label]).replace(/^'/, '') + '" ditambahin.' };
    });
  },

  /** Ubah menu yang udah ada. Key nggak bisa diubah. perubahan: { label?, icon?, role?, urutan?, aktif?, parent? } */
  ubah(admin, key, perubahan) {
    key = String(key || '').trim();

    return Util.denganKunci(10000, () => {
      const t = MenuRepository.tabel();
      const rows = t.data;
      const kol = t.kol;
      const i = rows.findIndex((r, n) => n > 0 && String(r[kol.key]).trim() === key);
      if (i < 0) return { ok: false, pesan: 'Menu "' + key + '" nggak ketemu, mungkin udah dihapus.' };

      const baris = rows[i].slice();
      const hasil = MenuService.terapkan(baris, kol, perubahan || {}, rows, key);
      if (hasil.error) return { ok: false, pesan: hasil.error };
      if (!hasil.ubah.length) return { ok: true, pesan: 'Nggak ada yang berubah.' };

      const simulasi = rows.slice();
      simulasi[i] = baris;
      const kunci = MenuService.cekNggakKekunci(simulasi, admin.role);
      if (kunci) return { ok: false, pesan: kunci };

      // Cuma sel yang berubah yang ditulis (sel lain biarin, biar teks yang diawali = nggak jadi rumus).
      hasil.ubah.forEach((k) => MenuRepository.ubahSel(t, i + 1, kol[k], baris[kol[k]]));
      return { ok: true, pesan: 'Menu "' + (String(baris[kol.label]).replace(/^'/, '') || key) + '" tersimpan.' };
    });
  },

  /** Validasi + tulis isian ke array baris (belum ke sheet). Balikin { error } atau { ubah: [nama kolom] }. */
  terapkan(baris, kol, d, rows, key) {
    const ubah = [];
    const set = (k, v) => {
      baris[kol[k]] = v;
      ubah.push(k);
    };

    if ('label' in d) {
      const label = String(d.label || '').trim();
      if (!label) return { error: 'Label wajib diisi.' };
      if (label.length > 60) return { error: 'Label kepanjangan (maks 60 huruf).' };
      set('label', Util.teksAman(label, 60));
    }

    if ('icon' in d) {
      const icon = String(d.icon || '').trim();
      if (icon.length > 16) return { error: 'Icon kepanjangan, isi 1 emoji aja.' };
      set('icon', Util.teksAman(icon, 16));
    }

    if ('role' in d) {
      const lama = MenuService.pecahRole(baris[kol.role]);
      const list = Array.isArray(d.role) ? d.role.map((r) => String(r).trim().toLowerCase()).filter(Boolean) : MenuService.pecahRole(d.role);
      const unik = list.filter((r, n) => list.indexOf(r) === n);
      // Role harus ada di CONFIG.ROLE. Role lama yang udah ada di baris ini boleh dipertahanin.
      const asing = unik.filter((r) => !CONFIG.ROLE.includes(r) && !lama.includes(r));
      if (asing.length) return { error: 'Role "' + asing.join(', ') + '" nggak dikenal. Daftar role ada di CONFIG.ROLE (config/config.js).' };
      set('role', unik.join(','));
    }

    if ('urutan' in d) {
      const n = Number(d.urutan);
      if (!Number.isInteger(n) || n < 0 || n > 999) return { error: 'Urutan harus angka bulat 0–999.' };
      set('urutan', n);
    }

    if ('aktif' in d) set('aktif', !!d.aktif);

    if ('parent' in d) {
      const parent = String(d.parent || '').trim();
      if (parent) {
        if (parent === key) return { error: 'Menu nggak bisa jadi sub menu dirinya sendiri.' };
        const p = rows.slice(1).find((r) => String(r[kol.key]).trim() === parent);
        if (!p) return { error: 'Menu induk "' + parent + '" nggak ada.' };
        if (String(p[kol.parent] || '').trim()) {
          return { error: '"' + parent + '" itu sub menu. Sub menu nggak bisa punya sub menu lagi (cuma 1 tingkat).' };
        }
        if (rows.slice(1).some((r) => String(r[kol.parent] || '').trim() === key)) {
          return { error: 'Menu ini punya sub menu, jadi harus tetap jadi menu utama (cuma 1 tingkat).' };
        }
      }
      set('parent', parent);
    }

    return { ubah: ubah };
  },

  /** Tolak perubahan yang bikin admin nggak bisa buka Kelola Menu lagi. */
  cekNggakKekunci(rows, role) {
    const masih = MenuService.susunMenu(rows, role).some((m) => m.key === KEY_KELOLA_MENU && !m.grup);
    return masih ? '' : 'Dibatalin: perubahan ini bikin lu nggak bisa buka Kelola Menu lagi.';
  },

  urutanBerikut(rows, kol, parent) {
    let maks = 0;
    rows.slice(1).forEach((r) => {
      if (String(r[kol.parent] || '').trim() === parent) maks = Math.max(maks, Number(r[kol.urutan]) || 0);
    });
    return maks + 1;
  },

  pecahRole(v) {
    return String(v || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  },
};
