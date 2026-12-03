import * as pdfjsLib from 'pdfjs-dist';
import iconv from 'iconv-lite';
import { createWorker } from 'tesseract.js';

pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';

export interface SimpleInvoiceData {
  invoiceDate: string | null;
  meteringPeriod: string | null;
  dayConsumptionKwh: number | null;
  nightConsumptionKwh: number | null;
  dayPricePerKwh: number | null;
  nightPricePerKwh: number | null;
  totalConsumption: number | null;
  amountDue: number | null;
  // Meter readings (Старо/Ново) for debugging/validation
  dayOldReading: number | null;
  dayNewReading: number | null;
  nightOldReading: number | null;
  nightNewReading: number | null;
  method: 'text' | 'iconv' | 'ocr';
  rawText: string;
}

// 1. Вадене на текст от PDF-а с подреждане по редове (y) и колони (x)
async function extractTextFromPdf(arrayBuffer: ArrayBuffer): Promise<string> {
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const lines: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const byY = new Map<number, { x: number; str: string }[]>();

    for (const item of content.items as any[]) {
      if (!item.str?.trim()) continue;
      const y = Math.round(item.transform[5] / 5) * 5;
      if (!byY.has(y)) byY.set(y, []);
      byY.get(y)!.push({ x: item.transform[4], str: item.str.trim() });
    }

    for (const y of Array.from(byY.keys()).sort((a, b) => b - a)) {
      const row = byY
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(' ');
      lines.push(row);
    }
  }

  return lines.join('\n');
}

// 2. Опит за оправяне с iconv-lite (ако е счупен CP1251)
const encodings = ['macintosh', 'win1252', 'latin1'] as const;
const charToByte = new Map<string, number>();
for (const enc of encodings) {
  for (let b = 0; b <= 255; b++) {
    const ch = iconv.decode(Buffer.from([b]), enc);
    if (!charToByte.has(ch)) charToByte.set(ch, b);
  }
}

function tryFixWithIconv(text: string): string {
  const bytes: number[] = [];
  for (const ch of text) {
    if (charToByte.has(ch)) bytes.push(charToByte.get(ch)!);
    else if (ch.charCodeAt(0) <= 255) bytes.push(ch.charCodeAt(0));
    else bytes.push(0x3f);
  }
  return iconv.decode(Buffer.from(bytes), 'cp1251');
}

// Проверка дали текстът е четим български текст за фактура
function isReadableInvoiceText(text: string): boolean {
  const questionMarks = (text.match(/\?/g) || []).length;
  const weirdChars = (text.match(/[≈√Œ¬‡˙„”]/g) || []).length;
  const cyrillicCount = (text.match(/[а-яА-Я]/g) || []).length;
  const hasKeywords = /фактура|дневна|нощна|сума\s+за\s+плащане|квтч/i.test(text);

  return cyrillicCount > 30 && questionMarks < 15 && weirdChars < 10 && hasKeywords;
}

// 3. OCR fallback през canvas + tesseract.js (български 'bul')
async function extractTextWithOcr(arrayBuffer: ArrayBuffer): Promise<string> {
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const worker = await createWorker('bul');
  const pageTexts: string[] = [];

  try {
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 2.0 });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      await page.render({ canvasContext: ctx, viewport }).promise;
      const {
        data: { text },
      } = await worker.recognize(canvas);
      pageTexts.push(text);
    }
  } finally {
    await worker.terminate();
  }

  return pageTexts.join('\n');
}

// 4. Извличане на нужните данни само от текущата фактура
function extractFieldsFromText(rawText: string) {
  // Режем преди "Потребление за предходни периоди", за да не взимаме стари месеци
  const mainPart = rawText.split(/Потребление за предходни периоди/i)[0];
  // Фикс само за десетични числа с разбити точки/запетаи (напр. "5 5 . 8 0" -> "55.80")
  // НЕ слепваме обикновени цифри с интервали, за да не счупим 5-цифрените показания
  const clean = mainPart
    .replace(/(\d)\s*\.(\s*\d)/g, '$1.$2')
    .replace(/(\d)\s*,(\s*\d)/g, '$1.$2');

  // --- Invoice Date ---
  let invoiceDate: string | null = null;
  const invoiceDatePatterns = [
    /Фактура[^\n]*?от\s+дата\s+(\d{2}\.\d{2}\.\d{4})/i,
    /Фактура\s*№?\s*\S*\s+от\s+(\d{2}\.\d{2}\.\d{4})/i,
    /от\s+дата\s+(\d{2}\.\d{2}\.\d{4})/i,
  ];
  const topLines = clean.split('\n').slice(0, 30).join('\n');
  for (const pattern of invoiceDatePatterns) {
    const match = topLines.match(pattern);
    if (match?.[1]) {
      invoiceDate = match[1];
      break;
    }
  }

  // --- Metering Period ---
  const periodMatch = clean.match(
    /периода?\s+от\s+(\d{2}\.\d{2}\.\d{4})\s+до\s+(\d{2}\.\d{2}\.\d{4})/i
  );
  const meteringPeriod = periodMatch ? `${periodMatch[1]} - ${periodMatch[2]}` : null;

  // --- Day/Night Tariff Extraction ---
  function extractTariffValues(text: string, tariffType: 'day' | 'night') {
    const pattern =
      tariffType === 'day'
        ? /дн[еe]вн[аa]/i
        : /н[оo]щн[аa]/i;

    const match = pattern.exec(text);
    if (!match) {
      return { consumption: null, unitPrice: null, oldReading: null, newReading: null };
    }

    // Взимаме по-голям фрагмент - до края на реда и следващите 2 реда
    const afterMatch = text.slice(match.index);
    const lines = afterMatch.split('\n');
    const snippet = lines.slice(0, 3).join('\n');

    // 1. Търсим 4- до 6-цифрени показания (напр. 23781 и 24112, или 4669 и 4717)
    const readings = Array.from(snippet.matchAll(/\b\d{4,6}\b/g)).map((m) => Number(m[0]));
    let consumption: number | null = null;
    let oldReading: number | null = null;
    let newReading: number | null = null;

    if (readings.length >= 2 && readings[1] > readings[0]) {
      const diff = readings[1] - readings[0];
      if (diff > 0 && diff < 5000) {
        consumption = diff;
        oldReading = readings[0];
        newReading = readings[1];
      }
    }

    // 2. Ако няма две подходящи показания, търсим цяло число за консумация (1-4999)
    // Пропускаме числата от показанията (4+ цифри)
    if (consumption === null) {
      const candidates = Array.from(snippet.matchAll(/\b\d{1,3}\b/g))
        .map((m) => Number(m[0]))
        .filter((n) => Number.isInteger(n) && n > 0 && n < 5000);
      consumption = candidates[0] ?? null;
    }

    // 3. Цена на kWh (десетично число, напр. 0.12927 или 0.07733)
    const prices = Array.from(snippet.matchAll(/\b0\.\d{2,6}\b/g))
      .map((m) => Number(m[0]))
      .filter((p) => p > 0.01 && p < 2);

    return { consumption, unitPrice: prices[0] ?? null, oldReading, newReading };
  }

  const dayFields = extractTariffValues(clean, 'day');
  const nightFields = extractTariffValues(clean, 'night');

  // --- Amount Due ---
  // Try multiple patterns to handle encoding issues (mojibake)
  let amountDue: number | null = null;

  // Pattern 1: Normal Cyrillic "Сума за плащане"
  let amtMatch = clean.match(/Сума\s+за\s+плащане[^\d\n]*(\d+(?:[.,]\d{1,2})?)/i);

  // Pattern 2: Mojibake version - "—ÛÏ‡ Á‡ ÔÎ‡˘‡ÌÂ" (Сума за плащане with wrong encoding)
  if (!amtMatch) {
    amtMatch = clean.match(/[—–]\s*ÛÏ.*?[Á‡|Àƒ]\s*ÔÎ.*?(\d+(?:[.,]\d{1,2})?)/);
  }

  // Pattern 3: Just look for the last number before IBAN/SWIFT info (fallback)
  if (!amtMatch) {
    const ibanMatch = clean.match(/IBAN[:\s]*([A-Z0-9]+)/i);
    if (ibanMatch) {
      const beforeIban = clean.slice(0, ibanMatch.index);
      const lastNumMatch = beforeIban.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:BIC|BG|EUR|€)?\s*$/m);
      if (lastNumMatch) {
        const num = parseFloat(lastNumMatch[1].replace(',', '.'));
        if (num > 0 && num < 10000) {
          amtMatch = lastNumMatch;
        }
      }
    }
  }

  // Pattern 4: Look for number after colon
  if (!amtMatch) {
    const lines = clean.split('\n').reverse();
    for (const line of lines.slice(0, 20)) {
      const m = line.match(/:[\s]*([\d\s.,]+)$/);
      if (m) {
        const numStr = m[1].replace(/\s+/g, '').replace(',', '.');
        const num = parseFloat(numStr);
        if (num > 0 && num < 10000 && !Number.isInteger(num)) {
          amtMatch = m;
          break;
        }
      }
    }
  }

  if (amtMatch) {
    const numStr = amtMatch[1].replace(/\s+/g, '').replace(',', '.');
    amountDue = parseFloat(numStr);
    if (!Number.isFinite(amountDue) || amountDue <= 0) {
      amountDue = null;
    }
  }

  // --- Total Consumption ---
  const totalConsumption =
    (dayFields.consumption ?? 0) + (nightFields.consumption ?? 0) > 0
      ? (dayFields.consumption ?? 0) + (nightFields.consumption ?? 0)
      : null;

  return {
    invoiceDate,
    meteringPeriod,
    dayConsumptionKwh: dayFields.consumption,
    nightConsumptionKwh: nightFields.consumption,
    dayPricePerKwh: dayFields.unitPrice,
    nightPricePerKwh: nightFields.unitPrice,
    totalConsumption,
    amountDue,
    dayOldReading: dayFields.oldReading,
    dayNewReading: dayFields.newReading,
    nightOldReading: nightFields.oldReading,
    nightNewReading: nightFields.newReading,
    rawText: clean,
  };
}

export async function parseSimpleInvoice(file: File): Promise<SimpleInvoiceData> {
  // Стъпка 1: Директен текст от PDF
  let text = await extractTextFromPdf(await file.arrayBuffer());
  let method: SimpleInvoiceData['method'] = 'text';

  // Стъпка 2: Опит с iconv-lite, ако текстът не изглежда четим
  if (!isReadableInvoiceText(text)) {
    const iconvFixed = tryFixWithIconv(text);
    if (isReadableInvoiceText(iconvFixed)) {
      text = iconvFixed;
      method = 'iconv';
    } else {
      // Стъпка 3: OCR с Tesseract (bul) - четем файла отново, защото ArrayBuffer е detached
      text = await extractTextWithOcr(await file.arrayBuffer());
      method = 'ocr';
    }
  }

  const fields = extractFieldsFromText(text);
  return {
    ...fields,
    method,
  };
}