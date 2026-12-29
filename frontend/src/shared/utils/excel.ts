/**
 * Bikin file Excel (.xlsx) langsung di browser, tanpa library.
 * Dipakai buat template upload & file hasil upload (Reksadana, Saham).
 * Isinya teknis (format zip + XML-nya Excel), nggak perlu dibaca buat ngerti alur halaman.
 *
 *   const blob = bikinXlsx([{ nama: 'Sheet1', baris: [['a', 1], ['b', 2]] }]);
 *   unduh(blob, 'contoh.xlsx');
 * Sel: teks / angka / { v: nilai, s: GAYA.rupiah } / { tgl: 'yyyy-mm-dd' }
 */

/** Gaya sel (urutan = cellXfs di styles.xml) */
export const GAYA = { biasa: 0, judul: 1, tanggal: 2, rupiah: 3, berhasil: 4, gagal: 5, desimal: 6 } as const;

export type Sel = string | number | null | undefined | { v: string | number; s?: number } | { tgl: string; s?: number };

export interface SheetExcel {
  nama: string;
  baris: Sel[][];
  kolom?: { lebar: number; gaya?: number }[];
  /** Baris pertama dibekuin (judul kolom tetap kelihatan pas scroll) */
  beku?: boolean;
  /** Dropdown pilihan: sqref 'B2:B1001', formula 'Daftar!$A$2:$A$5' */
  pilihan?: { sqref: string; formula: string; pesan: string }[];
}

const TABEL_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TABEL_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** [{ nama, isi (teks) }] → Blob zip (tanpa kompresi) */
function bikinZip(files: { nama: string; isi: string }[], tipe: string): Blob {
  const enc = new TextEncoder();
  const now = new Date();
  const jam = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const tgl = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const bagian: Uint8Array[] = [];
  const pusat: Uint8Array[] = [];
  let offset = 0;
  const tulis = (dv: DataView, isian: [number, number, 2 | 4][]) =>
    isian.forEach(([o, v, n]) => (n === 4 ? dv.setUint32(o, v, true) : dv.setUint16(o, v, true)));

  files.forEach((f) => {
    const nama = enc.encode(f.nama);
    const isi = enc.encode(f.isi);
    const crc = crc32(isi);
    const lokal = new DataView(new ArrayBuffer(30));
    tulis(lokal, [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, jam, 2], [12, tgl, 2], [14, crc, 4], [18, isi.length, 4], [22, isi.length, 4], [26, nama.length, 2], [28, 0, 2]]);
    bagian.push(new Uint8Array(lokal.buffer), nama, isi);
    const c = new DataView(new ArrayBuffer(46));
    tulis(c, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, jam, 2], [14, tgl, 2], [16, crc, 4], [20, isi.length, 4], [24, isi.length, 4], [28, nama.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, offset, 4]]);
    pusat.push(new Uint8Array(c.buffer), nama);
    offset += 30 + nama.length + isi.length;
  });
  const ukuranPusat = pusat.reduce((a, x) => a + x.length, 0);
  const akhir = new DataView(new ArrayBuffer(22));
  tulis(akhir, [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, ukuranPusat, 4], [16, offset, 4], [20, 0, 2]]);
  return new Blob([...bagian, ...pusat, new Uint8Array(akhir.buffer)] as BlobPart[], { type: tipe });
}

const escXml = (s: unknown) =>
  String(s)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function hurufKolom(n: number): string {
  let s = '';
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

const KEPALA_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const STYLES_XML =
  KEPALA_XML +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.0000"/></numFmts>' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFDCE8F5"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFE6F4EA"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFDECEA"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="7">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/>' +
  '<xf numFmtId="0" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1"/>' +
  '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

/** 'yyyy-mm-dd' → nomor tanggal Excel */
function serialTanggal(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
}

function xmlSel(sel: Sel, ref: string): string {
  if (sel === null || sel === undefined || sel === '') return '';
  let v: string | number;
  let s = 0;
  if (typeof sel === 'object') {
    if ('tgl' in sel) {
      v = serialTanggal(sel.tgl);
      s = sel.s || GAYA.tanggal;
    } else {
      v = sel.v;
      s = sel.s || 0;
    }
  } else {
    v = sel;
  }
  const gaya = s ? ' s="' + s + '"' : '';
  if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + gaya + '><v>' + v + '</v></c>';
  return '<c r="' + ref + '"' + gaya + ' t="inlineStr"><is><t xml:space="preserve">' + escXml(v) + '</t></is></c>';
}

export function bikinXlsx(sheets: SheetExcel[]): Blob {
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const XML = KEPALA_XML;
  const files = [
    {
      nama: '[Content_Types].xml',
      isi:
        XML +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') +
        '</Types>',
    },
    {
      nama: '_rels/.rels',
      isi: XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + NS_R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    },
    {
      nama: 'xl/workbook.xml',
      isi: XML + '<workbook xmlns="' + NS + '" xmlns:r="' + NS_R + '"><sheets>' + sheets.map((sh, i) => '<sheet name="' + escXml(sh.nama) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>',
    },
    {
      nama: 'xl/_rels/workbook.xml.rels',
      isi:
        XML +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + NS_R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
        '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + NS_R + '/styles" Target="styles.xml"/></Relationships>',
    },
    { nama: 'xl/styles.xml', isi: STYLES_XML },
  ];
  sheets.forEach((sh, i) => {
    const pilihan = sh.pilihan || [];
    files.push({
      nama: 'xl/worksheets/sheet' + (i + 1) + '.xml',
      isi:
        XML +
        '<worksheet xmlns="' + NS + '">' +
        (sh.beku ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '') +
        (sh.kolom ? '<cols>' + sh.kolom.map((k, c) => '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + k.lebar + '" customWidth="1"' + (k.gaya ? ' style="' + k.gaya + '"' : '') + '/>').join('') + '</cols>' : '') +
        '<sheetData>' + sh.baris.map((row, r) => '<row r="' + (r + 1) + '">' + row.map((sel, c) => xmlSel(sel, hurufKolom(c + 1) + (r + 1))).join('') + '</row>').join('') + '</sheetData>' +
        (pilihan.length
          ? '<dataValidations count="' + pilihan.length + '">' +
            pilihan.map((p) => '<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Nggak ada di daftar" error="' + escXml(p.pesan) + '" sqref="' + p.sqref + '"><formula1>' + escXml(p.formula) + '</formula1></dataValidation>').join('') +
            '</dataValidations>'
          : '') +
        '</worksheet>',
    });
  });
  return bikinZip(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

/** Download blob sebagai file. */
export function unduh(blob: Blob, nama: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Cap waktu buat nama file: '2026-12-17 1530' */
export function capWaktu(): string {
  const d = new Date();
  const dua = (n: number) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + dua(d.getMonth() + 1) + '-' + dua(d.getDate()) + ' ' + dua(d.getHours()) + dua(d.getMinutes());
}

/** Sel judul kolom (tebal, latar biru muda) */
export const judul = (teks: string): Sel => ({ v: teks, s: GAYA.judul });
/** Sel status upload: hijau "Berhasil" / merah "Gagal" */
export const selStatus = (status: string): Sel => ({ v: status, s: status === 'Berhasil' ? GAYA.berhasil : GAYA.gagal });
