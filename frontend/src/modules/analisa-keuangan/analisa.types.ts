/** Tipe data Analisa Keuangan. Bentuknya ngikut src/modules/analisa-keuangan/analisa.service.js */

/* ---------- Simulasi DCA: CalculationDataCostAveragingAllVariance(params, persen) ---------- */

/** 1 periode setoran. Tanggal 'yyyy-MM'. */
export interface PeriodeDca {
  startDate: string;
  endDate: string;
  investment: number;
}

/** 1 baris hasil = 1 bulan. periode 'MM-yyyy'. */
export interface BulanDca {
  id: number;
  periode: string;
  percentaseMonthly: number;
  investment: number;
  rincianData: number; // saldo akhir bulan
  bunga: number;
  totalBunga: number;
  totalInvestment: number;
  bolong: boolean; // bulan ini nggak setor
}

/* ---------- Cek Bunga Kredit Kendaraan: CalculationKreditKendaraanBermotor(...) ---------- */

export interface HasilKreditKendaraan {
  loanAmount: number;
  bankPaid: number;
  totalInterest: number;
  principalMonthly: number;
  interestMonthly: number;
  percentageYear: number;
  percentageMonthly: number;
  effectivePercentageYear: number;
  firstDueDate: string; // 'dd-MM-yyyy'
  lastDueDate: string;
  rincian: { id: number; dueDate: string; monthPayment: number; currentInstallment: number; remaining: number }[];
}

/* ---------- Simulasi KPR: CalculationKpr<Skema>(params) ---------- */

export type KeySkemaKpr = 'konvensional' | 'syariah' | 'subsidi' | 'inhouse';

export interface ParamKpr {
  originalValue: number;
  downPayment: number;
  durationYear: number;
  startDate: string; // 'yyyy-MM'
  fixedRates?: { toYear: number; rate: number }[]; // konvensional
  floatingRate?: number; // konvensional (kalau fixed belum nutup tenor)
  marginRate?: number; // syariah
  rate?: number; // subsidi
  flatRate?: number; // in-house
}

export interface FaseKpr {
  type: 'fixed' | 'floating' | 'margin' | 'flat' | string;
  rate: number;
  payment: number;
  fromMonth: number;
  toMonth: number;
  startPeriod: string; // 'MM-yyyy'
  endPeriod: string;
}

export interface HasilKpr {
  scheme: KeySkemaKpr;
  loanAmount: number;
  totalPaid: number;
  totalInterest: number;
  firstPeriod: string;
  lastPeriod: string;
  phases: FaseKpr[];
  schedule: { id: number; period: string; rate: number; payment: number; principal: number; interest: number; balance: number }[];
  balanceAfterFixed?: number; // konvensional
  sellingPrice?: number; // syariah
}
