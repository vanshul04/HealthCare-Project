import React from 'react';
import { CheckCircle2, Clock, Activity, FileText, Pill, Calendar, HelpCircle, AlertTriangle } from 'lucide-react';

export interface CareTimelineEvent {
  title: string;
  date: string;
  status: 'completed' | 'pending' | 'in_progress';
  details?: string;
}

interface CareTimelineProps {
  events: CareTimelineEvent[];
}

export const CareTimeline: React.FC<CareTimelineProps> = ({ events }) => {
  const getIcon = (title: string) => {
    if (title.includes('Symptoms')) return <Activity className="w-5 h-5 text-cyan-600" />;
    if (title.includes('AI Pre-Visit')) return <HelpCircle className="w-5 h-5 text-indigo-600" />;
    if (title.includes('Booked')) return <Calendar className="w-5 h-5 text-blue-600" />;
    if (title.includes('Doctor') || title.includes('Notes')) return <FileText className="w-5 h-5 text-teal-600" />;
    if (title.includes('Prescription') || title.includes('Medication')) return <Pill className="w-5 h-5 text-emerald-600" />;
    return <Clock className="w-5 h-5 text-slate-500" />;
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-600" /> Care Timeline
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">Chronological journey of your appointment & follow-up care</p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-50 text-cyan-700 border border-cyan-200">
          Interactive Audit Trail
        </span>
      </div>

      <div className="relative pl-6 space-y-6 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
        {events.map((evt, idx) => (
          <div key={idx} className="relative flex items-start group">
            <div className="absolute -left-6 top-0.5 bg-white p-1 rounded-full border border-slate-200 shadow-xs">
              {getIcon(evt.title)}
            </div>
            <div className="ml-4 flex-1 bg-slate-50 hover:bg-white rounded-lg p-4 border border-slate-200/80 transition-all shadow-2xs">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-800">{evt.title}</h4>
                <span className="text-xs text-slate-500 font-mono">
                  {new Date(evt.date).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              {evt.details && (
                <p className="mt-2 text-xs text-slate-600 leading-relaxed bg-white p-2.5 rounded border border-slate-100 font-sans">
                  {evt.details}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
