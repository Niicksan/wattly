import type { ConsumptionEntry } from '../types';

const API_BASE = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!response.ok) {
    throw new Error(`API request failed: ${response.statusText}`);
  }
  return response.json();
}

export async function loadEntries(): Promise<ConsumptionEntry[]> {
  return request<ConsumptionEntry[]>(`${API_BASE}/entries`);
}

export async function addEntries(entries: ConsumptionEntry[]): Promise<ConsumptionEntry[]> {
  return request<ConsumptionEntry[]>(`${API_BASE}/entries`, {
    method: 'POST',
    body: JSON.stringify({ entries }),
  });
}

export async function updateEntry(id: string, updates: Partial<ConsumptionEntry>): Promise<ConsumptionEntry[]> {
  return request<ConsumptionEntry[]>(`${API_BASE}/entries/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function deleteEntry(id: string): Promise<ConsumptionEntry[]> {
  return request<ConsumptionEntry[]>(`${API_BASE}/entries/${id}`, {
    method: 'DELETE',
  });
}

export async function clearAll(): Promise<ConsumptionEntry[]> {
  return request<ConsumptionEntry[]>(`${API_BASE}/entries`, {
    method: 'DELETE',
  });
}

export function exportToJson(data: ConsumptionEntry[]): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'wattly_data.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function importFromJson(file: File): Promise<ConsumptionEntry[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (!Array.isArray(data)) {
          reject(new Error('Invalid data format'));
          return;
        }
        resolve(data);
      } catch {
        reject(new Error('Failed to parse JSON file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}
