# Wattly — Monthly Electricity Consumption Tracker

A simple web app to upload monthly electricity bill PDFs, extract consumption data, store it, and visualize it with charts.

## Features

- **PDF Upload** — Drag & drop or browse to upload electricity bills
- **Smart Parsing** — Extracts month, consumption (kWh), and cost data from PDFs
- **Data Review** — Review and edit extracted data before saving
- **Dashboard** — Visualize your consumption with charts and stats
- **Local Storage** — All data stored locally in your browser
- **Export/Import** — Backup and restore your data as JSON

## Tech Stack

- Vite + React (TypeScript)
- Tailwind CSS
- Recharts
- pdf-parse
- Lucide React
- date-fns

## Getting Started

```bash
npm install
npm run dev
```

## Building for Production

```bash
npm run build
```
