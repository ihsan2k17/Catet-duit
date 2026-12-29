/**
 * analisa.service.js — hitungan Analisa Keuangan: simulasi DCA, cek bunga kredit kendaraan, simulasi KPR.
 * Bisa dipanggil tanpa login, jadi NGGAK boleh nyentuh spreadsheet, dan input-nya dibatasin biar nggak bisa
 * dipakai buat loop raksasa.
 */

const DCA_MAKS_BULAN = 600; // 50 tahun. Batas biar fungsi ini nggak bisa dipakai buat loop raksasa (bisa dipanggil tanpa login)
const KKB_MAKS_TAHUN = 10; // tenor maksimal. Batas biar fungsi ini nggak bisa dipakai buat loop raksasa (bisa dipanggil tanpa login)
const KPR_MAKS_TAHUN = 30; // tenor maksimal. Dibatasin karena fungsinya bisa dipanggil tanpa login
const KPR_MAKS_BUNGA = 50; // bunga / margin maksimal (% per tahun), buat nangkep salah ketik

const AnalisaService = {
  /** (Placeholder dari lu, belum diisi.) */
  flat() {},

  /**
   * Cek Bunga Kredit Kendaraan: dari cicilan yang ditawarin leasing, hitung bunganya.
   * Dipanggil dari browser tanpa login, makanya nggak boleh nyentuh spreadsheet.
   *
   * originalValue           : harga kendaraan (OTR), angka
   * downPayment             : uang muka (DP), angka
   * monthlyPayment          : cicilan per bulan, angka
   * durationYear            : tenor dalam tahun, angka bulat 1–10
   * firstInstallmentDueDate : jatuh tempo cicilan pertama, 'yyyy-mm-dd' (dari kotak tanggal browser),
   *                           'dd-mm-yyyy' atau 'dd/mm/yyyy'
   *
   * Balikin angka mentah (belum diformat, browser yang format):
   *   { loanAmount, bankPaid, totalInterest, principalMonthly, interestMonthly,
   *     percentageYear (bunga flat per tahun), percentageMonthly (bunga flat per bulan),
   *     effectivePercentageYear (bunga efektif per tahun), firstDueDate, lastDueDate ('dd-mm-yyyy'),
   *     rincian: [{ id, dueDate, periodMonth, periodYear, monthPayment, currentInstallment (total udah dibayar), remaining (sisa) }] }
   */
  kreditKendaraan(originalValue, downPayment, monthlyPayment, durationYear, firstInstallmentDueDate) {
      try {
          // 1. Ubah ke angka dulu. Dari browser bisa aja dateng sebagai teks ('6000000'), dan '6000000' + 0 = '60000000' (nyambung, bukan nambah).
          const harga = Number(originalValue);
          const dp = Number(downPayment);
          const cicilan = Number(monthlyPayment);
          const tahun = Number(durationYear);
          if (!isFinite(harga) || harga <= 0) throw new Error('Harga kendaraan harus angka lebih dari 0.');
          if (!isFinite(dp) || dp < 0) throw new Error('Uang muka harus angka 0 atau lebih.');
          if (dp >= harga) throw new Error('Uang muka harus lebih kecil dari harga kendaraan.');
          if (!isFinite(cicilan) || cicilan <= 0) throw new Error('Cicilan per bulan harus angka lebih dari 0.');
          if (!Number.isInteger(tahun) || tahun < 1 || tahun > KKB_MAKS_TAHUN) throw new Error('Tenor harus 1 sampai ' + KKB_MAKS_TAHUN + ' tahun.');

          const jatuhTempo = AnalisaService.tanggalKredit(firstInstallmentDueDate);
          if (!jatuhTempo) throw new Error('Tanggal jatuh tempo pertama nggak kebaca.');

          // 2. Ringkasan
          const jumlahBulan = tahun * 12;
          const loanAmount = harga - dp; // pokok pinjaman
          const totalPaid = cicilan * jumlahBulan; // total yang dibayar ke leasing
          const totalInterest = totalPaid - loanAmount;
          if (totalInterest < 0) throw new Error('Cicilan × tenor lebih kecil dari pokok pinjaman. Cek lagi angkanya.');
          const rateInterest = totalInterest / (loanAmount * tahun); // bunga flat per tahun

          // 3. Jadwal: cicilan ke-1 jatuh tempo di tanggal pertama, berikutnya tiap bulan di tanggal yang sama.
          //    Bulan yang harinya kurang (mis. tanggal 31 di Februari) → pakai hari terakhir bulan itu.
          const RincianTable = [];
          let CurrentInstalment = 0;
          let dueDate = null;
          for (let i = 1; i <= jumlahBulan; i++) {
              const urutanBulan = jatuhTempo.bulan - 1 + (i - 1); // 0 = bulan cicilan pertama
              const periodYear = jatuhTempo.tahun + Math.floor(urutanBulan / 12);
              const periodMonth = (urutanBulan % 12) + 1;
              const maxDay = new Date(periodYear, periodMonth, 0).getDate(); // hari terakhir bulan itu
              const hari = Math.min(jatuhTempo.hari, maxDay);
              dueDate = AnalisaService.formatTanggalKredit(hari, periodMonth, periodYear);

              CurrentInstalment = CurrentInstalment + cicilan;
              RincianTable.push({
                  id: i,
                  dueDate: dueDate,
                  periodMonth: periodMonth,
                  periodYear: periodYear,
                  monthPayment: cicilan,
                  currentInstallment: CurrentInstalment,
                  remaining: totalPaid - CurrentInstalment,
              });
          }

          return {
              loanAmount: loanAmount,
              bankPaid: totalPaid,
              totalInterest: totalInterest,
              principalMonthly: loanAmount / jumlahBulan, // porsi pokok di tiap cicilan (cara flat)
              interestMonthly: totalInterest / jumlahBulan, // porsi bunga di tiap cicilan (cara flat)
              percentageYear: AnalisaService.bulatkanKredit(rateInterest * 100),
              percentageMonthly: AnalisaService.bulatkanKredit(rateInterest * 100 / 12),
              effectivePercentageYear: AnalisaService.bulatkanKredit(AnalisaService.bungaEfektifBulanan(loanAmount, cicilan, jumlahBulan) * 12 * 100),
              firstDueDate: RincianTable[0].dueDate,
              lastDueDate: dueDate,
              rincian: RincianTable,
          };
      } catch (error) {
          console.error("Data Process: ", error);
          throw error;
      }
  },

  /**
   * Bunga efektif per bulan (cara anuitas, kayak bunga bank / KPR): cari bunga r yang bikin
   * nilai sekarang semua cicilan = pokok pinjaman. Dicari dengan cara belah dua (bisection):
   * tebak r di tengah, kalau nilainya kegedean berarti r kekecilan, begitu terus sampai ketemu.
   */
  bungaEfektifBulanan(pokok, cicilan, jumlahBulan) {
      if (cicilan * jumlahBulan <= pokok) return 0;
      let bawah = 0;
      let atas = 1; // 0% sampai 100% per bulan
      for (let k = 0; k < 100; k++) {
          const r = (bawah + atas) / 2;
          const nilaiSekarang = cicilan * (1 - Math.pow(1 + r, -jumlahBulan)) / r;
          if (nilaiSekarang > pokok) bawah = r;
          else atas = r;
      }
      return (bawah + atas) / 2;
  },

  /** 'yyyy-mm-dd', 'dd-mm-yyyy' atau 'dd/mm/yyyy' → { tahun, bulan, hari }. Tanggal ngaco (mis. 31-02) → null. */
  tanggalKredit(teks) {
      const s = String(teks || '').trim();
      let tahun, bulan, hari;
      let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
      if (m) {
          tahun = Number(m[1]); bulan = Number(m[2]); hari = Number(m[3]);
      } else {
          m = /^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/.exec(s);
          if (!m) return null;
          hari = Number(m[1]); bulan = Number(m[2]); tahun = Number(m[3]);
      }
      const cek = new Date(tahun, bulan - 1, hari);
      if (tahun < 1900 || cek.getFullYear() !== tahun || cek.getMonth() !== bulan - 1 || cek.getDate() !== hari) return null;
      return { tahun: tahun, bulan: bulan, hari: hari };
  },

  formatTanggalKredit(hari, bulan, tahun) {
      return String(hari).padStart(2, '0') + '-' + String(bulan).padStart(2, '0') + '-' + tahun;
  },

  /** Bulatin persen ke 4 angka di belakang koma. */
  bulatkanKredit(n) {
      return Math.round(n * 10000) / 10000;
  },

  dca(jsonParams, percentaseYear) {
      try {
          // 1. Return per tahun → per bulan (majemuk)
          const teksPersen = String(percentaseYear === undefined || percentaseYear === null ? '' : percentaseYear).trim();
          const persen = Number(teksPersen.replace(',', '.'));
          if (teksPersen === '' || !isFinite(persen)) throw new Error('Return per tahun harus angka, mis. 6 atau 6,32.');
          if (persen < -99 || persen > 100) throw new Error('Return per tahun harus antara -99% sampai 100%.');
          const ratePerbulan = Math.pow(1 + (persen / 100), 1 / 12) - 1;

          // 2. Rapihin tiap periode. Tanggal diubah jadi nomor bulan (tahun × 12 + bulan) biar gampang dibandingin.
          if (!Array.isArray(jsonParams) || jsonParams.length === 0) throw new Error('Isi minimal 1 periode.');
          const tampunganParams = [];
          for (let i = 0; i < jsonParams.length; i++) {
              const drJsonParams = jsonParams[i] || {};
              const ke = i + 1;
              const mulai = AnalisaService.nomorBulanDca(drJsonParams.startDate);
              const selesai = AnalisaService.nomorBulanDca(drJsonParams.endDate);
              const investment = Number(drJsonParams.investment);

              if (mulai === null || selesai === null) throw new Error('Periode ' + ke + ': bulan mulai / selesai nggak kebaca.');
              if (selesai < mulai) throw new Error('Periode ' + ke + ': bulan selesai lebih awal dari bulan mulai.');
              if (!isFinite(investment) || investment < 0) throw new Error('Periode ' + ke + ': investasi harus angka 0 atau lebih.');

              tampunganParams.push({ id: ke, mulai: mulai, selesai: selesai, investment: investment });
          }

          // 3. Urutin dari yang paling awal, terus pastiin nggak ada bulan yang masuk 2 periode
          tampunganParams.sort(function (a, b) {
              return a.mulai - b.mulai;
          });
          for (let i = 1; i < tampunganParams.length; i++) {
              const sebelum = tampunganParams[i - 1];
              const ini = tampunganParams[i];
              if (ini.mulai <= sebelum.selesai) {
                  throw new Error('Periode ' + sebelum.id + ' dan periode ' + ini.id + ' ada bulan yang dobel.');
              }
          }

          const bulanAwal = tampunganParams[0].mulai;
          const bulanAkhir = tampunganParams[tampunganParams.length - 1].selesai;
          const countMonth = bulanAkhir - bulanAwal + 1;
          if (countMonth > DCA_MAKS_BULAN) throw new Error('Maksimal ' + DCA_MAKS_BULAN + ' bulan (50 tahun) dari periode pertama sampai terakhir.');

          // 4. Hitung bulan per bulan, dari bulan paling awal sampai bulan paling akhir (termasuk yang bolong)
          let total = 0; // saldo
          let totalBunga = 0;
          let totalInvestment = 0;
          const Rincian = [];
          for (let bulan = bulanAwal; bulan <= bulanAkhir; bulan++) {
              // Cari periode yang nyakup bulan ini. Nggak ketemu = bulan bolong, setor 0.
              let periodeIni = null;
              for (let k = 0; k < tampunganParams.length; k++) {
                  if (tampunganParams[k].mulai <= bulan && bulan <= tampunganParams[k].selesai) {
                      periodeIni = tampunganParams[k];
                      break;
                  }
              }
              const currentInvest = periodeIni ? periodeIni.investment : 0;

              // Setor di awal bulan, terus saldo + setoran dapet bunga sebulan
              const bunga = (total + currentInvest) * ratePerbulan;
              total = total + currentInvest + bunga;
              totalBunga = totalBunga + bunga;
              totalInvestment = totalInvestment + currentInvest;

              Rincian.push({
                  id: bulan - bulanAwal + 1,
                  periode: String(bulan % 12 + 1).padStart(2, '0') + '-' + Math.floor(bulan / 12),
                  percentaseMonthly: Math.round(ratePerbulan * 100 * 10000) / 10000, // persen per bulan, 4 angka di belakang koma
                  investment: currentInvest,
                  rincianData: total,
                  bunga: bunga,
                  totalBunga: totalBunga,
                  totalInvestment: totalInvestment,
                  bolong: !periodeIni,
              });
          }
          return Rincian;
      } catch (error) {
          console.error("Data Error:", error);
          throw error;
      }
  },

  /** 'yyyy-MM' atau 'yyyy-MM-dd' → nomor bulan (tahun × 12 + bulan 0–11). Nggak kebaca → null. */
  nomorBulanDca(teks) {
      const cocok = /^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/.exec(String(teks || '').trim());
      if (!cocok) return null;
      const tahun = Number(cocok[1]);
      const bulan = Number(cocok[2]);
      if (bulan < 1 || bulan > 12) return null;
      return tahun * 12 + (bulan - 1);
  },

  /**
   * KPR Konvensional: bunga fixed di awal (bisa berjenjang), sisanya floating.
   * jsonParams umum + fixedRates: [{ toYear, rate }]  → jenjang fixed berurutan. Jenjang 1 mulai tahun 1,
   *                                                     jenjang berikutnya lanjut dari toYear jenjang sebelumnya.
   *                   floatingRate                   → perkiraan bunga setelah masa fixed habis (% per tahun)
   * Tambahan di hasil: balanceAfterFixed (sisa pokok pas masa fixed habis; 0 kalau fixed sampai lunas)
   */
  kprKonvensional(jsonParams) {
      try {
          const dasar = AnalisaService.dasarKpr(jsonParams);
          const fixed = Array.isArray(jsonParams.fixedRates) ? jsonParams.fixedRates : [];
          if (fixed.length === 0) throw new Error('Isi minimal 1 jenjang bunga fixed.');

          const periode = [];
          let tahunTerakhir = 0;
          for (let i = 0; i < fixed.length; i++) {
              const ke = i + 1;
              const sampai = Number(fixed[i] && fixed[i].toYear);
              const rate = AnalisaService.bungaKpr(fixed[i] && fixed[i].rate, 'Bunga fixed jenjang ' + ke);
              if (!Number.isInteger(sampai) || sampai <= tahunTerakhir) {
                  throw new Error('Jenjang ' + ke + ': "sampai tahun ke" harus lebih besar dari jenjang sebelumnya.');
              }
              if (sampai > dasar.tahun) throw new Error('Jenjang ' + ke + ': lewat dari tenor (' + dasar.tahun + ' tahun).');
              periode.push({ dariBulan: tahunTerakhir * 12 + 1, sampaiBulan: sampai * 12, rate: rate, type: 'fixed' });
              tahunTerakhir = sampai;
          }
          // Sisa tenor setelah masa fixed → floating
          if (tahunTerakhir < dasar.tahun) {
              const floating = AnalisaService.bungaKpr(jsonParams.floatingRate, 'Perkiraan bunga floating');
              periode.push({ dariBulan: tahunTerakhir * 12 + 1, sampaiBulan: dasar.jumlahBulan, rate: floating, type: 'floating' });
          }

          const hasil = AnalisaService.jadwalAnuitasKpr(dasar, periode);
          hasil.scheme = 'konvensional';
          hasil.balanceAfterFixed = tahunTerakhir < dasar.tahun ? hasil.schedule[tahunTerakhir * 12 - 1].balance : 0;
          return hasil;
      } catch (error) {
          console.error("Data Process: ", error);
          throw error;
      }
  },

  /**
   * KPR Syariah (murabahah): margin dikunci dari awal, cicilan sama sampai lunas.
   * jsonParams umum + marginRate (margin setara per tahun, %)
   * Tambahan di hasil: sellingPrice (harga jual bank = pokok + total margin)
   */
  kprSyariah(jsonParams) {
      try {
          const dasar = AnalisaService.dasarKpr(jsonParams);
          const margin = AnalisaService.bungaKpr(jsonParams.marginRate, 'Margin per tahun');
          const hasil = AnalisaService.jadwalAnuitasKpr(dasar, [{ dariBulan: 1, sampaiBulan: dasar.jumlahBulan, rate: margin, type: 'margin' }]);
          hasil.scheme = 'syariah';
          hasil.sellingPrice = hasil.loanAmount + hasil.totalInterest;
          return hasil;
      } catch (error) {
          console.error("Data Process: ", error);
          throw error;
      }
  },

  /**
   * KPR Subsidi (FLPP / Tapera): bunga fixed sampai lunas.
   * jsonParams umum + rate (% per tahun). Syarat program (batas harga, penghasilan, tenor) nggak dicek di sini.
   */
  kprSubsidi(jsonParams) {
      try {
          const dasar = AnalisaService.dasarKpr(jsonParams);
          const rate = AnalisaService.bungaKpr(jsonParams.rate, 'Bunga per tahun');
          const hasil = AnalisaService.jadwalAnuitasKpr(dasar, [{ dariBulan: 1, sampaiBulan: dasar.jumlahBulan, rate: rate, type: 'fixed' }]);
          hasil.scheme = 'subsidi';
          return hasil;
      } catch (error) {
          console.error("Data Process: ", error);
          throw error;
      }
  },

  /**
   * Cicilan Bertahap / In-House Developer: bayar langsung ke developer, bunga flat (boleh 0).
   * jsonParams umum + flatRate (% per tahun)
   */
  kprInHouse(jsonParams) {
      try {
          const dasar = AnalisaService.dasarKpr(jsonParams);
          const rate = AnalisaService.bungaKpr(jsonParams.flatRate, 'Bunga flat per tahun');
          const hasil = AnalisaService.jadwalFlatKpr(dasar, rate);
          hasil.scheme = 'inhouse';
          return hasil;
      } catch (error) {
          console.error("Data Process: ", error);
          throw error;
      }
  },

  /** Cek & rapihin isian umum. Balikin { harga, dp, pokok, tahun, jumlahBulan, bulanMulai }. */
  dasarKpr(p) {
      p = p || {};
      const harga = Number(p.originalValue);
      const dp = Number(p.downPayment);
      const tahun = Number(p.durationYear);
      if (!isFinite(harga) || harga <= 0) throw new Error('Harga rumah harus angka lebih dari 0.');
      if (!isFinite(dp) || dp < 0) throw new Error('Uang muka harus angka 0 atau lebih.');
      if (dp >= harga) throw new Error('Uang muka harus lebih kecil dari harga rumah.');
      if (!Number.isInteger(tahun) || tahun < 1 || tahun > KPR_MAKS_TAHUN) throw new Error('Tenor harus 1 sampai ' + KPR_MAKS_TAHUN + ' tahun.');
      const bulanMulai = AnalisaService.nomorBulanDca(p.startDate); // 'yyyy-MM' → nomor bulan (fungsinya ada di bagian DCA di file ini)
      if (bulanMulai === null) throw new Error('Bulan mulai cicilan nggak kebaca.');
      return { harga: harga, dp: dp, pokok: harga - dp, tahun: tahun, jumlahBulan: tahun * 12, bulanMulai: bulanMulai };
  },

  /** Bunga / margin: angka 0–50 (teks '7,5' juga boleh). */
  bungaKpr(nilai, nama) {
      const teks = String(nilai === undefined || nilai === null ? '' : nilai).trim().replace(',', '.');
      const n = Number(teks);
      if (teks === '' || !isFinite(n)) throw new Error(nama + ' harus angka, mis. 5 atau 7,5.');
      if (n < 0 || n > KPR_MAKS_BUNGA) throw new Error(nama + ' harus antara 0% sampai ' + KPR_MAKS_BUNGA + '%.');
      return n;
  },

  /** Nomor bulan (tahun × 12 + bulan 0–11) → 'MM-yyyy' */
  periodeKpr(nomor) {
      return String(nomor % 12 + 1).padStart(2, '0') + '-' + Math.floor(nomor / 12);
  },

  /**
   * Jadwal anuitas. periode: [{ dariBulan, sampaiBulan, rate, type }] (bulan ke-1 = cicilan pertama), berurutan & nyambung.
   * Tiap ganti bunga, cicilan dihitung ulang dari SISA pokok & SISA bulan (cara bank pas masuk floating):
   *   cicilan = sisa × r ÷ (1 − (1 + r)^−sisaBulan),   r = bunga per tahun ÷ 12
   * Tiap bulan: bunga = sisa × r, pokok = cicilan − bunga, sisa berkurang sebesar pokok.
   */
  jadwalAnuitasKpr(dasar, periode) {
      const phases = [];
      const schedule = [];
      let sisa = dasar.pokok;
      let totalBayar = 0;

      for (let f = 0; f < periode.length; f++) {
          const fase = periode[f];
          const r = fase.rate / 100 / 12;
          const sisaBulan = dasar.jumlahBulan - fase.dariBulan + 1;
          const cicilan = r === 0 ? sisa / sisaBulan : sisa * r / (1 - Math.pow(1 + r, -sisaBulan));
          phases.push({
              fromMonth: fase.dariBulan,
              toMonth: fase.sampaiBulan,
              startPeriod: AnalisaService.periodeKpr(dasar.bulanMulai + fase.dariBulan - 1),
              endPeriod: AnalisaService.periodeKpr(dasar.bulanMulai + fase.sampaiBulan - 1),
              rate: fase.rate,
              payment: cicilan,
              type: fase.type,
          });

          for (let b = fase.dariBulan; b <= fase.sampaiBulan; b++) {
              const bunga = sisa * r;
              let pokok = cicilan - bunga;
              let bayar = cicilan;
              if (b === dasar.jumlahBulan) {
                  // Bulan terakhir: lunasin semua sisa (biar nggak nyisa receh karena pembulatan)
                  pokok = sisa;
                  bayar = sisa + bunga;
              }
              sisa = sisa - pokok;
              totalBayar = totalBayar + bayar;
              schedule.push({
                  id: b,
                  period: AnalisaService.periodeKpr(dasar.bulanMulai + b - 1),
                  rate: fase.rate,
                  payment: bayar,
                  principal: pokok,
                  interest: bunga,
                  balance: Math.max(sisa, 0),
              });
          }
      }

      return {
          loanAmount: dasar.pokok,
          totalPaid: totalBayar,
          totalInterest: totalBayar - dasar.pokok,
          firstPeriod: schedule[0].period,
          lastPeriod: schedule[schedule.length - 1].period,
          phases: phases,
          schedule: schedule,
      };
  },

  /**
   * Jadwal flat: bunga dihitung dari pokok AWAL tiap bulan.
   *   cicilan = (pokok + pokok × bunga × tenor) ÷ jumlah bulan
   * Sisa pokok berkurang rata tiap bulan.
   */
  jadwalFlatKpr(dasar, rate) {
      const n = dasar.jumlahBulan;
      const pokokPerBulan = dasar.pokok / n;
      const bungaPerBulan = dasar.pokok * (rate / 100) / 12;
      const cicilan = pokokPerBulan + bungaPerBulan;
      const schedule = [];
      for (let b = 1; b <= n; b++) {
          schedule.push({
              id: b,
              period: AnalisaService.periodeKpr(dasar.bulanMulai + b - 1),
              rate: rate,
              payment: cicilan,
              principal: pokokPerBulan,
              interest: bungaPerBulan,
              balance: b === n ? 0 : dasar.pokok - pokokPerBulan * b,
          });
      }
      return {
          loanAmount: dasar.pokok,
          totalPaid: cicilan * n,
          totalInterest: bungaPerBulan * n,
          firstPeriod: schedule[0].period,
          lastPeriod: schedule[n - 1].period,
          phases: [{
              fromMonth: 1, toMonth: n, startPeriod: schedule[0].period, endPeriod: schedule[n - 1].period,
              rate: rate, payment: cicilan, type: 'flat',
          }],
          schedule: schedule,
      };
  },
};
