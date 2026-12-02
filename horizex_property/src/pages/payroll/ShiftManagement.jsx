import React, { useState, useEffect } from 'react';

import { Plus, X, Calendar, Settings } from 'lucide-react';
import shiftService from '../../services/shiftService';
import employeeService from '../../services/employeeService';
import permissionService from '../../services/permissionService';
import ShiftCalendar from '../../components/payroll/ShiftCalendar';
import {
  useGetShiftsQuery,
  useCreateShiftMutation,
  useUpdateShiftMutation,
  useDeleteShiftMutation,
  useGetEmployeesQuery,
} from '../../store';
import { popupAlert, popupConfirm } from '../../utils/popup';
const EMPTY_ARRAY = [];

export const ShiftManagement = () => {
  const [shifts, setShifts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState(() => localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '');
  
  const { data: rtkShifts = EMPTY_ARRAY, refetch: refetchShifts } = useGetShiftsQuery();
  const { data: apiEmployees = EMPTY_ARRAY } = useGetEmployeesQuery({ companyId: selectedCompanyId && selectedCompanyId !== 'all' ? selectedCompanyId : undefined });
  const [createShiftMutation] = useCreateShiftMutation();
  const [updateShiftMutation] = useUpdateShiftMutation();
  const [deleteShiftMutation] = useDeleteShiftMutation();

  // Modal States
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [rotationModal, setRotationModal] = useState(false);
  const [selectedShift, setSelectedShift] = useState(null);

  // Form States
  const [form, setForm] = useState({
    name: '',
    startTime: '09:00',
    endTime: '17:00',
    graceTime: '15',
    breakDuration: '60',
    weeklyOff: [0, 6], // Array of day indices
    rotation: 'Fixed Schedule'
  });

  const mergeShifts = (apiList = [], localList = []) => {
    const list = [...(apiList || []), ...(localList || [])];
    const seenNames = new Set();
    const result = [];
    for (const sh of list) {
      const nameKey = (sh.name || '').toLowerCase().trim();
      if (nameKey && !seenNames.has(nameKey)) {
        seenNames.add(nameKey);
        result.push(sh);
      }
    }
    return result;
  };

  const loadData = () => {
    // Strictly real RTK Query backend data only - zero mock fallback
    const shiftList = Array.isArray(rtkShifts) ? [...rtkShifts] : [];
    shiftList.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
    setShifts(shiftList);
    const emps = Array.isArray(apiEmployees) ? apiEmployees : [];
    setEmployees(emps);
  };

  useEffect(() => {
    loadData();
  }, [rtkShifts, apiEmployees]);

  useEffect(() => {
    const handleCompanyChange = () => {
      const newCompanyId = localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '';
      setSelectedCompanyId(newCompanyId);
      refetchShifts();
    };
    window.addEventListener('companyChanged', handleCompanyChange);
    window.addEventListener('buildingChanged', handleCompanyChange);
    window.addEventListener('storage', handleCompanyChange);
    return () => {
      window.removeEventListener('companyChanged', handleCompanyChange);
      window.removeEventListener('buildingChanged', handleCompanyChange);
      window.removeEventListener('storage', handleCompanyChange);
    };
  }, [refetchShifts]);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    try {
      await createShiftMutation(form).unwrap();
      setAddModal(false);
      resetForm();
      refetchShifts?.();
      popupAlert('New shift schedule created.');
    } catch (err) {
      popupAlert(err?.data?.message || err?.message || 'Could not create shift');
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedShift) return;
    try {
      await updateShiftMutation({ id: selectedShift.id, ...form }).unwrap();
      setEditModal(false);
      setSelectedShift(null);
      resetForm();
      refetchShifts?.();
      popupAlert('Shift settings updated.');
    } catch (err) {
      popupAlert(err?.data?.message || err?.message || 'Could not update shift');
    }
  };

  const handleDelete = async (sh) => {
    if (!await popupConfirm(`Are you sure you want to delete "${sh.name}" shift?`)) return;
    try {
      await deleteShiftMutation(sh.id).unwrap();
      refetchShifts?.();
    } catch (err) {
      popupAlert(err?.data?.message || err?.message || 'Could not delete shift');
    }
  };

  const openEdit = (sh) => {
    setSelectedShift(sh);
    setForm({
      name: sh.name,
      startTime: sh.startTime,
      endTime: sh.endTime,
      graceTime: String(sh.graceTime),
      breakDuration: String(sh.breakDuration),
      weeklyOff: sh.weeklyOff,
      rotation: sh.rotation
    });
    setEditModal(true);
  };

  const handleWeeklyOffToggle = (dayIndex) => {
    setForm(p => {
      const current = [...p.weeklyOff];
      const idx = current.indexOf(dayIndex);
      if (idx === -1) {
        current.push(dayIndex);
      } else {
        current.splice(idx, 1);
      }
      return { ...p, weeklyOff: current };
    });
  };

  const resetForm = () => {
    setForm({
      name: '',
      startTime: '09:00',
      endTime: '17:00',
      graceTime: '15',
      breakDuration: '60',
      weeklyOff: [0, 6],
      rotation: 'Fixed Schedule'
    });
  };

  const canManage = permissionService.canManageShifts();

  const days = [
    { label: 'S', index: 0, full: 'Sunday' },
    { label: 'M', index: 1, full: 'Monday' },
    { label: 'T', index: 2, full: 'Tuesday' },
    { label: 'W', index: 3, full: 'Wednesday' },
    { label: 'T', index: 4, full: 'Thursday' },
    { label: 'F', index: 5, full: 'Friday' },
    { label: 'S', index: 6, full: 'Saturday' }
  ];

  return (
    <>
      <div className="flex flex-col gap-6">
        
        {/* Header Bar */}
        <div className="flex items-center justify-between bg-white border border-slate-100 rounded-3xl p-6 shadow-card">
          <div className="flex flex-col gap-0.5">
            <h4 className="font-bold text-slate-800 text-sm">Shift Profiles</h4>
            <span className="text-xs text-slate-400">Configure corporate time brackets, grace parameters, and off days.</span>
          </div>
          {canManage && (
            <button 
              onClick={() => { resetForm(); setAddModal(true); }}
              className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-lg border-none flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Define Shift
            </button>
          )}
        </div>

        {/* Calendar / Roster view */}
        <ShiftCalendar 
          shifts={shifts}
          employees={employees}
          onEdit={canManage ? openEdit : null}
          onDelete={canManage ? handleDelete : null}
        />

      </div>

      {/* ADD SHIFT MODAL */}
      {addModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddSubmit} className="bg-white rounded-3xl p-6 max-w-sm w-full flex flex-col gap-4 shadow-float border border-slate-100 animate-zoom-in">
            <div className="flex justify-between items-center border-b border-slate-50 pb-3">
              <h3 className="font-bold text-slate-800 text-sm">Define New Shift</h3>
              <button type="button" onClick={() => setAddModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm bg-transparent border-none">×</button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Shift Name</label>
              <input 
                type="text" 
                placeholder="E.g. Morning, Night, Afternoon"
                value={form.name} 
                onChange={(e) => setForm(p => ({ ...p, name: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Start Time</label>
                <input 
                  type="time" 
                  value={form.startTime} 
                  onChange={(e) => setForm(p => ({ ...p, startTime: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">End Time</label>
                <input 
                  type="time" 
                  value={form.endTime} 
                  onChange={(e) => setForm(p => ({ ...p, endTime: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Grace Period (Min)</label>
                <input 
                  type="number" 
                  value={form.graceTime} 
                  onChange={(e) => setForm(p => ({ ...p, graceTime: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Break Duration (Min)</label>
                <input 
                  type="number" 
                  value={form.breakDuration} 
                  onChange={(e) => setForm(p => ({ ...p, breakDuration: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Weekly Rest Days</label>
              <div className="flex items-center justify-between gap-1 mt-1 bg-slate-50 border border-slate-100 rounded-xl p-2">
                {days.map(d => (
                  <button 
                    key={d.index}
                    type="button"
                    onClick={() => handleWeeklyOffToggle(d.index)}
                    className={`w-8 h-8 rounded-lg font-bold text-xs border transition-all ${
                      form.weeklyOff.includes(d.index)
                        ? 'bg-rose-50 border-rose-100 text-rose-600 shadow-sm'
                        : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50'
                    }`}
                    title={d.full}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" className="w-full mt-2 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl border-none shadow-lg cursor-pointer">
              Register Shift
            </button>
          </form>
        </div>
      )}

      {/* EDIT SHIFT MODAL */}
      {editModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleEditSubmit} className="bg-white rounded-3xl p-6 max-w-sm w-full flex flex-col gap-4 shadow-float border border-slate-100 animate-zoom-in">
            <div className="flex justify-between items-center border-b border-slate-50 pb-3">
              <h3 className="font-bold text-slate-800 text-sm">Edit Shift Configuration</h3>
              <button type="button" onClick={() => setEditModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm bg-transparent border-none">×</button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Shift Name</label>
              <input 
                type="text" 
                value={form.name} 
                onChange={(e) => setForm(p => ({ ...p, name: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Start Time</label>
                <input 
                  type="time" 
                  value={form.startTime} 
                  onChange={(e) => setForm(p => ({ ...p, startTime: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">End Time</label>
                <input 
                  type="time" 
                  value={form.endTime} 
                  onChange={(e) => setForm(p => ({ ...p, endTime: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Grace Period (Min)</label>
                <input 
                  type="number" 
                  value={form.graceTime} 
                  onChange={(e) => setForm(p => ({ ...p, graceTime: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Break Duration (Min)</label>
                <input 
                  type="number" 
                  value={form.breakDuration} 
                  onChange={(e) => setForm(p => ({ ...p, breakDuration: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Weekly Rest Days</label>
              <div className="flex items-center justify-between gap-1 mt-1 bg-slate-50 border border-slate-100 rounded-xl p-2">
                {days.map(d => (
                  <button 
                    key={d.index}
                    type="button"
                    onClick={() => handleWeeklyOffToggle(d.index)}
                    className={`w-8 h-8 rounded-lg font-bold text-xs border transition-all ${
                      form.weeklyOff.includes(d.index)
                        ? 'bg-rose-50 border-rose-100 text-rose-600 shadow-sm'
                        : 'bg-white border-slate-100 text-slate-400 hover:bg-slate-50'
                    }`}
                    title={d.full}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" className="w-full mt-2 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl border-none shadow-lg cursor-pointer">
              Save Shift Profile
            </button>
          </form>
        </div>
      )}

    </>
  );
};

export default ShiftManagement;
