import { useState } from 'react';
import { pesanError } from '@/shared/api/client';
import { useMuat } from '@/shared/hooks/useMuat';
import { TombolYakin } from '@/shared/ui/TombolYakin';
import { setupService } from '../setup.service';
import type { KondisiSheet, RencanaSetup } from '../setup.types';
import '../setup.css';

type Pesan = { teks: string; sukses?: boolean };

/**
 * Setup Spreadsheet (admin): cek kondisi tiap sheet dibanding CONFIG di src/config/config.js,
 * terus "Jalankan setup" (klik 2x) = sama kayak setupSpreadsheet() dari editor. Aman dijalanin berkali-kali.
 */
export default function SetupPage() {
  const rencana = useMuat(() => setupService.cek(), []);
  const [pesan, setPesan] = useState<Pesan>({ teks: '' });
  const [lagiJalan, setLagiJalan] = useState(false);
  const [hasil, setHasil] = useState<{ ringkas: string[]; jam: string } | null>(null);

  async function jalankan() {
    setLagiJalan(true);
    setPesan({ teks: 'Setup lagi jalan, bisa sampai 1 menit…' });
    try {
      const res = await setupService.jalankan();
      const d = new Date();
      setHasil({ ringkas: res.ringkas || [], jam: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') });
      setPesan({ teks: 'Setup selesai.', sukses: true });
    } catch (err) {
      setPesan({ teks: 'Setup gagal: ' + pesanError(err) });
    }
    setLagiJalan(false);
    rencana.muatUlang();
  }

  const r = rencana.data;
  return (
    <div className="su">
      <div className="kepala-halaman">
        <div>
          <h1>Setup Spreadsheet</h1>
          <p className="sub">
            Nyiapin sheet, kolom, menu &amp; setting sesuai <b>CONFIG</b> di config/config.js. Sama kayak jalanin <code>setupSpreadsheet()</code> dari editor, aman dijalanin
            berkali-kali.
          </p>
        </div>
        <div className="tombol-kepala">
          <button
            type="button"
            className="tombol"
            disabled={lagiJalan || rencana.memuat}
            onClick={() => {
              setPesan({ teks: '' });
              rencana.muatUlang();
            }}
          >
            Cek ulang
          </button>
          <TombolYakin
            className="tombol tombol-utama"
            label="Jalankan setup"
            labelYakin="Yakin jalanin?"
            labelSibuk="Lagi jalan…"
            disabled={!r || rencana.memuat || lagiJalan}
            onYakin={jalankan}
          />
        </div>
      </div>
      <p className={'pesan' + (pesan.sukses ? ' sukses' : '')} role="status">
        {rencana.error || pesan.teks}
      </p>

      {hasil && (
        <div className="panel">
          <h2>Hasil setup terakhir</h2>
          <p className="sub">Jam {hasil.jam}</p>
          <ul className="su-hasil">
            {hasil.ringkas.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="panel">
        <h2>Kondisi spreadsheet</h2>
        <p className="sub">{!r ? 'Memuat…' : r.sheets.length + ' sheet di CONFIG'}</p>
        {r && <KondisiSpreadsheet r={r} />}
      </div>
    </div>
  );
}

function KondisiSpreadsheet({ r }: { r: RencanaSetup }) {
  const baru = r.sheets.filter((s) => s.baru).length;
  const tambah = r.sheets.filter((s) => !s.baru && s.kolomTambah.length).length;
  const timpa = r.sheets.reduce((n, s) => n + s.kolomTimpa.length, 0);

  let ringkas: { kelas: string; teks: string };
  if (timpa) {
    ringkas = {
      kelas: 'awas',
      teks:
        '⚠ Ada ' + timpa + ' header yang bakal ketimpa. Kalau urutan kolom di sheet itu beda sama CONFIG, isi datanya bisa nggak nyambung lagi sama nama kolomnya. Cek dulu sheet-nya sebelum jalanin setup.',
    };
  } else if (baru || tambah || r.menuBaru.length || r.settingBaru.length || r.kategoriAwal) {
    const bagian: string[] = [];
    if (baru) bagian.push(baru + ' sheet baru');
    if (tambah) bagian.push(tambah + ' sheet dapet kolom baru');
    if (r.menuBaru.length) bagian.push(r.menuBaru.length + ' menu baru');
    if (r.settingBaru.length) bagian.push(r.settingBaru.length + ' setting baru');
    if (r.kategoriAwal) bagian.push('kategori awal');
    ringkas = { kelas: 'ada', teks: 'Kalau setup dijalanin: ' + bagian.join(', ') + '. Data lama nggak dihapus.' };
  } else {
    ringkas = { kelas: 'aman', teks: '✓ Semua sheet udah sesuai CONFIG. Jalanin setup cuma ngerapihin format & dropdown.' };
  }

  const lain: string[] = [];
  if (r.menuBaru.length) lain.push('Menu yang bakal ditambah (dari MENU_AWAL): ' + r.menuBaru.join(', '));
  if (r.settingBaru.length) lain.push('Setting default yang bakal ditambah: ' + r.settingBaru.join(', '));
  if (r.kategoriAwal) lain.push('Sheet Kategori masih kosong, bakal diisi kategori awal.');

  return (
    <>
      <p className="su-file">
        File:{' '}
        <a href={r.url} target="_blank" rel="noopener noreferrer">
          {r.namaFile || 'Buka spreadsheet'}
        </a>
      </p>
      <p className={'su-ringkas ' + ringkas.kelas}>{ringkas.teks}</p>
      <ul className="daftar-log">
        {r.sheets.map((s) => (
          <BarisSheet key={s.nama} s={s} />
        ))}
      </ul>
      {lain.length > 0 && (
        <ul className="su-lain">
          {lain.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function BarisSheet({ s }: { s: KondisiSheet }) {
  let status = 'plus';
  let label = 'Sesuai';
  if (s.baru) {
    status = 'utama';
    label = 'Belum ada';
  } else if (s.kolomTimpa.length) {
    status = 'minus';
    label = 'Header ketimpa';
  } else if (s.kolomTambah.length) {
    status = 'utama';
    label = 'Kolom baru';
  }
  return (
    <li className="log-item su-sheet">
      <div className="log-kiri">
        <b>{s.nama}</b>
        {s.baru ? (
          <small>Bakal dibikin dengan kolom: {s.kolomTambah.join(', ')}</small>
        ) : (
          <>
            <small>{s.baris} baris data</small>
            {s.kolomTambah.length > 0 && <small>Kolom yang bakal ditambah: {s.kolomTambah.join(', ')}</small>}
            {s.kolomTimpa.map((k) => (
              <small key={k.kolom} className="su-awas">
                Kolom {k.kolom}: "{k.lama}" bakal jadi "{k.baru}"
              </small>
            ))}
          </>
        )}
      </div>
      <span className={'label ' + status}>{label}</span>
    </li>
  );
}
