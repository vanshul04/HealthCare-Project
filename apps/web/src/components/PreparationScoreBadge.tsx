import React, { useState } from 'react';
import { ShieldCheck, Info, Check, X } from 'lucide-react';

interface PreparationScoreProps {
  preparationScore: {
    score: number;
    maxScore: number;
    percentage: number;
    label: string;
    disclaimer: string;
    checks: Array<{ label: string; pass: boolean }>;
  };
}

export const PreparationScoreBadge: React.FC<PreparationScoreProps> = ({ preparationScore }) => {
  const [showDetails, setShowDetails] = useState(false);

  const getScoreColor = (score: number) => {
    if (score >= 4) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (score >= 2) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-rose-50 text-rose-700 border-rose-200';
  };

  return (
    <div className="relative inline-block">
      <button
        onClick={() => setShowDetails(!showDetails)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-2xs transition-all cursor-pointer ${getScoreColor(
          preparationScore.score
        )}`}
        title="Click to view readiness checklist"
      >
        <ShieldCheck className="w-4 h-4" />
        <span>{preparationScore.label}</span>
        <Info className="w-3.5 h-3.5 opacity-70 ml-1" />
      </button>

      {showDetails && (
        <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-4 z-50 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Administrative Readiness</h4>
            <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
              {preparationScore.score}/{preparationScore.maxScore}
            </span>
          </div>

          <div className="my-3 space-y-2">
            {preparationScore.checks.map((chk, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <span className="text-slate-600">{chk.label}</span>
                {chk.pass ? (
                  <span className="flex items-center text-emerald-600 font-medium gap-1">
                    <Check className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <span className="flex items-center text-slate-400 gap-1">
                    <X className="w-3.5 h-3.5" /> Pending
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-400 italic">
            {preparationScore.disclaimer} Note: This is an administrative readiness indicator, not a medical score.
          </div>
        </div>
      )}
    </div>
  );
};
