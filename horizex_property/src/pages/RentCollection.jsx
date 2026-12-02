import React, { useState, useEffect } from 'react';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Search, Plus, Filter, ClipboardList, TrendingUp, CreditCard, ChevronRight, FileText, X, Building2 } from 'lucide-react';
import { COLLECTION_STATUSES } from '../constants/rentCollection';
import { CollectionKPICards } from '../components/collection/CollectionKPICards';
import { OutstandingBalanceWidget } from '../components/collection/OutstandingBalanceWidget';
import { HighestOutstandingWidget } from '../components/collection/HighestOutstandingWidget';
import { CollectionStatusChart } from '../components/collection/CollectionStatusChart';
import { TenantLedgerCard } from '../components/collection/TenantLedgerCard';
import { InvoiceTable } from '../components/collection/InvoiceTable';
import { RecentPaymentsWidget } from '../components/collection/RecentPaymentsWidget';
import { CompanyRentCollection } from '../components/collection/CompanyRentCollection';
import api from '../api/client';
import { popupAlert, popupConfirm } from '../utils/popup';

const BILLING_MONTHS = [
  'November 2026',
  'December 2026',
  'January 2027',
  'February 2027',
  'March 2027',
  'April 2027',
  'May 2027',
  'June 2027',
  'July 2027',
  'August 2027',
  'September 2027',
  'October 2027'
];

export const RentCollection = ({ defaultTab = 'collection' }) => {
  const [activeTab, setActiveTab] = useState(defaultTab || 'collection'); // 'collection', 'dashboard', 'invoices', 'ledger', 'aging'

  useEffect(() => {
    if (defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [defaultTab]);
  const [loading, setLoading] = useState(true);

  // Data States
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [aging, setAging] = useState({});
  const [buildings, setBuildings] = useState([]);
  const [leases, setLeases] = useState([]);
  const [tenants, setTenants] = useState([]);

  // Search & Filter States
  const [search, setSearch] = useState('');
  const [selectedBuilding, setSelectedBuilding] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('');
  const [selectedTenantLedger, setSelectedTenantLedger] = useState('');
  const [tenantLedgerData, setTenantLedgerData] = useState(null);

  // Modals States
  const [activeModal, setActiveModal] = useState(null); // 'payment', 'adjustment', 'credit', 'generate'
  const [targetInvoiceId, setTargetInvoiceId] = useState(null);

  // Form Fields
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('E-Transfer');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjType, setAdjType] = useState('Late Fee');
  const [adjReason, setAdjReason] = useState('');
  const [credAmount, setCredAmount] = useState('');
  const [credReason, setCredReason] = useState('');
  
  const [genBuildingId, setGenBuildingId] = useState('');
  const [genTenantId, setGenTenantId] = useState('');
  const [genUnitNumber, setGenUnitNumber] = useState('');
  const [genBillingMonth, setGenBillingMonth] = useState('November 2026');
  const [genInvoiceType, setGenInvoiceType] = useState('RENT');
  const [genBaseRent, setGenBaseRent] = useState('');
  const [genServiceFee, setGenServiceFee] = useState('0');
  const [genLeaseId, setGenLeaseId] = useState('');
  const [genAmount, setGenAmount] = useState('');
  const [genDueDate, setGenDueDate] = useState('');
  const [genCategory, setGenCategory] = useState('Rent');
  const [genDescription, setGenDescription] = useState('');
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [viewingInvoice, setViewingInvoice] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [invRes, payRes] = await Promise.all([
        api.get('/admin/invoices').catch(() => ({ data: [] })),
        api.get('/admin/payments').catch(() => ({ data: [] }))
      ]);

      const invList = Array.isArray(invRes.data?.data) ? invRes.data.data : (Array.isArray(invRes.data) ? invRes.data : []);
      const backendPayments = Array.isArray(payRes.data?.data) ? payRes.data.data : (Array.isArray(payRes.data) ? payRes.data : []);
      // Strictly real backend payments only - purge legacy mock payments
      try {
        localStorage.removeItem('mock_payments');
      } catch (e) {}
      const payList = backendPayments;
      
      setInvoices(invList);
      setPayments(payList);

      // Compute dynamic metrics for Overview Dashboard
      const totalDue = invList.reduce((sum, inv) => sum + (parseFloat(inv.amountDue !== undefined ? inv.amountDue : inv.amount) || 0), 0);
      const totalCollected = invList.reduce((sum, inv) => sum + (parseFloat(inv.amountPaid) || 0), 0);
      const totalOutstanding = invList.reduce((sum, inv) => {
        const bal = inv.outstandingBalance !== undefined ? inv.outstandingBalance : (parseFloat(inv.amountDue || inv.amount || 0) - (parseFloat(inv.amountPaid) || 0));
        return sum + Math.max(0, parseFloat(bal) || 0);
      }, 0);
      const collectionRate = totalDue > 0 ? Math.round((totalCollected / totalDue) * 100) : 0;

      const now = new Date();
      let overdueCount = 0;
      let currentAging = 0;
      let thirtyAging = 0;
      let sixtyAging = 0;
      let ninetyAging = 0;
      let ninetyPlusAging = 0;

      const tenantOutstandingMap = {};
      const buildingOutstandingMap = {};

      invList.forEach(inv => {
        const bal = parseFloat(inv.outstandingBalance !== undefined ? inv.outstandingBalance : (parseFloat(inv.amountDue || inv.amount || 0) - (parseFloat(inv.amountPaid) || 0))) || 0;
        const dDate = inv.dueDate ? new Date(inv.dueDate) : null;
        const isPastDue = dDate && dDate < now;
        const isOverdue = (inv.status || '').toUpperCase() === 'OVERDUE' || (isPastDue && bal > 0);

        if (isOverdue) overdueCount++;

        if (bal > 0) {
          const diffDays = dDate ? Math.floor((now.getTime() - dDate.getTime()) / (1000 * 60 * 60 * 24)) : 0;
          if (diffDays <= 0) {
            currentAging += bal;
          } else if (diffDays <= 30) {
            thirtyAging += bal;
          } else if (diffDays <= 60) {
            sixtyAging += bal;
          } else if (diffDays <= 90) {
            ninetyAging += bal;
          } else {
            ninetyPlusAging += bal;
          }

          const tName = inv.tenantName || inv.tenant || 'Tenant';
          tenantOutstandingMap[tName] = (tenantOutstandingMap[tName] || 0) + bal;

          const bName = inv.propertyName || inv.buildingName || 'Property';
          buildingOutstandingMap[bName] = (buildingOutstandingMap[bName] || 0) + bal;
        }
      });

      const thisMonth = now.getMonth();
      const thisYear = now.getFullYear();
      let thisMonthCollection = 0;
      let lastMonthCollection = 0;
      payList.forEach(p => {
        const pDate = new Date(p.paidAt || p.paymentDate || p.createdAt || now);
        const pAmount = parseFloat(p.amount || p.amountPaid || 0);
        if (pDate.getFullYear() === thisYear && pDate.getMonth() === thisMonth) {
          thisMonthCollection += pAmount;
        } else {
          lastMonthCollection += pAmount;
        }
      });
      if (thisMonthCollection === 0 && totalCollected > 0) {
        thisMonthCollection = totalCollected;
      }

      const highestTenants = Object.entries(tenantOutstandingMap)
        .map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100 }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);

      const highestBuildings = Object.entries(buildingOutstandingMap)
        .map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100 }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);

      setMetrics({
        totalDue: Math.round(totalDue * 100) / 100,
        totalCollected: Math.round(totalCollected * 100) / 100,
        totalOutstanding: Math.round(totalOutstanding * 100) / 100,
        collectionRate,
        overdueCount,
        thisMonthCollection: Math.round(thisMonthCollection * 100) / 100,
        lastMonthCollection: Math.round(lastMonthCollection * 100) / 100,
      });

      setAging({
        current: Math.round(currentAging * 100) / 100,
        thirty: Math.round(thirtyAging * 100) / 100,
        sixty: Math.round(sixtyAging * 100) / 100,
        ninety: Math.round(ninetyAging * 100) / 100,
        ninetyPlus: Math.round(ninetyPlusAging * 100) / 100,
        highestTenants,
        highestBuildings,
      });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadPropertiesAndLeases = async () => {
    try {
      const [propRes, leaseRes, tenantRes] = await Promise.all([
        api.get('/api/admin/properties'),
        api.get('/api/admin/leases'),
        api.get('/api/admin/tenants')
      ]);
      setBuildings(propRes.data?.data || propRes.data || []);
      setLeases(leaseRes.data?.data || leaseRes.data || []);
      setTenants(tenantRes.data?.data || tenantRes.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
    loadPropertiesAndLeases();
  }, []);

  useEffect(() => {
    const handleSync = () => {
      loadData();
      loadPropertiesAndLeases();
    };
    window.addEventListener('companyChanged', handleSync);
    window.addEventListener('buildingChanged', handleSync);
    return () => {
      window.removeEventListener('companyChanged', handleSync);
      window.removeEventListener('buildingChanged', handleSync);
    };
  }, []);

  useEffect(() => {
    if (selectedTenantLedger) {
      setTenantLedgerData([]);
    } else {
      setTenantLedgerData(null);
    }
  }, [selectedTenantLedger, invoices, payments]);

  // Filters logic
  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch =
      (inv.tenantName || inv.tenant || '').toLowerCase().includes(search.toLowerCase()) ||
      (inv.invoiceNo || inv.invoiceNumber || '').toLowerCase().includes(search.toLowerCase()) ||
      (inv.unitNumber || inv.unit || '').toLowerCase().includes(search.toLowerCase()) ||
      (inv.propertyName || inv.buildingName || '').toLowerCase().includes(search.toLowerCase());
    const matchesBuilding = !selectedBuilding || String(inv.propertyId || inv.lease?.unit?.propertyId || inv.lease?.unit?.property?.id) === String(selectedBuilding);
    const matchesStatus = !selectedStatus || (() => {
      const s = (selectedStatus || '').toLowerCase().replace(/[\s_-]/g, '');
      const invS = (inv.status || '').toLowerCase().replace(/[\s_-]/g, '');
      if (s === invS) return true;
      if (s === 'unpaid' && (invS === 'unpaid' || invS === 'pending')) return true;
      if (s === 'partiallypaid' && (invS === 'partiallypaid' || invS === 'partialpayment' || invS === 'partial')) return true;
      return false;
    })();
    const matchesMethod = !selectedPaymentMethod || inv.paymentsList?.some(p => p.paymentMethod === selectedPaymentMethod);
    return matchesSearch && matchesBuilding && matchesStatus && matchesMethod;
  });

  // Modal handlers
  const openModal = (type, invoiceId = null) => {
    setTargetInvoiceId(invoiceId);
    setActiveModal(type);

    // Populate defaults
    if (invoiceId) {
      const inv = invoices.find(i => i.id === invoiceId);
      if (inv) {
        setPayAmount(inv.outstandingBalance || '');
        setAdjAmount('');
        setCredAmount('');
      }
    }
  };

  const resetGenForm = () => {
    setGenBuildingId('');
    setGenTenantId('');
    setGenUnitNumber('');
    setGenLeaseId('');
    setGenBaseRent('');
    setGenServiceFee('0');
    setGenInvoiceType('RENT');
    setGenDueDate('');
    setGenDescription('');
  };

  const closeModal = () => {
    setActiveModal(null);
    setTargetInvoiceId(null);
    setEditingInvoice(null);
    resetGenForm();
  };

  const handleGenBuildingChange = (bId) => {
    setGenBuildingId(bId);
    setGenTenantId('');
    setGenUnitNumber('');
    setGenLeaseId('');
    setGenBaseRent('');
  };

  const getLeaseRentForDate = (leaseObj, dueDateStr) => {
    if (!leaseObj) return '';
    let rent = Number(leaseObj.rentAmount || leaseObj.monthlyRent || 0);
    if (leaseObj.upcomingRenewal?.effectiveDate && dueDateStr) {
      const dueMs = new Date(dueDateStr).getTime();
      const effMs = new Date(leaseObj.upcomingRenewal.effectiveDate).getTime();
      if (!Number.isNaN(dueMs) && !Number.isNaN(effMs) && dueMs >= effMs) {
        rent = Number(leaseObj.upcomingRenewal.proposedRent || rent);
      }
    }
    return rent > 0 ? rent.toString() : '';
  };

  const handleGenTenantChange = (lId) => {
    setGenLeaseId(lId);
    const selectedLease = leases.find(l => String(l.id) === String(lId));
    if (selectedLease) {
      setGenTenantId(selectedLease.tenantId || selectedLease.tenantObj?.id || '');
      setGenUnitNumber(selectedLease.unitNumber || selectedLease.unit || '-');
      setGenBaseRent(getLeaseRentForDate(selectedLease, genDueDate));
      if (selectedLease.unitObj?.property?.id) {
        setGenBuildingId(selectedLease.unitObj.property.id);
      }
    } else {
      setGenTenantId('');
      setGenUnitNumber('');
      setGenBaseRent('');
    }
  };

  const handleOpenEdit = (inv) => {
    setEditingInvoice(inv);
    setEditAmount((inv.amountDue !== undefined ? inv.amountDue : (inv.amount || '')).toString());
    setEditDueDate(inv.dueDate || '');
    setActiveModal('edit');
  };

  const handleEditInvoiceSubmit = (e) => {
    e.preventDefault();
    if (!editingInvoice || !editAmount) return;
    api.put(`/admin/invoices/${editingInvoice.id}`, {
      amountDue: parseFloat(editAmount),
      dueDate: editDueDate
    });
    closeModal();
    loadData();

  };

  // Actions trigger
  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault();
    if (!payAmount || parseFloat(payAmount) <= 0) return;
    const inv = invoices.find(i => i.id === targetInvoiceId);
    await api.post('/admin/payments', { 
      invoiceId: targetInvoiceId, 
      tenantId: inv?.tenantId,
      amount: parseFloat(payAmount), 
      paymentMethod: payMethod 
    }).catch((err) => console.error('Payment record error', err));
    closeModal();
    loadData();
  };

  const handleAdjustmentSubmit = async (e) => {
    e.preventDefault();
    if (!adjAmount || parseFloat(adjAmount) === 0) return;
    await api.post('/admin/payments', { invoiceId: targetInvoiceId, amount: parseFloat(adjAmount), type: 'ADJUSTMENT' }).catch(() => {});
    closeModal();
    loadData();
  };

  const handleCreditSubmit = async (e) => {
    e.preventDefault();
    if (!credAmount || parseFloat(credAmount) <= 0) return;
    await api.post('/admin/payments', { invoiceId: targetInvoiceId, amount: parseFloat(credAmount), type: 'CREDIT', note: credReason }).catch(() => {});
    closeModal();
    loadData();
  };

  const handleGenerateInvoiceSubmit = async (e) => {
    e.preventDefault();
    const total = (parseFloat(genBaseRent) || 0) + (parseFloat(genServiceFee) || 0);
    if (!genLeaseId || total <= 0 || !genDueDate) return;
    await api.post('/admin/invoices', {
      leaseId: genLeaseId,
      amount: total,
      dueDate: genDueDate,
      category: genInvoiceType || 'RENT',
      description: `${genInvoiceType || 'RENT'} - ${genBillingMonth || ''}`,
    }).catch(() => {});
    closeModal();
    loadData();
    resetGenForm();
  };

  const handleDuplicate = async (id) => {
    await api.post(`/admin/invoices/${id}/duplicate`).catch(() => {});
    loadData();
  };

  const handleDeleteInvoice = async (id) => {
    if (!await popupConfirm('Are you sure you want to delete this invoice?')) return;
    await api.delete(`/admin/invoices/${id}`).catch(() => {});
    loadData();
  };

  const handleMarkSent = async (id) => {
    await api.put(`/admin/invoices/${id}`, { status: 'SENT' }).catch(() => {});
    loadData();
  };

  const handleEmail = async (id) => {
    await api.post(`/admin/invoices/${id}/email`).catch(() => {});
    popupAlert('Invoice email dispatched successfully to tenant.');
    loadData();
  };

  const handleDownload = async (id) => {
    await api.post(`/admin/invoices/${id}/email`).catch(() => {});
    popupAlert('Invoice PDF generated successfully.');
    loadData();
  };

  const handleRegenerate = async (id) => {
    await api.post(`/admin/invoices/${id}/regenerate`).catch(() => {});
    loadData();
  };

  return (
    <>
      <div className="flex flex-col gap-6">

        {/* Tab Selection Bar */}
        <div className="flex flex-col xl:flex-row justify-between items-stretch xl:items-center bg-white p-4 rounded-[22px] border border-slate-200 shadow-sm gap-4">
          <div className="grid grid-cols-2 md:flex md:flex-wrap items-center gap-2">
            {[
              { id: 'collection', label: 'Company Rent Collection', icon: Building2 },
              { id: 'dashboard', label: 'Overview Dashboard', icon: TrendingUp },
              { id: 'invoices', label: 'Rent Invoices Grid', icon: ClipboardList },
              // { id: 'ledger', label: 'Tenant Ledgers', icon: FileText },
              // { id: 'aging', label: 'Accounts Aging', icon: CreditCard }
            ].map(tab => (
              <Button
                key={tab.id}
                variant={activeTab === tab.id ? 'primary' : 'secondary'}
                onClick={() => setActiveTab(tab.id)}
                className="text-xs font-bold justify-center whitespace-nowrap shrink-0"
              >
                <tab.icon size={16} className="mr-1.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 shrink-0 justify-end self-end xl:self-auto">
            {/* <Button
              variant="secondary"
              onClick={() => {
                setGenCategory('Credit Memo');
                openModal('generate');
              }}
              className="text-xs font-bold justify-center whitespace-nowrap shrink-0 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 hover:border-rose-300 transition-colors shadow-none px-4"
            >
              <Plus size={16} className="mr-1.5 shrink-0" />
              Create Credit Memo
            </Button> */}
            <Button
              variant="primary"
              onClick={() => {
                setGenCategory('Rent');
                openModal('generate');
              }}
              className="text-xs font-bold justify-center whitespace-nowrap shrink-0 px-4"
            >
              <Plus size={16} className="mr-1.5 shrink-0" />
              Generate Invoice
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center min-h-[300px]">
            <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
          </div>
        ) : (
          <>
            {/* Company Rent Collection Tab */}
            {activeTab === 'collection' && (
              <CompanyRentCollection onPaymentRecorded={loadData} />
            )}

            {/* Overview Dashboard Tab */}
            {activeTab === 'dashboard' && (
              <div className="flex flex-col gap-6">
                <CollectionKPICards metrics={metrics} />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <OutstandingBalanceWidget aging={aging} />
                  <HighestOutstandingWidget aging={aging} />
                  <CollectionStatusChart invoices={invoices} />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <RecentPaymentsWidget payments={payments} invoices={invoices} />
                  </div>
                  <Card className="bg-slate-900 text-white rounded-[22px] shadow-lg flex flex-col justify-between h-fit">
                    <div>
                      <h3 className="text-base font-black tracking-tight mb-2">AR Collection Quick Actions</h3>
                      <p className="text-xs text-slate-400 font-medium">Instantly generate cycles or adjust balances</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-4">
                      <Button onClick={() => openModal('generate')} className="w-full text-xs bg-zinc-900 text-white border-0 hover:bg-zinc-800">Gen Invoice</Button>
                      <Button onClick={() => { setActiveTab('invoices'); }} variant="secondary" className="w-full text-xs text-slate-800 bg-white">View Ledger</Button>
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {/* Invoices Tab */}
            {activeTab === 'invoices' && (
              <div className="flex flex-col gap-6">
                {/* Search & Filters */}
                <div className="bg-white p-5 rounded-[22px] border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      type="text"
                      placeholder="Search invoice, unit, or tenant..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                    />
                  </div>

                  <div>
                    <select
                      value={selectedBuilding}
                      onChange={(e) => setSelectedBuilding(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                    >
                      <option value="">All Buildings</option>
                      {buildings.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <select
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                    >
                      <option value="">All Statuses</option>
                      {Object.keys(COLLECTION_STATUSES).map(k => (
                        <option key={k} value={COLLECTION_STATUSES[k].label}>{COLLECTION_STATUSES[k].label}</option>
                      ))}
                    </select>
                  </div>

                  <Button
                    variant="secondary"
                    onClick={() => { setSearch(''); setSelectedBuilding(''); setSelectedStatus(''); setSelectedPaymentMethod(''); }}
                    className="w-full text-xs font-bold rounded-2xl h-11"
                  >
                    Reset Filters
                  </Button>
                </div>

                <InvoiceTable
                  invoices={filteredInvoices}
                  onView={(id) => {
                    const inv = invoices.find(i => i.id === id);
                    if (inv) {
                      setViewingInvoice(inv);
                    }
                  }}
                  onEdit={handleOpenEdit}
                  onDelete={handleDeleteInvoice}
                  onDuplicate={handleDuplicate}
                  onMarkSent={handleMarkSent}
                  onEmail={handleEmail}
                  onDownload={handleDownload}
                  onRecordPayment={(id) => openModal('payment', id)}
                  onAddAdjustment={(id) => openModal('adjustment', id)}
                  onAddCredit={(id) => openModal('credit', id)}
                  onRegenerate={handleRegenerate}
                />
              </div>
            )}

            {/* Tenant Ledgers Tab */}
            {activeTab === 'ledger' && (
              <div className="flex flex-col gap-6">
                <div className="bg-white p-5 rounded-[22px] border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                  <div className="w-full md:w-1/3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Select Tenant Ledger Statement</label>
                    <select
                      value={selectedTenantLedger}
                      onChange={(e) => setSelectedTenantLedger(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                    >
                      <option value="">-- Choose Tenant --</option>
                      {tenants.map(t => (
                        <option key={t.id} value={t.id}>{t.firstName} {t.lastName}</option>
                      ))}
                    </select>
                  </div>
                  
                  {selectedTenantLedger && (
                    <Button
                      variant="secondary"
                      onClick={() => window.print()}
                      className="text-xs font-bold rounded-2xl"
                    >
                      Print Statement
                    </Button>
                  )}
                </div>

                {selectedTenantLedger ? (
                  tenantLedgerData && <TenantLedgerCard ledger={tenantLedgerData} />
                ) : (
                  <div className="bg-white p-12 text-center text-slate-400 rounded-[22px] border border-slate-200 shadow-sm">
                    <p className="text-sm font-medium">Please select a tenant from the dropdown above to view their double-entry accounting ledger.</p>
                  </div>
                )}
              </div>
            )}

            {/* Aging Reports Tab */}
            {activeTab === 'aging' && (
              <div className="flex flex-col gap-6">
                <OutstandingBalanceWidget aging={aging} />
              </div>
            )}
          </>
        )}

      </div>

      {/* 📄 View Invoice Details Modal */}
      {viewingInvoice && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[26px] p-6 max-w-md w-full border border-slate-100 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button 
              onClick={() => setViewingInvoice(null)} 
              className="absolute right-6 top-6 p-1.5 hover:bg-slate-100 rounded-full text-slate-400"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-5 border-b border-slate-100 pb-4">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <ClipboardList size={20} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-800 tracking-tight">Invoice Details</h3>
                <p className="text-xs font-mono font-bold text-indigo-600">{viewingInvoice.invoiceNo || viewingInvoice.invoiceNumber || viewingInvoice.id}</p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-50">
                <span className="font-bold text-slate-400 uppercase text-[10px]">Building & Unit</span>
                <span className="font-black text-slate-800 text-right">{viewingInvoice.propertyName || viewingInvoice.buildingName || 'Building'} • Unit {viewingInvoice.unitNumber || viewingInvoice.unit || '-'}</span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-50">
                <span className="font-bold text-slate-400 uppercase text-[10px]">Tenant</span>
                <span className="font-black text-slate-800">{viewingInvoice.tenantName || viewingInvoice.tenant || 'Tenant'}</span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-50">
                <span className="font-bold text-slate-400 uppercase text-[10px]">Due Date</span>
                <span className="font-semibold text-slate-700 font-mono">{viewingInvoice.dueDateFormatted || (viewingInvoice.dueDate ? String(viewingInvoice.dueDate).split('T')[0] : 'N/A')}</span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-50">
                <span className="font-bold text-slate-400 uppercase text-[10px]">Status</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  (viewingInvoice.status || '').toUpperCase() === 'PAID'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {viewingInvoice.status || 'UNPAID'}
                </span>
              </div>

              {/* Financial Breakdown Card */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2 mt-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Total Rent Due:</span>
                  <span className="font-mono font-black text-slate-900">${(parseFloat(viewingInvoice.amountDue !== undefined ? viewingInvoice.amountDue : (viewingInvoice.amount || 0))).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-semibold">Amount Paid:</span>
                  <span className="font-mono font-bold text-emerald-600">${(parseFloat(viewingInvoice.amountPaid || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                  <span className="text-slate-900 font-black">Outstanding Balance:</span>
                  <span className="font-mono font-black text-rose-600 text-sm">
                    ${(parseFloat(viewingInvoice.outstandingBalance !== undefined ? viewingInvoice.outstandingBalance : (viewingInvoice.amountDue || viewingInvoice.amount || 0) - (viewingInvoice.amountPaid || 0))).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <Button onClick={() => setViewingInvoice(null)} variant="secondary" className="flex-1 text-xs font-bold">
                Close
              </Button>
              {parseFloat(viewingInvoice.outstandingBalance !== undefined ? viewingInvoice.outstandingBalance : (viewingInvoice.amountDue || 0) - (viewingInvoice.amountPaid || 0)) > 0 && (
                <Button 
                  onClick={() => {
                    const id = viewingInvoice.id;
                    setViewingInvoice(null);
                    openModal('payment', id);
                  }} 
                  variant="primary" 
                  className="flex-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Record Payment
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Action Modals */}
      {activeModal === 'payment' && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[26px] p-6 max-w-md w-full border border-slate-100 shadow-2xl relative">
            <button onClick={closeModal} className="absolute right-6 top-6 p-1.5 hover:bg-slate-100 rounded-full text-slate-400">
              <X size={18} />
            </button>
            <h3 className="text-base font-black text-slate-800 tracking-tight mb-4">Record Rent Payment</h3>
            <form onSubmit={handleRecordPaymentSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Payment Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none"
                >
                  <option value="E-Transfer">E-Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Check">Check</option>
                  <option value="Credit Card">Credit Card</option>
                </select>
              </div>
              <div className="pt-2 flex gap-3">
                <Button onClick={closeModal} variant="secondary" className="flex-1 text-xs font-bold">Cancel</Button>
                <Button type="submit" variant="primary" className="flex-1 text-xs font-bold">Post Payment</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'adjustment' && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[26px] p-6 max-w-md w-full border border-slate-100 shadow-2xl relative">
            <button onClick={closeModal} className="absolute right-6 top-6 p-1.5 hover:bg-slate-100 rounded-full text-slate-400">
              <X size={18} />
            </button>
            <h3 className="text-base font-black text-slate-800 tracking-tight mb-4">Add Late Fee / Adjustment</h3>
            <form onSubmit={handleAdjustmentSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Adjustment Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 50 or -50 for waiver"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Adjustment Type</label>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none"
                >
                  <option value="Late Fee">Late Fee</option>
                  <option value="Maintenance Credit">Fee Waiver</option>
                  <option value="Other Adjustment">Other Adjustment</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Reason / Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. grace period overdue"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>
              <div className="pt-2 flex gap-3">
                <Button onClick={closeModal} variant="secondary" className="flex-1 text-xs font-bold">Cancel</Button>
                <Button type="submit" variant="primary" className="flex-1 text-xs font-bold">Post Adjustment</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'credit' && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[26px] p-6 max-w-md w-full border border-slate-100 shadow-2xl relative">
            <button onClick={closeModal} className="absolute right-6 top-6 p-1.5 hover:bg-slate-100 rounded-full text-slate-400">
              <X size={18} />
            </button>
            <h3 className="text-base font-black text-slate-800 tracking-tight mb-4">Apply Credit Balance</h3>
            <form onSubmit={handleCreditSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Credit Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={credAmount}
                  onChange={(e) => setCredAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Reason / Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Overpayment from last month"
                  value={credReason}
                  onChange={(e) => setCredReason(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>
              <div className="pt-2 flex gap-3">
                <Button onClick={closeModal} variant="secondary" className="flex-1 text-xs font-bold">Cancel</Button>
                <Button type="submit" variant="primary" className="flex-1 text-xs font-bold">Apply Credit</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'generate' && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[26px] p-6 max-w-lg w-full border border-slate-100 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button onClick={closeModal} className="absolute right-6 top-6 p-1.5 hover:bg-slate-100 rounded-full text-slate-400">
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Plus size={18} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-800 tracking-tight">Create New Invoice</h3>
                <p className="text-[11px] text-slate-400 font-semibold">Fill in the details below</p>
              </div>
            </div>

            <form onSubmit={handleGenerateInvoiceSubmit} className="space-y-3.5">
              {/* Select Building */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Select Building</label>
                <select
                  value={genBuildingId}
                  onChange={(e) => handleGenBuildingChange(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                >
                  <option value="">Choose Building</option>
                  {buildings.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              {/* Tenant & Unit Row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Tenant</label>
                  <select
                    required
                    value={genLeaseId}
                    onChange={(e) => handleGenTenantChange(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                  >
                    <option value="">Select Tenant</option>
                    {leases
                      .filter(l => !genBuildingId || String(l.unitObj?.property?.id) === String(genBuildingId) || String(l.unit?.propertyId) === String(genBuildingId) || l.buildingName === genBuildingId)
                      .map(l => (
                        <option key={l.id} value={l.id}>
                          {l.tenantName} {l.unitNumber ? `(${l.unitNumber})` : ''}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Unit</label>
                  <input
                    type="text"
                    readOnly
                    placeholder="Unit"
                    value={genUnitNumber}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-not-allowed outline-none"
                  />
                </div>
              </div>

              {/* Billing Month */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Billing Month</label>
                <select
                  value={genBillingMonth}
                  onChange={(e) => setGenBillingMonth(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-indigo-500 transition-all"
                >
                  {BILLING_MONTHS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Invoice Type Pills */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Invoice Type</label>
                <div className="flex gap-1.5 p-1 bg-slate-100 rounded-xl">
                  {['RENT', 'SERVICE FEE', 'DEPOSIT'].map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setGenInvoiceType(t)}
                      className={`flex-1 py-1.5 text-[11px] font-bold rounded-lg transition-all ${
                        genInvoiceType === t ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Base Rent & Service Fees Row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Base Rent ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={genBaseRent}
                    onChange={(e) => setGenBaseRent(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Service Fees ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0"
                    value={genServiceFee}
                    onChange={(e) => setGenServiceFee(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                  />
                </div>
              </div>

              {/* Due Date */}
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={genDueDate}
                  onChange={(e) => {
                    const nextDue = e.target.value;
                    setGenDueDate(nextDue);
                    if (genLeaseId) {
                      const selectedLease = leases.find(l => String(l.id) === String(genLeaseId));
                      if (selectedLease) {
                        const dynamicRent = getLeaseRentForDate(selectedLease, nextDue);
                        if (dynamicRent) setGenBaseRent(dynamicRent);
                      }
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>

              {/* Total Calculation Purple Card */}
              <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 rounded-2xl p-4 text-white shadow-md flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest text-indigo-200">TOTAL CALCULATION</p>
                  <p className="text-xs font-bold text-white/90">
                    {genInvoiceType === 'RENT' ? 'Base Rent' : genInvoiceType} {parseFloat(genServiceFee) > 0 ? `+ $${parseFloat(genServiceFee)} Fee` : ''}
                  </p>
                </div>
                <div className="text-xl font-black tracking-tight text-white font-mono">
                  ${((parseFloat(genBaseRent) || 0) + (parseFloat(genServiceFee) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex gap-2.5">
                <Button onClick={closeModal} variant="secondary" className="flex-1 text-xs font-bold">Cancel</Button>
                <Button type="submit" variant="primary" className="flex-1 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white">
                  Generate Invoice
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'edit' && editingInvoice && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-[26px] p-6 max-w-md w-full border border-slate-100 shadow-2xl relative">
            <button onClick={closeModal} className="absolute right-6 top-6 p-1.5 hover:bg-slate-100 rounded-full text-slate-400">
              <X size={18} />
            </button>
            <h3 className="text-base font-black text-slate-800 tracking-tight mb-1">Edit Rent Invoice</h3>
            <p className="text-xs text-slate-500 mb-4">Default amount set from lease. Edit amount or due date if an exception is needed.</p>
            <form onSubmit={handleEditInvoiceSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Invoice Number</label>
                <input
                  type="text"
                  disabled
                  value={editingInvoice.invoiceNo || editingInvoice.invoiceNumber || ''}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-500 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Tenant & Unit</label>
                <input
                  type="text"
                  disabled
                  value={`${editingInvoice.tenantName || 'Tenant'} - ${editingInvoice.unitNumber || 'Unit'}`}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-500 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Monthly Rent Due Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500 transition-all text-slate-800"
                />
              </div>
              <div className="pt-2 flex gap-3">
                <Button onClick={closeModal} variant="secondary" className="flex-1 text-xs font-bold">Cancel</Button>
                <Button type="submit" variant="primary" className="flex-1 text-xs font-bold">Save Changes</Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </>
  );
};
