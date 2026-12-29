/**
 * belajar-struk.service.js — lapisan "belajar" buat baca struk di halaman Transaksi.
 *
 * Aturan (regex) di struk.parser.js tetap jalan duluan. File ini nambahin:
 *
 *  1. CATATAN KOREKSI
 *     Pas struk dibaca, hasil tebakannya disimpen sementara (cache, 6 jam) + dapet "bacaId".
 *     Pas lu klik Simpan, server ngebandingin tebakan vs yang beneran disimpen, terus nyatet ke sheet
 *     "Log Baca": teks OCR (data pribadi disamarin), tebakan, hasil akhir, field mana yang salah.
 *     Itu bahan belajar model. Log Baca maksimal LOG_MAKS (1000) baris data: tiap nambah baris baru dan
 *     kelebihan, baris paling atas (paling lama) dihapus, sisanya naik. Sheet belum ada → dibikin otomatis.
 *
 *  2. NAIVE BAYES KATEGORI STRUK (kategori.model.js)
 *     Mode bayangan: model nebak diem-diem & dicatat. Baru dipakai beneran kalau di N struk terakhir
 *     akurasinya lebih bagus dari aturan lama (lihat statusModel).
 *     Layar m-banking cuma diambil catatan + tujuannya (StrukParser.teksKategori).
 *     Bisa dipaksa nyala / mati lewat sheet settings, key "Struk:ModelKategori".
 *
 * Cek perkembangan: jalanin laporanBelajar() dari editor Apps Script, hasilnya di log eksekusi.
 */

const BELAJAR_TRANSAKSI = {
  LOG_MAKS: 1000, // Log Baca nyimpen maksimal 1000 baris data (+ 1 header); yang paling lama dihapus
  LOG_DIBACA: 1000, // baris log terakhir yang dibaca buat belajar
  MIN_CONTOH: 10, // minimal struk yang udah dinilai sebelum model boleh dipakai otomatis
  EVALUASI: 30, // akurasi dihitung dari N struk terakhir
  YAKIN_MIN: 0.7, // model cuma dipakai kalau yakin >= 70%
  MIN_DOK_KATEGORI: 3, // kategori tebakan minimal punya 3 contoh
  MIN_BEDA: 3, // model baru dianggap terbukti kalau udah minimal 3x mutusin beda dari aturan
};

const BelajarStrukService = {
  /**
   * Dipanggil TransaksiService.simpan (lewat catatHasilBaca) setelah data masuk → 1 baris di Log Baca.
   * akhir = yang beneran disimpen. Nggak pernah throw: kalau gagal, penyimpanan tetap sukses.
   */
  catatHasilBaca(user, bacaId, akhir) {
    try {
      const ada = BelajarService.ambilSementara(user, bacaId, 'struk');
      if (!ada) return;
      const baca = ada.baca;
      BelajarRepository.tulisLog(CONFIG.SHEETS.LOGBACA, {
        'waktu': new Date(),
        'user': baca.email,
        'sumber': 'struk',
        'baca id': String(bacaId),
        'teks': Util.teksAman(baca.teks, BELAJAR_UMUM.TEKS_MAKS),
        'tebakan': JSON.stringify(baca.tebakan),
        'hasil akhir': JSON.stringify(akhir),
        'field salah': BelajarStrukService.fieldSalah(baca.tebakan || {}, akhir || {}).join(', '),
      }, BELAJAR_TRANSAKSI.LOG_MAKS);
      BelajarRepository.hapusSementara(ada.kunci); // 1 hasil baca = 1 catatan
    } catch (e) {
      console.warn('BelajarStrukService.catatHasilBaca: ' + e.message);
    }
  },

  /** Field struk yang tebakannya salah. Tipe cuma dinilai kalau tebakannya ada (catatan lama belum nebak tipe). */
  fieldSalah(t, a) {
    const pasangan = [['jumlah', 'jumlah'], ['tanggal', 'tanggal'], ['kategori', 'kategori']];
    if (t.tipe) pasangan.push(['tipe', 'tipe']);
    return BelajarService.fieldBeda(pasangan, t, a);
  },

  /** Catatan struk 1 user di Log Baca. Baris "saham" sisa versi lama dilewat. */
  bacaLog(email) {
    return BelajarRepository.bacaLog(CONFIG.SHEETS.LOGBACA, email, BELAJAR_TRANSAKSI.LOG_DIBACA, (r, kol) => String(r[kol('sumber')] || 'struk') === 'struk');
  },

  /**
   * Model boleh dipakai beneran?
   *  - setting "Struk:ModelKategori" = mati → nggak; aktif → selalu
   *  - otomatis (default) → kalau di N struk terakhir keputusan hybrid LEBIH akurat dari aturan, dan model udah
   *    minimal MIN_BEDA kali mutusin beda dari aturan. Seri nggak cukup: kalau model belum pernah mutusin apa-apa,
   *    akurasinya pasti sama persis kayak aturan, dan itu bukan bukti model bagus.
   * Struk uang masuk (Pemasukan) nggak dinilai: model cuma nebak kategori pengeluaran.
   */
  statusModel(log) {
    let mode = 'otomatis';
    try {
      mode = String(SettingsRepository.ambil('Struk:ModelKategori') || 'otomatis').trim().toLowerCase();
    } catch (e) {}
    const dinilai = (log || [])
      .filter((l) => l.akhir && l.akhir.kategori && l.akhir.tipe !== 'Pemasukan' && l.tebakan && 'kategoriHybrid' in l.tebakan)
      .slice(-BELAJAR_TRANSAKSI.EVALUASI);
    const akurasi = (field) => (dinilai.length ? dinilai.filter((l) => (l.tebakan[field] || '') === l.akhir.kategori).length / dinilai.length : 0);
    const hasil = {
      mode: mode,
      contoh: dinilai.length,
      beda: dinilai.filter((l) => (l.tebakan.kategoriHybrid || '') !== (l.tebakan.kategoriAturan || '')).length,
      akurasiHybrid: Math.round(akurasi('kategoriHybrid') * 100) / 100,
      akurasiAturan: Math.round(akurasi('kategoriAturan') * 100) / 100,
    };
    if (mode === 'mati') return Object.assign(hasil, { pakai: false, status: 'mati' });
    if (mode === 'aktif') return Object.assign(hasil, { pakai: true, status: 'aktif' });
    const terbukti = dinilai.length >= BELAJAR_TRANSAKSI.MIN_CONTOH && hasil.beda >= BELAJAR_TRANSAKSI.MIN_BEDA &&
      hasil.akurasiHybrid > hasil.akurasiAturan;
    return Object.assign(hasil, { pakai: terbukti, status: terbukti ? 'aktif' : 'bayangan' });
  },

  /**
   * Dipakai StrukService.baca: tebakan aturan (StrukParser) + model → kategori yang dipakai.
   * Balikin { dipakai: { kategori, dari, yakin }, catatan: {...buat Log Baca}, status }
   */
  kategoriHybrid(user, teks, aturan, kategoriList, riwayat) {
    let model = { kategori: '', yakin: 0, contoh: 0 };
    let hybrid = aturan;
    let status = { pakai: false, status: 'mati', contoh: 0 };
    try {
      const log = BelajarStrukService.bacaLog(BelajarService.email(user));
      status = BelajarStrukService.statusModel(log);
      if (status.status !== 'mati') {
        // Teks log dipotong sama kayak teks yang ditebak (layar bank → catatan + tujuan doang, StrukParser.teksKategori)
        const logBelajar = log.map((l) => Object.assign({}, l, { teks: StrukParser.teksKategori(l.teks) }));
        model = KategoriModel.prediksi(KategoriModel.latih(kategoriList, riwayat, logBelajar), teks);
        hybrid = KategoriModel.putuskan(aturan, model);
      }
    } catch (e) {
      console.warn('BelajarStrukService.kategoriHybrid: ' + e.message);
    }
    const dipakai = status.pakai ? hybrid : aturan;
    return {
      dipakai: { kategori: dipakai.kategori || '', dari: dipakai.dari || '', yakin: dipakai.yakin || 0 },
      catatan: {
        kategoriAturan: aturan.kategori || '',
        kategoriModel: model.kategori,
        kategoriModelYakin: model.yakin,
        kategoriHybrid: hybrid.kategori || '',
      },
      status: { status: status.status, contoh: status.contoh },
    };
  },

  /** Ringkasan Log Baca struk + status model per user (baris-baris teks buat log eksekusi). */
  laporan() {
    const rows = BelajarRepository.semuaBarisLog(CONFIG.SHEETS.LOGBACA);
    if (!rows) return ['Log Baca masih kosong. Pakai baca struk terus Simpan dulu.'];
    const per = BelajarService.ringkasLog(rows, (r, kol) => String(r[kol('sumber')] || 'struk') === 'struk');
    if (!Object.keys(per).length) return ['Belum ada catatan struk di Log Baca.'];
    const hasil = [];
    Object.keys(per).forEach((email) => {
      hasil.push(email + ' | struk: ' + BelajarService.teksRingkasLog(per[email]));
      const st = BelajarStrukService.statusModel(BelajarStrukService.bacaLog(email));
      hasil.push('  Model kategori: ' + st.status + ' (dinilai ' + st.contoh + ' struk, hybrid ' + Math.round(st.akurasiHybrid * 100) +
          '% vs aturan ' + Math.round(st.akurasiAturan * 100) + '%, model beda dari aturan ' + st.beda + 'x; aktif kalau minimal ' +
          BELAJAR_TRANSAKSI.MIN_CONTOH + ' struk, beda minimal ' + BELAJAR_TRANSAKSI.MIN_BEDA + 'x, dan hybrid lebih akurat)');
    });
    return hasil;
  },
};
