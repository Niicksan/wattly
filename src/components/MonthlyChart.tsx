import { useState } from 'react';
import type { ConsumptionEntry } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import TimeRangeFilter, { type TimeRange } from './TimeRangeFilter';

type ViewMode = 'total' | 'day' | 'night';
type TotalDisplay = 'combined' | 'separated';

interface MonthlyChartProps {
  entries: ConsumptionEntry[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; name: string; payload: { month: string; day: number; night: number; total: number } }>;
  label?: string;
  viewMode?: ViewMode;
  totalDisplay?: TotalDisplay;
}

function CustomTooltip({ active, payload, label, viewMode, totalDisplay }: CustomTooltipProps) {
  if (!active || !payload || !label) return null;

  const entry = payload[0]?.payload;
  if (!entry) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-lg">
      <p className="font-semibold text-slate-900 mb-2">{label}</p>
      {viewMode === 'total' && totalDisplay === 'separated' && (
        <div className="space-y-1">
          <p className="text-teal-600">Day: {entry.day.toFixed(1)} kWh</p>
          <p className="text-violet-600">Night: {entry.night.toFixed(1)} kWh</p>
        </div>
      )}
      {viewMode === 'total' && totalDisplay === 'combined' && (
        <p className="font-semibold text-teal-600">Total: {entry.total.toFixed(1)} kWh</p>
      )}
      {viewMode === 'day' && (
        <p className="text-teal-600">Day: {entry.day.toFixed(1)} kWh</p>
      )}
      {viewMode === 'night' && (
        <p className="text-violet-600">Night: {entry.night.toFixed(1)} kWh</p>
      )}
    </div>
  );
}

export function MonthlyChart({ entries }: MonthlyChartProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('total');
  const [totalDisplay, setTotalDisplay] = useState<TotalDisplay>('combined');
  const [timeRange, setTimeRange] = useState<TimeRange>('12');
  // Active values (used for filtering, set only when "Apply" is clicked)
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');

  // Helper: parse "YYYY-MM" to Date
  const parseMonth = (monthStr: string): Date => {
    const [year, month] = monthStr.split('-').map(Number);
    return new Date(year, month - 1, 1);
  };

  // Helper: format Date to "YYYY-MM"
  const formatMonth = (date: Date): string => {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  };

  // Filter entries based on selected time range
  const getFilteredEntries = (): ConsumptionEntry[] => {
    if (entries.length === 0) return [];

    // Sort entries by month descending
    const sorted = [...entries].sort((a, b) => b.month.localeCompare(a.month));
    const latestMonth = sorted[0].month;
    const latestDate = parseMonth(latestMonth);

    if (timeRange === 'custom') {
      if (!activeStartDate || !activeEndDate) return sorted;
      const start = parseMonth(activeStartDate);
      const end = parseMonth(activeEndDate);
      return sorted.filter(entry => {
        const entryDate = parseMonth(entry.month);
        return entryDate >= start && entryDate <= end;
      });
    }

    const monthsBack = parseInt(timeRange);
    const startDate = new Date(latestDate);
    startDate.setMonth(startDate.getMonth() - monthsBack + 1);
    const startMonth = formatMonth(startDate);

    return sorted.filter(entry => entry.month >= startMonth);
  };

  const filteredEntries = getFilteredEntries();
  const hasData = filteredEntries.length > 0;

  // Check if any entry has day/night breakdown (from filtered entries)
  const hasDayNightData = hasData && filteredEntries.some(e =>
    (e.dayConsumptionKwh !== undefined && e.dayConsumptionKwh > 0) ||
    (e.nightConsumptionKwh !== undefined && e.nightConsumptionKwh > 0)
  );

  // Group filtered entries by month and sum up day/night consumption
  const monthlyMap = new Map<string, { day: number; night: number }>();

  if (hasData) {
    filteredEntries.forEach((entry) => {
      const month = entry.month;
      if (!monthlyMap.has(month)) {
        monthlyMap.set(month, { day: 0, night: 0 });
      }
      const data = monthlyMap.get(month)!;

      // Use stored day/night values if available
      if (entry.dayConsumptionKwh !== undefined && entry.dayConsumptionKwh > 0) {
        data.day += entry.dayConsumptionKwh;
      } else if (!hasDayNightData) {
        // If no entries have day/night data, treat total as day
        data.day += entry.consumptionKwh;
      }

      if (entry.nightConsumptionKwh !== undefined && entry.nightConsumptionKwh > 0) {
        data.night += entry.nightConsumptionKwh;
      }
    });
  }

  const chartData = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, values]) => ({
      month,
      day: values.day,
      night: values.night,
      total: values.day + values.night,
    }));

  // Determine which bars to show based on view mode
  // (kept for future use)

  const viewModes: { key: ViewMode; label: string }[] = [
    { key: 'total', label: 'Total' },
    { key: 'day', label: 'Day' },
    { key: 'night', label: 'Night' },
  ];

  const totalDisplays: { key: TotalDisplay; label: string }[] = [
    { key: 'combined', label: 'Combined' },
    { key: 'separated', label: 'Separated' },
  ];

  return (
    <div className="bg-white rounded-xl p-6 border border-slate-200">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Monthly Consumption</h3>
          {!hasDayNightData && viewMode !== 'total' && (
            <p className="text-xs text-amber-600 mt-1">
              PDF data doesn't include day/night breakdown. Showing totals.
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <TimeRangeFilter
            timeRange={timeRange}
            onTimeRangeChange={setTimeRange}
            activeStartDate={activeStartDate}
            activeEndDate={activeEndDate}
            onActiveDatesChange={(startDate, endDate) => {
              setActiveStartDate(startDate);
              setActiveEndDate(endDate);
            }}
          />

          {/* View Mode Toggle */}
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
            {viewModes.map((mode) => (
              <button
                key={mode.key}
                onClick={() => setViewMode(mode.key)}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${viewMode === mode.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sub-toggle for Total view */}
      {viewMode === 'total' && hasDayNightData && (
        <div className="flex gap-1 bg-slate-100 rounded-lg p-1 mb-4 w-fit">
          {totalDisplays.map((display) => (
            <button
              key={display.key}
              onClick={() => setTotalDisplay(display.key)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${totalDisplay === display.key
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              {display.label}
            </button>
          ))}
        </div>
      )}

      <div className="h-96">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip content={<CustomTooltip viewMode={viewMode} totalDisplay={totalDisplay} />} />
              {/* Combined mode - single total bar */}
              {viewMode === 'total' && totalDisplay === 'combined' && (
                <Bar
                  dataKey="total"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                  label={{
                    position: 'top',
                    fill: '#0d9488',
                    fontSize: 12,
                    fontWeight: 500,
                  }}
                />
              )}
              {/* Separated mode - day and night bars */}
              {viewMode === 'total' && totalDisplay === 'separated' && (
                <>
                  <Bar
                    dataKey="day"
                    fill="#0d9488"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={40}
                    label={{
                      position: 'top',
                      fill: '#0d9488',
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                  />
                  <Bar
                    dataKey="night"
                    fill="#8b5cf6"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={40}
                    label={{
                      position: 'top',
                      fill: '#8b5cf6',
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                  />
                </>
              )}
              {viewMode === 'day' && (
                <Bar
                  dataKey="day"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                  label={{
                    position: 'top',
                    fill: '#0d9488',
                    fontSize: 12,
                    fontWeight: 500,
                  }}
                />
              )}
              {viewMode === 'night' && (
                <Bar
                  dataKey="night"
                  fill="#8b5cf6"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                  label={{
                    position: 'top',
                    fill: '#8b5cf6',
                    fontSize: 12,
                    fontWeight: 500,
                  }}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-slate-400">
            <div className="text-center">
              <p className="text-lg font-medium mb-1">No data in this range</p>
              <p className="text-sm">Try adjusting your filters</p>
            </div>
          </div>
        )}
      </div>

      {/* Custom Legend - ALWAYS show only the current view mode label */}
      <div className="mt-4 grid place-items-center" data-testid="custom-legend">
        {viewMode === 'total' && totalDisplay === 'combined' && (
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: '#0d9488' }} />
            <span className="text-sm text-slate-600">Total</span>
          </div>
        )}
        {viewMode === 'total' && totalDisplay === 'separated' && (
          <div className="inline-flex gap-4">
            <div className="inline-flex items-center gap-2">
              <div className="w-3 h-3 rounded" style={{ backgroundColor: '#0d9488' }} />
              <span className="text-sm text-slate-600">Day</span>
            </div>
            <div className="inline-flex items-center gap-2">
              <div className="w-3 h-3 rounded" style={{ backgroundColor: '#8b5cf6' }} />
              <span className="text-sm text-slate-600">Night</span>
            </div>
          </div>
        )}
        {viewMode === 'day' && (
          <div className="inline-flex items-center gap-2">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: '#0d9488' }} />
            <span className="text-sm text-slate-600">Day</span>
          </div>
        )}
        {viewMode === 'night' && (
          <div className="inline-flex items-center gap-2">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: '#8b5cf6' }} />
            <span className="text-sm text-slate-600">Night</span>
          </div>
        )}
      </div>
    </div>
  );
}
