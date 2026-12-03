import React from 'react';
import { Card } from '../Card';
import { CaseStatusBadge } from './CaseStatusBadge';
import { TAL_CASE_PRIORITIES } from '../../constants/talCases';
import { Shield, User, Scale, FileText } from 'lucide-react';

export const CaseSummaryCard = ({ caseData = {} }) => {
  const getPriorityStyle = (priority) => {
    const config = Object.values(TAL_CASE_PRIORITIES).find(
      p => p.label.toLowerCase() === (priority || '').toLowerCase()
    );
    return config?.color || 'bg-slate-100 text-slate-700';
  };

  const filingDateRaw = caseData.filingDate || caseData.filedDate;
  const filingDateFormatted = filingDateRaw && !Number.isNaN(new Date(filingDateRaw).getTime())
    ? new Date(filingDateRaw).toLocaleDateString('en-CA')
    : 'Not Set';
  const tenantUnitLabel = [
    caseData.tenantName,
    [caseData.propertyName, caseData.unitNumber].filter(Boolean).join(' • ')
  ].filter(Boolean).join(' — ');

  return (
    <Card className="p-6 bg-white text-slate-800 border border-slate-200 rounded-[26px] shadow-sm flex flex-col justify-between h-full relative overflow-hidden">
      <div>
        <div className="flex justify-between items-start gap-4 flex-wrap mb-4">
          <div>
            <span className="text-[10px] font-bold text-indigo-600 font-mono tracking-widest uppercase">
              {caseData.caseNumber}
            </span>
            <h2 className="text-lg font-black text-slate-900 tracking-tight mt-0.5">{caseData.subject || 'Legal Dispute'}</h2>
          </div>
          <div className="flex gap-2 shrink-0">
            <CaseStatusBadge status={caseData.status} />
            {caseData.priority && (
              <span className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded-md ${getPriorityStyle(caseData.priority)}`}>
                {caseData.priority}
              </span>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed font-medium mb-6">
          {caseData.caseSummary || 'No case summary description provided.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
              <User size={15} />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] text-slate-400 font-black uppercase tracking-wider">Tenant & Unit</p>
              <p className="text-xs font-bold text-slate-800 truncate">{tenantUnitLabel || 'Unassigned'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
              <Scale size={15} />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] text-slate-400 font-black uppercase tracking-wider">Counsel Lawyer</p>
              <p className="text-xs font-bold text-slate-800 truncate">{caseData.assignedLawyerName || 'Unassigned'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
              <FileText size={15} />
            </div>
            <div>
              <p className="text-[9px] text-slate-400 font-black uppercase tracking-wider">Filing Date</p>
              <p className="text-xs font-bold text-slate-800 font-mono">
                {filingDateFormatted}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};
export default CaseSummaryCard;
