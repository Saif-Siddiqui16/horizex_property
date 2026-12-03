import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Landmark,
  Plus,
  ArrowLeftRight,
  CheckCircle2,
  FileBarChart2,
  Receipt,
  Pencil,
  Trash2,
  Search,
  Download,
  Printer,
  X,
  AlertCircle,
  ArrowUpRight,
  ArrowDownLeft,
  History,
  ShieldCheck,
} from 'lucide-react';
import { popupConfirm } from '../utils/popup';
import clsx from 'clsx';
import {
  useGetBankAccountsQuery,
  useCreateBankAccountMutation,
  useUpdateBankAccountMutation,
  useDeleteBankAccountMutation,
  useGetAccountTransactionsQuery,
  useCreateBankTransactionMutation,
  useTransferBetweenAccountsMutation,
  useReconcileBankAccountMutation,
  useGetBankReconciliationsQuery,
  useGetAccountReportQuery,
} from '../store/api/accountingApi';
import { useGetCompaniesQuery } from '../store/api/companiesApi';

const TABS = [
  { id: 'accounts', label: 'Bank Accounts', icon: Landmark, path: '/bookkeeping' },
  { id: 'transactions', label: 'Transactions', icon: Receipt, path: '/bookkeeping/transactions' },
  { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight, path: '/bookkeeping/transfers' },
  { id: 'reconcile', label: 'Reconcile', icon: CheckCircle2, path: '/bookkeeping/reconcile' },
  { id: 'reports', label: 'Account Reports', icon: FileBarChart2, path: '/bookkeeping/reports' },
];

const fmtMoney = (val) =>
  `$${Number(val || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const Bookkeeping = ({ defaultTab = 'accounts' }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(defaultTab);
  const switchTab = (tabId) => {
    setActiveTab(tabId);
    const target = TABS.find((t) => t.id === tabId);
    if (target?.path) navigate(target.path);
  };
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [toast, setToast] = useState({ type: '', text: '' });

  // Filters for Transactions & Reports
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Account Modal
  const [showAccModal, setShowAccModal] = useState(false);
  const [editingAcc, setEditingAcc] = useState(null);
  const [accForm, setAccForm] = useState({
    companyId: '',
    bankName: '',
    accountName: '',
    accountNumber: '',
    routingNumber: '',
    openingBalance: '0',
  });

  // Manual Transaction Modal
  const [showTxModal, setShowTxModal] = useState(false);
  const [txForm, setTxForm] = useState({
    bankAccountId: '',
    type: 'DEPOSIT',
    amount: '',
    category: '',
    description: '',
    referenceId: '',
    transactionDate: new Date().toISOString().split('T')[0],
  });

  // Transfer Form
  const [transferForm, setTransferForm] = useState({
    fromAccountId: '',
    toAccountId: '',
    amount: '',
    description: 'Internal Account Transfer',
    referenceId: '',
    transferDate: new Date().toISOString().split('T')[0],
  });

  // Reconciliation Form
  const [statementDate, setStatementDate] = useState(new Date().toISOString().split('T')[0]);
  const [statementBalance, setStatementBalance] = useState('');
  const [reconcileNotes, setReconcileNotes] = useState('');
  const [checkedIds, setCheckedIds] = useState([]);

  // Global Topbar Company & Building Filters
  const [globalCompanyId, setGlobalCompanyId] = useState(() => {
    const val = localStorage.getItem('global_selected_company_id') || '';
    return val === 'all' ? '' : val;
  });
  const [globalBuildingId, setGlobalBuildingId] = useState(() => {
    const val = localStorage.getItem('global_selected_building_id') || '';
    return val === 'all' ? '' : val;
  });

  useEffect(() => {
    const syncFilters = () => {
      const comp = localStorage.getItem('global_selected_company_id') || '';
      const bldg = localStorage.getItem('global_selected_building_id') || '';
      setGlobalCompanyId(comp === 'all' ? '' : comp);
      setGlobalBuildingId(bldg === 'all' ? '' : bldg);
    };
    window.addEventListener('companyChanged', syncFilters);
    window.addEventListener('buildingChanged', syncFilters);
    window.addEventListener('storage', syncFilters);
    return () => {
      window.removeEventListener('companyChanged', syncFilters);
      window.removeEventListener('buildingChanged', syncFilters);
      window.removeEventListener('storage', syncFilters);
    };
  }, []);

  // Queries & Mutations
  const { data: accounts = [], isLoading: accountsLoading } = useGetBankAccountsQuery(
    globalCompanyId ? { companyId: globalCompanyId } : undefined
  );
  const { data: companies = [] } = useGetCompaniesQuery();
  const [createBankAccount, { isLoading: isCreatingAcc }] = useCreateBankAccountMutation();
  const [updateBankAccount, { isLoading: isUpdatingAcc }] = useUpdateBankAccountMutation();
  const [deleteBankAccount] = useDeleteBankAccountMutation();
  const [createBankTransaction, { isLoading: isCreatingTx }] = useCreateBankTransactionMutation();
  const [transferBetweenAccounts, { isLoading: isTransferring }] = useTransferBetweenAccountsMutation();
  const [reconcileBankAccount, { isLoading: isReconciling }] = useReconcileBankAccountMutation();

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    if (accounts.length > 0 && (!selectedAccountId || !accounts.some((a) => a.id === selectedAccountId))) {
      setSelectedAccountId(accounts[0].id);
    } else if (accounts.length === 0) {
      setSelectedAccountId('');
    }
    if (accounts.length > 0 && (!txForm.bankAccountId || !accounts.some((a) => a.id === txForm.bankAccountId))) {
      setTxForm((p) => ({ ...p, bankAccountId: accounts[0].id }));
    }
    if (accounts.length >= 2 && (!transferForm.fromAccountId || !accounts.some((a) => a.id === transferForm.fromAccountId))) {
      setTransferForm((p) => ({
        ...p,
        fromAccountId: accounts[0].id,
        toAccountId: accounts[1].id,
      }));
    } else if (accounts.length === 1 && (!transferForm.fromAccountId || !accounts.some((a) => a.id === transferForm.fromAccountId))) {
      setTransferForm((p) => ({ ...p, fromAccountId: accounts[0].id }));
    }
  }, [accounts]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || accounts[0] || null,
    [accounts, selectedAccountId]
  );

  const { data: ledgerData, isFetching: ledgerFetching } = useGetAccountTransactionsQuery(
    {
      accountId: activeAccount?.id,
      ...(globalCompanyId ? { companyId: globalCompanyId } : {}),
      ...(globalBuildingId ? { buildingId: globalBuildingId } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    },
    { skip: !activeAccount?.id }
  );

  const { data: reconciliations = [] } = useGetBankReconciliationsQuery(activeAccount?.id, {
    skip: !activeAccount?.id,
  });

  const { data: reportData, isFetching: reportFetching } = useGetAccountReportQuery(
    {
      accountId: activeAccount?.id,
      ...(globalCompanyId ? { companyId: globalCompanyId } : {}),
      ...(globalBuildingId ? { buildingId: globalBuildingId } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    },
    { skip: !activeAccount?.id || activeTab !== 'reports' }
  );

  const notify = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast({ type: '', text: '' }), 4500);
  };

  const totalPortfolioBalance = useMemo(
    () => accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts]
  );

  const allTransactions = ledgerData?.transactions || [];

  const filteredTransactions = useMemo(() => {
    return allTransactions.filter((tx) => {
      if (txTypeFilter !== 'ALL' && tx.type !== txTypeFilter) return false;
      if (txSearch) {
        const q = txSearch.toLowerCase();
        const match =
          tx.description?.toLowerCase().includes(q) ||
          tx.category?.toLowerCase().includes(q) ||
          tx.reference?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [allTransactions, txTypeFilter, txSearch]);

  const transferTransactions = useMemo(
    () => allTransactions.filter((t) => t.txType === 'TRANSFER_IN' || t.txType === 'TRANSFER_OUT'),
    [allTransactions]
  );

  // Reconciliation calculations
  const unreconciledItems = useMemo(
    () =>
      allTransactions.filter(
        (t) => !t.isReconciled && (t.source === 'PAYMENT' || t.source === 'BANK_TX')
      ),
    [allTransactions]
  );

  const lastReconciledBalance = useMemo(() => {
    if (reconciliations.length > 0) return Number(reconciliations[0].statementBalance || 0);
    return 0;
  }, [reconciliations]);

  const clearedDelta = useMemo(() => {
    return unreconciledItems
      .filter((t) => checkedIds.includes(t.id))
      .reduce((sum, t) => sum + (t.type === 'CREDIT' ? Number(t.amount) : -Number(t.amount)), 0);
  }, [unreconciledItems, checkedIds]);

  const clearedBalance = Math.round((lastReconciledBalance + clearedDelta) * 100) / 100;
  const parsedStmtBal = Number(statementBalance || 0);
  const reconcileDiff = Math.round((parsedStmtBal - clearedBalance) * 100) / 100;

  // Handlers
  const openCreateAcc = () => {
    setEditingAcc(null);
    setAccForm({
      companyId: globalCompanyId || companies[0]?.id || '',
      bankName: '',
      accountName: '',
      accountNumber: '',
      routingNumber: '',
      openingBalance: '0',
    });
    setShowAccModal(true);
  };

  const openEditAcc = (acc) => {
    setEditingAcc(acc);
    setAccForm({
      companyId: acc.companyId || '',
      bankName: acc.bankName || '',
      accountName: acc.accountName || '',
      accountNumber: acc.accountNumber || '',
      routingNumber: acc.routingNumber || '',
      openingBalance: String(acc.balance ?? 0),
    });
    setShowAccModal(true);
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    try {
      if (editingAcc) {
        await updateBankAccount({
          id: editingAcc.id,
          companyId: accForm.companyId || undefined,
          bankName: accForm.bankName,
          accountName: accForm.accountName,
          accountNumber: accForm.accountNumber,
          routingNumber: accForm.routingNumber,
          balance: Number(accForm.openingBalance || 0),
        }).unwrap();
        notify('success', 'Bank account updated.');
      } else {
        await createBankAccount({
          companyId: accForm.companyId || companies[0]?.id,
          bankName: accForm.bankName,
          accountName: accForm.accountName,
          accountNumber: accForm.accountNumber,
          routingNumber: accForm.routingNumber,
          initialBalance: Number(accForm.openingBalance || 0),
        }).unwrap();
        notify('success', 'Bank account created.');
      }
      setShowAccModal(false);
    } catch (err) {
      notify('error', err?.data?.message || err?.message || 'Failed to save bank account.');
    }
  };

  const handleDeleteAccount = async (acc) => {
    if (!await popupConfirm(`Archive bank account "${acc.accountName}"?`)) return;
    try {
      await deleteBankAccount(acc.id).unwrap();
      if (selectedAccountId === acc.id) setSelectedAccountId('');
      notify('success', 'Bank account archived.');
    } catch (err) {
      notify('error', err?.data?.message || 'Failed to archive account.');
    }
  };

  const handleSaveTx = async (e) => {
    e.preventDefault();
    try {
      await createBankTransaction({
        bankAccountId: txForm.bankAccountId || activeAccount?.id,
        type: txForm.type,
        amount: Number(txForm.amount),
        category: txForm.category || txForm.type,
        description: txForm.description,
        referenceId: txForm.referenceId || undefined,
        transactionDate: txForm.transactionDate,
      }).unwrap();
      setShowTxModal(false);
      setTxForm((p) => ({ ...p, amount: '', description: '', referenceId: '', category: '' }));
      notify('success', 'Transaction recorded and balance updated.');
    } catch (err) {
      notify('error', err?.data?.message || 'Failed to record transaction.');
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      await transferBetweenAccounts({
        fromAccountId: transferForm.fromAccountId,
        toAccountId: transferForm.toAccountId,
        amount: Number(transferForm.amount),
        description: transferForm.description,
        referenceId: transferForm.referenceId || undefined,
        transferDate: transferForm.transferDate,
      }).unwrap();
      setTransferForm((p) => ({ ...p, amount: '', referenceId: '' }));
      notify('success', 'Funds transferred between accounts.');
    } catch (err) {
      notify('error', err?.data?.message || 'Transfer failed.');
    }
  };

  const handleReconcile = async (e) => {
    e.preventDefault();
    if (!activeAccount) return;
    try {
      await reconcileBankAccount({
        accountId: activeAccount.id,
        statementDate,
        statementBalance: parsedStmtBal,
        clearedBalance,
        transactionIds: checkedIds,
        notes: reconcileNotes,
      }).unwrap();
      setCheckedIds([]);
      setStatementBalance('');
      setReconcileNotes('');
      notify('success', 'Bank account reconciliation saved.');
    } catch (err) {
      notify('error', err?.data?.message || 'Reconciliation failed.');
    }
  };

  const handleExportCSV = () => {
    const rows = reportData?.transactions || filteredTransactions;
    if (!rows.length) return notify('error', 'No transactions to export.');
    const headers = ['Date', 'Reference', 'Category', 'Description', 'Type', 'Amount', 'Balance', 'Reconciled'];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.date,
          `"${(r.reference || '').replace(/"/g, '""')}"`,
          `"${(r.category || '').replace(/"/g, '""')}"`,
          `"${(r.description || '').replace(/"/g, '""')}"`,
          r.type,
          r.amount,
          r.balance ?? '',
          r.isReconciled ? 'Yes' : 'No',
        ].join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeAccount?.accountName || 'account').replace(/\s+/g, '_')}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintReport = () => {
    const rows = reportData?.transactions || [];
    const summary = reportData?.summary || {};
    const printWin = window.open('', '_blank');
    if (!printWin) return;
    printWin.document.write(`
      <html>
        <head>
          <title>Bookkeeping Statement - ${activeAccount?.accountName || ''}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 32px; color: #0f172a; }
            h1 { margin: 0 0 4px; font-size: 22px; }
            p.sub { color: #64748b; margin: 0 0 20px; font-size: 13px; }
            .grid { display: flex; gap: 16px; margin-bottom: 24px; }
            .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; flex: 1; }
            .label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: bold; }
            .val { font-size: 18px; font-weight: bold; margin-top: 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
            th { background: #f8fafc; text-transform: uppercase; font-size: 10px; color: #475569; }
            .right { text-align: right; }
          </style>
        </head>
        <body>
          <h1>${activeAccount?.accountName || 'Account'} — Financial Statement</h1>
          <p class="sub">${activeAccount?.bankName || ''} • Account #${activeAccount?.accountNumber || ''} • Generated ${new Date().toLocaleDateString()}</p>
          <div class="grid">
            <div class="card"><div class="label">Current Balance</div><div class="val">${fmtMoney(summary.currentBalance)}</div></div>
            <div class="card"><div class="label">Total Credits</div><div class="val">${fmtMoney(summary.totalCredits)}</div></div>
            <div class="card"><div class="label">Total Debits</div><div class="val">${fmtMoney(summary.totalDebits)}</div></div>
            <div class="card"><div class="label">Net Flow</div><div class="val">${fmtMoney(summary.netFlow)}</div></div>
          </div>
          <table>
            <thead>
              <tr><th>Date</th><th>Reference</th><th>Description</th><th>Category</th><th class="right">Amount</th><th class="right">Balance</th><th>Reconciled</th></tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (r) => `<tr>
                    <td>${r.date}</td>
                    <td>${r.reference || ''}</td>
                    <td>${r.description || ''}</td>
                    <td>${r.category || ''}</td>
                    <td class="right">${r.type === 'CREDIT' ? '+' : '-'}${fmtMoney(r.amount)}</td>
                    <td class="right">${fmtMoney(r.balance)}</td>
                    <td>${r.isReconciled ? 'Reconciled' : 'Pending'}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {/* Toast */}
      {toast.text && (
        <div
          className={clsx(
            'p-4 rounded-2xl flex items-center justify-between border shadow-sm',
            toast.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          )}
        >
          <div className="flex items-center gap-2.5 text-sm font-bold">
            {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{toast.text}</span>
          </div>
          <button onClick={() => setToast({ type: '', text: '' })} className="p-1">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Landmark className="text-blue-600" size={24} />
            Bookkeeping &amp; Bank Management
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Manage bank accounts, live balances, inter-account transfers, statement reconciliation, and per-account reports.
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
          <div className="px-4 py-2 bg-slate-50 rounded-xl border border-slate-200 text-right whitespace-nowrap">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Bank Balance</p>
            <p className="text-lg font-black text-slate-900">{fmtMoney(totalPortfolioBalance)}</p>
          </div>
          <button
            onClick={() => {
              setTxForm((p) => ({ ...p, bankAccountId: activeAccount?.id || '' }));
              setShowTxModal(true);
            }}
            disabled={!accounts.length}
            className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Plus size={15} />
            Record Entry
          </button>
          <button
            onClick={openCreateAcc}
            className="h-11 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm whitespace-nowrap"
          >
            <Plus size={15} />
            Add Bank Account
          </button>
        </div>
      </div>

      {/* Navigation Tabs & Account Selector */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => switchTab(tab.id)}
                className={clsx(
                  'px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0',
                  active
                    ? 'bg-zinc-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                )}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab !== 'accounts' && accounts.length > 0 && (
          <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm shrink-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">Account:</span>
            <select
              value={activeAccount?.id || ''}
              onChange={(e) => {
                setSelectedAccountId(e.target.value);
                setCheckedIds([]);
              }}
              className="text-xs font-bold text-slate-800 bg-transparent outline-none cursor-pointer max-w-[220px] truncate"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.accountName} ({fmtMoney(a.balance)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: BANK ACCOUNTS */}
      {activeTab === 'accounts' && (
        <div className="space-y-6">
          {accountsLoading ? (
            <div className="p-12 text-center text-slate-400 text-sm">Loading bank accounts...</div>
          ) : accounts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <Landmark size={40} className="mx-auto text-slate-300 mb-3" />
              <h3 className="text-base font-bold text-slate-800">No Bank Accounts Yet</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">Add your first corporate or property bank account to begin bookkeeping.</p>
              <button
                onClick={openCreateAcc}
                className="px-5 py-2.5 bg-zinc-900 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Add Bank Account
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {accounts.map((acc) => {
                const isSelected = activeAccount?.id === acc.id;
                return (
                  <div
                    key={acc.id}
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={clsx(
                      'bg-white rounded-2xl p-6 border transition-all cursor-pointer flex flex-col justify-between',
                      isSelected
                        ? 'border-blue-500 ring-2 ring-blue-100 shadow-md'
                        : 'border-slate-200 hover:border-slate-300 shadow-sm'
                    )}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full">
                            {acc.bankName}
                          </span>
                          <h3 className="text-lg font-black text-slate-900 mt-2">{acc.accountName}</h3>
                          <p className="text-xs text-slate-400 font-mono mt-0.5">
                            Acct: {acc.accountNumber} {acc.routingNumber ? `• Route: ${acc.routingNumber}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => openEditAcc(acc)}
                            className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                            title="Edit Account"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => handleDeleteAccount(acc)}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Archive Account"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-6 pt-4 border-t border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Current Balance</p>
                        <p className="text-2xl font-black text-slate-900 mt-0.5">{fmtMoney(acc.balance)}</p>
                        {acc.company?.name && (
                          <p className="text-[11px] text-slate-500 mt-1 font-medium">{acc.company.name}</p>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => {
                          setSelectedAccountId(acc.id);
                          switchTab('transactions');
                        }}
                        className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        Transactions
                      </button>
                      <button
                        onClick={() => {
                          setSelectedAccountId(acc.id);
                          switchTab('reconcile');
                        }}
                        className="flex-1 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold cursor-pointer"
                      >
                        Reconcile
                      </button>
                      <button
                        onClick={() => {
                          setSelectedAccountId(acc.id);
                          switchTab('reports');
                        }}
                        className="flex-1 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Report
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TRANSACTIONS */}
      {activeTab === 'transactions' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder="Search description, ref..."
                  className="pl-9 pr-3 h-10 rounded-xl border border-slate-200 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <select
                value={txTypeFilter}
                onChange={(e) => setTxTypeFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 outline-none"
              >
                <option value="ALL">All Types</option>
                <option value="CREDIT">Credits (Inflows)</option>
                <option value="DEBIT">Debits (Outflows)</option>
              </select>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-700 outline-none"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-700 outline-none"
              />
            </div>

            {ledgerData?.summary && (
              <div className="flex items-center gap-4 text-xs">
                <span className="text-emerald-600 font-bold">In: {fmtMoney(ledgerData.summary.totalCredits)}</span>
                <span className="text-rose-600 font-bold">Out: {fmtMoney(ledgerData.summary.totalDebits)}</span>
                <span className="text-slate-900 font-black">Bal: {fmtMoney(ledgerData.summary.currentBalance)}</span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[760px]">
              <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-6 py-3.5">Description</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Reference</th>
                  <th className="px-6 py-3.5 text-right">Amount</th>
                  <th className="px-6 py-3.5 text-right">Balance</th>
                  <th className="px-6 py-3.5 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {ledgerFetching ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-slate-400">Loading ledger...</td>
                  </tr>
                ) : filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-slate-400 italic">No transactions found for this account.</td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-4 font-semibold text-slate-600 whitespace-nowrap">{tx.date}</td>
                      <td className="px-6 py-4 font-bold text-slate-800">{tx.description}</td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold">
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-mono text-slate-500">{tx.reference}</td>
                      <td className={clsx('px-6 py-4 text-right font-black whitespace-nowrap', tx.type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600')}>
                        <span className="inline-flex items-center gap-1">
                          {tx.type === 'CREDIT' ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                          {tx.type === 'CREDIT' ? '+' : '-'}{fmtMoney(tx.amount)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-900 whitespace-nowrap">
                        {tx.balance !== undefined ? fmtMoney(tx.balance) : '—'}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {tx.isReconciled ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                            Reconciled
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                            Pending
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TRANSFERS */}
      {activeTab === 'transfers' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <ArrowLeftRight size={18} className="text-blue-600" />
              Transfer Between Accounts
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Atomically moves funds from one bank account to another and records both ledger entries.
            </p>
            <form onSubmit={handleTransfer} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">From Account</label>
                <select
                  required
                  value={transferForm.fromAccountId}
                  onChange={(e) => setTransferForm((p) => ({ ...p, fromAccountId: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-blue-500"
                >
                  <option value="">Select source account</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.accountName} ({fmtMoney(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">To Account</label>
                <select
                  required
                  value={transferForm.toAccountId}
                  onChange={(e) => setTransferForm((p) => ({ ...p, toAccountId: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-blue-500"
                >
                  <option value="">Select destination account</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.accountName} ({fmtMoney(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={transferForm.amount}
                    onChange={(e) => setTransferForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder="0.00"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-bold outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={transferForm.transferDate}
                    onChange={(e) => setTransferForm((p) => ({ ...p, transferDate: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Memo / Description</label>
                <input
                  type="text"
                  value={transferForm.description}
                  onChange={(e) => setTransferForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={isTransferring || accounts.length < 2}
                className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isTransferring ? 'Transferring...' : 'Execute Transfer'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">Recent Transfers ({activeAccount?.accountName || 'Select Account'})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Description</th>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {transferTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-slate-400 italic">No transfers recorded on this account yet.</td>
                    </tr>
                  ) : (
                    transferTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-5 py-3.5 text-slate-600 font-semibold">{tx.date}</td>
                        <td className="px-5 py-3.5 text-slate-800 font-bold">{tx.description}</td>
                        <td className="px-5 py-3.5 font-mono text-slate-500">{tx.reference}</td>
                        <td className={clsx('px-5 py-3.5 text-right font-black', tx.type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600')}>
                          {tx.type === 'CREDIT' ? '+' : '-'}{fmtMoney(tx.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RECONCILE */}
      {activeTab === 'reconcile' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-6">
            <form onSubmit={handleReconcile} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-600" />
                Statement Reconciliation
              </h3>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Statement Ending Date</label>
                <input
                  type="date"
                  required
                  value={statementDate}
                  onChange={(e) => setStatementDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Statement Ending Balance</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={statementBalance}
                  onChange={(e) => setStatementBalance(e.target.value)}
                  placeholder="Enter bank statement balance"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-bold outline-none focus:border-blue-500"
                />
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Last Reconciled Balance:</span>
                  <span className="font-bold">{fmtMoney(lastReconciledBalance)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Selected Cleared ({checkedIds.length}):</span>
                  <span className="font-bold">{fmtMoney(clearedDelta)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-700">Cleared Balance:</span>
                  <span className="font-black text-slate-900">{fmtMoney(clearedBalance)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-slate-700">Difference:</span>
                  <span className={clsx('font-black', Math.abs(reconcileDiff) < 0.01 ? 'text-emerald-600' : 'text-rose-600')}>
                    {fmtMoney(reconcileDiff)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Notes</label>
                <input
                  type="text"
                  value={reconcileNotes}
                  onChange={(e) => setReconcileNotes(e.target.value)}
                  placeholder="Optional statement notes"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isReconciling || !activeAccount}
                className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isReconciling ? 'Saving...' : 'Complete Reconciliation'}
              </button>
            </form>

            {/* History */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2 mb-3">
                <History size={14} /> Past Reconciliations
              </h4>
              {reconciliations.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No reconciliations recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {reconciliations.slice(0, 6).map((r) => (
                    <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-800">{new Date(r.statementDate).toISOString().split('T')[0]}</p>
                        <p className="text-[10px] text-slate-500">{r.reconciledCount} items • {r.status}</p>
                      </div>
                      <span className="font-black text-slate-900">{fmtMoney(r.statementBalance)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Unreconciled Transactions Checklist */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">
                Unreconciled Transactions ({unreconciledItems.length})
              </h3>
              {unreconciledItems.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setCheckedIds(
                      checkedIds.length === unreconciledItems.length ? [] : unreconciledItems.map((i) => i.id)
                    )
                  }
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {checkedIds.length === unreconciledItems.length ? 'Uncheck All' : 'Select All'}
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3 w-10">Clear</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Description</th>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {unreconciledItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-12 text-center text-slate-400 italic">
                        All transactions on this account are reconciled!
                      </td>
                    </tr>
                  ) : (
                    unreconciledItems.map((tx) => {
                      const checked = checkedIds.includes(tx.id);
                      return (
                        <tr
                          key={tx.id}
                          onClick={() =>
                            setCheckedIds((prev) =>
                              checked ? prev.filter((id) => id !== tx.id) : [...prev, tx.id]
                            )
                          }
                          className={clsx('cursor-pointer transition-colors', checked ? 'bg-blue-50/50' : 'hover:bg-slate-50')}
                        >
                          <td className="px-5 py-3.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              className="w-4 h-4 rounded text-blue-600"
                            />
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 font-semibold">{tx.date}</td>
                          <td className="px-5 py-3.5 text-slate-800 font-bold">{tx.description}</td>
                          <td className="px-5 py-3.5 font-mono text-slate-500">{tx.reference}</td>
                          <td className={clsx('px-5 py-3.5 text-right font-black', tx.type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600')}>
                            {tx.type === 'CREDIT' ? '+' : '-'}{fmtMoney(tx.amount)}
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
      )}

      {/* TAB 5: ACCOUNT REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">From</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">To</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCSV}
                className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <Download size={14} /> Export CSV
              </button>
              <button
                onClick={handlePrintReport}
                className="h-10 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Printer size={14} /> Print / PDF
              </button>
            </div>
          </div>

          {reportFetching ? (
            <div className="p-12 text-center text-slate-400 text-sm">Generating account report...</div>
          ) : reportData ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Current Balance</p>
                  <p className="text-xl font-black text-slate-900 mt-1">{fmtMoney(reportData.summary?.currentBalance)}</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Total Inflows (Credits)</p>
                  <p className="text-xl font-black text-emerald-600 mt-1">{fmtMoney(reportData.summary?.totalCredits)}</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Total Outflows (Debits)</p>
                  <p className="text-xl font-black text-rose-600 mt-1">{fmtMoney(reportData.summary?.totalDebits)}</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Reconciliation Status</p>
                  <p className="text-sm font-black text-slate-800 mt-1">
                    {reportData.reportMeta?.reconciledCount || 0} Reconciled / {reportData.reportMeta?.unreconciledCount || 0} Pending
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100">
                  <h3 className="text-sm font-black text-slate-900">
                    Account Statement — {reportData.account?.accountName}
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[700px]">
                    <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                      <tr>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Reference</th>
                        <th className="px-5 py-3">Description</th>
                        <th className="px-5 py-3">Category</th>
                        <th className="px-5 py-3 text-right">Amount</th>
                        <th className="px-5 py-3 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {(reportData.transactions || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-slate-400 italic">No activity in this period.</td>
                        </tr>
                      ) : (
                        reportData.transactions.map((tx) => (
                          <tr key={tx.id}>
                            <td className="px-5 py-3.5 text-slate-600 font-semibold">{tx.date}</td>
                            <td className="px-5 py-3.5 font-mono text-slate-500">{tx.reference}</td>
                            <td className="px-5 py-3.5 font-bold text-slate-800">{tx.description}</td>
                            <td className="px-5 py-3.5 text-slate-500">{tx.category}</td>
                            <td className={clsx('px-5 py-3.5 text-right font-black', tx.type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600')}>
                              {tx.type === 'CREDIT' ? '+' : '-'}{fmtMoney(tx.amount)}
                            </td>
                            <td className="px-5 py-3.5 text-right font-bold text-slate-900">{fmtMoney(tx.balance)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* MODAL: CREATE / EDIT BANK ACCOUNT */}
      {showAccModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">
                {editingAcc ? 'Edit Bank Account' : 'Add Bank Account'}
              </h3>
              <button onClick={() => setShowAccModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="space-y-3.5">
              {companies.length > 0 && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Company</label>
                  <select
                    value={accForm.companyId}
                    onChange={(e) => setAccForm((p) => ({ ...p, companyId: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Bank Name</label>
                <input
                  type="text"
                  required
                  value={accForm.bankName}
                  onChange={(e) => setAccForm((p) => ({ ...p, bankName: e.target.value }))}
                  placeholder="e.g., RBC Royal Bank"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Account Name</label>
                <input
                  type="text"
                  required
                  value={accForm.accountName}
                  onChange={(e) => setAccForm((p) => ({ ...p, accountName: e.target.value }))}
                  placeholder="e.g., Operating Checking Account"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Account Number</label>
                  <input
                    type="text"
                    required
                    value={accForm.accountNumber}
                    onChange={(e) => setAccForm((p) => ({ ...p, accountNumber: e.target.value }))}
                    placeholder="****-4820"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Routing / Transit</label>
                  <input
                    type="text"
                    value={accForm.routingNumber}
                    onChange={(e) => setAccForm((p) => ({ ...p, routingNumber: e.target.value }))}
                    placeholder="003-10292"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  {editingAcc ? 'Current Balance' : 'Opening Balance'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={accForm.openingBalance}
                  onChange={(e) => setAccForm((p) => ({ ...p, openingBalance: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-bold outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAccModal(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingAcc || isUpdatingAcc}
                  className="h-10 px-5 rounded-xl bg-zinc-900 text-white text-xs font-bold cursor-pointer"
                >
                  {isCreatingAcc || isUpdatingAcc ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RECORD BANK TRANSACTION */}
      {showTxModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">Record Bookkeeping Entry</h3>
              <button onClick={() => setShowTxModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveTx} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Bank Account</label>
                <select
                  required
                  value={txForm.bankAccountId}
                  onChange={(e) => setTxForm((p) => ({ ...p, bankAccountId: e.target.value }))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.accountName}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Entry Type</label>
                  <select
                    value={txForm.type}
                    onChange={(e) => setTxForm((p) => ({ ...p, type: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                  >
                    <option value="DEPOSIT">Deposit (+)</option>
                    <option value="WITHDRAWAL">Withdrawal (-)</option>
                    <option value="EXPENSE">Expense (-)</option>
                    <option value="ADJUSTMENT">Adjustment (+)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={txForm.amount}
                    onChange={(e) => setTxForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder="0.00"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-bold outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={txForm.transactionDate}
                    onChange={(e) => setTxForm((p) => ({ ...p, transactionDate: e.target.value }))}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Category</label>
                  <input
                    type="text"
                    value={txForm.category}
                    onChange={(e) => setTxForm((p) => ({ ...p, category: e.target.value }))}
                    placeholder="e.g., Bank Fee, Utility"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Description</label>
                <input
                  type="text"
                  required
                  value={txForm.description}
                  onChange={(e) => setTxForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Enter transaction details"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Reference # (Optional)</label>
                <input
                  type="text"
                  value={txForm.referenceId}
                  onChange={(e) => setTxForm((p) => ({ ...p, referenceId: e.target.value }))}
                  placeholder="Check # or Ref ID"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTxModal(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingTx}
                  className="h-10 px-5 rounded-xl bg-zinc-900 text-white text-xs font-bold cursor-pointer"
                >
                  {isCreatingTx ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Bookkeeping;
