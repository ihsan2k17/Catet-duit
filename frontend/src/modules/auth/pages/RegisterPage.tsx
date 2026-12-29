import { useState, type FormEvent } from 'react';
import { pesanError } from '@/shared/api/client';
import { authService } from '../auth.service';

interface Props {
  minPassword: number;
  onSelesai: (email: string, pesan: string) => void;
  onBatal: () => void;
}

export function RegisterPage({ minPassword, onSelesai, onBatal }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ulangi, setUlangi] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState('');

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setPesan('');
    if (password !== ulangi) {
      setPesan('Password sama ulangi password-nya beda.');
      return;
    }
    setSibuk(true);
    try {
      const res = await authService.register(email, password);
      if (res.ok) {
        onSelesai(email.trim(), res.pesan || 'Pendaftaran berhasil.');
        return;
      }
      setPesan(res.pesan || 'Gagal daftar.');
    } catch (err) {
      setPesan(pesanError(err));
    }
    setSibuk(false);
  }

  return (
    <div className="layar-tengah">
      <form className="kartu kartu-masuk" onSubmit={kirim}>
        <h1>Daftar</h1>
        <p className="sub">Bikin akun Catet Duit.</p>

        <label htmlFor="regEmail">Email</label>
        <input id="regEmail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />

        <label htmlFor="regPassword">Password</label>
        <input
          id="regPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={minPassword}
          placeholder={'Minimal ' + minPassword + ' karakter'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <label htmlFor="regUlangi">Ulangi password</label>
        <input id="regUlangi" type="password" autoComplete="new-password" required value={ulangi} onChange={(e) => setUlangi(e.target.value)} />

        <button type="submit" className="tombol tombol-utama penuh" disabled={sibuk}>
          {sibuk ? 'Mendaftarkan…' : 'Daftar'}
        </button>
        <p className="pesan" role="alert">
          {pesan}
        </p>
        <p className="link-bawah">
          Udah punya akun?{' '}
          <button type="button" className="tombol-teks" onClick={onBatal}>
            Masuk
          </button>
        </p>
      </form>
    </div>
  );
}
