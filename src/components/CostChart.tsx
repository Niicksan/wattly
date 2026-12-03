import { useState } from 'react';
import type { ConsumptionEntry } from '../types';
import { ResponsiveContainer, Area, AreaChart, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import TimeRangeFilter, { type TimeRange } from './TimeRangeFilter';

interface CostChartProps {
  entries: ConsumptionEntry[];
}

export function CostChart({ entries }: CostChartProps) {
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
    // First filter entries with cost data
    const costEntries = entries.filter(e => e.amountDue != null && e.amountDue > 0);
    
    if (costEntries.length === 0) return [];

    // Sort entries by month descending
    const sorted = [...costEntries].sort((a, b) => b.month.localeCompare(a.month));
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

  const data = filteredEntries
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((entry, index) => ({
      name: entry.month,
      cost: entry.amountDue || 0,
      index: index + 1,
    }));

  return (
    <div className="bg-white rounded-xl p-6 border border-slate-200">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-slate-900">Cost Trend</h3>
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
      </div>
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
              <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
            <YAxis
              stroke="#64748b"
              fontSize={12}
              tickFormatter={(value: number) => `${value.toFixed(0)} €`}
            />
            <Tooltip
              formatter={(value: any) => [`${value.toFixed(2)} €`, 'Cost']}
              contentStyle={{
                backgroundColor: '#fff',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
              }}
            />
            <Area
              type="monotone"
              dataKey="cost"
              stroke="#f59e0b"
              fillOpacity={1}
              fill="url(#colorCost)"
            />
          </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
