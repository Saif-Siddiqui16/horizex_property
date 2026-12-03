import React, { useState } from 'react';
import { Card } from '../Card';
import { Scale, Calendar, Clock, FileText } from 'lucide-react';
import { Button } from '../Button';

export const CaseHearingList = ({ hearings = [], onAddHearing }) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [eventType, setEventType] = useState('HEARING');
  const [description, setDescription] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!date || !description.trim()) return;

    onAddHearing({
      eventDate: new Date(`${date}T${time || '09:00'}:00`).toISOString(),
      eventType,
      description: description.trim(),
    });

    setDate('');
    setTime('09:00');
    setEventType('HEARING');
    setDescription('');
    setShowAddForm(false);
  };

  return (
    <Card className="p-5 bg-white border border-slate-200 rounded-[22px] shadow-sm">
      <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
        <div>
          <h3 className="text-xs font-black text-slate-800 tracking-wider uppercase">Tribunal Hearings & Dockets</h3>
          <p className="text-[10px] text-slate-400 font-medium mt-0.5">Schedule and track court hearing dates & deadlines</p>
        </div>
        <Button
          variant="secondary"
          onClick={() => setShowAddForm(!showAddForm)}
          className="text-[10px] font-black uppercase tracking-wider py-1.5 h-8.5"
        >
          {showAddForm ? 'Cancel' : 'Schedule Hearing'}
        </Button>
      </div>

      {showAddForm && (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 mb-5 space-y-3">
          <h4 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest flex items-center gap-1">
            <Scale size={12} />
            Schedule Hearing / Event
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl outline-none text-slate-700"
              />
            </div>
            <div>
              <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Time</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl outline-none text-slate-700"
              />
            </div>
            <div>
              <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Event Type</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl outline-none text-slate-700"
              >
                <option value="HEARING">Hearing</option>
                <option value="DEADLINE">Deadline</option>
                <option value="DOCUMENT_SUBMISSION">Document Submission</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Details / Location *</label>
            <input
              type="text"
              required
              placeholder="e.g. TAL Montreal - Room 88"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl outline-none text-slate-700"
            />
          </div>

          <div className="pt-1 flex justify-end">
            <Button type="submit" variant="primary" className="text-xs font-bold py-2 px-5">
              Save Schedule
            </Button>
          </div>
        </form>
      )}

      {hearings.length === 0 ? (
        <div className="py-6 text-center text-xs font-semibold text-slate-400">
          No hearings scheduled yet.
        </div>
      ) : (
        <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
          {hearings.map((h, idx) => {
            const rawDate = h.eventDate || h.date;
            const dObj = rawDate ? new Date(rawDate) : null;
            const validDate = dObj && !Number.isNaN(dObj.getTime());
            const dateLabel = validDate ? dObj.toLocaleDateString('en-CA') : 'Date not set';
            const timeLabel = validDate ? dObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
            const typeLabel = String(h.eventType || h.type || 'HEARING').replace(/_/g, ' ');
            const isCompleted = Boolean(h.isCompleted);

            return (
              <div key={h.id || idx} className="p-4 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-slate-50 transition-all">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <Calendar size={14} className="text-indigo-600 shrink-0" />
                    <span className="font-mono">{dateLabel}</span>
                    {timeLabel && (
                      <span className="inline-flex items-center gap-1 text-slate-500 font-mono">
                        <Clock size={12} /> {timeLabel}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                      {typeLabel}
                    </span>
                    <span className={`px-2 py-0.5 text-[9px] font-black uppercase rounded border ${isCompleted ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                      {isCompleted ? 'Completed' : 'Scheduled'}
                    </span>
                  </div>
                </div>
                {(h.description || h.notes) && (
                  <p className="text-xs font-medium text-slate-600 mt-2 flex items-start gap-1.5">
                    <FileText size={13} className="text-slate-400 mt-0.5 shrink-0" />
                    <span>{h.description || h.notes}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};
export default CaseHearingList;
