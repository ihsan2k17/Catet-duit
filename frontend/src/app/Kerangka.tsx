import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { MenuItem, User } from '@/shared/types';
import { anakMenu, indukMenu } from '@/shared/utils/menu';
import { useLayarHp } from '@/shared/hooks/useLayarHp';
import { Ikon } from '@/shared/ui/Ikon';

/**
 * Kerangka layar app setelah login.
 *   Desktop (>= 768px): sidebar di kiri, sub menu ada di bawah menu utamanya (bisa dilipat).
 *   HP (< 768px): bar atas + drawer (menu utama) dari kiri + bottom bar buat sub menu.
 * Yang di-scroll itu halamannya sendiri (bukan kotak di dalam halaman), biar scroll di HP enak.
 */
interface Props {
  menu: MenuItem[];
  halaman: string;
  user: User;
  judul: string;
  onKeluar: () => void;
  children: ReactNode;
}

function IkonMenu({ m }: { m: MenuItem }) {
  return (
    <span className="menu-ikon" aria-hidden="true">
      {m.icon || m.label.charAt(0).toUpperCase()}
    </span>
  );
}

export function Kerangka({ menu, halaman, user, judul, onKeluar, children }: Props) {
  const hp = useLayarHp();
  const [drawerBuka, setDrawerBuka] = useState(false);
  const [grupTutup, setGrupTutup] = useState<string[]>([]);
  const tombolDrawer = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);

  const induk = indukMenu(menu, halaman);
  const subMenu = induk ? anakMenu(menu, induk.key) : [];
  const adaBottomBar = hp && subMenu.length >= 2;
  const drawerAktif = hp && drawerBuka;

  // Ganti halaman / ukuran layar → tutup drawer
  useEffect(() => {
    setDrawerBuka(false);
  }, [halaman, hp]);

  // Grup yang lagi aktif selalu kebuka di sidebar desktop
  useEffect(() => {
    if (induk) setGrupTutup((lama) => lama.filter((k) => k !== induk.key));
  }, [induk]);

  // Drawer kebuka: halaman di belakangnya nggak ikut ke-scroll, Esc buat nutup, fokus ke menu pertama
  useEffect(() => {
    if (!drawerAktif) return;
    document.body.style.overflow = 'hidden';
    const pertama = drawer.current?.querySelector<HTMLElement>('.menu-item');
    pertama?.focus();
    function tekan(e: KeyboardEvent) {
      if (e.key === 'Escape') tutupDrawer(true);
    }
    document.addEventListener('keydown', tekan);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', tekan);
    };
  }, [drawerAktif]);

  function tutupDrawer(balikinFokus: boolean) {
    setDrawerBuka(false);
    if (balikinFokus) tombolDrawer.current?.focus();
  }

  function klikGrup(m: MenuItem) {
    if (hp) {
      // Di HP sub menu ada di bottom bar → grup langsung buka sub menu pertamanya
      const anak = anakMenu(menu, m.key);
      if (anak.length) window.location.hash = '/' + anak[0].key;
      return;
    }
    setGrupTutup((lama) => (lama.includes(m.key) ? lama.filter((k) => k !== m.key) : lama.concat(m.key)));
  }

  function linkMenu(m: MenuItem, kelas: string) {
    const aktif = m.key === halaman;
    return (
      <a
        key={m.key}
        href={'#/' + m.key}
        className={kelas + (aktif ? ' aktif' : '')}
        aria-current={aktif ? 'page' : undefined}
      >
        <IkonMenu m={m} />
        <span className="menu-teks">{m.label}</span>
      </a>
    );
  }

  const menuUtama = menu.filter((m) => !m.parent);

  return (
    <div className={'kerangka' + (drawerAktif ? ' drawer-buka' : '') + (adaBottomBar ? ' ada-bottombar' : '')}>
      <aside className="sidebar" ref={drawer} aria-label="Menu utama" inert={hp && !drawerBuka ? true : undefined}>
        <div className="sidebar-kepala">
          <span className="brand">
            <span className="brand-tanda" aria-hidden="true" />
            Catet Duit
          </span>
          {hp && (
            <button type="button" className="tombol-ikon terang" onClick={() => tutupDrawer(true)} aria-label="Tutup menu">
              <Ikon nama="tutup" />
            </button>
          )}
        </div>

        <nav className="sidebar-menu">
          {menuUtama.map((m) => {
            const anak = anakMenu(menu, m.key);
            if (!anak.length) return linkMenu(m, 'menu-item');
            const tutup = !hp && grupTutup.includes(m.key);
            const berisiAktif = !!induk && induk.key === m.key;
            return (
              <div key={m.key} className={'menu-grup' + (tutup ? ' tutup' : '') + (berisiAktif ? ' berisi-aktif' : '')}>
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => klikGrup(m)}
                  aria-expanded={hp ? undefined : !tutup}
                  aria-current={hp && berisiAktif ? 'page' : undefined}
                >
                  <IkonMenu m={m} />
                  <span className="menu-teks">{m.label}</span>
                  {!hp && (
                    <span className="menu-panah">
                      <Ikon nama="panah" ukuran={16} />
                    </span>
                  )}
                </button>
                {!hp && !tutup && <div className="menu-sub">{anak.map((a) => linkMenu(a, 'menu-item'))}</div>}
              </div>
            );
          })}
          {menu.length === 0 && <p className="sidebar-kosong">Belum ada menu buat role lu.</p>}
        </nav>

        <div className="sidebar-kaki">
          <span className="sidebar-email" title={user.email}>
            {user.email}
          </span>
          <button type="button" className="tombol tombol-garis terang kecil" onClick={onKeluar}>
            <Ikon nama="keluar" ukuran={16} /> Keluar
          </button>
        </div>
      </aside>

      {hp && <div className="tirai" onClick={() => tutupDrawer(true)} aria-hidden="true" />}

      <div className="isi" inert={drawerAktif ? true : undefined}>
        {hp && (
          <header className="bar-atas">
            <button
              ref={tombolDrawer}
              type="button"
              className="tombol-ikon terang"
              onClick={() => setDrawerBuka(true)}
              aria-label="Buka menu"
              aria-expanded={drawerBuka}
            >
              <Ikon nama="menu" />
            </button>
            <h1 className="bar-judul">{judul}</h1>
          </header>
        )}
        <main className="konten">{children}</main>
      </div>

      {adaBottomBar && (
        <nav className="bottombar" aria-label={'Sub menu ' + (induk ? induk.label : '')} inert={drawerAktif ? true : undefined}>
          {subMenu.map((m) => linkMenu(m, 'bottombar-item'))}
        </nav>
      )}
    </div>
  );
}
