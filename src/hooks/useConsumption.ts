import { useState, useCallback, useEffect } from 'react';
import type { ConsumptionEntry } from '../types';
import { loadEntries, addEntries as apiAddEntries, updateEntry as apiUpdateEntry, deleteEntry as apiDeleteEntry, clearAll as apiClearAll } from '../lib/storage';

export function useConsumption() {
  const [entries, setEntries] = useState<ConsumptionEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Load data on mount
  useEffect(() => {
    loadEntries()
      .then((data) => {
        setEntries(data);
      })
      .catch((err) => console.error('Failed to load data:', err))
      .finally(() => setIsLoading(false));
  }, []);

  const addEntries = useCallback((newEntries: ConsumptionEntry[]) => {
    setEntries((prev) => {
      const updated = [...prev, ...newEntries];
      setIsSaving(true);
      apiAddEntries(newEntries)
        .then((serverData) => setEntries(serverData))
        .catch((err) => console.error('Failed to save:', err))
        .finally(() => setIsSaving(false));
      return updated;
    });
  }, []);

  const updateEntry = useCallback((id: string, updates: Partial<ConsumptionEntry>) => {
    setEntries((prev) => {
      const updated = prev.map((entry) =>
        entry.id === id ? { ...entry, ...updates } : entry
      );
      setIsSaving(true);
      apiUpdateEntry(id, updates)
        .then((serverData) => setEntries(serverData))
        .catch((err) => console.error('Failed to save:', err))
        .finally(() => setIsSaving(false));
      return updated;
    });
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setEntries((prev) => {
      const updated = prev.filter((entry) => entry.id !== id);
      setIsSaving(true);
      apiDeleteEntry(id)
        .then((serverData) => setEntries(serverData))
        .catch((err) => console.error('Failed to save:', err))
        .finally(() => setIsSaving(false));
      return updated;
    });
  }, []);

  const clearAll = useCallback(() => {
    setEntries([]);
    setIsSaving(true);
    apiClearAll()
      .then((serverData) => setEntries(serverData))
      .catch((err) => console.error('Failed to save:', err))
      .finally(() => setIsSaving(false));
  }, []);

  return {
    entries,
    isLoading,
    isSaving,
    setEntries,
    addEntries,
    updateEntry,
    deleteEntry,
    clearAll,
  };
}
