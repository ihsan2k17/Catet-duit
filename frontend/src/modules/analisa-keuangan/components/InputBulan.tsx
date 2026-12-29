import { NAMA_BULAN, type NilaiBulan } from '../utils/bulan';

/** Pilih bulan (dropdown) + ketik tahun. label = buat pembaca layar, mis. "mulai periode 1". */
interface Props {
  value: NilaiBulan;
  onChange: (v: NilaiBulan) => void;
  label: string;
}

export function InputBulan({ value, onChange, label }: Props) {
  return (
    <div className="input-bulan">
      <select aria-label={'Bulan ' + label} value={value.bulan} onChange={(e) => onChange({ ...value, bulan: Number(e.target.value) })}>
        {NAMA_BULAN.map((b, i) => (
          <option key={b} value={i}>
            {b}
          </option>
        ))}
      </select>
      <input
        aria-label={'Tahun ' + label}
        inputMode="numeric"
        maxLength={4}
        autoComplete="off"
        value={value.tahun}
        onChange={(e) => onChange({ ...value, tahun: e.target.value.replace(/\D/g, '') })}
      />
    </div>
  );
}
