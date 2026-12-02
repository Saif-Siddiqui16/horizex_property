import React, { useState } from 'react';
import { Download, Eye, FileText, CheckCircle2, Clock, X, RefreshCw } from 'lucide-react';
import { Button } from '../../components/Button';
import { useGetTenantInvoicesQuery } from '../../store';
import api from '../../api/client';
import { popupAlert } from '../../utils/popup';

export const TenantInvoices = () => {
    const { data: rawInvoices = [], isLoading, isFetching, refetch } = useGetTenantInvoicesQuery();
    const [viewingInvoice, setViewingInvoice] = useState(null);

    const invoices = (Array.isArray(rawInvoices) ? rawInvoices : []).map(inv => ({
        ...inv,
        amount: typeof inv.amount === 'number' ? `$${inv.amount.toLocaleString('en-CA', { minimumFractionDigits: 2 })}` : inv.amount
    }));

    const handleDownload = async (inv) => {
        try {
            const res = await api.get(`/api/tenant/invoices/${inv.dbId}/download`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `invoice-${inv.id}.txt`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (e) {
            popupAlert('Download failed');
        }
    };

    return (
        <>
            <div className="space-y-6 anim-slide-up">
                <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/20">
                        <h3 className="font-black text-slate-800 text-lg">Invoice History</h3>
                        <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-slate-400">Showing {invoices.length} entries</span>
                            <button
                                onClick={() => refetch()}
                                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg transition-colors"
                                title="Refresh Invoices"
                            >
                                <RefreshCw size={16} className={isLoading || isFetching ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-slate-50">
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Invoice ID</th>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Month</th>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Due Date</th>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Amount</th>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Status</th>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-12 text-center text-slate-400 font-medium">
                                            Loading invoice history...
                                        </td>
                                    </tr>
                                ) : invoices.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-12 text-center text-slate-400 font-medium">
                                            No invoices found.
                                        </td>
                                    </tr>
                                ) : (
                                    invoices.map((inv) => (
                                        <tr key={inv.id} className="hover:bg-slate-50 transition-colors group">
                                            <td className="px-6 py-5 font-bold text-slate-700">{inv.id}</td>
                                            <td className="px-6 py-5 font-bold text-slate-800">{inv.month}</td>
                                            <td className="px-6 py-5 text-sm font-medium text-slate-500">{inv.date}</td>
                                            <td className="px-6 py-5">
                                                <div className="flex flex-col">
                                                    <span className="font-black text-slate-800">{inv.amount}</span>
                                                    {inv.status === 'Partial' && (
                                                        <span className="text-[10px] text-amber-600 font-bold uppercase tracking-tighter">
                                                            Balance: ${inv.balanceDue?.toLocaleString('en-CA')}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-tight border ${inv.status === 'Paid'
                                                    ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                                                    : 'bg-amber-50 text-amber-600 border-amber-100'
                                                    }`}>
                                                    {inv.status === 'Paid' ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                                                    {inv.status}
                                                </div>
                                            </td>
                                            <td className="px-6 py-5 text-right">
                                                <div className="flex items-center justify-end gap-2 outline-none">
                                                    <button
                                                        onClick={() => setViewingInvoice(inv)}
                                                        className="p-2 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-all"
                                                        title="View Invoice"
                                                    >
                                                        <Eye size={18} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDownload(inv)}
                                                        className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                                                        title="Download Invoice"
                                                    >
                                                        <Download size={18} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

            {/* INVOICE MODAL */}
            {viewingInvoice && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 anim-fade-in" onClick={() => setViewingInvoice(null)}>
                    <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl anim-zoom-in" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-50 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center">
                                    <FileText size={24} />
                                </div>
                                <div className="space-y-0.5">
                                    <h3 className="text-xl font-black text-slate-800">Invoice Details</h3>
                                    <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">{viewingInvoice.id}</p>
                                </div>
                            </div>
                            <button onClick={() => setViewingInvoice(null)} className="p-2 text-slate-400 hover:bg-slate-50 rounded-xl transition-all">
                                <X size={24} />
                            </button>
                        </div>
                        <div className="p-8 space-y-8">
                            <div className="grid grid-cols-2 gap-8">
                                <div className="space-y-1">
                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Billed To</p>
                                    <h4 className="font-bold text-slate-800 text-lg">{viewingInvoice.tenantName || 'Tenant'}</h4>
                                    <p className="text-sm text-slate-500 font-medium">{viewingInvoice.property || 'Property'}{viewingInvoice.unit ? ` — Unit ${viewingInvoice.unit}` : ''}</p>
                                </div>
                                <div className="space-y-1 text-right">
                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Issued By</p>
                                    <h4 className="font-bold text-slate-800 text-lg">{viewingInvoice.companyName || 'Property Management'}</h4>
                                    <p className="text-sm text-slate-500 font-medium">Administration</p>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-100 overflow-hidden">
                                <table className="w-full">
                                    <thead className="bg-slate-50 border-b border-slate-100">
                                        <tr>
                                            <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase text-left">Description</th>
                                            <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        <tr>
                                            <td className="px-6 py-4 font-bold text-slate-700">
                                                {viewingInvoice.category === 'RENT' ? `Monthly Rent - ${viewingInvoice.month}` : (viewingInvoice.category || `Charge - ${viewingInvoice.month}`)}
                                            </td>
                                            <td className="px-6 py-4 font-black text-slate-800 text-right">{viewingInvoice.amount}</td>
                                        </tr>
                                        {Number(viewingInvoice.serviceFees || 0) > 0 && (
                                            <tr>
                                                <td className="px-6 py-4 font-bold text-slate-700">Service Charges</td>
                                                <td className="px-6 py-4 font-black text-slate-800 text-right">${Number(viewingInvoice.serviceFees || 0).toLocaleString('en-CA', { minimumFractionDigits: 2 })}</td>
                                            </tr>
                                        )}
                                    </tbody>
                                    <tfoot className="bg-slate-50/50">
                                        <tr>
                                            <td className="px-6 py-4 font-black text-slate-800">Total Amount</td>
                                            <td className="px-6 py-4 font-black text-primary-600 text-lg text-right">{viewingInvoice.amount}</td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            <div className="flex gap-4">
                                <Button
                                    variant="secondary"
                                    className="flex-1 rounded-2xl py-4 h-auto font-bold"
                                    onClick={() => handleDownload(viewingInvoice)}
                                >
                                    Download Receipt
                                </Button>
                                {(viewingInvoice.status === 'Due' || viewingInvoice.status === 'Partial' || viewingInvoice.status === 'Overdue') && (
                                    <Button
                                        variant="primary"
                                        className="flex-1 rounded-2xl py-4 h-auto font-bold"
                                        onClick={() => window.location.href = '/tenant/payments'}
                                    >
                                        Pay Now
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};
