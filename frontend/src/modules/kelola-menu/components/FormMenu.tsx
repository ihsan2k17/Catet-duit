import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { BarisMenu, DataMenu } from '../kelolamenu.types';

/** Form tambah (diubah = null) / ubah menu. Tampil di atas daftar, bukan popup. */
interface Props {
  diubah: BarisMenu | null;
  menu: BarisMenu[];
  roles: string[];
  sibuk: boolean;
  onSimpan: (data: DataMenu) => void;
  onBatal: () => void;
  onSalah: (pesan: string) => void;
}

const nama = (m: BarisMenu) => m.label || m.key;

export function FormMenu({ diubah, menu, roles, sibuk, onSimpan, onBatal, onSalah }: Props) {
  const [key, setKey] = useState(diubah?.key || '');
  const [label, setLabel] = useState(diubah?.label || '');
  const [icon, setIcon] = useState(diubah?.icon || '');
  const [urutan, setUrutan] = useState(diubah ? String(diubah.urutan) : '');
  const [parent, setParent] = useState(diubah?.parent || '');
  const [aktif, setAktif] = useState(diubah ? diubah.aktif : true);
  const [role, setRole] = useState<string[]>(diubah?.role || []);
  const refForm = useRef<HTMLFormElement>(null);

  // Punya sub menu → harus tetap jadi menu utama
  const punyaAnak = !!diubah && menu.some((a) => a.parent === diubah.key);
  const kandidat = menu.filter((p) => !p.parent && (!diubah || p.key !== diubah.key)).sort((a, b) => a.urutan - b.urutan);
  const parentNggakValid = !!diubah?.parent && !kandidat.some((p) => p.key === diubah.parent);
  // Role lama yang udah nggak ada di CONFIG tetap ditampilin biar keliatan
  const semuaRole = roles.concat((diubah?.role || []).filter((r) => !roles.includes(r)));

  useEffect(() => {
    refForm.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById(diubah ? 'mmLabel' : 'mmKey')?.focus();
  }, []);

  function kirim(e: FormEvent) {
    e.preventDefault();
    const data: DataMenu = { label: label.trim(), icon: icon.trim(), aktif, role };
    if (!punyaAnak) data.parent = parent;
    if (urutan.trim() !== '') data.urutan = Number(urutan);
    if (!diubah) {
      data.key = key.trim();
      if (!data.key) {
        onSalah('Isi key-nya dulu.');
        document.getElementById('mmKey')?.focus();
        return;
      }
    } else if (!data.label) {
      onSalah('Label wajib diisi.');
      document.getElementById('mmLabel')?.focus();
      return;
    }
    onSimpan(data);
  }

  return (
    <form className="panel mm-form" ref={refForm} onSubmit={kirim} noValidate>
      <h2>{diubah ? 'Ubah menu "' + nama(diubah) + '"' : 'Tambah menu'}</h2>
      <div className="form-grid">
        <div>
          <label htmlFor="mmKey">
            Key <small>(sama persis kayak key halaman di app/routes.ts)</small>
          </label>
          <input
            id="mmKey"
            maxLength={40}
            autoComplete="off"
            spellCheck={false}
            placeholder="mis. laporan"
            disabled={!!diubah}
            title={diubah ? 'Key nggak bisa diubah. Mau ganti? Bikin menu baru, terus nonaktifin yang lama.' : undefined}
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="mmLabel">Label</label>
          <input id="mmLabel" maxLength={60} placeholder="mis. Laporan" value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <div>
          <label htmlFor="mmIcon">
            Icon <small>(1 emoji)</small>
          </label>
          <input id="mmIcon" maxLength={16} placeholder="mis. 📊" value={icon} onChange={(e) => setIcon(e.target.value)} />
        </div>
        <div>
          <label htmlFor="mmUrutan">
            Urutan <small>(kosong = paling bawah)</small>
          </label>
          <input id="mmUrutan" type="number" min={0} max={999} step={1} inputMode="numeric" value={urutan} onChange={(e) => setUrutan(e.target.value)} />
        </div>
        <div>
          <label htmlFor="mmParent">Parent</label>
          <select id="mmParent" value={parent} disabled={punyaAnak} onChange={(e) => setParent(e.target.value)}>
            <option value="">— Menu utama —</option>
            {kandidat.map((p) => (
              <option key={p.key} value={p.key}>
                {(p.icon ? p.icon + ' ' : '') + nama(p) + (p.aktif ? '' : ' (nonaktif)')}
              </option>
            ))}
            {parentNggakValid && <option value={diubah!.parent}>{diubah!.parent} (nggak valid)</option>}
          </select>
          <p className="bantu">{punyaAnak ? 'Menu ini punya sub menu, jadi harus tetap jadi menu utama.' : 'Pilih grup kalau mau jadi sub menu. Di HP, sub menu muncul di bottom bar.'}</p>
        </div>
        <div>
          <span className="label-isian">Status</span>
          <label className="cek">
            <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} /> Aktif
          </label>
        </div>
      </div>
      <fieldset className="mm-role">
        <legend>Role yang boleh lihat</legend>
        <div className="mm-pilihan">
          {semuaRole.map((r) => (
            <label key={r} className="cek">
              <input type="checkbox" checked={role.includes(r)} onChange={(e) => setRole((d) => (e.target.checked ? [...d, r] : d.filter((x) => x !== r)))} /> {r}
            </label>
          ))}
        </div>
        <p className="bantu">Nggak ada yang dicentang = semua role boleh lihat.</p>
      </fieldset>
      <div className="aksi-form">
        <button type="button" className="tombol" onClick={onBatal}>
          Batal
        </button>
        <button type="submit" className="tombol tombol-utama" disabled={sibuk}>
          {sibuk ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </form>
  );
}
