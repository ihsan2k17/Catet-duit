/**
 * analisa.controller.js — aksi API Analisa Keuangan. Publik (bisa dari layar login, tanpa token).
 */
const AnalisaController = {
  /** jsonParams: [{ startDate: 'yyyy-MM', endDate: 'yyyy-MM', investment }], percentaseYear: return per tahun (%) */
  dca(jsonParams, percentaseYear) {
    return AnalisaService.dca(jsonParams, percentaseYear);
  },

  kreditKendaraan(originalValue, downPayment, monthlyPayment, durationYear, firstInstallmentDueDate) {
    return AnalisaService.kreditKendaraan(originalValue, downPayment, monthlyPayment, durationYear, firstInstallmentDueDate);
  },

  kprKonvensional(jsonParams) {
    return AnalisaService.kprKonvensional(jsonParams);
  },

  kprSyariah(jsonParams) {
    return AnalisaService.kprSyariah(jsonParams);
  },

  kprSubsidi(jsonParams) {
    return AnalisaService.kprSubsidi(jsonParams);
  },

  kprInHouse(jsonParams) {
    return AnalisaService.kprInHouse(jsonParams);
  },
};
