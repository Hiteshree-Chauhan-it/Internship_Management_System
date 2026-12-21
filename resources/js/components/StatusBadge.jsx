import React from 'react';

const STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  allocated: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  active: 'bg-blue-50 text-blue-700 border-blue-200',
  submitted: 'bg-sky-50 text-sky-700 border-sky-200',
  evaluated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  reviewed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  revision_required: 'bg-rose-50 text-rose-700 border-rose-200',
  completed: 'bg-slate-100 text-slate-700 border-slate-200',
  unallocated: 'bg-slate-100 text-slate-600 border-slate-200',
  online: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  offline: 'bg-amber-50 text-amber-700 border-amber-200',
  hybrid: 'bg-teal-50 text-teal-700 border-teal-200',
  absent: 'bg-rose-50 text-rose-700 border-rose-200',
};

const STATUS_LABELS = {
  revision_required: 'Revision Required',
  evaluated: 'Reviewed',
};

export default function StatusBadge({ status }) {
  const key = String(status || 'pending').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label =
    STATUS_LABELS[key] ||
    key
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
}
