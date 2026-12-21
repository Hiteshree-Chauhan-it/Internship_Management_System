import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'indigo', onClick, active = false }) {
  const accentStyles = {
    indigo: 'bg-indigo-50 text-indigo-600',
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    slate: 'bg-slate-100 text-slate-600',
  };

  const clickableClass = onClick
    ? 'cursor-pointer hover:border-indigo-300 hover:shadow-sm transition-all'
    : '';
  const activeClass = active ? 'ring-2 ring-indigo-500 border-indigo-400' : 'border-slate-200';

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-lg border p-5 shadow-xs ${activeClass} ${clickableClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-lg ${accentStyles[accent] || accentStyles.indigo}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
