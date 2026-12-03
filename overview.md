# Wattly — Monthly Electricity Consumption Tracker

A simple web app to upload monthly electricity bill PDFs, extract consumption data, store it, and visualize it with charts. No database — data stored in JSON files.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Data Model](#data-model)
- [Features](#features)
  - [1. File Upload](#1-file-upload)
  - [2. PDF Parsing](#2-pdf-parsing)
  - [3. Data Preview & Edit](#3-data-preview--edit)
  - [4. Storage](#4-storage)
  - [5. Dashboard](#5-dashboard)
- [UI/UX Guidelines](#uix-guidelines)
- [Implementation Steps](#implementation-steps)
- [PDF Parsing Strategy](#pdf-parsing-strategy)
- [Future Enhancements](#future-enhancements)

---

## Tech Stack

| Technology | Purpose |
|---|---|
| **Vite + React (TypeScript)** | Frontend framework |
| **Tailwind CSS** | Styling |
| **Recharts** | Charts & visualization |
| **pdf-parse / pdfjs-dist** | PDF text extraction |
| **Lucide React** | Icons |
| **date-fns** | Date formatting |

---

## Project Structure

```
wattly/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── FileUpload.tsx      # Drag & drop + file input
│   │   ├── DataPreview.tsx     # Table of parsed data
│   │   ├── Dashboard.tsx       # Main dashboard layout
│   │   ├── MonthlyChart.tsx    # Bar chart of monthly kWh
│   │   ├── TrendChart.tsx      # Line chart with trend
│   │   ├── StatsCards.tsx      # Summary: avg, min, max, total
│   │   └── Header.tsx          # App header with logo
│   ├── hooks/
│   │   ├── useConsumption.ts   # Read/write consumption data (localStorage + JSON)
│   │   └── usePdfParser.ts     # Extract data from PDF
│   ├── types/
│   │   └── index.ts            # ConsumptionEntry, etc.
│   ├── lib/
│   │   ├── storage.ts          # JSON file read/write
│   │   └── parser.ts           # PDF parsing logic
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── package.json
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── README.md
```

---

## Data Model

```typescript
export type TariffType = 'day' | 'night' | 'total';

export interface TariffConsumption {
  consumptionKwh: number;
  unitPrice?: number;        // final price per kWh, e.g. 0.12927 (day) or 0.07733 (night)
  amount?: number;           // line amount if available, e.g. 42.79 or 3.71
}

export interface MeteringPeriod {
  startDate: string;         // e.g. "20.09.2026" or ISO "2026-09-20"
  endDate: string;           // e.g. "19.10.2026" or ISO "2026-10-19"
}

export interface ConsumptionEntry {
  id: string;
  month: string;             // e.g. "2026-10" (primary reporting/billing month)
  year: number;              // e.g. 2026
  invoiceDate?: string;      // e.g. "30.10.2026"
  meteringPeriod?: MeteringPeriod;

  // Kept for backward compatibility / summary view (e.g. 331 + 48 = 379 kWh)
  consumptionKwh: number;
  cost?: number;             // amount due / total cost, e.g. 55.80
  currency?: string;         // e.g. "EUR", "BGN"

  // Detailed tariff breakdown for electricity invoices with day/night rates
  tariffs?: {
    day?: TariffConsumption;
    night?: TariffConsumption;
  };

  sourceFile?: string;       // original PDF filename, e.g. "0385290202_1600040744_signed.pdf"
  importedAt: string;        // ISO timestamp
  needsReview?: boolean;     // true when auto-parsed and awaiting user confirmation
}
```

---

## Features

### 1. File Upload

- Drag & drop zone + click to browse
- Accept `.pdf` files only
- Show upload progress / loading state
- Show error if PDF can't be parsed

### 2. PDF Parsing
Extract raw text from the PDF file using pdf-parse or pdfjs-dist without relying on an LLM agent during runtime extraction. Parse the extracted text using deterministic rules (such as regex patterns, keyword matching, and line/table proximity) tailored to invoice layouts (starting with ENERGO-PRO electricity invoices):   
- Invoice Date — look for dates near invoice headers/labels (e.g., "Фактура № ... от дата 30.10.2026", "invoice date", "дата"), avoiding due dates ("Срок за плащане до") or next metering periods ("Период на следващо отчитане").   
- Metering Period — look for date ranges near billing/period keywords (e.g., "период", "отчитане", "основание", "billing period", "period"), such as "от 20.09.2026 до 19.10.2026" -> normalize to "20.09.2026 - 19.10.2026" (as well as other date/month formats like "01/2025", "2025-01", or "January 2025" for general/multi-format support).   
- Day & Night Consumption (kWh) — search near tariff and unit keywords ("Дневна", "Нощна", "kWh", "кВтч", "Разлика", "потребление", "consumption", "usage", "verbrauch"). For ENERGO-PRO meter tables, extract the consumption difference ("Разлика кВтч", e.g., 331 for "Дневна" and 48 for "Нощна"), not the old/new meter readings ("Старо" / "Ново") or historical monthly totals.   
- Final Price per kWh (Day & Night) — search near tariff and unit price keywords ("Кр.цена", "€/кВтч", "kWh", "цена", "price", "tariff"). For ENERGO-PRO invoices, extract the final unit prices from the main tariff table ("Кр.цена €/кВтч", e.g., 0.12927 for "Дневна" and 0.07733 for "Нощна"), avoiding the separate breakdown lines under "Допълнителна информация за крайната цена".   
- Amount Due (Total to Pay) — search near payment keywords ("Сума за плащане", "total", "amount due", "стойност"). Extract the final payable amount after VAT (e.g., 55.80), not intermediate totals ("Общо сума", "Данъчна основа", or "ДДС").   
- Number & Format Normalization — normalize decimal separators (e.g., comma vs. dot), strip unit suffixes (кВтч, kWh, €) when storing numeric values, and return null / empty when a field cannot be reliably matched instead of guessing.User Review & Correction — always allow the user to review and edit all extracted fields before saving (PDF text extraction and rule-based parsing are never 100% accurate).Multi-language / Multi-format Extensibility — keep keyword dictionaries and extraction rules modular so additional languages or invoice layouts can be added or specified by the user when needed.

## PDF Parsing & Encoding Pipeline

Because electricity invoices (such as ENERGO-PRO PDFs) often use custom embedded fonts or Windows-1251 (`CP1251`) character mappings, raw text extraction can produce corrupted Cyrillic characters (mojibake, e.g., `≈Õ≈–√Œ-œ–Œ` instead of `ЕНЕРГО-ПРО`) as well as split/misaligned numeric columns. 

To ensure reliable deterministic extraction without an LLM agent at runtime, the parser follows a 5-stage pipeline:

### Raw Text Extraction
- Extract raw text from the uploaded PDF using `pdf-parse` or `pdfjs-dist`.
- Do not modify the binary PDF file itself; perform all encoding fixes and cleanup on the extracted string.

### Encoding Detection & Repair (Cyrillic Mojibake Fix)
- Inspect the extracted text for common signs of misdecoded Windows-1251 bytes (e.g., high frequency of symbols like `≈`, `√`, `Œ`, `¬`, `‡`, `˙`).
- If corrupted encoding is detected:
  1. Re-encode the string bytes as `latin1` / `cp1252` and decode using `win1251` (`cp1251`, e.g., via `iconv-lite`).
  2. Verify that valid Cyrillic characters (`[а-яА-Я]`) are restored.
  3. If text remains unreadable or severely corrupted, flag the document (`needsReview: true`) and optionally fall back to OCR (e.g., Tesseract with `bul+eng`) or manual entry.

### Text & Layout Normalization
- Collapse redundant line breaks and normalize irregular whitespace.
- Rejoin split digits caused by PDF table column fragmentation (e.g., `"4 0 3"` → `"403"`, `"5 5 . 8 0"` → `"55.80"` where appropriate) and standardize decimal separators (`,` → `.`).

### Rule-Based Field Extraction
Apply case-insensitive regex and keyword-proximity rules (supporting Bulgarian and English labels) to extract the 6 target fields:

| Field | Target Format | Extraction Rule & Invoice Anchors (ENERGO-PRO) |
| :--- | :--- | :--- |
| **Invoice Date** (`invoiceDate`) | `DD.MM.YYYY` (e.g., `30.10.2026`) | Match date following `"Фактура № ... от дата"` or `"от дата"`. Ignore `"Срок за плащане до"` and `"Период на следващо отчитане"`. |
| **Metering Period** (`meteringPeriod`) | `startDate` & `endDate` (`20.09.2026 - 19.10.2026`) | Match date range in `"Основание: електрическа енергия за периода от ... до ..."`. |
| **Day Consumption** (`tariffs.day.consumptionKwh`) | `number` (e.g., `331`) | Locate `"Дневна"` in the main meter reading table and extract the difference value (`"Разлика кВтч"`), ignoring `"Старо"`/`"Ново"` readings and historical monthly consumption rows. |
| **Night Consumption** (`tariffs.night.consumptionKwh`) | `number` (e.g., `48`) | Locate `"Нощна"` in the main meter reading table and extract the difference value (`"Разлика кВтч"`). |
| **Final Price per kWh** (`tariffs.day.unitPrice`, `tariffs.night.unitPrice`) | `number` (e.g., `0.12927` day, `0.07733` night) | Extract from the `"Кр.цена €/кВтч"` column for `"Дневна"` and `"Нощна"`. Ignore component breakdowns under `"Допълнителна информация за крайната цена"`. |
| **Amount Due** (`cost`) | `number` (e.g., `55.80`) | Extract the final amount following `"Сума за плащане:"` (after VAT), ignoring `"Общо сума"`, `"Данъчна основа"`, and `"ДДС"`. |

- Return `null` for any field that cannot be confidently matched; never guess values.

### UI Review & Confirmation
- Present all extracted values (alongside a preview or warning if encoding/layout issues were detected) in an editable UI form.
- Require user review and confirmation before saving the final `ConsumptionEntry`.


### 3. Data Preview & Edit

- Show extracted data in a table
- Allow inline editing of month, kWh, cost
- Allow deletion of incorrect entries
- **"Confirm"** button to save all entries at once

### 4. Storage

- **Primary:** `localStorage` for quick access
- **Export/Import:** Download all data as `consumption.json`, import from JSON file
- **Optional:** Save to a local JSON file via a simple backend (Node.js/Express) if needed later

### 5. Dashboard

- **Stats Cards:**
  - Total consumption (all time)
  - Average monthly consumption
  - Highest month
  - Lowest month
  - Chart for up to 1 year back comparing month by month dayly and nightly (both bar side to side per montj), haveing different view (barchart, liniar chart), beaing able to switch between only dayly, only, nightly, both and combined
- **Bar Chart:** Monthly kWh consumption
- **Line Chart:** Consumption trend over time
- **Data Table:** Full history with delete option
- **Empty State:** Friendly illustration + upload prompt when no data

---

## UI/UX Guidelines

- Clean, minimal design
- Color scheme: green/teal tones (energy theme)
- Responsive layout
- Smooth transitions and hover effects
- Empty state with clear call-to-action
- Toast notifications for success/error

---

## Implementation Steps

1. **Scaffold project** — `npm create vite@latest wattly -- --template react-ts`, add Tailwind, Recharts, pdf-parse, lucide-react
2. **Build FileUpload component** — drag & drop with Tailwind styling
3. **Build PDF parser** — extract text, regex for month + kWh patterns, return structured data
4. **Build DataPreview component** — editable table for review
5. **Build storage hook** — read/write from localStorage + JSON export/import
6. **Build Dashboard components** — StatsCards, MonthlyChart, TrendChart
7. **Wire it all together** in `App.tsx`
8. **Polish UI** — colors, spacing, empty states, responsive design
9. **Add export/import JSON functionality**
10. **Test with real PDFs** — adjust parser regex as needed

---

## PDF Parsing Strategy

## PDF Parsing Strategy

Since PDF text layout varies by provider and plain text extraction is never 100% deterministic, regex/rule-based parsing is used to suggest candidates rather than auto-commit final values:

1. **Extract raw text** from the PDF using `pdf-parse` or `pdfjs-dist` and normalize line breaks/whitespace.
2. **Apply rule & regex matchers** (case-insensitive, supporting both English and Bulgarian labels/units):
   - **Dates & Billing Period:** match dates (`\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b`), month-year patterns (`\b\d{1,2}[./-]\d{4}\b`, `\b\d{4}-\d{2}\b`, and English/Bulgarian month names), prioritizing labels like `"от дата"` (invoice date) and `"период от ... до ..."` (metering period) over due dates or next reading periods.
   - **Consumption (kWh / кВтч):** match numeric values (`\d+(?:[.,]\d+)?`) near tariff and consumption keywords (`"дневна"`, `"нощна"`, `"разлика"`, `"квтч"`, `"kwh"`, `"consumption"`, `"usage"`), distinguishing tariff consumption (e.g., `331` day / `48` night) from meter readings (`"старо"` / `"ново"`) and historical monthly tables.
   - **Unit Prices & Total Cost:** match decimal numbers near pricing/payment keywords (`"кр.цена"`, `"сума за плащане"`, `"стойност"`, `"€"`, `"eur"`, `"bgn"`, `"total"`, `"price"`, `"cost"`), separating per-kWh unit rates (`0.12927`, `0.07733`) from the final payable amount (`55.80`) and intermediate totals.
3. **Return candidate matches** with a simple rule-based confidence hint (e.g., `high` when matched with a specific label, `medium`/`low` when inferred from context).
4. **User reviews and confirms in the UI** — key step before saving; the user can inspect, pick, or manually edit any field.

---

## Future Enhancements

- CSV/Excel upload support
- Simple Node.js backend with SQLite for persistence
- Email notifications for high consumption months
- Budget alerts (set a monthly limit)
- Multi-property support (different addresses)
- PDF template detection (auto-detect provider format)

## QA

### Try to make sure everygin is working like fully functional E2E tests 