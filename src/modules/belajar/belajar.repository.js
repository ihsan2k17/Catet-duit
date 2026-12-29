/**
 * belajar.repository.js — tempat nyimpen catatan belajar:
 *  - hasil baca sementara (CacheService, 6 jam) nunggu lu klik Simpan
 *  - sheet log: Log Baca (struk), Log Baca Saham, Log Baca Reksadana
 */
const BelajarRepository = {
  simpanSementara(id, isi) {
    CacheService.getScriptCache().put('baca:' + id, JSON.stringify(isi), BELAJAR_UMUM.CACHE_DETIK);
  },

  /** Isi mentah (teks JSON) hasil baca sementara, atau null. */
  ambilSementara(kunci) {
    return CacheService.getScriptCache().get(kunci);
  },

  hapusSementara(kunci) {
    CacheService.getScriptCache().remove(kunci);
  },

  /**
   * Tulis 1 baris ke sheet log (def = CONFIG.SHEETS.xxx). Kolom dicocokin dari nama header, jadi urutan bebas.
   * Sheet belum ada → dibikin. Baris data lebih dari maks → yang paling atas (paling lama) dihapus, sisanya naik.
   */
  tulisLog(def, isi, maks) {
    const ss = SheetRepository.spreadsheet();
    const sh = ss.getSheetByName(def.name) || SheetRepository.siapkanSheet(ss, def);
    const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((x) => String(x).trim().toLowerCase());
    const baris = new Array(h.length).fill('');
    Object.keys(isi).forEach((k) => {
      if (h.indexOf(k) >= 0) baris[h.indexOf(k)] = isi[k];
    });
    sh.appendRow(baris);

    const lebih = sh.getLastRow() - 1 - maks;
    if (lebih > 0) sh.deleteRows(2, lebih);
  },

  /**
   * Baris log terakhir (maks n) milik 1 user dari sheet def, paling lama → paling baru:
   * [{ teks, tebakan, akhir, salah }]. saring(baris, kol) opsional. Sheet belum ada → [].
   */
  bacaLog(def, email, n, saring) {
    const sh = SheetRepository.sheet(def.name);
    if (!sh || sh.getLastRow() < 2) return [];
    const kolom = sh.getLastColumn();
    const h = sh.getRange(1, 1, 1, kolom).getValues()[0].map((x) => String(x).trim().toLowerCase());
    const awal = Math.max(2, sh.getLastRow() - n + 1);
    const rows = sh.getRange(awal, 1, sh.getLastRow() - awal + 1, kolom).getValues();
    const kol = (nama) => h.indexOf(nama);
    const json = (s) => {
      try { return JSON.parse(String(s || '{}')); } catch (e) { return {}; }
    };
    return rows
      .filter((r) => String(r[kol('user')]).trim().toLowerCase() === email && (!saring || saring(r, kol)))
      .map((r) => ({
        teks: String(r[kol('teks')] || ''),
        tebakan: json(r[kol('tebakan')]),
        akhir: json(r[kol('hasil akhir')]),
        salah: String(r[kol('field salah')] || ''),
      }));
  },

  /** Semua isi sheet log (baris 0 = header) buat laporan, atau null kalau masih kosong / belum ada. */
  semuaBarisLog(def) {
    const sh = SheetRepository.sheet(def.name);
    if (!sh || sh.getLastRow() < 2) return null;
    return sh.getDataRange().getValues();
  },
};
