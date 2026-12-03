import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';



import { Button } from '../components/Button';

import { Search, Plus, Filter, Gavel, Calendar, ClipboardList, TrendingUp, X, Download, FileText, Trash2, Edit2, Scale } from 'lucide-react';

import { TAL_CASE_STATUSES, TAL_CASE_PRIORITIES } from '../constants/talCases';

import { TALKPICards } from '../components/tal/TALKPICards';

import { CaseTable } from '../components/tal/CaseTable';

import { CaseStatusChart } from '../components/tal/CaseStatusChart';

import { UpcomingHearingsWidget } from '../components/tal/UpcomingHearingsWidget';

import { UrgentCasesWidget } from '../components/tal/UrgentCasesWidget';

import { HearingCalendarWidget } from '../components/tal/HearingCalendarWidget';

import { DashboardTasksWidget } from '../components/tal/DashboardTasksWidget';

import { CaseOverviewSteps } from '../components/tal/CaseOverviewSteps';

import api from '../api/client';
import { popupAlert, popupConfirm } from '../utils/popup';



export const TALCases = ({ defaultTab = 'overview' }) => {

const navigate = useNavigate();
const [activeTab, setActiveTab] = useState(defaultTab);

  const [loading, setLoading] = useState(true);



  // Data States

  const [cases, setCases] = useState([]);

  const [metrics, setMetrics] = useState({});

  const [statusBreakdown, setStatusBreakdown] = useState([]);

  const [upcomingHearings, setUpcomingHearings] = useState([]);

  const [overdueTasks, setOverdueTasks] = useState([]);

  const [urgentCases, setUrgentCases] = useState([]);



  // Form selections dropdown data

  const [leases, setLeases] = useState([]);

  const [lawyers, setLawyers] = useState([]);

  const [properties, setProperties] = useState([]);



  // Filter States

  const [search, setSearch] = useState('');

  const [selectedStatus, setSelectedStatus] = useState('');

  const [selectedPriority, setSelectedPriority] = useState('');

  const [selectedLawyer, setSelectedLawyer] = useState('');

  const [selectedCaseType, setSelectedCaseType] = useState('');

  const [selectedProperty, setSelectedProperty] = useState('');

  const [selectedHearingDate, setSelectedHearingDate] = useState('');



  // Modal State

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showLawyersModal, setShowLawyersModal] = useState(false);
  const [editingLawyer, setEditingLawyer] = useState(null);
  const [lawyerForm, setLawyerForm] = useState({ name: '', firm: '', phone: '', email: '' });
  const [savingLawyer, setSavingLawyer] = useState(false);



  // Form Fields

  const [formLeaseId, setFormLeaseId] = useState('');

  const [formLawyerId, setFormLawyerId] = useState('');

  const [formCaseType, setFormCaseType] = useState('Non-Payment of Rent');

  const [formReason, setFormReason] = useState('');

  const [formSubject, setFormSubject] = useState('');

  const [formPriority, setFormPriority] = useState('MEDIUM');

  const [formDescription, setFormDescription] = useState('');

  const [formAmountOwed, setFormAmountOwed] = useState('');

  const [formExpectedFilingDate, setFormExpectedFilingDate] = useState('');

  const [formInternalNotes, setFormInternalNotes] = useState('');
  const [formEvidenceFiles, setFormEvidenceFiles] = useState([]);
  const [submittingCase, setSubmittingCase] = useState(false);



  const loadData = async () => {
    try {
      setLoading(true);
      const compId = localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '';
      const buildId = localStorage.getItem('global_selected_building_id') || '';

      const queryParams = {};
      if (compId && compId !== 'all') {
        queryParams.companyId = compId;
      }

      const casesRes = await api.get('/admin/tal-cases', { params: queryParams }).catch(() => ({ data: [] }));
      const apiCases = casesRes.data?.data || casesRes.data || [];

      let formattedCases = apiCases.map(c => ({
        ...c,
        id: c.id,
        companyId: c.property?.companyId || c.companyId,
        propertyId: c.property?.id || c.propertyId,
        caseNumber: c.caseNumber || c.docketNumber,
        tenantName: c.tenantName || (c.tenant ? `${c.tenant.firstName || ''} ${c.tenant.lastName || ''}`.trim() : 'Tenant'),
        propertyName: c.propertyName || c.property?.name || '',
        unitNumber: c.unitNumber || c.unit?.unitNumber || '',
        assignedLawyerName: c.lawyerName || (c.lawyer ? (c.lawyer.firm ? `${c.lawyer.name} (${c.lawyer.firm})` : c.lawyer.name) : '-'),
        nextHearingDate: c.events?.[0]?.eventDate || c.nextHearingDate || null,
      }));

      // Apply company filter strictly if active
      if (compId && compId !== 'all') {
        formattedCases = formattedCases.filter(c => String(c.companyId) === String(compId));
      }
      // Apply building filter if selected
      if (buildId && buildId !== 'all') {
        formattedCases = formattedCases.filter(c => String(c.propertyId) === String(buildId));
      }

      setCases(formattedCases);

      const openCases = formattedCases.filter(c => !['Closed', 'Archived', 'RESOLVED'].includes(c.status)).length;
      const draftCases = formattedCases.filter(c => c.status === 'Draft' || c.status === 'DRAFTED').length;
      const filedCases = formattedCases.filter(c => ['Filed', 'FILED', 'Ready to File', 'Preparing Documents'].includes(c.status)).length;
      const hearingsScheduled = formattedCases.filter(c => c.status === 'Hearing Scheduled' || c.status === 'HEARING_SCHEDULED' || c.nextHearingDate).length;
      const awaitingDecision = formattedCases.filter(c => ['Hearing Completed', 'Decision Received'].includes(c.status)).length;
      const ordersIssued = formattedCases.filter(c => ['Order Issued', 'Payment Ordered', 'Eviction Approved'].includes(c.status)).length;
      const closedCases = formattedCases.filter(c => ['Closed', 'Archived', 'RESOLVED'].includes(c.status)).length;
      const urgentList = formattedCases.filter(c => (c.priority || '').toUpperCase() === 'URGENT');

      setMetrics({
        openCases,
        draftCases,
        filedCases,
        hearingsScheduled,
        awaitingDecision,
        ordersIssued,
        closedCases,
        urgentCases: urgentList.length,
        totalCases: formattedCases.length,
        activeLitigation: openCases
      });

      const statusMap = {};
      formattedCases.forEach(c => {
        statusMap[c.status] = (statusMap[c.status] || 0) + 1;
      });

      setStatusBreakdown(Object.entries(statusMap).map(([status, count]) => ({ status, count })));
      setUpcomingHearings(formattedCases.filter(c => c.nextHearingDate));
      setUrgentCases(urgentList);

      let allTasks = formattedCases.flatMap(c => (c.tasks || []).map(t => ({
        ...t,
        caseId: c.id,
        caseNumber: c.caseNumber,
        tenantName: c.tenantName
      })));
      setOverdueTasks(allTasks);

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadDropdownData = async () => {

    try {

      const [leaseRes, propRes, lawyerRes] = await Promise.all([
        api.get('/api/admin/leases'),
        api.get('/api/admin/properties'),
        api.get('/admin/tal-cases/lawyers').catch(() => ({ data: [] }))
      ]);
      setLeases(leaseRes.data?.data || leaseRes.data || []);
      setProperties(propRes.data?.data || propRes.data || []);
      setLawyers(lawyerRes.data?.data || lawyerRes.data || []);

    } catch (e) {

      console.error(e);

    }

  };



  useEffect(() => {

    loadData();

    loadDropdownData();

  }, []);



  useEffect(() => {
    const handleCompanyChange = () => {
      loadData();
      loadDropdownData();
    };
    window.addEventListener('companyChanged', handleCompanyChange);
    window.addEventListener('buildingChanged', handleCompanyChange);
    window.addEventListener('storage', handleCompanyChange);
    return () => {
      window.removeEventListener('companyChanged', handleCompanyChange);
      window.removeEventListener('buildingChanged', handleCompanyChange);
      window.removeEventListener('storage', handleCompanyChange);
    };
  }, []);



  useEffect(() => {

    setActiveTab(defaultTab);

  }, [defaultTab]);



  // Filter & Search logic

  const filteredCases = cases.filter(c => {

    const matchesSearch =

      (c.caseNumber || '').toLowerCase().includes(search.toLowerCase()) ||

      (c.tenantName || '').toLowerCase().includes(search.toLowerCase()) ||

      (c.propertyName || '').toLowerCase().includes(search.toLowerCase()) ||

      (c.unitNumber || '').toLowerCase().includes(search.toLowerCase()) ||

      (c.assignedLawyerName || '').toLowerCase().includes(search.toLowerCase()) ||

      (c.subject || '').toLowerCase().includes(search.toLowerCase());



    const matchesStatus = !selectedStatus || 

      (selectedStatus === 'Open' ? !['Closed', 'Archived'].includes(c.status) : c.status === selectedStatus);

    const matchesPriority = !selectedPriority || c.priority.toUpperCase() === selectedPriority.toUpperCase();

    const matchesLawyer = !selectedLawyer || c.assignedLawyerId === selectedLawyer;

    const matchesCaseType = !selectedCaseType || c.caseType === selectedCaseType;

    const matchesProperty = !selectedProperty || String(c.propertyId) === selectedProperty;

    const matchesHearingDate = !selectedHearingDate || 

      (c.nextHearingDate && c.nextHearingDate.startsWith(selectedHearingDate));



    return matchesSearch && matchesStatus && matchesPriority && matchesLawyer && matchesCaseType && matchesProperty && matchesHearingDate;

  });



  const handleKPIFilterClick = (type, value) => {

    if (type === 'status') {

      setSelectedStatus(value);

      setSelectedPriority('');

    } else if (type === 'priority') {

      setSelectedPriority(value);

      setSelectedStatus('');

    }

    setActiveTab('cases');

  };



  const handleStatusChange = async (caseId, newStatus) => {
    try {
      await api.put(`/admin/tal-cases/${caseId}`, { status: newStatus });

      loadData();

    } catch (e) {

      popupAlert(e.message);

    }

  };




  const handleDeleteCase = async (caseItem) => {
    const label = caseItem?.caseNumber || caseItem?.docketNumber || 'this TAL case';
    if (!(await popupConfirm(`Are you sure you want to permanently delete ${label}?`))) return;
    try {
      await api.delete(`/admin/tal-cases/${caseItem.id}`);
      popupAlert(`Case ${label} deleted.`);
      loadData();
    } catch (e) {
      popupAlert(e?.response?.data?.message || e?.message || 'Failed to delete TAL case.');
    }
  };

  const handleSaveLawyer = async (e) => {
    e.preventDefault();
    if (!lawyerForm.name.trim()) {
      popupAlert('Lawyer name is required.');
      return;
    }
    try {
      setSavingLawyer(true);
      if (editingLawyer) {
        await api.put(`/admin/tal-cases/lawyers/${editingLawyer.id}`, lawyerForm);
      } else {
        await api.post('/admin/tal-cases/lawyers', lawyerForm);
      }
      setEditingLawyer(null);
      setLawyerForm({ name: '', firm: '', phone: '', email: '' });
      await loadDropdownData();
      popupAlert(editingLawyer ? 'Lawyer updated.' : 'Lawyer added.');
    } catch (e) {
      popupAlert(e?.response?.data?.message || e?.message || 'Failed to save lawyer.');
    } finally {
      setSavingLawyer(false);
    }
  };

  const handleDeleteLawyer = async (lawyer) => {
    if (!(await popupConfirm(`Delete lawyer "${lawyer.name}"?`))) return;
    try {
      await api.delete(`/admin/tal-cases/lawyers/${lawyer.id}`);
      await loadDropdownData();
      popupAlert('Lawyer deleted.');
    } catch (e) {
      popupAlert(e?.response?.data?.message || e?.message || 'Failed to delete lawyer.');
    }
  };
  const handleCreateCaseSubmit = async (e, isDraft = false) => {
    if (e) e.preventDefault();
    if (!formSubject || !formLeaseId) {
      popupAlert('Please fill out Subject and select an Active Lease.');
      return;
    }

    const matchedLease = leases.find(l => String(l.id) === String(formLeaseId));
    if (!matchedLease) {
      popupAlert('Selected lease not found.');
      return;
    }
    const matchedLawyer = lawyers.find(l => String(l.id) === String(formLawyerId));

    const generatedCaseNum = `TAL-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const resolvedPropertyId = matchedLease.propertyId || matchedLease.unit?.propertyId || matchedLease.unit?.property?.id || null;
    const resolvedUnitId = matchedLease.unitId || matchedLease.unit?.id || null;
    const resolvedTenantId = matchedLease.tenantId || matchedLease.tenant?.id || null;
    const resolvedLawyerName = matchedLawyer ? (matchedLawyer.firm ? `${matchedLawyer.name} (${matchedLawyer.firm})` : matchedLawyer.name) : null;

    let evidenceFiles = [];
    if (formEvidenceFiles.length > 0) {
      try {
        setSubmittingCase(true);
        evidenceFiles = await Promise.all(
          formEvidenceFiles.map(
            (file) =>
              new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve({ name: file.name, fileBase64: reader.result });
                reader.onerror = reject;
                reader.readAsDataURL(file);
              })
          )
        );
      } catch (err) {
        setSubmittingCase(false);
        popupAlert('Failed to read selected file(s).');
        return;
      }
    }

    const newCasePayload = {
      caseNumber: generatedCaseNum,
      docketNumber: generatedCaseNum,
      companyId: matchedLease.companyId || matchedLease.unit?.property?.companyId || null,
      propertyId: resolvedPropertyId,
      propertyName: matchedLease.propertyName || matchedLease.unit?.property?.name || '',
      unitId: resolvedUnitId,
      unitNumber: matchedLease.unitNumber || matchedLease.unit?.unitNumber || '',
      tenantId: resolvedTenantId,
      tenantName: matchedLease.tenantName || (matchedLease.tenant ? `${matchedLease.tenant.firstName || ''} ${matchedLease.tenant.lastName || ''}`.trim() : ''),
      leaseId: matchedLease.id,
      caseType: formCaseType,
      reason: formReason,
      subject: formSubject,
      caseSummary: formDescription,
      status: isDraft ? 'DRAFT' : 'FILED',
      priority: formPriority,
      amountOwed: parseFloat(formAmountOwed || '0'),
      expectedFilingDate: formExpectedFilingDate || null,
      internalNotes: formInternalNotes,
      monthlyRent: Number(matchedLease.monthlyRent || matchedLease.rentAmount || 0),
      outstandingRent: parseFloat(formAmountOwed || '0'),
      amountClaimed: parseFloat(formAmountOwed || '0'),
      filingDate: formExpectedFilingDate ? new Date(formExpectedFilingDate).toISOString() : new Date().toISOString(),
      lawyerId: formLawyerId || null,
      lawyerName: resolvedLawyerName,
      assignedLawyerId: formLawyerId || null,
      assignedLawyerName: resolvedLawyerName,
      evidenceFiles,
    };

    try {
      setSubmittingCase(true);
      await api.post('/admin/tal-cases', newCasePayload);
    } catch (apiErr) {
      console.error('Failed to file TAL case:', apiErr);
      popupAlert(apiErr?.response?.data?.message || apiErr?.message || 'Failed to save TAL Case to database.');
      return;
    } finally {
      setSubmittingCase(false);
    }

    setShowCreateModal(false);
    setFormSubject('');
    setFormLeaseId('');
    setFormLawyerId('');
    setFormCaseType('Non-Payment of Rent');
    setFormReason('');
    setFormDescription('');
    setFormPriority('MEDIUM');
    setFormAmountOwed('');
    setFormExpectedFilingDate('');
    setFormInternalNotes('');
    setFormEvidenceFiles([]);

    loadData();
    popupAlert(isDraft ? 'Case draft saved successfully.' : 'TAL Case filed successfully.');
  };



  const handleCompleteTask = async (taskId) => {
    try {
      await api.put(`/admin/tal-cases/tasks/${taskId}`, { status: 'COMPLETED' });
      loadData();
    } catch (e) {
      popupAlert(e?.response?.data?.message || 'Failed to update task.');
    }
  };



  const handleViewDetail = (id) => {
    navigate(`/tal-cases/${id}`);
  };



  const handleExportCSV = () => {

    const headers = ['Case #', 'Tenant', 'Property', 'Unit', 'Case Type', 'Status', 'Priority', 'Amount Claimed', 'Lawyer'];

    const rows = filteredCases.map(c => [

      c.caseNumber,

      c.tenantName,

      c.propertyName,

      c.unitNumber,

      c.caseType || 'Other',

      c.status,

      c.priority,

      `$${c.amountClaimed || 0}`,

      c.assignedLawyerName

    ]);



    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.setAttribute('href', url);

    link.setAttribute('download', `TAL_Cases_Export_${new Date().toISOString().split('T')[0]}.csv`);

    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

  };



  return (

    <>

      <div className="flex flex-col gap-4">

        

        {/* Subtitle / Header Section */}

        <div className="bg-white px-5 py-3 rounded-[22px] border border-slate-200 shadow-sm">

          <h2 className="text-base font-black text-slate-800 tracking-tight">TAL Legal Disputes Dashboard</h2>

          <p className="text-xs text-slate-500 font-medium mt-0.5 leading-relaxed">

            Manage all Tribunal administratif du logement (TAL) legal cases, hearings, legal documents, and tenant disputes.

          </p>

        </div>



        {/* Tab Selection Bar */}

        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center bg-white p-3 sm:p-4 rounded-[22px] border border-slate-200 shadow-sm gap-3">

          <div className="grid grid-cols-2 sm:flex gap-2">

            {[

              { id: 'overview', label: 'Case Overview', icon: TrendingUp },

              { id: 'cases', label: 'All Cases', icon: Gavel },

              { id: 'calendar', label: 'Hearings', icon: Calendar }

            ].map(tab => (

              <Button

                key={tab.id}

                variant={activeTab === tab.id ? 'primary' : 'secondary'}

                onClick={() => setActiveTab(tab.id)}

                className="text-xs font-bold justify-center"

              >

                <tab.icon size={14} className="mr-1 shrink-0" />

                <span className="truncate">{tab.label}</span>

              </Button>

            ))}

          </div>



          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="secondary"
              onClick={() => setShowLawyersModal(true)}
              className="text-xs font-bold justify-center flex-1 sm:flex-initial"
            >
              <Scale size={15} className="mr-1.5 shrink-0" />
              Manage Lawyers
            </Button>
            <Button
              variant="primary"
              onClick={() => setShowCreateModal(true)}

            className="text-xs font-bold justify-center w-full sm:w-auto"

          >

            <Plus size={16} className="mr-1.5 shrink-0" />

            File TAL Case
            </Button>
          </div>

        </div>



        {loading ? (

          <div className="flex items-center justify-center min-h-[300px]">

            <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>

          </div>

        ) : (

          <>

            {/* Overview Tab */}

            {activeTab === 'overview' && (

              <div className="flex flex-col gap-4">

                <TALKPICards metrics={metrics} onFilterClick={handleKPIFilterClick} />

                

                {/* TAL Case Overview Steps to Follow */}

                <CaseOverviewSteps 

                  availableCases={cases}

                  selectedCaseId={cases[0]?.id}

                />

              </div>

            )}



            {/* TAL Cases List Grid Tab */}

            {activeTab === 'cases' && (

              <div className="flex flex-col gap-4">

                {/* Search & Filter Toolbar */}

                <div className="bg-white p-4 rounded-[22px] border border-slate-200 shadow-sm flex flex-col gap-3">

                  {/* Search */}

                  <div className="relative">

                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />

                    <input

                      type="text"

                      placeholder="Search Case #, Tenant, Property, Unit or Lawyer..."

                      value={search}

                      onChange={(e) => setSearch(e.target.value)}

                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"

                    />

                  </div>



                  {/* Dropdowns + Reset */}

                  <div className="grid grid-cols-2 md:flex md:flex-row gap-3">

                    <select

                      value={selectedStatus}

                      onChange={(e) => setSelectedStatus(e.target.value)}

                      className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none"

                    >

                      <option value="">All Statuses</option>

                      <option value="Open">Open Cases</option>

                      {Object.keys(TAL_CASE_STATUSES).map(k => (

                        <option key={k} value={TAL_CASE_STATUSES[k].label}>{TAL_CASE_STATUSES[k].label}</option>

                      ))}

                    </select>



                    <select

                      value={selectedPriority}

                      onChange={(e) => setSelectedPriority(e.target.value)}

                      className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none"

                    >

                      <option value="">All Priorities</option>

                      <option value="LOW">Low</option>

                      <option value="MEDIUM">Medium</option>

                      <option value="HIGH">High</option>

                      <option value="URGENT">Urgent</option>

                    </select>



                    <select

                      value={selectedCaseType}

                      onChange={(e) => setSelectedCaseType(e.target.value)}

                      className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none"

                    >

                      <option value="">All Case Types</option>

                      <option value="Non-Payment of Rent">Non-Payment of Rent</option>

                      <option value="Eviction">Eviction</option>

                      <option value="Lease Termination">Lease Termination</option>

                      <option value="Property Damage">Property Damage</option>

                      <option value="Lease Violation">Lease Violation</option>

                      <option value="Rent Increase Dispute">Rent Increase Dispute</option>

                      <option value="Other">Other</option>

                    </select>



                    <select

                      value={selectedProperty}

                      onChange={(e) => setSelectedProperty(e.target.value)}

                      className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none"

                    >

                      <option value="">All Properties</option>

                      {properties.map(p => (

                        <option key={p.id} value={String(p.id)}>{p.name}</option>

                      ))}

                    </select>



                    <select

                      value={selectedLawyer}

                      onChange={(e) => setSelectedLawyer(e.target.value)}

                      className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none"

                    >

                      <option value="">All Lawyers</option>

                      {lawyers.map(l => (

                        <option key={l.id} value={l.id}>{l.name}</option>

                      ))}

                    </select>



                    <div className="flex gap-2 col-span-2 md:col-span-1">

                      <Button

                        variant="secondary"

                        onClick={handleExportCSV}

                        className="flex-1 md:w-28 text-xs font-bold rounded-2xl h-11 justify-center"

                        title="Export filtered rows to CSV"

                      >

                        <Download size={14} className="mr-1" /> Export

                      </Button>



                      <Button

                        variant="secondary"

                        onClick={() => {

                          setSearch('');

                          setSelectedStatus('');

                          setSelectedPriority('');

                          setSelectedLawyer('');

                          setSelectedCaseType('');

                          setSelectedProperty('');

                          setSelectedHearingDate('');

                        }}

                        className="flex-1 md:w-32 text-xs font-bold rounded-2xl h-11 justify-center"

                      >

                        Reset Filters

                      </Button>

                    </div>

                  </div>

                </div>



                <CaseTable

                  cases={filteredCases}

                  onView={handleViewDetail}

                  onStatusChange={handleStatusChange}
                  onDelete={handleDeleteCase}
                />

              </div>

            )}



            {/* Hearing Monthly Calendar Tab */}

            {activeTab === 'calendar' && (

              <HearingCalendarWidget hearings={upcomingHearings} />

            )}

          </>

        )}

      </div>



      {/* File Case Modal Dialog */}

      {showCreateModal && (

        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 backdrop-blur-sm">

          <div className="bg-white rounded-[26px] p-5 sm:p-6 max-w-2xl w-full border border-slate-100 shadow-2xl relative max-h-[90vh] overflow-y-auto">

            <button

              onClick={() => setShowCreateModal(false)}

              className="absolute right-6 top-6 p-1.5 hover:bg-slate-100 rounded-full text-slate-400"

            >

              <X size={18} />

            </button>

            <h3 className="text-base font-black text-slate-800 tracking-tight mb-4 flex items-center gap-2">

              <Gavel size={18} className="text-indigo-600" />

              File TAL Case Application

            </h3>

            

            <form onSubmit={(e) => handleCreateCaseSubmit(e, false)} className="space-y-4">

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                <div>

                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Lease & Tenant</label>

                  <select

                    required

                    value={formLeaseId}

                    onChange={(e) => setFormLeaseId(e.target.value)}

                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none"

                  >

                    <option value="">-- Select Active Lease --</option>

                    {leases.map(l => (

                      <option key={l.id} value={l.id}>{l.tenantName || (l.tenant ? `${l.tenant.firstName || ''} ${l.tenant.lastName || ''}`.trim() : 'Tenant')} - {l.propertyName || l.unit?.property?.name || ''} ({l.unitNumber || l.unit?.unitNumber || ''})</option>

                    ))}

                  </select>

                </div>



                <div>

                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Assigned Lawyer (Optional)</label>
                  <select
                    value={formLawyerId}

                    onChange={(e) => setFormLawyerId(e.target.value)}

                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none"

                  >

                    <option value="">-- Optional (No Lawyer) --</option>

                    {lawyers.map(l => (

                      <option key={l.id} value={l.id}>{l.name} ({l.firm})</option>

                    ))}

                  </select>

                </div>

              </div>



              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                <div>

                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Case Type</label>

                  <select

                    required

                    value={formCaseType}

                    onChange={(e) => setFormCaseType(e.target.value)}

                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none"

                  >

                    <option value="Non-Payment of Rent">Non-Payment of Rent</option>

                    <option value="Eviction">Eviction</option>

                    <option value="Lease Termination">Lease Termination</option>

                    <option value="Property Damage">Property Damage</option>

                    <option value="Lease Violation">Lease Violation</option>

                    <option value="Rent Increase Dispute">Rent Increase Dispute</option>

                    <option value="Other">Other</option>

                  </select>

                </div>



                <div>

                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Reason for Filing</label>

                  <input

                    type="text"

                    required

                    placeholder="e.g. Unpaid June Rent"

                    value={formReason}

                    onChange={(e) => setFormReason(e.target.value)}

                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none text-slate-800"

                  />

                </div>



                <div>

                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Priority</label>

                  <select

                    value={formPriority}

                    onChange={(e) => setFormPriority(e.target.value)}

                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none"

                  >

                    <option value="LOW">Low</option>

                    <option value="MEDIUM">Medium</option>

                    <option value="HIGH">High</option>

                    <option value="URGENT">Urgent</option>

                  </select>

                </div>

              </div>



              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                <div className="sm:col-span-2">

                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Case Subject</label>

                  <input

                    type="text"

                    required

                    placeholder="e.g. June Rent Recovery and Late Fees"

                    value={formSubject}

                    onChange={(e) => setFormSubject(e.target.value)}

                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none text-slate-800"

                  />

                </div>



                <div>

                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Amount Owed ($ CAD)</label>

                  <input

                    type="number"

                    placeholder="0.00"

                    value={formAmountOwed}

                    onChange={(e) => setFormAmountOwed(e.target.value)}

                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none text-slate-800"

                  />

                </div>

              </div>



              <div>

                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Detailed Description</label>

                <textarea

                  rows={3}

                  required

                  placeholder="Explain the background context, notices sent, tenant response..."

                  value={formDescription}

                  onChange={(e) => setFormDescription(e.target.value)}

                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none text-slate-800 resize-none"

                />

              </div>



              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                <div>

                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Expected Filing Date</label>

                  <input

                    type="date"

                    value={formExpectedFilingDate}

                    onChange={(e) => setFormExpectedFilingDate(e.target.value)}

                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none text-slate-700"

                  />

                </div>



                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Supporting Documents / Evidence Upload (Optional)</label>
                  <label className="flex items-center justify-between gap-2 border-2 border-dashed border-slate-200 rounded-xl p-2.5 bg-slate-50 hover:bg-slate-100 transition-all cursor-pointer">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5 truncate">
                      <Download size={14} className="text-slate-400 shrink-0" />
                      {formEvidenceFiles.length > 0
                        ? `${formEvidenceFiles.length} file(s): ${formEvidenceFiles.map(f => f.name).join(', ')}`
                        : 'Click to choose PDF or Image(s)'}
                    </span>
                    {formEvidenceFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={(ev) => { ev.preventDefault(); setFormEvidenceFiles([]); }}
                        className="text-[10px] font-bold text-rose-600 hover:underline shrink-0"
                      >
                        Clear
                      </button>
                    )}
                    <input
                      type="file"
                      multiple
                      accept=".pdf,image/*"
                      onChange={(e) => setFormEvidenceFiles(Array.from(e.target.files || []))}
                      className="hidden"
                    />
                  </label>
                </div>

              </div>



              <div>

                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Internal Notes</label>

                <textarea

                  rows={2}

                  placeholder="Private staff directives or legal strategy details..."

                  value={formInternalNotes}

                  onChange={(e) => setFormInternalNotes(e.target.value)}

                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none text-slate-800 resize-none"

                />

              </div>



              <div className="pt-2 flex flex-wrap gap-3">

                <Button onClick={() => setShowCreateModal(false)} variant="secondary" className="flex-1 text-xs font-bold">Cancel</Button>

                

                <Button type="submit" variant="primary" disabled={submittingCase} className="flex-1 text-xs font-bold">{submittingCase ? 'Uploading & Filing...' : 'File TAL Case'}</Button>

              </div>

            </form>

          </div>

        </div>

      )}
      {/* Manage Lawyers Modal */}
      {showLawyersModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-5 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Scale size={18} />
                <h3 className="text-base font-bold">Manage Lawyers</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowLawyersModal(false);
                  setEditingLawyer(null);
                  setLawyerForm({ name: "", firm: "", phone: "", email: "" });
                }}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
              <form onSubmit={handleSaveLawyer} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Lawyer Name *</label>
                  <input
                    type="text"
                    required
                    value={lawyerForm.name}
                    onChange={(e) => setLawyerForm({ ...lawyerForm, name: e.target.value })}
                    placeholder="e.g. Me. Jean Tremblay"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Law Firm</label>
                  <input
                    type="text"
                    value={lawyerForm.firm}
                    onChange={(e) => setLawyerForm({ ...lawyerForm, firm: e.target.value })}
                    placeholder="e.g. Tremblay Legal Group"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Phone</label>
                  <input
                    type="text"
                    value={lawyerForm.phone}
                    onChange={(e) => setLawyerForm({ ...lawyerForm, phone: e.target.value })}
                    placeholder="514-555-0101"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Email</label>
                  <input
                    type="email"
                    value={lawyerForm.email}
                    onChange={(e) => setLawyerForm({ ...lawyerForm, email: e.target.value })}
                    placeholder="lawyer@firm.ca"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
                  {editingLawyer && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setEditingLawyer(null);
                        setLawyerForm({ name: "", firm: "", phone: "", email: "" });
                      }}
                      className="text-xs font-bold"
                    >
                      Cancel Edit
                    </Button>
                  )}
                  <Button type="submit" variant="primary" disabled={savingLawyer} className="text-xs font-bold">
                    {savingLawyer ? "Saving..." : editingLawyer ? "Update Lawyer" : "Add Lawyer"}
                  </Button>
                </div>
              </form>

              <div className="space-y-2">
                <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">Saved Lawyers ({lawyers.length})</h4>
                {lawyers.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-4 text-center">No lawyers added yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {lawyers.map((l) => (
                      <div key={l.id} className="p-3 bg-white flex items-center justify-between gap-3 hover:bg-slate-50">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">{l.name} {l.firm ? `(${l.firm})` : ""}</p>
                          <p className="text-[11px] text-slate-500 truncate">{[l.phone, l.email].filter(Boolean).join(" • ") || "No contact info"}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLawyer(l);
                              setLawyerForm({ name: l.name || "", firm: l.firm || "", phone: l.phone || "", email: l.email || "" });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLawyer(l)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </>
  );
};

