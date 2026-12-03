import type { ConsumptionEntry } from '../types';

interface DataPreviewProps {
  entries: ConsumptionEntry[];
  pendingEntries: ConsumptionEntry[];
}

export function DataPreview({
  entries,
  pendingEntries,
}: DataPreviewProps) {
  const allEntries = [...pendingEntries, ...entries];

  if (allEntries.length === 0) {
    return (
      <div className="text-center py-12 text-slate-400">
        <p>No data yet. Upload a PDF to get started.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="text-left py-3 px-4 text-sm font-medium text-slate-600">Month</th>
            <th className="text-right py-3 px-4 text-sm font-medium text-slate-600">kWh</th>
            <th className="text-right py-3 px-4 text-sm font-medium text-slate-600">Cost</th>
            <th className="text-right py-3 px-4 text-sm font-medium text-slate-600">Source</th>
          </tr>
        </thead>
        <tbody>
          {allEntries.map((entry, index) => (
            <tr
              key={entry.id}
              className={`border-b border-slate-100 ${index < pendingEntries.length ? 'bg-primary/5' : ''
                }`}
            >
              <td className="py-3 px-4 text-sm font-medium text-slate-900">
                {entry.month}
                {index < pendingEntries.length && (
                  <span className="ml-2 text-xs bg-primary text-white px-2 py-0.5 rounded-full">
                    New
                  </span>
                )}
              </td>
              <td className="py-3 px-4 text-sm text-right text-slate-700">
                {entry.consumptionKwh.toLocaleString()} kWh
              </td>
              <td className="py-3 px-4 text-sm text-right text-slate-700">
                {entry.amountDue ? `${entry.amountDue.toFixed(2)} ${entry.currency || ''}` : '—'}
              </td>
              <td className="py-3 px-4 text-sm text-right text-slate-500">
                {entry.sourceFile || '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
