import type { ConsumptionEntry } from '../types';

const FILE_NAME = 'wattly_data.json';
const MIME_TYPE = 'application/json';

let fileHandle: FileSystemFileHandle | null = null;

export async function openFile(): Promise<FileSystemFileHandle | null> {
  if (!('showOpenFilePicker' in window)) {
    alert('File System Access API is not supported in this browser. Please use Chrome, Edge, or Opera.');
    return null;
  }

  try {
    const [handle] = await (window as any).showOpenFilePicker({
      types: [
        {
          description: 'JSON Files',
          accept: { [MIME_TYPE]: ['.json'] },
        },
      ],
      multiple: false,
    });
    fileHandle = handle;
    return fileHandle;
  } catch (err) {
    // User cancelled
    return null;
  }
}

export async function createFile(): Promise<FileSystemFileHandle | null> {
  if (!('showSaveFilePicker' in window)) {
    alert('File System Access API is not supported in this browser. Please use Chrome, Edge, or Opera.');
    return null;
  }

  try {
    const handle = await (window as any).showSaveFilePicker({
      types: [
        {
          description: 'JSON File',
          accept: { [MIME_TYPE]: ['.json'] },
        },
      ],
      suggestedName: FILE_NAME,
    });
    fileHandle = handle;
    // Write initial empty array
    await saveDataToFile([]);
    return fileHandle;
  } catch (err) {
    // User cancelled
    return null;
  }
}

async function resolveFileHandle(): Promise<FileSystemFileHandle | null> {
  if (fileHandle) return fileHandle;
  // If no handle is open, try to open one
  return await openFile();
}

export async function loadDataFromFile(): Promise<ConsumptionEntry[]> {
  const handle = await resolveFileHandle();
  if (!handle) return [];

  try {
    const file = await handle.getFile();
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data)) {
      console.error('Invalid data format in file');
      return [];
    }
    return data;
  } catch (err) {
    console.error('Failed to load data from file:', err);
    return [];
  }
}

async function saveDataToFile(data: ConsumptionEntry[]): Promise<void> {
  if (!fileHandle) {
    throw new Error('No file handle. Please open or create a file first.');
  }

  try {
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(data, null, 2));
    await writable.close();
  } catch (err) {
    console.error('Failed to save data to file:', err);
    throw new Error('Failed to save data to file');
  }
}

export async function saveConsumptionData(data: ConsumptionEntry[]): Promise<void> {
  return saveDataToFile(data);
}

export function isSupported(): boolean {
  return 'showSaveFilePicker' in window || 'showOpenFilePicker' in window;
}

export function getFileHandle(): FileSystemFileHandle | null {
  return fileHandle;
}

export function hasActiveHandle(): boolean {
  return fileHandle !== null;
}
