import { useState } from 'react';
import { pesanError } from '@/shared/api/client';
import { useSesi } from '@/shared/auth/SesiContext';
import { useMuat } from '@/shared/hooks/useMuat';
import { FormMenu } from '../components/FormMenu';
import { kelolaMenuService } from '../kelolamenu.service';
import type { BarisMenu, DataMenu } from '../kelolamenu.types';
import '../kelolamenu.css';

type Pesan = { teks: string; jenis?: 'sukses' | 'netral' };

const nama = (m: BarisMenu) => m.label || m.key;
const urut = (a: BarisMenu, b: BarisMenu) => a.urutan - b.urutan;

/** Kelola Menu (admin): tambah menu, atur urutan & role yang boleh lihat, aktif / nonaktifin. */
export default function KelolaMenuPage() {
  const { muatUlangMenu, halamanAda } = useSesi();
  const data = useMuat(() => kelolaMenuService.daftar(), []);
  const [pesan, setPesan] = useState<Pesan>({ teks: '' });
  // form: null = ketutup, { diubah: null } = tambah baru, { diubah: menu } = ubah menu itu
  const [form, setForm] = useState<{ diubah: BarisMenu | null } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [lagiGanti, setLagiGanti] = useState<string | null>(null);

  const menu = data.data?.menu || [];
  const peta = Object.fromEntries(menu.map((m) => [m.key, m]));
  /** Sub menu sah = parent-nya ada dan parent-nya menu utama (aturan sama kayak MenuService di server). */
  const isAnak = (m: BarisMenu) => !!peta[m.parent] && m.parent !== m.key && !peta[m.parent].parent;

  /** Ambil ulang daftar + menu sidebar (biar langsung ikut berubah). */
  async function segarkan() {
    await data.muatUlang();
    await muatUlangMenu().catch(() => {});
  }

  async function kirim(aksi: () => Promise<{ ok: boolean; pesan: string }>): Promise<{ ok: boolean; pesan: string } | null> {
    setPesan({ teks: 'Menyimpan…', jenis: 'netral' });
    try {
      const res = await aksi();
      if (!res.ok) {
        setPesan({ teks: res.pesan });
        return null;
      }
      return res;
    } catch (err) {
      setPesan({ teks: pesanError(err) });
      return null;
    }
  }

  async function ubahAktif(m: BarisMenu, grup: boolean) {
    const baru = !m.aktif;
    setLagiGanti(m.key);
    const res = await kirim(() => kelolaMenuService.ubah(m.key, { aktif: baru }));
    if (res) {
      await segarkan();
      setPesan({ teks: '"' + nama(m) + '" ' + (baru ? 'diaktifin.' : 'dinonaktifin.') + (grup && !baru ? ' Semua sub menu-nya ikut kesembunyi.' : ''), jenis: 'sukses' });
    }
    setLagiGanti(null);
  }

  async function simpan(isian: DataMenu) {
    const diubah = form?.diubah || null;
    setSibuk(true);
    const res = await kirim(() => (diubah ? kelolaMenuService.ubah(diubah.key, isian) : kelolaMenuService.tambah(isian)));
    setSibuk(false);
    if (!res) return;
    const key = diubah ? diubah.key : isian.key!;
    setForm(null);
    await segarkan();
    const jadiGrup = menu.some((a) => a.parent === key) || isian.parent === undefined;
    let teks = res.pesan;
    if (!jadiGrup && !halamanAda(key)) teks += ' Halamannya belum ada di frontend: bikin modules/<fitur>/ terus daftarin key "' + key + '" di app/routes.ts.';
    setPesan({ teks, jenis: 'sukses' });
  }

  function itemMenu(m: BarisMenu, anak: boolean, grup: boolean, induk?: BarisMenu) {
    return (
      <div key={m.key} className={'mm-item' + (anak ? ' anak' : '') + (m.aktif ? '' : ' mati')}>
        <div className="mm-utama">
          <span className="mm-ikon" aria-hidden="true">
            {m.icon || nama(m).charAt(0).toUpperCase()}
          </span>
          <div className="mm-teks">
            <div className="mm-label">
              {nama(m)} <span className="mm-kode">{m.key}</span>
            </div>
            <div className="mm-chips">
              {grup && <span className="label utama">Grup</span>}
              {m.role.length ? (
                m.role.map((r) => (
                  <span key={r} className="label">
                    {r}
                  </span>
                ))
              ) : (
                <span className="label plus">Semua role</span>
              )}
              {!m.aktif ? <span className="label minus">Nonaktif</span> : induk && !induk.aktif ? <span className="label minus">Grupnya nonaktif</span> : null}
              {!grup && !halamanAda(m.key) && <span className="label peringatan-label">Halaman belum ada</span>}
            </div>
          </div>
        </div>
        <div className="mm-kanan">
          <button
            type="button"
            className="saklar"
            role="switch"
            aria-checked={m.aktif}
            aria-label={'Aktif: ' + nama(m)}
            title={m.aktif ? 'Aktif, klik buat nonaktifin' : 'Nonaktif, klik buat aktifin'}
            disabled={lagiGanti === m.key}
            onClick={() => ubahAktif(m, grup)}
          />
          <button type="button" className="tombol-mini" aria-label={'Ubah ' + nama(m)} onClick={() => setForm({ diubah: m })}>
            Ubah
          </button>
        </div>
      </div>
    );
  }

  const baris: React.ReactNode[] = [];
  menu
    .filter((m) => !isAnak(m))
    .sort(urut)
    .forEach((m) => {
      const anak = menu.filter((a) => a.parent === m.key && isAnak(a)).sort(urut);
      baris.push(itemMenu(m, false, anak.length > 0));
      anak.forEach((a) => baris.push(itemMenu(a, true, false, m)));
    });

  return (
    <div className="mm">
      <div className="kepala-halaman">
        <div>
          <h1>Kelola Menu</h1>
          <p className="sub">Tambah menu, atur urutan &amp; role yang boleh lihat, atau nonaktifin.</p>
        </div>
        {!form && (
          <button
            type="button"
            className="tombol tombol-utama"
            onClick={() => {
              setForm({ diubah: null });
              setPesan({ teks: '' });
            }}
          >
            + Tambah menu
          </button>
        )}
      </div>
      <p className={'pesan' + (pesan.jenis ? ' ' + pesan.jenis : '')} role="status">
        {data.error || (data.memuat && !data.data ? 'Memuat…' : pesan.teks)}
      </p>

      {form && (
        <FormMenu
          key={form.diubah?.key || '(baru)'}
          diubah={form.diubah}
          menu={menu}
          roles={data.data?.roles || []}
          sibuk={sibuk}
          onSimpan={simpan}
          onSalah={(teks) => setPesan({ teks })}
          onBatal={() => {
            setForm(null);
            setPesan({ teks: '' });
          }}
        />
      )}

      <div className="panel mm-daftar">{data.data && !menu.length ? <p className="kosong">Belum ada menu. Klik "+ Tambah menu".</p> : baris}</div>
    </div>
  );
}
