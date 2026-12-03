import React from 'react';
import { Gavel, FileCheck, Calendar, CheckCircle2 } from 'lucide-react';

export const TALKPICards = ({ metrics = {}, onFilterClick }) => {
  const cards = [
    {
      title: 'Active Cases',
      value: metrics.openCases ?? 0,
      description: 'Open & filed legal cases',
      icon: Gavel,
      color: 'bg-indigo-600 text-white',
      filterType: 'status',
      filterValue: 'Open'
    },
    {
      title: 'Hearings Scheduled',
      value: metrics.hearingsScheduled ?? 0,
      description: 'Upcoming court hearing dates',
      icon: Calendar,
      color: 'bg-orange-500 text-white',
      filterType: 'status',
      filterValue: 'Hearing Scheduled'
    },
    {
      title: 'Closed Cases',
      value: metrics.closedCases ?? 0,
      description: 'Resolved & archived cases',
      icon: CheckCircle2,
      color: 'bg-emerald-600 text-white',
      filterType: 'status',
      filterValue: 'Closed'
    },
    {
      title: 'Total Cases',
      value: (metrics.openCases ?? 0) + (metrics.closedCases ?? 0),
      description: 'All TAL cases on record',
      icon: FileCheck,
      color: 'bg-slate-700 text-white',
      filterType: 'all',
      filterValue: ''
    }
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((card, idx) => (
        <div
          key={idx}
          onClick={() => onFilterClick && onFilterClick(card.filterType, card.filterValue)}
          className="p-3 bg-white border border-slate-200 rounded-[18px] shadow-sm flex flex-col justify-between hover:shadow-md hover:border-indigo-200 cursor-pointer transition-all duration-300 group"
        >
          <div className="flex items-center justify-between w-full">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.color} shrink-0 shadow-sm transition-transform group-hover:scale-105`}>
              <card.icon size={16} />
            </div>
            <span className="text-xl font-black text-slate-800 font-mono tracking-tight">
              {card.value}
            </span>
          </div>
          <div className="mt-2">
            <span className="text-[10px] font-black text-slate-700 uppercase tracking-wider block">
              {card.title}
            </span>
            <span className="text-[10px] text-slate-400 font-medium block mt-0.5 leading-snug">
              {card.description}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};
