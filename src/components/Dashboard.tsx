import { useState, useCallback, useRef } from 'react';
import { useConsumption } from '../hooks/useConsumption';
import { usePdfParser, invoiceToEntry } from '../hooks/usePdfParser';
import { FileUpload } from './FileUpload';
import { exportToJson, importFromJson } from '../lib/storage';

import { StatsCards } from './StatsCards';
import { MonthlyChart } from './MonthlyChart';
import { TrendChart } from './TrendChart';
import { CostChart } from './CostChart';
import { Header } from './Header';
import type { ConsumptionEntry, SimpleInvoice } from '../types';
import { Plus, Upload, Trash2, FileText, Edit2, X, Download, Upload as UploadIcon, Loader2, AlertTriangle } from 'lucide-react';

export function Dashboard() {
  const { entries, isLoading, isSaving, setEntries, addEntries, updateEntry, deleteEntry, clearAll } = useConsumption();
  const { parse, isParsing, error } = usePdfParser();
  const [pendingEntry, setPendingEntry] = useState<ConsumptionEntry | null>(null);
  const [invoice, setInvoice] = useState<SimpleInvoice | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualMonth, setManualMonth] = useState('2025-01');
  const [manualKwh, setManualKwh] = useState('');
  const [manualAmountDue, setManualAmountDue] = useState('');
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [lastUploadedFile, setLastUploadedFile] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<ConsumptionEntry | null>(null);
  const [deleteEntryId, setDeleteEntryId] = useState<string | null>(null);

  // Review form state (for uploaded PDF confirmation)
  const [reviewForm, setReviewForm] = useState({
    invoiceDate: '',
    meteringPeriod: '',
    dayConsumptionKwh: '',
    nightConsumptionKwh: '',
    dayPricePerKwh: '',
    nightPricePerKwh: '',
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Edit form state
  const [editForm, setEditForm] = useState({
    month: '',
    consumptionKwh: '',
    dayConsumptionKwh: '',
    nightConsumptionKwh: '',
    dayPricePerKwh: '',
    nightPricePerKwh: '',
    amountDue: '',
  });

  const generateId = () => Math.random().toString(36).substring(2, 11);

  const handleFileSelect = useCallback(async (file: File) => {
    setLastUploadedFile(file.name);
    const result = await parse(file);

    if (result.invoice.invoiceDate || result.invoice.amountDue) {
      setInvoice(result.invoice);
      const entry = invoiceToEntry(result.invoice, file.name);
      setPendingEntry(entry);
      // Initialize review form with extracted values
      setReviewForm({
        invoiceDate: result.invoice.invoiceDate || '',
        meteringPeriod: result.invoice.meteringPeriod || '',
        dayConsumptionKwh: result.invoice.dayConsumptionKwh?.toString() || '',
        nightConsumptionKwh: result.invoice.nightConsumptionKwh?.toString() || '',
        dayPricePerKwh: result.invoice.dayPricePerKwh?.toString() || '',
        nightPricePerKwh: result.invoice.nightPricePerKwh?.toString() || '',
      });
      setLastUploadedFile(null);
    } else {
      setExtractedText(result.invoice.rawText);
    }
  }, [parse]);

  const handleConfirm = useCallback(() => {
    if (!pendingEntry) return;

    const updatedEntry: ConsumptionEntry = {
      ...pendingEntry,
      invoiceDate: reviewForm.invoiceDate || undefined,
      dayConsumptionKwh: reviewForm.dayConsumptionKwh ? parseFloat(reviewForm.dayConsumptionKwh) : undefined,
      nightConsumptionKwh: reviewForm.nightConsumptionKwh ? parseFloat(reviewForm.nightConsumptionKwh) : undefined,
      dayPricePerKwh: reviewForm.dayPricePerKwh ? parseFloat(reviewForm.dayPricePerKwh) : undefined,
      nightPricePerKwh: reviewForm.nightPricePerKwh ? parseFloat(reviewForm.nightPricePerKwh) : undefined,
    };

    addEntries([updatedEntry]);
    setPendingEntry(null);
    setInvoice(null);
    setShowUploadModal(false);
  }, [addEntries, pendingEntry, reviewForm]);

  const handleManualSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const entry: ConsumptionEntry = {
      id: generateId(),
      month: manualMonth,
      year: parseInt(manualMonth.split('-')[0]),
      consumptionKwh: parseFloat(manualKwh),
      amountDue: manualAmountDue ? parseFloat(manualAmountDue) : undefined,
      currency: 'EUR',
      sourceFile: 'Manual entry',
      importedAt: new Date().toISOString(),
    };
    addEntries([entry]);
    setManualMonth('2025-01');
    setManualKwh('');
    setManualAmountDue('');
    setShowManualForm(false);
  }, [manualMonth, manualKwh, manualAmountDue, addEntries]);

  const startEdit = (entry: ConsumptionEntry) => {
    setEditingEntry(entry);
    setEditForm({
      month: entry.month,
      consumptionKwh: String(entry.consumptionKwh),
      dayConsumptionKwh: entry.dayConsumptionKwh ? String(entry.dayConsumptionKwh) : '',
      nightConsumptionKwh: entry.nightConsumptionKwh ? String(entry.nightConsumptionKwh) : '',
      dayPricePerKwh: entry.dayPricePerKwh ? String(entry.dayPricePerKwh) : '',
      nightPricePerKwh: entry.nightPricePerKwh ? String(entry.nightPricePerKwh) : '',
      amountDue: entry.amountDue ? String(entry.amountDue) : '',
    });
  };

  const saveEdit = () => {
    if (!editingEntry || !editForm.consumptionKwh) return;

    const updates: Partial<ConsumptionEntry> = {
      month: editForm.month,
      consumptionKwh: parseFloat(editForm.consumptionKwh),
      dayConsumptionKwh: editForm.dayConsumptionKwh ? parseFloat(editForm.dayConsumptionKwh) : undefined,
      nightConsumptionKwh: editForm.nightConsumptionKwh ? parseFloat(editForm.nightConsumptionKwh) : undefined,
      dayPricePerKwh: editForm.dayPricePerKwh ? parseFloat(editForm.dayPricePerKwh) : undefined,
      nightPricePerKwh: editForm.nightPricePerKwh ? parseFloat(editForm.nightPricePerKwh) : undefined,
      amountDue: editForm.amountDue ? parseFloat(editForm.amountDue) : undefined,
    };
    updateEntry(editingEntry.id, updates);
    setEditingEntry(null);
  };

  const cancelEdit = () => {
    setEditingEntry(null);
  };

  const startDelete = (id: string) => {
    setDeleteEntryId(id);
  };

  const confirmDelete = () => {
    if (deleteEntryId) {
      deleteEntry(deleteEntryId);
      setDeleteEntryId(null);
    }
  };

  const cancelDelete = () => {
    setDeleteEntryId(null);
  };

  const handleExport = useCallback(() => {
    exportToJson(entries);
  }, [entries]);

  const openUploadModal = useCallback(() => {
    setShowUploadModal(true);
    setPendingEntry(null);
    setInvoice(null);
    setExtractedText(null);
    setLastUploadedFile(null);
  }, []);

  const closeUploadModal = useCallback(() => {
    setShowUploadModal(false);
    setPendingEntry(null);
    setInvoice(null);
    setExtractedText(null);
    setLastUploadedFile(null);
    setReviewForm({
      invoiceDate: '',
      meteringPeriod: '',
      dayConsumptionKwh: '',
      nightConsumptionKwh: '',
      dayPricePerKwh: '',
      nightPricePerKwh: '',
    });
  }, []);

  const handleImport = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      importFromJson(file)
        .then((data) => {
          // Optimistically replace with imported data to preserve order
          setEntries(data);
          // Replace all entries on server in one call
          addEntries(data);
        })
        .catch((err) => console.error('Import failed:', err));
    }
  }, [setEntries, addEntries]);

  const handleImportClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Hidden file input for import - always available */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          onChange={handleImport}
          className="hidden"
        />
        {/* Data Storage Info */}
        {entries.length > 0 && (
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 border border-green-200 rounded-lg">
              {isSaving && <Loader2 className="w-3 h-3 text-green-600 animate-spin" />}
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-slate-500">{entries.length} entries</span>
              <button
                onClick={openUploadModal}
                className="px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                Upload New Bill
              </button>
              <button
                onClick={handleExport}
                className="px-3 py-1.5 text-sm font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1"
              >
                <Download className="w-4 h-4" />
                Export JSON
              </button>
            </div>
          </div>
        )}

        {/* Dashboard Stats */}
        {entries.length > 0 && (
          <>
            <div className="mb-8">
              <StatsCards entries={entries} />
            </div>

            {/* Charts */}
            <div className="mb-8 overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
              <div className="min-w-[600px]">
                <MonthlyChart entries={entries} />
              </div>
            </div>
            <div className="mb-8 overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
              <div className="min-w-[600px]">
                <TrendChart entries={entries} />
              </div>
            </div>
            <div className="mb-8 overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
              <div className="min-w-[600px]">
                <CostChart entries={entries} />
              </div>
            </div>

            {/* Data Table */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  Data History ({entries.length} entries)
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={handleImportClick}
                    className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1"
                  >
                    <UploadIcon className="w-4 h-4" />
                    Import
                  </button>
                  <button
                    onClick={clearAll}
                    className="px-3 py-2 text-sm font-medium text-red-600 hover:text-red-700 flex items-center gap-1"
                  >
                    <Trash2 className="w-4 h-4" />
                    Clear All
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[600px]">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">Month</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-slate-600">kWh</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-slate-600">Cost</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-slate-600 hidden sm:table-cell">Source</th>
                      <th className="text-center py-3 px-4 text-sm font-medium text-slate-600">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry, index) => (
                      <tr key={entry.id} className={`border-b border-slate-100 ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`}>
                        <td className="py-3 px-4 text-sm font-medium text-slate-900">{entry.month}</td>
                        <td className="py-3 px-4 text-sm text-right text-slate-700">{entry.consumptionKwh.toLocaleString()} kWh</td>
                        <td className="py-3 px-4 text-sm text-right text-slate-700">{entry.amountDue ? `${entry.amountDue.toFixed(2)} ${entry.currency || ''}` : '—'}</td>
                        <td className="py-3 px-4 text-sm text-right text-slate-500 hidden sm:table-cell">{entry.sourceFile || '—'}</td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex justify-center gap-2">
                            <button onClick={() => startEdit(entry)} className="p-1 text-slate-400 hover:text-primary transition-colors">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => startDelete(entry.id)} className="p-1 text-slate-400 hover:text-red-600 transition-colors">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Empty State */}
        {entries.length === 0 && !showUploadModal && (
          <div className="text-center py-16">
            <div className="bg-slate-100 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <Zap className="w-12 h-12 text-slate-400" />
            </div>
            <h3 className="text-xl font-semibold text-slate-900 mb-2">
              No consumption data yet
            </h3>
            <p className="text-slate-500 max-w-md mx-auto mb-6">
              Upload your electricity bill PDF to start tracking your consumption.
              We'll extract the data and help you visualize your usage patterns.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={openUploadModal}
                className="px-6 py-3 bg-primary text-white font-medium rounded-lg hover:bg-primary-dark transition-colors flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                Upload Bill
              </button>
              <button
                onClick={() => setShowManualForm(true)}
                className="px-6 py-3 bg-white border-2 border-slate-300 text-slate-700 font-medium rounded-lg hover:border-primary hover:text-primary transition-colors flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                Add Manually
              </button>
              <button
                onClick={handleImportClick}
                className="px-6 py-3 bg-white border-2 border-slate-300 text-slate-700 font-medium rounded-lg hover:border-primary hover:text-primary transition-colors flex items-center gap-2"
              >
                <UploadIcon className="w-4 h-4" />
                Import Data
              </button>
            </div>
          </div>
        )}

        {/* Edit Entry Modal */}
        {editingEntry && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-slate-900">Edit Entry</h3>
                <button onClick={cancelEdit} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Month</label>
                    <input
                      type="month"
                      value={editForm.month}
                      onChange={(e) => setEditForm({ ...editForm, month: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Total Consumption (kWh)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={editForm.consumptionKwh}
                      onChange={(e) => setEditForm({ ...editForm, consumptionKwh: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Day Consumption (kWh)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={editForm.dayConsumptionKwh}
                      onChange={(e) => setEditForm({ ...editForm, dayConsumptionKwh: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Night Consumption (kWh)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={editForm.nightConsumptionKwh}
                      onChange={(e) => setEditForm({ ...editForm, nightConsumptionKwh: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Day Price/kWh</label>
                    <input
                      type="number"
                      step="0.00001"
                      value={editForm.dayPricePerKwh}
                      onChange={(e) => setEditForm({ ...editForm, dayPricePerKwh: e.target.value })}
                      placeholder="e.g., 0.12927"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Night Price/kWh</label>
                    <input
                      type="number"
                      step="0.00001"
                      value={editForm.nightPricePerKwh}
                      onChange={(e) => setEditForm({ ...editForm, nightPricePerKwh: e.target.value })}
                      placeholder="e.g., 0.07733"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Amount Due (EUR)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editForm.amountDue}
                    onChange={(e) => setEditForm({ ...editForm, amountDue: e.target.value })}
                    placeholder="e.g., 120.50"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveEdit}
                    className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteEntryId && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl p-8 max-w-md w-full">
              <div className="flex items-center justify-center w-12 h-12 mx-auto bg-red-100 rounded-full mb-4">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 text-center mb-2">Delete Entry</h3>
              <p className="text-slate-600 text-center mb-6">
                Are you sure you want to delete this entry? This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={cancelDelete}
                  className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Manual Entry Form */}
        {showManualForm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl p-8 max-w-md w-full">
              <h3 className="text-xl font-semibold text-slate-900 mb-6">Add Entry Manually</h3>
              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Month</label>
                  <input
                    type="month"
                    value={manualMonth}
                    onChange={(e) => setManualMonth(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Consumption (kWh)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={manualKwh}
                    onChange={(e) => setManualKwh(e.target.value)}
                    required
                    placeholder="e.g., 350"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Cost (optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={manualAmountDue}
                    onChange={(e) => setManualAmountDue(e.target.value)}
                    placeholder="e.g., 120.50"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowManualForm(false)}
                    className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark"
                  >
                    Add Entry
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Upload Modal with File Upload and Preview */}
        {showUploadModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between rounded-t-xl">
                <h3 className="text-xl font-semibold text-slate-900">
                  {pendingEntry ? 'Review Extracted Data' : 'Upload Electricity Bill'}
                </h3>
                <button
                  onClick={closeUploadModal}
                  className="text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                {/* File Upload Area - shown when no preview to display */}
                {!pendingEntry && (
                  <div className="mb-6">
                    <FileUpload onFileSelect={handleFileSelect} isParsing={isParsing} />
                  </div>
                )}

                {/* Error Message */}
                {error && (
                  <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                    {error}
                  </div>
                )}

                {/* No Data Extracted Warning */}
                {lastUploadedFile && isParsing === false && !pendingEntry && (
                  <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-700 text-sm">
                    <p className="font-medium mb-1">No data extracted from {lastUploadedFile}</p>
                    <p className="text-xs mb-2">The parser couldn't find consumption data. Here's what was extracted:</p>
                    <details className="bg-white/50 p-3 rounded text-xs font-mono whitespace-pre-wrap max-h-40 overflow-y-auto">
                      {extractedText || 'No text extracted'}
                    </details>
                    <button
                      onClick={() => {
                        setExtractedText(null);
                        setLastUploadedFile(null);
                      }}
                      className="mt-3 text-sm font-medium text-amber-800 hover:text-amber-900 underline"
                    >
                      Try another file
                    </button>
                  </div>
                )}

                {/* Invoice Preview with Edit Fields */}
                {pendingEntry && invoice && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                      {/* Invoice Date (editable) */}
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-xs font-medium text-blue-600 mb-1">Invoice Date</label>
                        <input
                          type="text"
                          value={reviewForm.invoiceDate}
                          onChange={(e) => setReviewForm({ ...reviewForm, invoiceDate: e.target.value })}
                          placeholder="e.g., 25.11.2025"
                          className="w-full px-3 py-1.5 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      </div>

                      {/* Metering Period (editable) */}
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-xs font-medium text-blue-600 mb-1">Metering Period</label>
                        <input
                          type="text"
                          value={reviewForm.meteringPeriod}
                          onChange={(e) => setReviewForm({ ...reviewForm, meteringPeriod: e.target.value })}
                          placeholder="e.g., 01.10.2025 - 31.10.2025"
                          className="w-full px-3 py-1.5 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      </div>

                      {/* Day Consumption (editable) */}
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-xs font-medium text-blue-600 mb-1">Day Consumption (kWh)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={reviewForm.dayConsumptionKwh}
                          onChange={(e) => setReviewForm({ ...reviewForm, dayConsumptionKwh: e.target.value })}
                          placeholder="e.g., 400"
                          className="w-full px-3 py-1.5 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      </div>

                      {/* Night Consumption (editable) */}
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-xs font-medium text-blue-600 mb-1">Night Consumption (kWh)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={reviewForm.nightConsumptionKwh}
                          onChange={(e) => setReviewForm({ ...reviewForm, nightConsumptionKwh: e.target.value })}
                          placeholder="e.g., 200"
                          className="w-full px-3 py-1.5 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      </div>

                      {/* Total Consumption (editable) */}
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-xs font-medium text-blue-600 mb-1">Total Consumption (kWh)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={pendingEntry.consumptionKwh}
                          onChange={(e) => setPendingEntry({ ...pendingEntry, consumptionKwh: parseFloat(e.target.value) || 0 })}
                          className="w-full px-3 py-1.5 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                        {reviewForm.dayConsumptionKwh && reviewForm.nightConsumptionKwh && (
                          <p className="text-xs text-blue-500 mt-1">Sum: {reviewForm.dayConsumptionKwh} + {reviewForm.nightConsumptionKwh} = {parseFloat(reviewForm.dayConsumptionKwh) + parseFloat(reviewForm.nightConsumptionKwh) || 0}</p>
                        )}
                      </div>

                      {/* Amount Due (editable) */}
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-xs font-medium text-blue-600 mb-1">Amount Due (EUR)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={pendingEntry.amountDue?.toFixed(2) ?? ''}
                          onChange={(e) => setPendingEntry({ ...pendingEntry, amountDue: e.target.value ? parseFloat(e.target.value) : undefined })}
                          className="w-full px-3 py-1.5 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      </div>
                    </div>

                    {/* Unit Prices (editable) */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-xs font-medium text-blue-600 mb-1">Day Price/kWh (EUR)</label>
                        <input
                          type="number"
                          step="0.00001"
                          value={reviewForm.dayPricePerKwh}
                          onChange={(e) => setReviewForm({ ...reviewForm, dayPricePerKwh: e.target.value })}
                          placeholder="e.g., 0.12927"
                          className="w-full px-3 py-1.5 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      </div>
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <label className="block text-xs font-medium text-blue-600 mb-1">Night Price/kWh (EUR)</label>
                        <input
                          type="number"
                          step="0.00001"
                          value={reviewForm.nightPricePerKwh}
                          onChange={(e) => setReviewForm({ ...reviewForm, nightPricePerKwh: e.target.value })}
                          placeholder="e.g., 0.07733"
                          className="w-full px-3 py-1.5 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-primary focus:border-primary"
                        />
                      </div>
                    </div>

                    {/* Source File Info */}
                    {pendingEntry.sourceFile && (
                      <div className="p-3 bg-slate-50 rounded-lg mb-6">
                        <p className="text-xs text-slate-500">Source: <span className="font-medium text-slate-700">{pendingEntry.sourceFile}</span></p>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-4 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={closeUploadModal}
                        className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirm}
                        className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors flex items-center justify-center gap-2"
                      >
                        <Plus className="w-4 h-4" />
                        Add to Dashboard
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function Zap(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}
