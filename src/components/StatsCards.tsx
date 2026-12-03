import type { ConsumptionEntry } from '../types';
import { Activity, TrendingUp, TrendingDown, Zap } from 'lucide-react';

interface StatsCardsProps {
  entries: ConsumptionEntry[];
}

export function StatsCards({ entries }: StatsCardsProps) {
  if (entries.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-xl p-6 border border-slate-200 animate-pulse">
            <div className="h-4 bg-slate-200 rounded w-1/2 mb-3" />
            <div className="h-8 bg-slate-200 rounded w-3/4" />
          </div>
        ))}
      </div>
    );
  }

  const total = entries.reduce((sum, e) => sum + e.consumptionKwh, 0);
  const avg = total / entries.length;
  const highest = entries.reduce((max, e) => (e.consumptionKwh > max.consumptionKwh ? e : max), entries[0]);
  const lowest = entries.reduce((min, e) => (e.consumptionKwh < min.consumptionKwh ? e : min), entries[0]);

  const stats = [
    {
      label: 'Total Consumption',
      value: `${total.toLocaleString()} kWh`,
      icon: Zap,
      color: 'text-primary',
      bg: 'bg-primary/10',
    },
    {
      label: 'Average Monthly',
      value: `${avg.toFixed(1)} kWh`,
      icon: Activity,
      color: 'text-blue-500',
      bg: 'bg-blue-500/10',
    },
    {
      label: 'Highest Month',
      value: highest ? `${highest.consumptionKwh.toLocaleString()} kWh` : '—',
      subtitle: highest?.month || '',
      icon: TrendingUp,
      color: 'text-orange-500',
      bg: 'bg-orange-500/10',
    },
    {
      label: 'Lowest Month',
      value: lowest ? `${lowest.consumptionKwh.toLocaleString()} kWh` : '—',
      subtitle: lowest?.month || '',
      icon: TrendingDown,
      color: 'text-green-500',
      bg: 'bg-green-500/10',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-white rounded-xl p-6 border border-slate-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-slate-600">{stat.label}</span>
            <div className={`${stat.bg} p-2 rounded-lg`}>
              <stat.icon className={`w-4 h-4 ${stat.color}`} />
            </div>
          </div>
          <p className="text-2xl font-semibold text-slate-900">{stat.value}</p>
          {stat.subtitle && (
            <p className="text-xs text-slate-500 mt-1">{stat.subtitle}</p>
          )}
        </div>
      ))}
    </div>
  );
}
