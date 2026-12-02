import React, { useState, useEffect, useMemo } from 'react';

import { Card } from '../../components/Card';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, UserPlus, FilePlus2, CheckCircle, DollarSign, Calendar, RefreshCw, AlertCircle } from 'lucide-react';
import payrollAnalyticsService from '../../services/payrollAnalyticsService';
import attendanceService from '../../services/attendanceService';
import leaveService from '../../services/leaveService';
import payrollSettingsService from '../../services/payrollSettingsService';
import employeeService from '../../services/employeeService';
import payrollTimelineService from '../../services/payrollTimelineService';
import { PayrollKPICards } from '../../components/payroll/PayrollKPICards';
import { PendingLeaveWidget } from '../../components/payroll/PendingLeaveWidget';
import { UpcomingPayrollWidget } from '../../components/payroll/UpcomingPayrollWidget';
import { useGetEmployeesQuery, useGetClockLogsQuery, useGetPayrollRunsQuery, useClockInMutation, useClockOutMutation, useCreateLeaveMutation } from '../../store';
import { popupAlert, popupPrompt } from '../../utils/popup';

const EMPTY_ARRAY = [];

export const PayrollDashboard = () => {
  const navigate = useNavigate();
  const [companyId, setCompanyId] = useState(
    () => localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || ''
  );

  const queryArgs = useMemo(() => {
    const args = {};
    if (companyId && companyId !== 'all') {
      args.companyId = companyId;
    }
    return args;
  }, [companyId]);

  const { data: apiEmployees = EMPTY_ARRAY, refetch: refetchEmployees } = useGetEmployeesQuery(queryArgs);
  const { data: apiClockLogs = EMPTY_ARRAY } = useGetClockLogsQuery(queryArgs);
  const { data: apiPayrollRuns = EMPTY_ARRAY } = useGetPayrollRunsQuery(queryArgs);
  const [clockInMutation] = useClockInMutation();
  const [clockOutMutation] = useClockOutMutation();
  const [createLeaveMutation] = useCreateLeaveMutation();
  const [kpis, setKpis] = useState({});
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [pendingCorrections, setPendingCorrections] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [settings, setSettings] = useState({});
  const [timeline, setTimeline] = useState([]);

  // Quick Clock Modal State
  const [clockModal, setClockModal] = useState(false);
  const [selectedEmpClock, setSelectedEmpClock] = useState('');
  const [clockMessage, setClockMessage] = useState('');
  const [isClocking, setIsClocking] = useState(false);

  // Submit Leave Modal State
  const [leaveModal, setLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ employeeId: '', leaveType: 'Paid Leave', startDate: new Date().toISOString().split('T')[0], endDate: new Date().toISOString().split('T')[0], reason: '' });

  const loadData = () => {
    const compId = localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '';
    setCompanyId(compId);

    const emps = Array.isArray(apiEmployees) ? apiEmployees : [];
    setEmployees(emps);

    const todayStr = new Date().toISOString().split('T')[0];
    const todayLogs = (Array.isArray(apiClockLogs) ? apiClockLogs : []).filter(
      l => l.date === todayStr && l.clockIn
    );
    const presentToday = todayLogs.length;
    const lateArrivals = todayLogs.filter(l => l.status === 'Late').length;
    const activeCount = emps.filter(e => e.status === 'Active' || e.status === 'ACTIVE' || !e.status).length;
    const absentToday = Math.max(0, activeCount - presentToday);

    const currentMonth = new Date().toISOString().slice(0, 7);
    const latestRunByEmp = new Map();
    (Array.isArray(apiPayrollRuns) ? [...apiPayrollRuns] : [])
      .filter(r => String(r.payrollMonth || '').startsWith(currentMonth) && r.status !== 'Rejected')
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .forEach(r => {
        const key = String(r.employeeId || r.employeeNo || r.id);
        if (!latestRunByEmp.has(key)) {
          latestRunByEmp.set(key, Number(r.netSalary || 0));
        }
      });
    const payrollThisMonth = Math.round(
      Array.from(latestRunByEmp.values()).reduce((sum, val) => sum + val, 0) * 100
    ) / 100;

    const stats = {
      totalEmployees: emps.length,
      activeEmployees: activeCount,
      presentToday,
      lateArrivals,
      absentToday,
      payrollThisMonth,
    };
    setKpis(stats);

    const leaves = leaveService.getAll({ companyId: compId, status: 'Pending' });
    setPendingLeaves(leaves);

    const corrections = attendanceService.getCorrections({ companyId: compId, status: 'Pending' });
    setPendingCorrections(corrections);

    const config = payrollSettingsService.getSettings();
    setSettings(config);

    const events = payrollTimelineService.getAll({ companyId: compId }).slice(0, 5);
    setTimeline(events);
  };

  useEffect(() => {
    loadData();
  }, [apiEmployees, apiClockLogs, apiPayrollRuns, companyId]);

  useEffect(() => {
    const handleCompanyChange = () => {
      const compId = localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '';
      setCompanyId(compId);
      if (typeof refetchEmployees === 'function') {
        refetchEmployees();
      }
    };
    window.addEventListener('companyChanged', handleCompanyChange);
    window.addEventListener('buildingChanged', handleCompanyChange);
    window.addEventListener('storage', handleCompanyChange);
    return () => {
      window.removeEventListener('companyChanged', handleCompanyChange);
      window.removeEventListener('buildingChanged', handleCompanyChange);
      window.removeEventListener('storage', handleCompanyChange);
    };
  }, [refetchEmployees]);

  const handleApproveLeave = (id) => {
    leaveService.updateStatus(id, 'Approved');
    loadData();
  };

  const handleRejectLeave = (id, reason) => {
    leaveService.updateStatus(id, 'Rejected', reason);
    loadData();
  };

  const handleApproveCorrection = (id) => {
    try {
      attendanceService.approveCorrection(id);
      loadData();
      popupAlert('Correction request approved.');
    } catch (e) {
      popupAlert(e.message);
    }
  };

  const handleRejectCorrection = async (id) => {
    const reason = await popupPrompt("Enter rejection reason:");
    if (reason !== null) {
      try {
        attendanceService.rejectCorrection(id, reason);
        loadData();
        popupAlert('Correction request rejected.');
      } catch (e) {
        popupAlert(e.message);
      }
    }
  };

  // Clock Actions
  const handleClockIn = async () => {
    if (!selectedEmpClock) return popupAlert('Select an employee first');
    if (isClocking) return;
    setIsClocking(true);
    try {
      try {
        await clockInMutation({ employeeId: selectedEmpClock, notes: { status: 'Present' } }).unwrap();
      } catch (apiErr) {
        console.warn('API clock-in sync warning:', apiErr);
      }
      try {
        attendanceService.clockIn(selectedEmpClock);
      } catch (ignored) { }

      setClockMessage('Successfully clocked in!');
      setTimeout(() => {
        setClockMessage('');
        setClockModal(false);
        setIsClocking(false);
        loadData();
      }, 1500);
    } catch (e) {
      setIsClocking(false);
      popupAlert(e?.data?.message || e.message || 'Failed to clock in');
    }
  };

  const handleClockOut = async () => {
    if (!selectedEmpClock) return popupAlert('Select an employee first');
    if (isClocking) return;
    setIsClocking(true);
    try {
      try {
        await clockOutMutation({ employeeId: selectedEmpClock, notes: { status: 'Present' } }).unwrap();
      } catch (apiErr) {
        console.warn('API clock-out sync warning:', apiErr);
      }
      try {
        attendanceService.clockOut(selectedEmpClock);
      } catch (ignored) { }

      setClockMessage('Successfully clocked out!');
      setTimeout(() => {
        setClockMessage('');
        setClockModal(false);
        setIsClocking(false);
        loadData();
      }, 1500);
    } catch (e) {
      setIsClocking(false);
      popupAlert(e?.data?.message || e.message || 'Failed to clock out');
    }
  };

  // Submit Leave (real backend API)
  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    if (!leaveForm.employeeId || !leaveForm.startDate || !leaveForm.endDate) {
      return popupAlert('Please fill in all required fields');
    }
    try {
      await createLeaveMutation({
        employeeId: leaveForm.employeeId,
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        reason: leaveForm.reason,
      }).unwrap();
      setLeaveModal(false);
      setLeaveForm({
        employeeId: '',
        leaveType: 'Paid Leave',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        reason: '',
      });
      popupAlert('Leave request submitted successfully.');
    } catch (err) {
      popupAlert(err?.data?.message || err?.message || 'Could not submit leave request');
    }
  };

  return (
    <>
      <div className="flex flex-col gap-8">

        {/* KPI Cards Grid */}
        <PayrollKPICards kpis={kpis} />

        {/* Quick Actions Panel */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-card">
          <h4 className="font-bold text-slate-800 text-sm mb-4">Quick Management Actions</h4>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <button
              onClick={() => navigate('/payroll/employees', { state: { openAddModal: true } })}
              className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-100 bg-slate-50/30 hover:bg-blue-50/50 hover:border-blue-100 text-slate-700 hover:text-blue-600 transition-all gap-2 cursor-pointer font-bold text-xs"
            >
              <UserPlus size={18} />
              Add Employee
            </button>
            <button
              onClick={() => setClockModal(true)}
              className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-100 bg-slate-50/30 hover:bg-emerald-50/50 hover:border-emerald-100 text-slate-700 hover:text-emerald-600 transition-all gap-2 cursor-pointer font-bold text-xs"
            >
              <Clock size={18} />
              Record Attendance
            </button>
            <button
              onClick={() => setLeaveModal(true)}
              className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-100 bg-slate-50/30 hover:bg-amber-50/50 hover:border-amber-100 text-slate-700 hover:text-amber-600 transition-all gap-2 cursor-pointer font-bold text-xs"
            >
              <FilePlus2 size={18} />
              Add Leave
            </button>
            <button
              onClick={() => navigate('/payroll/run')}
              className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-100 bg-slate-50/30 hover:bg-violet-50/50 hover:border-violet-100 text-slate-700 hover:text-violet-600 transition-all gap-2 cursor-pointer font-bold text-xs"
            >
              <DollarSign size={18} />
              Process Payroll
            </button>
            <button
              onClick={() => navigate('/payroll/employees')}
              className="flex flex-col items-center justify-center p-4 rounded-2xl border border-slate-100 bg-slate-50/30 hover:bg-sky-50/50 hover:border-sky-100 text-slate-700 hover:text-sky-600 transition-all gap-2 cursor-pointer font-bold text-xs"
            >
              <RefreshCw size={18} />
              Update Salary
            </button>
          </div>
        </div>

        {/* Today's Attendance Logs */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-card flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-50 pb-4">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Clock size={18} className="text-emerald-500" />
                Today&apos;s Attendance
              </h4>
              <button
                onClick={() => navigate('/payroll/attendance')}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-transparent border-none cursor-pointer"
              >
                View All →
              </button>
            </div>
            {(() => {
              const todayStr = new Date().toISOString().split('T')[0];
              const todayLogs = (Array.isArray(apiClockLogs) ? apiClockLogs : []).filter(l => l.date === todayStr);
              if (todayLogs.length === 0) {
                return (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    No attendance recorded today yet.
                  </div>
                );
              }
              return (
                <div className="divide-y divide-slate-50">
                  {todayLogs.map(log => (
                    <div key={log.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-800">{log.employeeName || 'Staff Member'}</p>
                        <p className="text-[11px] text-slate-400">{log.department || 'Staff'}</p>
                      </div>
                      <div className="flex items-center gap-4 font-mono text-[11px] text-slate-600">
                        <span>In: {log.clockIn ? new Date(log.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
                        <span>Out: {log.clockOut ? new Date(log.clockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">{log.status || 'Present'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
        </div>

      </div>

      {/* Clock In/Out Quick Action Modal */}
      {clockModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full flex flex-col gap-6 shadow-float border border-slate-100 animate-zoom-in">
            <div className="flex justify-between items-center border-b border-slate-50 pb-3">
              <h3 className="font-bold text-slate-800 text-sm">Roster Attendance Override</h3>
              <button onClick={() => setClockModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm bg-transparent border-none">×</button>
            </div>

            <div className="flex flex-col gap-2.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Employee</label>
              <select
                value={selectedEmpClock}
                onChange={(e) => setSelectedEmpClock(e.target.value)}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2.5 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
              >
                <option value="">Select Employee...</option>
                {employees.map(e => (
                  <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNo})</option>
                ))}
              </select>
            </div>

            {clockMessage && (
              <div className="p-3 text-center rounded-xl bg-emerald-50 text-emerald-600 font-bold text-xs border border-emerald-100 animate-fade-in">
                {clockMessage}
              </div>
            )}

            <div className="flex gap-3 mt-2">
              <button
                onClick={handleClockIn}
                disabled={isClocking}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl border-none shadow-lg shadow-blue-600/10 transition-all cursor-pointer"
              >
                Clock In Today
              </button>
              <button
                onClick={handleClockOut}
                disabled={isClocking}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl border-none shadow-lg shadow-indigo-600/10 transition-all cursor-pointer"
              >
                Clock Out Today
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Leave Quick Action Modal */}
      {leaveModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleLeaveSubmit} className="bg-white rounded-3xl p-6 max-w-sm w-full flex flex-col gap-4 shadow-float border border-slate-100 animate-zoom-in">
            <div className="flex justify-between items-center border-b border-slate-50 pb-3">
              <h3 className="font-bold text-slate-800 text-sm">Submit New Leave Request</h3>
              <button type="button" onClick={() => setLeaveModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm bg-transparent border-none">×</button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Employee</label>
              <select
                value={leaveForm.employeeId}
                onChange={(e) => setLeaveForm(p => ({ ...p, employeeId: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                required
              >
                <option value="">Select Employee...</option>
                {employees.map(e => (
                  <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeNo})</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Leave Type</label>
              <select
                value={leaveForm.leaveType}
                onChange={(e) => setLeaveForm(p => ({ ...p, leaveType: e.target.value }))}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                required
              >
                <option value="Paid Leave">Paid Leave</option>
                <option value="Unpaid Leave">Unpaid Leave</option>
                <option value="Sick Leave">Sick Leave (Paid)</option>
                <option value="Casual Leave">Casual Leave (Paid)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Start Date</label>
                <input
                  type="date"
                  value={leaveForm.startDate}
                  onChange={(e) => setLeaveForm(p => ({ ...p, startDate: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">End Date</label>
                <input
                  type="date"
                  value={leaveForm.endDate}
                  onChange={(e) => setLeaveForm(p => ({ ...p, endDate: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Reason / Notes</label>
              <textarea
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm(p => ({ ...p, reason: e.target.value }))}
                rows={2}
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-300 font-medium resize-none"
                placeholder="Reason for requesting absence..."
              />
            </div>

            <button
              type="submit"
              className="w-full mt-2 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl border-none shadow-lg cursor-pointer transition-all"
            >
              Submit Request
            </button>
          </form>
        </div>
      )}

    </>
  );
};

export default PayrollDashboard;
