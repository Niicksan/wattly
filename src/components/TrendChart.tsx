import { useState } from 'react';
import type { ConsumptionEntry } from '../types';
import { ResponsiveContainer, Area, AreaChart, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import TimeRangeFilter, { type TimeRange } from './TimeRangeFilter';

type ViewMode = 'total' | 'day' | 'night';
type TotalDisplay = 'combined' | 'separated';

interface TrendChartProps {
  entries: ConsumptionEntry[];
}

export function TrendChart({ entries }: TrendChartProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('total');
  const [totalDisplay, setTotalDisplay] = useState<TotalDisplay>('combined');
  const [timeRange, setTimeRange] = useState<TimeRange>('12');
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

  // Check if any entry has day/night breakdown
  const hasDayNightData = filteredEntries.some(e =>
    (e.dayConsumptionKwh !== undefined && e.dayConsumptionKwh > 0) ||
    (e.nightConsumptionKwh !== undefined && e.nightConsumptionKwh > 0)
  );

  const sortedEntries = filteredEntries.sort((a, b) => a.month.localeCompare(b.month));

  const data = sortedEntries.map((entry, index) => ({
    name: entry.month,
    total: entry.consumptionKwh,
    day: entry.dayConsumptionKwh ?? 0,
    night: entry.nightConsumptionKwh ?? 0,
    index: index + 1,
  }));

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
          <h3 className="text-lg font-semibold text-slate-900">Consumption Trend</h3>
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

      <div className="h-80">
        {filteredEntries.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-400">
            <div className="text-center">
              <p className="text-lg font-medium mb-1">No data in this range</p>
              <p className="text-sm">Try adjusting your filters</p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
            <defs>
              <linearGradient id="colorDay" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorNight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
            <YAxis stroke="#64748b" fontSize={12} tickFormatter={(v: number) => `${v}`} />
            <Tooltip
              formatter={(value: any) => [`${value} kWh`, 'Consumption']}
              contentStyle={{
                backgroundColor: '#fff',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
              }}
            />
            {viewMode === 'day' && (
              <Area
                type="monotone"
                dataKey="day"
                stroke="#0d9488"
                fillOpacity={1}
                fill="url(#colorDay)"
              />
            )}
            {viewMode === 'night' && (
              <Area
                type="monotone"
                dataKey="night"
                stroke="#8b5cf6"
                fillOpacity={1}
                fill="url(#colorNight)"
              />
            )}
            {viewMode === 'total' && totalDisplay === 'combined' && (
              <Area
                type="monotone"
                dataKey="total"
                stroke="#0d9488"
                fillOpacity={1}
                fill="url(#colorTotal)"
              />
            )}
            {viewMode === 'total' && totalDisplay === 'separated' && (
              <>
                <Area
                  type="monotone"
                  dataKey="day"
                  stroke="#0d9488"
                  fillOpacity={1}
                  fill="url(#colorDay)"
                />
                <Area
                  type="monotone"
                  dataKey="night"
                  stroke="#8b5cf6"
                  fillOpacity={1}
                  fill="url(#colorNight)"
                />
              </>
            )}
          </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Custom Legend */}
      <div className="flex justify-center mt-4">
        {viewMode === 'total' && totalDisplay === 'combined' && (
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: '#0d9488' }} />
            <span className="text-sm text-slate-600">Total</span>
          </div>
        )}
        {viewMode === 'total' && totalDisplay === 'separated' && (
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded" style={{ backgroundColor: '#0d9488' }} />
              <span className="text-sm text-slate-600">Day</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded" style={{ backgroundColor: '#8b5cf6' }} />
              <span className="text-sm text-slate-600">Night</span>
            </div>
          </div>
        )}
        {viewMode === 'day' && (
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: '#0d9488' }} />
            <span className="text-sm text-slate-600">Day</span>
          </div>
        )}
        {viewMode === 'night' && (
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: '#8b5cf6' }} />
            <span className="text-sm text-slate-600">Night</span>
          </div>
        )}
      </div>
    </div>
  );
}
