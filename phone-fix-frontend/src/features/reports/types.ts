export type PeriodPreset = 'today' | '7d' | 'month' | 'prev' | 'custom';
export type ChannelFilter = 'ALL' | 'EFECTIVO' | 'QR';

export interface ReportEvolutionPoint {
  label: string;
  revenue: number;
  netProfit: number;
}

export interface ReportRankItem {
  name: string;
  count: number;
  isApple: boolean;
}

export interface ReportSpeedBucket {
  label: string;
  count: number;
  colorKey: string;
}

export interface ReportTechnicianStat {
  name: string;
  repairedCount: number;
  deliveredCount: number;
  avgRepairHours: number;
}

export interface WorkshopReportsData {
  dateFrom: string;
  dateTo: string;
  totalRevenue: number;
  workshopRevenue: number;
  posRevenue: number;
  totalExpenses: number;
  netProfit: number;
  marginPercent: number;
  cashTotal: number;
  qrTotal: number;
  avgRepairHours: number;
  avgRepairHoursApple: number;
  avgRepairHoursOther: number;
  deliveredCount: number;
  repairedCount: number;
  unrepairedCount: number;
  rejectedCount: number;
  abandonedCount: number;
  successRate: number;
  avgTicket: number;
  pendingSupplierDebt: number;
  appleSharePercent: number;
  sameDayPercent: number;
  evolution: ReportEvolutionPoint[];
  topBrands: ReportRankItem[];
  topIphoneModels: ReportRankItem[];
  speedBuckets: ReportSpeedBucket[];
  technicians: ReportTechnicianStat[];
}

export const fmtBs = (v: number) =>
  `Bs. ${Number(v || 0).toLocaleString('es-BO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;

export const fmtHours = (h: number) => {
  if (!h || h <= 0) return '0 h';
  if (h >= 48) return `${(h / 24).toFixed(1)} d`;
  return `${h.toFixed(1)} h`;
};
