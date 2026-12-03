import express from 'express';
import cors from 'cors';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_FILE = process.env.DB_FILE || path.join(process.cwd(), 'database.json');
const app = express();

app.use(cors());
app.use(express.json());

// Serve static files from the Vite build
// In dev: __dirname is project root, dist is at dist/
// In prod: __dirname is dist-server/, dist is at ../dist
const DEV_DIST = path.join(__dirname, 'dist');
const PROD_DIST = path.join(__dirname, '..', 'dist');
const DIST_DIR = existsSync(DEV_DIST) ? DEV_DIST : PROD_DIST;
app.use(express.static(DIST_DIR));

// Serialize writes to prevent race conditions
let writeQueue: Promise<void> = Promise.resolve();

function serialWrite(fn: () => Promise<void>): Promise<void> {
  writeQueue = writeQueue.then(() => fn());
  return writeQueue;
}

// Read database
async function readDb() {
  try {
    const data = await fs.readFile(DB_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// Write database
async function writeDb(data: unknown[]) {
  await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2));
}

// GET all entries
app.get('/api/entries', async (_req, res) => {
  try {
    const data = await readDb();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read database' });
  }
});

// POST add entries (idempotent - skips duplicates by ID)
app.post('/api/entries', async (req, res) => {
  try {
    const newEntries = req.body.entries as any[];
    await serialWrite(async () => {
      const data = await readDb();
      const existingIds = new Set(data.map((e: any) => e.id));
      const uniqueEntries = newEntries.filter((e: any) => !existingIds.has(e.id));
      const updated = [...data, ...uniqueEntries];
      await writeDb(updated);
      res.json(updated);
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save entries' });
  }
});

// PUT update entry
app.put('/api/entries/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    await serialWrite(async () => {
      const data = await readDb();
      const updated = data.map((entry: any) =>
        entry.id === id ? { ...entry, ...updates } : entry
      );
      await writeDb(updated);
      res.json(updated);
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update entry' });
  }
});

// DELETE entry
app.delete('/api/entries/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await serialWrite(async () => {
      const data = await readDb();
      const updated = data.filter((entry: any) => entry.id !== id);
      await writeDb(updated);
      res.json(updated);
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete entry' });
  }
});

// CLEAR all entries
app.delete('/api/entries', async (_req, res) => {
  try {
    await serialWrite(async () => {
      await writeDb([]);
      res.json([]);
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to clear data' });
  }
});

// Catch-all: serve index.html for all non-API routes (SPA routing)
app.use((_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

// Initialize database file if it doesn't exist
async function initDb() {
  try {
    await fs.access(DB_FILE);
  } catch {
    await writeDb([]);
  }
}

const PORT = process.env.PORT || 3001;
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
});
