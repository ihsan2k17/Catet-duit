import { useState, type FormEvent } from 'react';
import { pesanError } from '@/shared/api/client';
import type { User } from '@/shared/types';
import { authService } from '../auth.service';

interface Props {
  registerBuka: boolean;
  /** Pesan dari luar, mis. "Sesi habis" atau "Pendaftaran berhasil". */
  pesanAwal?: { teks: string; sukses?: boolean; email?: string };
  onMasuk: (token: string, user: User) => Promise<void>;
  onDaftar: () => void;
}

export function LoginPage({ registerBuka, pesanAwal, onMasuk, onDaftar }: Props) {
  const [email, setEmail] = useState(pesanAwal?.email || '');
  const [password, setPassword] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState(pesanAwal?.teks || '');
  const [sukses, setSukses] = useState(!!pesanAwal?.sukses);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setSibuk(true);
    setPesan('');
    setSukses(false);
    try {
      const res = await authService.login(email, password);
      if (res.ok && res.token && res.user) {
        await onMasuk(res.token, res.user);
        return; // komponen ini udah diganti layar app
      }
      setPesan(res.pesan || 'Gagal masuk.');
      setPassword('');
    } catch (err) {
      setPesan(pesanError(err));
    }
    setSibuk(false);
  }

  return (
    <div className="layar-tengah">
      <form className="kartu kartu-masuk" onSubmit={kirim}>
        <span className="brand-besar">
          <span className="brand-tanda" aria-hidden="true" />
          Catet Duit
        </span>
        <p className="sub">Masuk pakai akun yang udah didaftarin admin.</p>

        <label htmlFor="loginEmail">Email</label>
        <input id="loginEmail" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />

        <label htmlFor="loginPassword">Password</label>
        <input
          id="loginPassword"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button type="submit" className="tombol tombol-utama penuh" disabled={sibuk}>
          {sibuk ? 'Memeriksa…' : 'Masuk'}
        </button>
        <p className={'pesan' + (sukses ? ' sukses' : '')} role="alert">
          {pesan}
        </p>

        {registerBuka && (
          <p className="link-bawah">
            Belum punya akun?{' '}
            <button type="button" className="tombol-teks" onClick={onDaftar}>
              Daftar
            </button>
          </p>
        )}
      </form>
    </div>
  );
}
