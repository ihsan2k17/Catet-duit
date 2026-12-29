import { TombolYakin } from './TombolYakin';

/** Tombol hapus 2x klik: klik pertama → "Yakin hapus?", klik kedua (dalam 4 detik) → onHapus. */
interface Props {
  onHapus: () => Promise<unknown> | void;
  label?: string;
  className?: string;
}

export function TombolHapus({ onHapus, label = 'Hapus', className = 'tombol-mini hapus' }: Props) {
  return <TombolYakin onYakin={onHapus} label={label} labelYakin="Yakin hapus?" labelSibuk="Menghapus…" className={className} />;
}
