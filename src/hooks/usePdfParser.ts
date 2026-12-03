import { useState, useCallback } from 'react';
import { parseSimpleInvoice } from '../lib/parser';
import type { SimpleInvoice, ConsumptionEntry } from '../types';

export function usePdfParser() {
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parse = useCallback(async (file: File): Promise<{ invoice: SimpleInvoice }> => {
    setIsParsing(true);
    setError(null);

    try {
      const invoice = await parseSimpleInvoice(file);
      return { invoice };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse PDF';
      setError(message);
      return { invoice: { invoiceDate: null, meteringPeriod: null, dayConsumptionKwh: null, nightConsumptionKwh: null, dayPricePerKwh: null, nightPricePerKwh: null, totalConsumption: null, amountDue: null, dayOldReading: null, dayNewReading: null, nightOldReading: null, nightNewReading: null, rawText: '' } };
    } finally {
      setIsParsing(false);
    }
  }, []);

  return {
    parse,
    isParsing,
    error,
    clearError: () => setError(null),
  };
}

export function invoiceToEntry(invoice: SimpleInvoice, sourceFile: string): ConsumptionEntry {
  // Use the invoice date to determine the month
  const year = invoice.invoiceDate ? parseInt(invoice.invoiceDate.split('.')[2]) : 2025;
  const month = invoice.invoiceDate ? parseInt(invoice.invoiceDate.split('.')[1]) : 1;

  // Total consumption = day + night
  const dayKwh = invoice.dayConsumptionKwh || 0;
  const nightKwh = invoice.nightConsumptionKwh || 0;
  const totalConsumption = dayKwh + nightKwh;

  return {
    id: Math.random().toString(36).substring(2, 11),
    month: `${year}-${String(month).padStart(2, '0')}`,
    year,
    invoiceDate: invoice.invoiceDate || undefined,
    meteringPeriod: invoice.meteringPeriod || undefined,
    consumptionKwh: totalConsumption,
    dayConsumptionKwh: dayKwh > 0 ? dayKwh : undefined,
    nightConsumptionKwh: nightKwh > 0 ? nightKwh : undefined,
    dayPricePerKwh: invoice.dayPricePerKwh || undefined,
    nightPricePerKwh: invoice.nightPricePerKwh || undefined,
    amountDue: invoice.amountDue || undefined,
    currency: 'EUR',
    sourceFile,
    importedAt: new Date().toISOString(),
  };
}
