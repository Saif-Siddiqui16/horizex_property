import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Check, X, Trash2, Calendar } from 'lucide-react';
import {
  useGetLeavesQuery,
  useCreateLeaveMutation,
  useUpdateLeaveStatusMutation,
  useDeleteLeaveMutation,
  useGetEmployeesQuery,
} from '../../store';
import { popupAlert, popupConfirm } from '../../utils/popup';

const EMPTY_ARRAY = [];

export const LeaveManagement = () => {
  const [selectedCompanyId, setSelectedCompanyId] = useState(
    () => localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || ''
  );

  const queryArgs = useMemo(() => {
    const args = {};
    if (selectedCompanyId && selectedCompanyId !== 'all') {
      args.companyId = selectedCompanyId;
    }
    return args;
  }, [selectedCompanyId]);

  const { data: rtkLeaves = EMPTY_ARRAY, refetch: refetchLeaves } = useGetLeavesQuery(queryArgs);
  const { data: apiEmployees = EMPTY_ARRAY } = useGetEmployeesQuery(queryArgs);

  const [createLeaveMutation, { isLoading: isCreating }] = useCreateLeaveMutation();
  const [updateLeaveStatusMutation] = useUpdateLeaveStatusMutation();
  const [deleteLeaveMutation] = useDeleteLeaveMutation();

  const [addModal, setAddModal] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    leaveType: 'Paid Leave',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    reason: '',
  });

  useEffect(() => {
    const handleCompanyChange = () => {
      const compId = localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '';
      setSelectedCompanyId(compId);
      refetchLeaves?.();
    };
    window.addEventListener('companyChanged', handleCompanyChange);
    window.addEventListener('storage', handleCompanyChange);
    return () => {
      window.removeEventListener('companyChanged', handleCompanyChange);
      window.removeEventListener('storage', handleCompanyChange);
    };
  }, [refetchLeaves]);

  const leaves = useMemo(() => {
    const list = Array.isArray(rtkLeaves) ? [...rtkLeaves] : [];
    return list.sort((a, b) => new Date(b.createdAt || b.startDate || 0) - new Date(a.createdAt || a.startDate || 0));
  }, [rtkLeaves]);

  const employees = Array.isArray(apiEmployees) ? apiEmployees : EMPTY_ARRAY;

  const calcDays = (startStr, endStr) => {
    if (!startStr) return 1;
    const s = new Date(`${startStr}T00:00:00Z`);
    const e = new Date(`${(endStr || startStr)}T00:00:00Z`);
    if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return 1;
    return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.employeeId) {
      popupAlert('Please select an employee.');
      return;
    }
    try {
      await createLeaveMutation({
        employeeId: form.employeeId,
        leaveType: form.leaveType,
        startDate: form.startDate,
        endDate: form.endDate || form.startDate,
        reason: form.reason,
      }).unwrap();
      setAddModal(false);
      setForm({
        employeeId: '',
        leaveType: 'Paid Leave',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        reason: '',
      });
      refetchLeaves?.();
    } catch (err) {
      popupAlert(err?.data?.message || err?.message || 'Could not create leave request.');
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await updateLeaveStatusMutation({ id, status }).unwrap();
      refetchLeaves?.();
    } catch (err) {
      popupAlert(err?.data?.message || err?.message || 'Could not update leave status.');
    }
  };

  const handleDelete = async (id) => {
    if (!await popupConfirm('Delete this leave record?')) return;
    try {
      await deleteLeaveMutation(id).unwrap();
      refetchLeaves?.();
    } catch (err) {
      popupAlert(err?.data?.message || err?.message || 'Could not delete leave.');
    }
  };

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-100 rounded-3xl p-6 shadow-card">
          <div>
            <h4 className="font-bold text-slate-800 text-sm">Employee Leaves</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Track Paid &amp; Unpaid leaves — approved leaves are automatically used in day-based Run Payroll.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddModal(true)}
            className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-lg border-none flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> Add Leave
          </button>
        </div>

        <div className="bg-white border border-slate-100 rounded-3xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-5">Employee</th>
                  <th className="py-3.5 px-5">Leave Type</th>
                  <th className="py-3.5 px-5">Dates</th>
                  <th className="py-3.5 px-5">Days</th>
                  <th className="py-3.5 px-5">Reason</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-xs font-medium text-slate-700">
                {leaves.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                      No leave records found.
                    </td>
                  </tr>
                ) : (
                  leaves.map((lv) => {
                    const days = calcDays(lv.startDate, lv.endDate);
                    const isPaid = !String(lv.leaveType || '').toLowerCase().includes('unpaid');
                    return (
                      <tr key={lv.id} className="hover:bg-slate-50/40 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="font-bold text-slate-800">{lv.employeeName || 'Staff Member'}</div>
                          {lv.employeeNo && <div className="text-[10px] text-slate-400 font-mono">{lv.employeeNo}</div>}
                        </td>
                        <td className="py-3.5 px-5">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            isPaid
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {lv.leaveType || 'Paid Leave'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 font-mono text-[11px] text-slate-600">
                          {lv.startDate}{lv.endDate && lv.endDate !== lv.startDate ? ` → ${lv.endDate}` : ''}
                        </td>
                        <td className="py-3.5 px-5 font-bold text-slate-800">
                          {days} {days === 1 ? 'day' : 'days'}
                        </td>
                        <td className="py-3.5 px-5 text-slate-500 max-w-xs truncate">{lv.reason || '-'}</td>
                        <td className="py-3.5 px-5">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                            lv.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : lv.status === 'Rejected'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {lv.status || 'Pending'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-1.5">
                            {lv.status === 'Pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(lv.id, 'Approved')}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold border border-emerald-200 cursor-pointer flex items-center gap-1"
                                >
                                  <Check size={12} /> Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(lv.id, 'Rejected')}
                                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold border border-rose-200 cursor-pointer flex items-center gap-1"
                                >
                                  <X size={12} /> Reject
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDelete(lv.id)}
                              className="p-1.5 rounded-lg bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border-none cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {addModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 max-w-md w-full flex flex-col gap-4 shadow-float border border-slate-100">
            <div className="flex justify-between items-center border-b border-slate-50 pb-3">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Calendar size={16} className="text-indigo-500" />
                Add Employee Leave
              </h3>
              <button type="button" onClick={() => setAddModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm bg-transparent border-none cursor-pointer">×</button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Employee</label>
              <select
                value={form.employeeId}
                onChange={(e) => setForm(p => ({ ...p, employeeId: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                required
              >
                <option value="">Choose employee...</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName} ({emp.employeeNo})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Leave Type</label>
              <select
                value={form.leaveType}
                onChange={(e) => setForm(p => ({ ...p, leaveType: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
              >
                <option value="Paid Leave">Paid Leave</option>
                <option value="Unpaid Leave">Unpaid Leave</option>
                <option value="Sick Leave">Sick Leave (Paid)</option>
                <option value="Casual Leave">Casual Leave (Paid)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">From Date</label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm(p => ({ ...p, startDate: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">To Date</label>
                <input
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm(p => ({ ...p, endDate: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Reason</label>
              <input
                type="text"
                placeholder="e.g., Personal work or medical"
                value={form.reason}
                onChange={(e) => setForm(p => ({ ...p, reason: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="w-full mt-2 py-2.5 text-xs font-bold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl border-none shadow-lg cursor-pointer disabled:opacity-50"
            >
              {isCreating ? 'Saving...' : 'Submit Leave'}
            </button>
          </form>
        </div>
      )}
    </>
  );
};

export default LeaveManagement;
