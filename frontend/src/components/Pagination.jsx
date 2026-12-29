import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const Pagination = ({ page, pages, onChange }) => {
  if (!pages || pages <= 1) return null;
  const btn =
    'p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <div className="flex items-center justify-center gap-3 text-xs font-mono text-slate-400">
      <button className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button className={btn} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
