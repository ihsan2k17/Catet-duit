import { Suspense, useEffect, useState } from 'react';
import { EVENT_SESI_HABIS } from '@/shared/api/client';
import { ambilToken, simpanToken } from '@/shared/auth/sesi';
import { SesiContext } from '@/shared/auth/SesiContext';
import { useHash } from '@/shared/hooks/useHash';
import type { ConfigPublik, MenuItem, User } from '@/shared/types';
import { BelumDipindah, TanpaAkses } from '@/shared/ui/HalamanInfo';
import { LayarMuat, MemuatHalaman } from '@/shared/ui/LayarMuat';
import { halamanTujuan } from '@/shared/utils/menu';
import { LayarPublik, PemicuAnalisa } from '@/modules/analisa-keuangan';
import { authService } from '@/modules/auth/auth.service';
import { LoginPage } from '@/modules/auth/pages/LoginPage';
import { RegisterPage } from '@/modules/auth/pages/RegisterPage';
import { Kerangka } from './Kerangka';
import { DAFTAR_HALAMAN, HALAMAN_PUBLIK } from './routes';

/**
 * Akar aplikasi: ngatur layar mana yang tampil (memuat / login / daftar / app),
 * nyimpen sesi login, dan milih halaman dari hash URL (#/dashboard).
 */
type Layar = 'muat' | 'login' | 'register' | 'app';

// Setting publik terakhir disimpen di browser, jadi pas dibuka lagi link "Daftar" dll langsung bener
// tanpa nunggu server (Apps Script kadang butuh 1–2 detik). Tetap di-update dari server tiap buka.
const KUNCI_CONFIG = 'catetduit_config';
function configTersimpan(): ConfigPublik {
  try {
    const isi = JSON.parse(localStorage.getItem(KUNCI_CONFIG) || 'null');
    if (isi && typeof isi.registerBuka === 'boolean' && typeof isi.minPassword === 'number') return isi;
  } catch {
    // rusak / storage nolak → pakai bawaan
  }
  return { registerBuka: false, minPassword: 8 };
}
interface PesanLogin {
  teks: string;
  sukses?: boolean;
  email?: string;
}

export function App() {
  const [layar, setLayar] = useState<Layar>('muat');
  const [config, setConfig] = useState<ConfigPublik>(configTersimpan);
  const [user, setUser] = useState<User | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [pesanLogin, setPesanLogin] = useState<PesanLogin | undefined>();
  const [hash, pindah] = useHash();

  // Sekali di awal: ambil setting publik + cek masih ada sesi atau nggak
  useEffect(() => {
    authService
      .configPublik()
      .then((baru) => {
        setConfig(baru);
        try {
          localStorage.setItem(KUNCI_CONFIG, JSON.stringify(baru));
        } catch {
          // storage nolak: nggak apa-apa
        }
      })
      .catch(() => {});
    mulai();
  }, []);

  // Server bilang sesi habis (dari request mana pun) → balik ke login
  useEffect(() => {
    function sesiHabis() {
      keluar('Sesi habis, login ulang ya.');
    }
    window.addEventListener(EVENT_SESI_HABIS, sesiHabis);
    return () => window.removeEventListener(EVENT_SESI_HABIS, sesiHabis);
  }, []);

  async function mulai() {
    const t = ambilToken();
    if (!t) {
      setLayar('login');
      return;
    }
    try {
      const u = await authService.cekSesi(t);
      if (u) await masuk(t, u);
      else setLayar('login');
    } catch {
      setLayar('login');
    }
  }

  async function masuk(t: string, u: User) {
    const daftarMenu = await authService.menu(t);
    simpanToken(t);
    setUser(u);
    setMenu(daftarMenu || []);
    setPesanLogin(undefined);
    setLayar('app');
  }

  async function muatUlangMenu() {
    const t = ambilToken();
    if (t) setMenu((await authService.menu(t)) || []);
  }

  function keluar(pesan?: string) {
    const t = ambilToken();
    simpanToken(null);
    setUser(null);
    setMenu([]);
    setPesanLogin(pesan ? { teks: pesan } : undefined);
    setLayar('login');
    pindah(''); // alamat dikosongin: kalau masih #/simulasidca, yang muncul malah layar publik, bukan login
    if (t) authService.logout(t).catch(() => {});
  }

  // Halaman yang dibuka: dari hash URL. Kosong → menu pertama. Grup → sub menu pertamanya.
  const halaman = layar === 'app' && menu.length ? halamanTujuan(menu, hash || menu[0].key) : '';
  useEffect(() => {
    if (halaman && halaman !== hash) pindah(halaman);
  }, [halaman, hash]);

  // Ganti halaman → balik ke atas
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [halaman]);

  if (layar === 'muat') return <LayarMuat />;

  // Belum login tapi alamatnya alat Analisa Keuangan (#/simulasidca dll) → layar publik
  const HalamanPublik = layar !== 'app' ? HALAMAN_PUBLIK[hash] : undefined;
  if (HalamanPublik) {
    return <LayarPublik Halaman={HalamanPublik} keyHalaman={hash} onKeLogin={() => pindah('')} onPilih={pindah} />;
  }

  if (layar === 'register') {
    return (
      <>
        <PemicuAnalisa onPilih={pindah} />
        <RegisterPage
        minPassword={config.minPassword}
        onSelesai={(email, pesan) => {
          setPesanLogin({ teks: pesan, sukses: true, email });
          setLayar('login');
        }}
        onBatal={() => setLayar('login')}
        />
      </>
    );
  }
  if (layar === 'login' || !user) {
    return (
      <>
        <PemicuAnalisa onPilih={pindah} />
        <LoginPage
          key={pesanLogin ? pesanLogin.teks : 'login'}
          registerBuka={config.registerBuka}
          pesanAwal={pesanLogin}
          onMasuk={masuk}
          onDaftar={() => setLayar('register')}
        />
      </>
    );
  }

  const item = menu.find((m) => m.key === halaman);
  const Halaman = item ? DAFTAR_HALAMAN[halaman] : undefined;
  let isi;
  if (!menu.length) isi = <TanpaAkses pesan="Belum ada menu buat role lu. Hubungi admin." />;
  else if (!item) isi = <TanpaAkses pesan="Lu nggak punya akses ke halaman ini." />;
  else if (!Halaman) isi = <BelumDipindah judul={item.label} />;
  else isi = (
    <Suspense fallback={<MemuatHalaman />}>
      <Halaman key={halaman} />
    </Suspense>
  );

  return (
    <SesiContext.Provider value={{ user, menu, keluar, muatUlangMenu, halamanAda: (key) => key in DAFTAR_HALAMAN }}>
      <Kerangka menu={menu} halaman={halaman} user={user} judul={item ? item.label : 'Catet Duit'} onKeluar={() => keluar()}>
        {isi}
      </Kerangka>
    </SesiContext.Provider>
  );
}
