import { useState } from 'react';
import { pesanError } from '@/shared/api/client';
import { useSesi } from '@/shared/auth/SesiContext';
import { useMuat } from '@/shared/hooks/useMuat';
import { TombolYakin } from '@/shared/ui/TombolYakin';
import { kelolaUserService } from '../kelolauser.service';
import type { PerubahanUser, UserAdmin } from '../kelolauser.types';
import '../kelolauser.css';

type Pesan = { teks: string; jenis?: 'sukses' | 'netral' };

/** Kelola User (admin): atur role dan aktifin akun yang baru daftar. Akun sendiri nggak bisa diubah di sini. */
export default function KelolaUserPage() {
  const { user } = useSesi();
  const data = useMuat(() => kelolaUserService.semua(), []);
  const [filter, setFilter] = useState<'semua' | 'nonaktif'>('semua');
  const [cari, setCari] = useState('');
  const [pesan, setPesan] = useState<Pesan>({ teks: '' });
  const [lagiSimpan, setLagiSimpan] = useState<string | null>(null);

  const users = data.data?.users || [];
  const roles = data.data?.roles || [];
  const belum = users.filter((u) => !u.isActive).length;
  const kunci = cari.trim().toLowerCase();
  // Yang belum aktif paling atas (biar gampang diaktifin), terus urut email
  const tampil = users
    .filter((u) => filter === 'semua' || !u.isActive)
    .filter((u) => !kunci || u.email.toLowerCase().includes(kunci))
    .sort((a, b) => Number(a.isActive) - Number(b.isActive) || a.email.localeCompare(b.email));
  const akunSendiri = (u: UserAdmin) => u.email.toLowerCase() === String(user.email).toLowerCase();

  async function simpan(u: UserAdmin, perubahan: PerubahanUser) {
    setLagiSimpan(u.email);
    setPesan({ teks: 'Menyimpan…', jenis: 'netral' });
    try {
      const res = await kelolaUserService.ubah(u.email, perubahan);
      if (!res.ok) {
        setPesan({ teks: res.pesan });
      } else {
        // Ubah di daftar yang ada aja (nggak perlu muat ulang semua)
        data.setData((d) => (d ? { ...d, users: d.users.map((x) => (x.email === u.email ? { ...x, ...perubahan } : x)) } : d));
        const teks =
          'role' in perubahan ? u.email + ' sekarang role-nya ' + perubahan.role + '.' : perubahan.isActive ? u.email + ' udah aktif, sekarang bisa login.' : u.email + ' dinonaktifin.';
        setPesan({ teks, jenis: 'sukses' });
      }
    } catch (err) {
      setPesan({ teks: pesanError(err) });
    }
    setLagiSimpan(null);
  }

  let kosong = '';
  if (data.data && !tampil.length) {
    kosong = !users.length ? 'Belum ada user.' : kunci ? 'Nggak ada email yang cocok sama "' + cari.trim() + '".' : 'Semua user udah aktif. 🎉';
  }

  return (
    <div className="mu">
      <div className="kepala-halaman">
        <div>
          <h1>Kelola User</h1>
          <p className="sub">Atur role dan aktifin akun yang baru daftar.</p>
        </div>
      </div>

      <div className="mu-alat">
        <input type="search" className="mu-cari" placeholder="Cari email…" aria-label="Cari email" autoComplete="off" value={cari} onChange={(e) => setCari(e.target.value)} />
        <div className="segmen" role="group" aria-label="Filter user">
          <button type="button" className={filter === 'semua' ? 'aktif' : ''} aria-pressed={filter === 'semua'} onClick={() => setFilter('semua')}>
            Semua <span className="mu-jml">{users.length}</span>
          </button>
          <button type="button" className={filter === 'nonaktif' ? 'aktif' : ''} aria-pressed={filter === 'nonaktif'} onClick={() => setFilter('nonaktif')}>
            Belum aktif <span className="mu-jml">{belum}</span>
          </button>
        </div>
      </div>

      <p className={'pesan' + (pesan.jenis ? ' ' + pesan.jenis : '')} role="status">
        {data.error || (data.memuat && !data.data ? 'Memuat…' : pesan.teks)}
      </p>

      {kosong && <div className="panel panel-kosong">{kosong}</div>}
      <div className="mu-grid">
        {tampil.map((u) => {
          const diri = akunSendiri(u);
          const pilihanRole = roles.includes(u.role) ? roles : [u.role, ...roles];
          const label = u.isActive ? 'Nonaktifkan' : 'Aktifkan';
          return (
            <article key={u.email} className={'kartu mu-kartu' + (u.isActive ? '' : ' belum')}>
              <div className="mu-atas">
                <div className="mu-avatar" aria-hidden="true">
                  {u.email.charAt(0).toUpperCase()}
                </div>
                <div className="mu-info">
                  <div className="mu-email" title={u.email}>
                    {u.email}
                  </div>
                  <div className="mu-meta">
                    <span className={'label ' + (u.isActive ? 'plus' : 'minus')}>{u.isActive ? 'Aktif' : 'Belum aktif'}</span>
                    {diri && <span className="label utama">Akun lu</span>}
                  </div>
                </div>
              </div>
              <div className="mu-bawah">
                {diri ? (
                  <span className="mu-catatan">
                    Role <b>{u.role || '-'}</b> · akun sendiri nggak bisa diubah di sini
                  </span>
                ) : (
                  <>
                    <label className="mu-role">
                      Role
                      <select aria-label={'Role ' + u.email} value={u.role} disabled={lagiSimpan === u.email} onChange={(e) => simpan(u, { role: e.target.value })}>
                        {pilihanRole.map((r) => (
                          <option key={r} value={r}>
                            {r || '(kosong)'}
                          </option>
                        ))}
                      </select>
                    </label>
                    {/* Aktifkan: langsung. Nonaktifkan: klik sekali "Yakin?", klik lagi baru jalan. */}
                    <TombolYakin
                      key={String(u.isActive)}
                      className={'tombol kecil ' + (u.isActive ? 'mu-nonaktif' : 'tombol-utama')}
                      label={label}
                      langsung={!u.isActive}
                      ariaLabel={label + ' ' + u.email}
                      disabled={lagiSimpan === u.email}
                      onYakin={() => simpan(u, { isActive: !u.isActive })}
                    />
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
