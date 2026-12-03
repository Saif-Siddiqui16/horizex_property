import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ArrowLeft, User, Calendar, DollarSign, Clock, FileText, ClipboardList, Scale, Download, Shield, ShieldAlert, CheckCircle, Edit2 } from 'lucide-react';
import { TAL_CASE_STATUSES, TAL_CASE_PRIORITIES } from '../constants/talCases';
import { CaseSummaryCard } from '../components/tal/CaseSummaryCard';
import { LegalTimeline } from '../components/tal/LegalTimeline';
import { CaseDocuments } from '../components/tal/CaseDocuments';
import { CaseNotes } from '../components/tal/CaseNotes';
import { CaseTasks } from '../components/tal/CaseTasks';
import { CaseHearingList } from '../components/tal/CaseHearingList';
import { CaseOverviewSteps } from '../components/tal/CaseOverviewSteps';
import api from '../api/client';
import { popupAlert } from '../utils/popup';

export const TALCaseDetail = () => {
const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [caseData, setCaseData] = useState(null);

  // Profile data states
  const [tenant, setTenant] = useState(null);
  const [lease, setLease] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);

  // Role Permissions state
  const [activeRole, setActiveRole] = useState(localStorage.getItem('tal_role_override') || 'Super Admin');

  // Status Change State
  const [showStatusTransition, setShowStatusTransition] = useState(false);

  const loadCaseDetail = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/admin/tal-cases/${id}`);
      const data = res.data?.data || res.data;

      if (data) {
        const tenantName = data.tenantName || (data.tenant ? `${data.tenant.firstName || ''} ${data.tenant.lastName || ''}`.trim() : '');
        const safeData = {
          ...data,
          caseNumber: data.caseNumber || data.docketNumber || data.id,
          tenantName,
          propertyName: data.propertyName || data.property?.name || '',
          unitNumber: data.unitNumber || data.unit?.unitNumber || '',
          assignedLawyerName: data.lawyerName || (data.lawyer ? (data.lawyer.firm ? `${data.lawyer.name} (${data.lawyer.firm})` : data.lawyer.name) : ''),
          documents: (Array.isArray(data.evidenceUrls) && data.evidenceUrls.length > 0)
            ? data.evidenceUrls.map((url, idx) => ({
                id: `ev-${idx}`,
                name: decodeURIComponent(String(url).split('/').pop()?.split('?')[0] || `Evidence_${idx + 1}.pdf`),
                type: 'TAL_FORMS',
                fileUrl: url,
                url,
                size: 'Cloudinary',
              }))
            : (data.documents || []),
          hearings: data.hearings || data.events || [],
          notes: data.notes || [],
          tasks: data.tasks || [],
        };
        setCaseData(safeData);

        const [tenantRes, leaseRes, notesRes] = await Promise.all([
          data.tenantId ? api.get(`/api/admin/tenants/${data.tenantId}`).catch(() => null) : null,
          data.leaseId ? api.get(`/api/admin/leases/${data.leaseId}`).catch(() => null) : null,
          api.get(`/api/admin/notes?targetType=TAL_CASE&targetId=${id}`).catch(() => null)
        ]);

        if (tenantRes?.data) setTenant(tenantRes.data?.data || tenantRes.data);
        if (leaseRes?.data) setLease(leaseRes.data?.data || leaseRes.data);
        const dbNotes = notesRes?.data?.data || notesRes?.data || [];
        if (Array.isArray(dbNotes)) {
          setCaseData((prev) => prev ? {
            ...prev,
            notes: dbNotes.map((n) => ({
              id: n.id,
              text: n.content || n.text || "",
              content: n.content || n.text || "",
              timestamp: n.createdAt || n.timestamp,
              createdAt: n.createdAt || n.timestamp,
              author: n.authorName || n.author?.firstName || "Admin",
            })),
          } : prev);
        }

        setLedgerData([]);
      }
    } catch (e) {
      console.error(e);
      setCaseData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCaseDetail();
  }, [id]);

  // Actions
  const handleAddHearing = async (hearing) => {
    try {
      await api.post(`/admin/tal-cases/${id}/hearings`, {
        eventDate: hearing.date || hearing.eventDate,
        eventType: hearing.type || hearing.eventType || 'HEARING',
        description: hearing.notes || hearing.description || hearing.courtRoom || 'TAL Hearing',
      });
      await loadCaseDetail();
    } catch (e) {
      popupAlert(e?.response?.data?.message || 'Failed to schedule hearing.');
    }
  };

  const handleAddNote = async (note) => {
    const content = typeof note === 'string' ? note : (note?.text || note?.content || '');
    if (!content.trim()) return;
    try {
      await api.post('/api/admin/notes', {
        targetType: 'TAL_CASE',
        targetId: id,
        entityType: 'TAL_CASE',
        entityId: id,
        title: `TAL Case Note (${caseData?.caseNumber || id})`,
        content: content.trim(),
      });
      await loadCaseDetail();
    } catch (e) {
      popupAlert(e?.response?.data?.message || 'Failed to save internal note.');
    }
  };

  const handleAddTask = async (task) => {
    try {
      const currentLocal = JSON.parse(localStorage.getItem('mock_tal_cases') || '[]');
      const idx = currentLocal.findIndex(c => String(c.id) === String(id) || String(c.caseNumber) === String(id) || String(c.docketNumber) === String(id));
      const newTask = {
        id: Date.now(),
        title: task.title || task.name || 'New Task',
        priority: task.priority || 'Medium',
        dueDate: task.dueDate || new Date().toISOString().split('T')[0],
        status: 'PENDING',
        createdAt: new Date().toISOString()
      };
      if (idx !== -1) {
        currentLocal[idx].tasks = currentLocal[idx].tasks || [];
        currentLocal[idx].tasks.push(newTask);
        localStorage.setItem('mock_tal_cases', JSON.stringify(currentLocal));
      }
      const taskPayload = {
        ...task,
        entityType: 'TAL_CASE',
        entityId: parseInt(id) || id,
        companyId: caseData?.companyId || 1,
        propertyId: caseData?.propertyId || 3,
        propertyName: caseData?.propertyName || 'Greenfield Commons',
        unitId: caseData?.unitId || 3,
        unitNumber: caseData?.unitNumber || 'Apt 301',
        tenantId: caseData?.tenantId || 103,
        tenantName: caseData?.tenantName || 'John Doe',
        leaseId: caseData?.leaseId || 3
      };
      await api.post(`/admin/tal-cases/${id}/tasks`, taskPayload).catch(() => {});
      loadCaseDetail();
    } catch (e) {
      console.error(e);
    }
  };

  const handleCompleteTask = async (taskId) => {
    try {
      const currentLocal = JSON.parse(localStorage.getItem('mock_tal_cases') || '[]');
      const idx = currentLocal.findIndex(c => String(c.id) === String(id) || String(c.caseNumber) === String(id) || String(c.docketNumber) === String(id));
      if (idx !== -1 && currentLocal[idx].tasks) {
        const t = currentLocal[idx].tasks.find(x => String(x.id) === String(taskId));
        if (t) t.status = 'COMPLETED';
        localStorage.setItem('mock_tal_cases', JSON.stringify(currentLocal));
      }
      await api.put(`/admin/tal-cases/tasks/${taskId}`, { status: 'COMPLETED' }).catch(() => {});
      loadCaseDetail();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      const currentLocal = JSON.parse(localStorage.getItem('mock_tal_cases') || '[]');
      const idx = currentLocal.findIndex(c => String(c.id) === String(id) || String(c.caseNumber) === String(id) || String(c.docketNumber) === String(id));
      if (idx !== -1 && currentLocal[idx].tasks) {
        currentLocal[idx].tasks = currentLocal[idx].tasks.filter(x => String(x.id) !== String(taskId));
        localStorage.setItem('mock_tal_cases', JSON.stringify(currentLocal));
      }
      await api.delete(`/admin/tal-cases/tasks/${taskId}`).catch(() => {});
      loadCaseDetail();
    } catch (e) {
      console.error(e);
    }
  };

  const handleStatusChange = async (newStatus) => {
    try {
      const currentLocal = JSON.parse(localStorage.getItem('mock_tal_cases') || '[]');
      const idx = currentLocal.findIndex(c => String(c.id) === String(id) || String(c.caseNumber) === String(id) || String(c.docketNumber) === String(id));
      if (idx !== -1) {
        currentLocal[idx].status = newStatus;
        currentLocal[idx].auditLog = currentLocal[idx].auditLog || [];
        currentLocal[idx].auditLog.unshift({
          id: Date.now(),
          timestamp: new Date().toISOString(),
          user: activeRole,
          action: 'UPDATE',
          field: 'Status',
          oldValue: caseData?.status || 'Unknown',
          newValue: newStatus
        });
        localStorage.setItem('mock_tal_cases', JSON.stringify(currentLocal));
      }
      if (caseData) {
        setCaseData(prev => ({ ...prev, status: newStatus }));
      }
      await api.put(`/admin/tal-cases/${id}`, { status: newStatus }).catch(() => {});
      loadCaseDetail();
      setShowStatusTransition(false);
    } catch (e) {
      popupAlert(e.message);
    }
  };


  const handleUploadDocument = async (doc) => {
    if (!doc?.fileBase64) {
      popupAlert('Please select a file to upload.');
      return;
    }
    try {
      await api.post(`/admin/tal-cases/${id}/documents`, {
        fileBase64: doc.fileBase64,
        name: doc.name,
      });
      await loadCaseDetail();
      popupAlert('Document uploaded to Cloudinary.');
    } catch (e) {
      popupAlert(e?.response?.data?.message || 'Failed to upload document.');
    }
  };

  const handleDeleteDocument = async (doc) => {
    const targetUrl = doc?.fileUrl || doc?.url;
    if (!targetUrl) return;
    try {
      await api.delete(`/admin/tal-cases/${id}/documents`, { data: { url: targetUrl } });
      await loadCaseDetail();
      popupAlert('Document removed from case.');
    } catch (e) {
      popupAlert(e?.response?.data?.message || 'Failed to remove document.');
    }
  };

  const handleBack = () => {
    navigate('/tal-cases');
  };

  const handleRoleChange = (role) => {
    setActiveRole(role);
    localStorage.setItem('tal_role_override', role);
  };

  // Permissions helper
  const canModify = true;
  const canUpdateHearings = true;
  const isReadOnly = false;

  // Export functions
  const handleExportReport = (format) => {
    if (!caseData) return;
    const reportTitle = `TAL_Case_Report_${caseData.caseNumber}`;
    
    if (format === 'CSV') {
      const rows = [
        ['Field', 'Value'],
        ['Case Number', caseData.caseNumber],
        ['Tenant Name', caseData.tenantName],
        ['Property', caseData.propertyName],
        ['Unit', caseData.unitNumber],
        ['Case Type', caseData.caseType || 'Other'],
        ['Current Status', caseData.status],
        ['Priority', caseData.priority],
        ['Monthly Rent', `$${caseData.monthlyRent || 0}`],
        ['Outstanding Rent', `$${caseData.outstandingRent || 0}`],
        ['Filing Fee', `$${caseData.filingFee || 0}`],
        ['Legal Fees', `$${caseData.legalFees || 0}`],
        ['Amount Claimed', `$${caseData.amountClaimed || 0}`],
        ['Recovered Amount', `$${caseData.recoveredAmount || 0}`],
        ['Outstanding Balance', `$${(caseData.amountClaimed || 0) - (caseData.recoveredAmount || 0)}`],
        ['Payment Status', caseData.paymentStatus || 'Unpaid']
      ];
      
      const csvContent = rows.map(r => r.join(',')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `${reportTitle}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      popupAlert(`Exporting case report as ${format}. (Simulated download complete)`);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-6 p-6">
        
        {/* Header Action Row */}
        <div className="flex justify-between items-center bg-white p-4 rounded-[22px] border border-slate-200 shadow-sm flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={handleBack} className="text-xs font-bold">
              <ArrowLeft size={16} className="mr-1.5" />
              Back to Case List
            </Button>

            </div>

          <div className="flex items-center gap-2">
            <select
              onChange={(e) => handleExportReport(e.target.value)}
              className="text-[10px] font-bold border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 outline-none"
              defaultValue=""
            >
              <option value="" disabled>Export Report...</option>
              <option value="PDF">Export PDF</option>
              <option value="CSV">Export CSV</option>
              <option value="Excel">Export Excel</option>
            </select>

            <span className="text-xs font-black text-slate-400 uppercase tracking-widest font-mono hidden sm:inline">
              TAL Legal File
            </span>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center min-h-[300px]">
            <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
          </div>
        ) : !caseData ? (
          <div className="flex flex-col items-center justify-center min-h-[300px] text-center p-8 bg-white border border-slate-200 rounded-[22px]">
            <p className="text-sm font-bold text-slate-700">Case not found</p>
            <p className="text-xs text-slate-400 mt-1">The requested TAL legal dispute dossier could not be loaded.</p>
            <Button variant="secondary" onClick={handleBack} className="mt-4 text-xs font-bold">
              Back to Cases
            </Button>
          </div>
        ) : (
          <div className="space-y-6">

            {/* TAL Case Overview Steps to Follow with Checkboxes */}
            <CaseOverviewSteps 
              selectedCaseId={id} 
              availableCases={[caseData]} 
              title="TAL Case Steps to Follow"
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Left Column: Summary + Stepper + Finances */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* Case Summary Panel */}
                <div className="space-y-2">
                  <CaseSummaryCard caseData={caseData} />

                  {/* Status Transition Control */}
                  {canModify && (
                    <div className="flex justify-end relative">
                      <Button
                        variant="secondary"
                        onClick={() => setShowStatusTransition(!showStatusTransition)}
                        className="text-[10px] font-black uppercase tracking-wider py-1.5 h-8"
                      >
                        Transition Status
                      </Button>

                      {showStatusTransition && (
                        <div className="absolute right-0 top-10 w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-20 p-1 flex flex-col text-left">
                          <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-2.5 py-1.5 border-b border-slate-100">Move Workflow to:</h4>
                          {Object.keys(TAL_CASE_STATUSES).map((k) => {
                            const val = TAL_CASE_STATUSES[k].label;
                            if (val === caseData.status) return null;
                            return (
                              <button
                                key={k}
                                onClick={() => handleStatusChange(val)}
                                className="px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-lg"
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Case Hearings Schedule */}
                <CaseHearingList hearings={caseData.hearings} onAddHearing={canUpdateHearings ? handleAddHearing : () => popupAlert('Unauthorized')} />
                
                </div>

              {/* Right Column: Docs + Notes */}
              <div className="space-y-6">
                <CaseDocuments
                  documents={caseData.documents}
                  onUpload={!isReadOnly ? handleUploadDocument : () => popupAlert('Unauthorized')}
                  onDelete={canModify ? handleDeleteDocument : () => popupAlert('Unauthorized')}
                />
                <CaseNotes notes={caseData.notes} onAddNote={!isReadOnly ? handleAddNote : () => popupAlert('Unauthorized')} />
                
              </div>

            </div>
          </div>
        )}
      </div>
    </>
  );
};
