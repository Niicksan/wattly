export interface ConsumptionEntry {
  id: string;
  month: string;               // "2025-01"
  year: number;
  invoiceDate?: string;        // e.g. "25.11.2025"
  meteringPeriod?: string;     // e.g. "01.10.2025 - 31.10.2025"
  consumptionKwh: number;      // total (day + night)
  dayConsumptionKwh?: number;  // day tariff consumption
  nightConsumptionKwh?: number;// night tariff consumption
  dayPricePerKwh?: number;     // day price per kWh
  nightPricePerKwh?: number;   // night price per kWh
  amountDue?: number;          // total amount due
  currency?: string;           // e.g. "EUR"
  sourceFile?: string;         // original PDF filename
  importedAt: string;          // ISO timestamp
}

// Output from parseSimpleInvoice
export interface SimpleInvoice {
  invoiceDate: string | null;
  meteringPeriod: string | null;
  dayConsumptionKwh: number | null;
  nightConsumptionKwh: number | null;
  dayPricePerKwh: number | null;
  nightPricePerKwh: number | null;
  totalConsumption: number | null;
  amountDue: number | null;
  // Meter readings (Старо/Ново)
  dayOldReading: number | null;
  dayNewReading: number | null;
  nightOldReading: number | null;
  nightNewReading: number | null;
  rawText: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}
