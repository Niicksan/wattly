import { Zap } from 'lucide-react';

export function Header() {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3">
        <div className="bg-primary/10 p-2 rounded-lg">
          <Zap className="w-6 h-6 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Wattly</h1>
          <p className="text-xs text-slate-500">Electricity Tracker</p>
        </div>
      </div>
    </header>
  );
}
