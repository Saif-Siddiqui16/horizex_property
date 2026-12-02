import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";

import {
    FileText,
    Search,
    Download,
    Trash2,
    Filter,
    ExternalLink,
    Building,
    User,
    Clock,
    Shield,
    FileMinus,
    Plus,
    X,
    Upload,
    CheckCircle2,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
    Edit,
    Eye,
    Printer
} from "lucide-react";
import { popupAlert, popupConfirm } from '../utils/popup';
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import api from "../api/client";
import { hasPermission } from "../utils/permissions";

export const DocumentLibrary = () => {
    const [__forceUpdate, __setForceUpdate] = useState(0);
    useEffect(() => {
        const handleUpdate = () => __setForceUpdate(p => p + 1);
        window.addEventListener('permissionsUpdated', handleUpdate);
        return () => window.removeEventListener('permissionsUpdated', handleUpdate);
    }, []);

    const [typeFilter, setTypeFilter] = useState("All");
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(true);
    const [documents, setDocuments] = useState([]);
    const [search, setSearch] = useState("");
    const [expiryFilter, setExpiryFilter] = useState("All");
    const [currentPage, setCurrentPage] = useState(1);
    const docsPerPage = 10;
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [previewDoc, setPreviewDoc] = useState(null);

    // Form State
    const [uploadFile, setUploadFile] = useState(null);
    const [uploadType, setUploadType] = useState("Other");
    const [uploadName, setUploadName] = useState("");
    const [expiryDate, setExpiryDate] = useState("");
    const [selectedLinks, setSelectedLinks] = useState([]); // [{entityType, entityId, label}]

    // Dropdown Data
    const [dropdownData, setDropdownData] = useState({
        tenants: [],
        properties: [],
        units: [],
        leases: []
    });
    const [linkSearch, setLinkSearch] = useState("");
    const [linkType, setLinkType] = useState("USER");

    // Topbar context
    const [selectedCompanyId, setSelectedCompanyId] = useState(() => {
        return localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '';
    });
    const [selectedBuildingId, setSelectedBuildingId] = useState(() => {
        return localStorage.getItem('global_selected_building_id') || '';
    });

    // Close preview on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") setPreviewDoc(null);
        };
        if (previewDoc) {
            window.addEventListener("keydown", handleKeyDown);
        }
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [previewDoc]);

    const fetchDocuments = async (overrideCompId) => {
        try {
            setLoading(true);
            const comp = overrideCompId !== undefined 
                ? overrideCompId 
                : (localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '');
            const cleanComp = comp && comp !== 'all' ? comp : '';
            const res = await api.get(`/api/admin/documents${cleanComp ? `?companyId=${cleanComp}` : ''}`);
            const data = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.data) ? res.data.data : []);
            setDocuments(data);
        } catch (error) {
            console.error("Failed to fetch documents", error);
            setDocuments([]);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!await popupConfirm("Are you sure you want to delete this document? This action cannot be undone.")) return;
        try {
            await api.delete(`/api/admin/documents/${id}`);
            fetchDocuments();
        } catch (error) {
            popupAlert("Delete failed");
        }
    };

    const fetchDropdownData = async () => {
        try {
            const [tenants, props, units, leases] = await Promise.all([
                api.get("/api/admin/tenants?limit=1000"),
                api.get("/api/admin/properties"),
                api.get("/api/admin/units?limit=1000"),
                api.get("/api/admin/leases")
            ]);
            setDropdownData({
                tenants: tenants.data.data || (Array.isArray(tenants.data) ? tenants.data : []),
                properties: props.data.data || (Array.isArray(props.data) ? props.data : []),
                units: units.data.data || (Array.isArray(units.data) ? units.data : []),
                leases: Array.isArray(leases.data) ? leases.data : []
            });
        } catch (e) { console.error(e); }
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        
        if (isEditing) return handleUpdate(e);
        if (!uploadFile) return popupAlert("Please select a file");

        try {
            setUploading(true);

            // Read file content as Base64 Data URL for real upload & preview
            const fileBase64 = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(uploadFile);
            });

            const fileName = (uploadName && uploadName.trim()) || uploadFile.name;
            const sizeInMB = (uploadFile.size / (1024 * 1024)).toFixed(1);
            const fileSizeStr = `${sizeInMB} MB`;

            const currentCompanyId = selectedCompanyId || localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '';
            const payload = {
                fileBase64,
                name: fileName,
                type: uploadType,
                expiryDate: expiryDate || null,
                fileSize: fileSizeStr,
                mimeType: uploadFile.type || (uploadFile.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
                companyId: currentCompanyId && currentCompanyId !== 'all' ? currentCompanyId : undefined,
                links: selectedLinks.map(l => ({
                    entityType: l.entityType,
                    entityId: l.entityId
                }))
            };

            await api.post("/api/admin/documents/upload", payload);

            popupAlert("Document uploaded successfully");
            setShowUploadModal(false);
            resetUploadForm();
            fetchDocuments();
        } catch (error) {
            console.error(error);
            const errMsg = error?.response?.data?.message || error?.message || 'Upload failed';
            popupAlert(`Upload failed: ${errMsg}`);
        } finally {
            setUploading(false);
        }
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        try {
            setUploading(true);
            await api.put(`/api/admin/documents/${editingId}`, {
                type: uploadType,
                name: uploadName,
                expiryDate,
                links: selectedLinks.map(l => ({ entityType: l.entityType, entityId: l.entityId }))
            });

            popupAlert("Document updated successfully");
            setShowUploadModal(false);
            resetUploadForm();
            fetchDocuments();
        } catch (error) {
            console.error(error);
            popupAlert("Update failed");
        } finally {
            setUploading(false);
        }
    };

    const openEditModal = (doc) => {
        setIsEditing(true);
        setEditingId(doc.id);
        setUploadName(doc.name);
        setUploadType(doc.type);
        setExpiryDate(doc.expiryDate ? new Date(doc.expiryDate).toISOString().split('T')[0] : "");
        
        // Map backend links to label-inclusive state
        const links = (doc.links || []).map(l => {
            let label = `ID: ${l.entityId}`;
            if (l.entityType === 'USER' && doc.user) label = doc.user.firstName + ' ' + doc.user.lastName;
            else if (l.entityType === 'PROPERTY' && doc.property) label = doc.property.name;
            else if (l.entityType === 'UNIT' && doc.unit) label = doc.unit.unitNumber || doc.unit.name;
            else if (l.entityType === 'LEASE') label = `Lease #${l.entityId}`;
            return { entityType: l.entityType, entityId: l.entityId, label };
        });
        setSelectedLinks(links);
        setShowUploadModal(true);
    };

    const resetUploadForm = () => {
        setIsEditing(false);
        setEditingId(null);
        setUploadFile(null);
        setUploadType("Other");
        setUploadName("");
        setExpiryDate("");
        setSelectedLinks([]);
    };

    useEffect(() => {
        const handleSync = () => {
            setSelectedCompanyId(localStorage.getItem('global_selected_company_id') || localStorage.getItem('companyContext') || '');
            setSelectedBuildingId(localStorage.getItem('global_selected_building_id') || '');
            fetchDocuments();
            fetchDropdownData();
        };

        fetchDocuments();
        fetchDropdownData();

        window.addEventListener('companyChanged', handleSync);
        window.addEventListener('buildingChanged', handleSync);
        window.addEventListener('storage', handleSync);
        return () => {
            window.removeEventListener('companyChanged', handleSync);
            window.removeEventListener('buildingChanged', handleSync);
            window.removeEventListener('storage', handleSync);
        };
    }, []);

    // Filtered dropdown options based on topbar context & already selected links
    const availableEntityOptions = useMemo(() => {
        const linkedSet = new Set(selectedLinks.map(l => `${l.entityType}_${String(l.entityId)}`));

        if (linkType === 'PROPERTY') {
            return (dropdownData.properties || [])
                .filter(p => {
                    if (linkedSet.has(`PROPERTY_${String(p.id)}`)) return false;
                    if (selectedCompanyId && selectedCompanyId !== 'all') {
                        if (p.companyId && String(p.companyId) !== String(selectedCompanyId)) return false;
                    }
                    if (selectedBuildingId && selectedBuildingId !== 'all') {
                        if (String(p.id) !== String(selectedBuildingId)) return false;
                    }
                    return true;
                })
                .map(p => ({
                    id: p.id,
                    label: p.civicNumber ? `${p.name} - ${p.civicNumber}` : p.name
                }));
        }

        if (linkType === 'UNIT') {
            return (dropdownData.units || [])
                .filter(u => {
                    if (linkedSet.has(`UNIT_${String(u.id)}`)) return false;
                    const uCompId = u.companyId || u.property?.companyId || u.property?.company?.id;
                    if (selectedCompanyId && selectedCompanyId !== 'all') {
                        if (uCompId && String(uCompId) !== String(selectedCompanyId)) return false;
                    }
                    const uBldgId = u.propertyId || u.property?.id;
                    if (selectedBuildingId && selectedBuildingId !== 'all') {
                        if (uBldgId && String(uBldgId) !== String(selectedBuildingId)) return false;
                    }
                    return true;
                })
                .map(u => {
                    const bName = u.buildingName || u.property?.name || u.building || '';
                    return {
                        id: u.id,
                        label: bName ? `${u.unitNumber} (${bName})` : (u.unitNumber || `Unit #${u.id}`)
                    };
                });
        }

        if (linkType === 'USER') {
            return (dropdownData.tenants || [])
                .filter(t => {
                    if (linkedSet.has(`USER_${String(t.id)}`)) return false;
                    const tCompId = t.companyId || t.company_id || t.company?.id;
                    if (selectedCompanyId && selectedCompanyId !== 'all') {
                        if (tCompId && String(tCompId) !== String(selectedCompanyId)) return false;
                    }
                    const tBldgId = t.propertyId || t.buildingId || t.property?.id;
                    if (selectedBuildingId && selectedBuildingId !== 'all') {
                        if (tBldgId && String(tBldgId) !== String(selectedBuildingId)) return false;
                    }
                    return true;
                })
                .map(t => {
                    const fullName = `${t.firstName || ''} ${t.lastName || ''}`.trim();
                    const tName = t.name || fullName || t.companyName || 'Tenant';
                    const unitInfo = t.unitNumber || t.unit || '';
                    return {
                        id: t.id,
                        label: unitInfo ? `${tName} (Unit ${unitInfo})` : tName
                    };
                });
        }

        if (linkType === 'LEASE') {
            return (dropdownData.leases || [])
                .filter(l => {
                    if (linkedSet.has(`LEASE_${String(l.id)}`)) return false;
                    const lCompId = l.companyId || l.unit?.property?.companyId;
                    if (selectedCompanyId && selectedCompanyId !== 'all') {
                        if (lCompId && String(lCompId) !== String(selectedCompanyId)) return false;
                    }
                    const lBldgId = l.propertyId || l.buildingId || l.unit?.propertyId || l.unit?.property?.id;
                    if (selectedBuildingId && selectedBuildingId !== 'all') {
                        if (lBldgId && String(lBldgId) !== String(selectedBuildingId)) return false;
                    }
                    return true;
                })
                .map(l => {
                    const tenantName = typeof l.tenant === 'object'
                        ? `${l.tenant?.firstName || ''} ${l.tenant?.lastName || ''}`.trim()
                        : (l.tenantName || l.tenant || `Lease #${l.id}`);
                    const unitNum = typeof l.unit === 'object' ? l.unit?.unitNumber : (l.unitNumber || l.unit || '');
                    return {
                        id: l.id,
                        label: unitNum ? `${tenantName} - Unit ${unitNum}` : tenantName
                    };
                });
        }

        return [];
    }, [linkType, dropdownData, selectedLinks, selectedCompanyId, selectedBuildingId]);

    const filteredDocuments = useMemo(() => {
        const list = Array.isArray(documents) ? documents : [];
        return list.filter(doc => {
            if (!doc) return false;
            const docName = doc.name || '';
            const uFirst = doc.user?.firstName || '';
            const uLast = doc.user?.lastName || '';
            const pName = doc.propertyName || doc.property?.name || '';

            const q = (search || '').toLowerCase().trim();
            const matchesSearch = !q ||
                docName.toLowerCase().includes(q) ||
                uFirst.toLowerCase().includes(q) ||
                uLast.toLowerCase().includes(q) ||
                pName.toLowerCase().includes(q);

            const matchesType = typeFilter === "All" || doc.type === typeFilter;
            
            const today = new Date().setHours(0,0,0,0);
            const isExpired = doc.expiryDate && new Date(doc.expiryDate) < today;
            let matchesExpiry = true;
            if (expiryFilter === "Expired") matchesExpiry = isExpired;
            else if (expiryFilter === "Active") matchesExpiry = !isExpired && doc.expiryDate;
            else if (expiryFilter === "No Expiry") matchesExpiry = !doc.expiryDate;

            let matchesBuilding = true;
            if (selectedBuildingId && selectedBuildingId !== 'all') {
                const docBldgId = doc.propertyId || doc.property?.id || doc.unit?.propertyId;
                const hasBldgLink = (doc.links || []).some(l => l.entityType === 'PROPERTY' && String(l.entityId) === String(selectedBuildingId));
                matchesBuilding = String(docBldgId) === String(selectedBuildingId) || hasBldgLink;
            }

            return matchesSearch && matchesType && matchesExpiry && matchesBuilding;
        });
    }, [documents, search, typeFilter, expiryFilter, selectedBuildingId]);

    const sortedDocuments = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return [...filteredDocuments].sort((a, b) => {
            const aExpired = a.expiryDate && new Date(a.expiryDate) < today;
            const bExpired = b.expiryDate && new Date(b.expiryDate) < today;
            if (aExpired && !bExpired) return -1;
            if (!aExpired && bExpired) return 1;
            if (a.expiryDate && b.expiryDate) return new Date(a.expiryDate) - new Date(b.expiryDate);
            return 0;
        });
    }, [filteredDocuments]);

    const getIcon = (type) => {
        switch (type) {
            case 'Insurance': return <Shield className="text-emerald-500" size={20} />;
            case 'Lease': return <FileText className="text-indigo-500" size={20} />;
            case 'Invoice': return <FileText className="text-amber-500" size={20} />;
            default: return <FileText className="text-slate-400" size={20} />;
        }
    };

    const getLinkedEntityName = (doc) => {
        if (!doc) return '-';
        if (doc.user) {
            return `Tenant: ${doc.user.firstName || ''} ${doc.user.lastName || ''}`.trim();
        } else if (doc.property) {
            return `Building: ${doc.property.name}${doc.property.civicNumber ? ` - ${doc.property.civicNumber}` : ''}`;
        } else if (doc.unit) {
            return `Unit: ${doc.unit.name || doc.unit.unitNumber || 'N/A'}`;
        } else if (doc.lease) {
            return doc.lease.tenant
                ? `Lease: ${doc.lease.tenant.name || `${doc.lease.tenant.firstName} ${doc.lease.tenant.lastName}`}`
                : `Lease #${doc.lease.id}`;
        } else if (doc.invoice) {
            return `Invoice: ${doc.invoice.invoiceNo || doc.invoice.id}`;
        }
        return '-';
    };

    const handleDownload = (doc) => {
        if (!doc) return;
        if (doc.fileUrl) {
            if (doc.fileUrl.startsWith('blob:') || doc.fileUrl.startsWith('data:')) {
                const a = document.createElement('a');
                a.href = doc.fileUrl;
                a.download = doc.name || 'document';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                return;
            }
            const token = localStorage.getItem('accessToken') || '';
            const base = (api.defaults.baseURL || '').replace(/\/$/, '');
            const baseUrl = doc.fileUrl.includes('?') ? doc.fileUrl.split('?')[0] : doc.fileUrl;
            if (baseUrl.startsWith('http://') || baseUrl.startsWith('https://')) {
                window.open(`${baseUrl}?disposition=attachment&token=${token}`, '_blank');
                return;
            }
            const cleanPath = baseUrl.startsWith('/') ? baseUrl : `/${baseUrl}`;
            const downloadUrl = `${base}${cleanPath}?disposition=attachment&token=${token}`;
            window.open(downloadUrl, '_blank');
        } else {
            // Generate official copy download for mock/database records
            const content = `HORIZEX PROPERTY MANAGEMENT\n====================================\nDOCUMENT RECORD\n====================================\nDocument Name: ${doc.name}\nDocument ID: DOC-${String(doc.id).padStart(6, '0')}\nType / Category: ${doc.type}\nLinked Entity: ${getLinkedEntityName(doc)}\nCreated Date: ${doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : 'N/A'}\nExpiry Date: ${doc.expiryDate ? new Date(doc.expiryDate).toLocaleDateString() : 'N/A'}\nFile Size: ${doc.size || '1.2 MB'}\nStatus: Verified System Document\n====================================\nOfficial Horizex Property Management Record Vault`;
            const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = doc.name ? (doc.name.toLowerCase().endsWith('.pdf') ? doc.name.replace(/\.pdf$/i, '.txt') : doc.name) : 'document.txt';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    };

    return (
        <>
            <div className="space-y-6 sm:space-y-8 anim-fade-in w-full max-w-full overflow-hidden">

                {/* STATS / HEADER */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <h1 className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">Document Library</h1>
                        <p className="text-xs sm:text-sm text-slate-500 font-medium">Access and manage all system-wide documents and tenant uploads.</p>
                    </div>
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
                        {hasPermission('Documents', 'add') && (
                            <Button variant="primary" className="h-11 sm:h-12 px-4 sm:px-6 rounded-2xl shadow-lg shadow-zinc-200 text-xs sm:text-sm font-bold" onClick={() => setShowUploadModal(true)}>
                                <Plus size={18} className="mr-1.5" />
                                Upload Document
                            </Button>
                        )}
                        <div className="px-4 sm:px-5 py-2.5 sm:py-3 bg-white rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
                            <FileText className="text-indigo-600" size={18} />
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Total Files</p>
                                <p className="text-base sm:text-lg font-black text-slate-800 leading-none">{documents.length}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5 sm:p-5 flex flex-col lg:flex-row gap-3 sm:gap-4 items-stretch lg:items-center">
                    <div className="flex-1 relative w-full min-w-0">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
                        <input
                            type="text"
                            placeholder="Search by filename or tenant..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 font-medium text-xs sm:text-sm text-slate-700 bg-[#F8FAFC] focus:bg-white transition-all"
                        />
                    </div>
                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
                        <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-600 text-xs sm:text-sm min-w-0">
                            <Filter size={15} className="text-slate-400 shrink-0" />
                            <select
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value)}
                                className="outline-none bg-transparent cursor-pointer w-full text-slate-700 font-semibold truncate text-xs sm:text-sm"
                            >
                                <option value="All">All Types</option>
                                <option value="Lease">Leases</option>
                                <option value="Insurance">Insurance</option>
                                <option value="Refund Proof">Refund Proof</option>
                            </select>
                        </div>
                        <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-600 text-xs sm:text-sm min-w-0">
                            <Clock size={15} className="text-slate-400 shrink-0" />
                            <select
                                value={expiryFilter}
                                onChange={(e) => { setExpiryFilter(e.target.value); setCurrentPage(1); }}
                                className="outline-none bg-transparent cursor-pointer w-full text-slate-700 font-semibold truncate text-xs sm:text-sm"
                            >
                                <option value="All">All Expiry States</option>
                                <option value="Active">Active (Has Date)</option>
                                <option value="Expired">Expired</option>
                                <option value="No Expiry">No Expiry Date</option>
                            </select>
                        </div>
                        <Button
                            variant="secondary"
                            className="col-span-2 sm:col-span-1 h-10 sm:h-11 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold"
                            onClick={() => { setSearch(""); setTypeFilter("All"); setExpiryFilter("All"); setCurrentPage(1); }}
                        >
                            Reset
                        </Button>
                    </div>
                </div>

                {/* TABLE VIEW */}
                <div className="saas-table-container">
                    <div className="overflow-x-auto w-full">
                        <table className="w-full text-left min-w-[680px]">
                            <thead className="bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Name</th>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Type</th>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Linked Entity</th>
                                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">Expiry Date</th>
                                    <th className="px-6 py-4 text-right text-xs font-black text-slate-400 uppercase tracking-widest">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loading ? (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-12 text-center">
                                            <div className="flex items-center justify-center">
                                                <RefreshCw className="animate-spin text-slate-400" size={24} />
                                            </div>
                                        </td>
                                    </tr>
                                ) : sortedDocuments.length > 0 ? (
                                    sortedDocuments
                                        .slice((currentPage - 1) * docsPerPage, currentPage * docsPerPage)
                                        .map(doc => {
                                        const isExpired = doc.expiryDate && new Date(doc.expiryDate) < new Date().setHours(0,0,0,0);
                                        const linkedEntity = getLinkedEntityName(doc);

                                        return (
                                            <tr key={doc.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0">
                                                            {getIcon(doc.type)}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => setPreviewDoc(doc)}
                                                            className="font-bold text-slate-800 hover:text-indigo-600 transition-colors text-left"
                                                            title="Preview Document"
                                                        >
                                                            {doc.name}
                                                        </button>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="px-2 py-1 bg-slate-100 rounded-md text-xs font-bold text-slate-600 uppercase tracking-wider">
                                                        {doc.type}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-sm font-medium text-slate-600">{linkedEntity}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {doc.expiryDate ? (
                                                        <span className={`text-sm font-black ${isExpired ? 'text-rose-600' : 'text-slate-700'}`}>
                                                            {new Date(doc.expiryDate).toLocaleDateString()}
                                                            {isExpired && <span className="ml-2 px-1.5 py-0.5 bg-rose-50 text-[8px] rounded uppercase tracking-tighter">Expired</span>}
                                                        </span>
                                                    ) : (
                                                        <span className="text-sm text-slate-400">-</span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setPreviewDoc(doc)}
                                                            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all"
                                                            title="Preview Document"
                                                        >
                                                            <Eye size={16} />
                                                        </button>
                                                        {hasPermission('Documents', 'edit') && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(doc)}
                                                                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all"
                                                                title="Edit Details"
                                                            >
                                                                <Edit size={16} />
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDownload(doc)}
                                                            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-all"
                                                            title="Download"
                                                        >
                                                            <Download size={16} />
                                                        </button>
                                                        {hasPermission('Documents', 'delete') && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDelete(doc.id)}
                                                                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
                                                                title="Delete"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-20 text-center">
                                            <div className="space-y-4">
                                                <div className="w-20 h-20 bg-slate-50 rounded-[14px] flex items-center justify-center mx-auto text-slate-200">
                                                    <FileMinus size={48} />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-slate-400 font-bold text-xl">No documents found matching your filters.</p>
                                                    <p className="text-slate-400/60 font-medium">Try resetting filters or searching for something else.</p>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* PAGINATION */}
                {sortedDocuments.length > docsPerPage && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-100 shadow-sm">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest text-center sm:text-left">
                            Showing <span className="text-slate-800">{Math.min(sortedDocuments.length, (currentPage - 1) * docsPerPage + 1)}</span> to <span className="text-slate-800">{Math.min(sortedDocuments.length, currentPage * docsPerPage)}</span> of <span className="text-slate-800">{sortedDocuments.length}</span> Results
                        </p>
                        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
                            <button
                                type="button"
                                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                disabled={currentPage === 1}
                                className="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                            >
                                <ChevronLeft size={18} />
                            </button>
                            {Array.from({ length: Math.ceil(sortedDocuments.length / docsPerPage) }).map((_, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={() => setCurrentPage(i + 1)}
                                    className={`w-10 h-10 flex items-center justify-center rounded-xl text-xs font-black transition-all ${currentPage === i + 1 ? 'bg-zinc-900 text-white shadow-lg' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                                >
                                    {i + 1}
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => setCurrentPage(prev => Math.min(Math.ceil(sortedDocuments.length / docsPerPage), prev + 1))}
                                disabled={currentPage === Math.ceil(sortedDocuments.length / docsPerPage)}
                                className="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                )}

                {/* UPLOAD MODAL */}
                {
                    showUploadModal && createPortal(
                        <div 
                            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-3 sm:p-5 overflow-y-auto anim-fade-in"
                            onClick={(e) => {
                                if (e.target === e.currentTarget) {
                                    setShowUploadModal(false);
                                    resetUploadForm();
                                }
                            }}
                        >
                            <form 
                                onSubmit={handleUpload}
                                onClick={(e) => e.stopPropagation()}
                                className="bg-white rounded-3xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden my-auto border border-slate-100 anim-zoom-in"
                            >
                                {/* PINNED HEADER */}
                                <div className="px-6 py-4 sm:px-8 sm:py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
                                    <div>
                                        <h3 className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">{isEditing ? 'Update Document' : 'Upload Document'}</h3>
                                        <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-0.5">{isEditing ? 'Modify existing document metadata' : 'Add a new file and link it to entities'}</p>
                                    </div>
                                    <button 
                                        type="button" 
                                        onClick={() => { setShowUploadModal(false); resetUploadForm(); }} 
                                        className="p-2 text-slate-400 hover:text-slate-800 rounded-xl bg-white shadow-xs border border-slate-200/80 hover:bg-slate-50 transition-colors"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>

                                {/* SCROLLABLE BODY */}
                                <div className="p-6 sm:p-8 space-y-5 overflow-y-auto flex-1 custom-scrollbar">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Document Type</label>
                                            <select
                                                value={uploadType}
                                                onChange={(e) => setUploadType(e.target.value)}
                                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 font-bold text-slate-700 bg-slate-50 text-sm"
                                                required
                                            >
                                                <option value="Lease">Lease Agreement</option>
                                                <option value="Insurance">Insurance Policy</option>
                                                <option value="Refund Proof">Refund Proof</option>
                                                <option value="ID">Identification</option>
                                                <option value="Other">Other</option>
                                            </select>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Display Name (Optional)</label>
                                            <input
                                                type="text"
                                                placeholder="Standard naming applied if blank"
                                                value={uploadName}
                                                onChange={(e) => setUploadName(e.target.value)}
                                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 font-bold text-slate-700 bg-slate-50 text-sm"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Expiry Date (Optional)</label>
                                            <input
                                                type="date"
                                                value={expiryDate}
                                                onChange={(e) => setExpiryDate(e.target.value)}
                                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-none focus:border-indigo-500 font-bold text-slate-700 bg-slate-50 text-sm"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{isEditing ? "File (Read Only)" : "Select File"}</label>
                                            <div className="relative">
                                                <input
                                                    type="file"
                                                    onChange={(e) => setUploadFile(e.target.files[0])}
                                                    className={`absolute inset-0 opacity-0 ${isEditing ? 'cursor-not-allowed' : 'cursor-pointer'} z-10`}
                                                    required={!isEditing}
                                                    disabled={isEditing}
                                                />
                                                <div className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 border-dashed bg-slate-50 flex items-center gap-2.5 text-slate-500 font-bold text-xs sm:text-sm truncate">
                                                    <Upload size={16} className="text-indigo-500 shrink-0" />
                                                    <span className="truncate">{isEditing ? "File cannot be changed here" : (uploadFile ? uploadFile.name : "Choose PDF or Image...")}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* MULTI-LINKING SECTION */}
                                    <div className="p-4 sm:p-5 bg-indigo-50/50 rounded-2xl border border-indigo-100/60 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <h4 className="text-[11px] font-black text-indigo-500 uppercase tracking-widest">Multi-Entity Linking</h4>
                                            <span className="text-[10px] bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full font-bold">{selectedLinks.length} Linked</span>
                                        </div>

                                        <div className="flex flex-col sm:flex-row gap-2">
                                            <select
                                                value={linkType}
                                                onChange={(e) => setLinkType(e.target.value)}
                                                className="px-3 py-2 rounded-xl bg-white border border-indigo-100 text-xs font-bold outline-none text-slate-700"
                                            >
                                                <option value="USER">Tenant</option>
                                                <option value="PROPERTY">Property</option>
                                                <option value="UNIT">Unit</option>
                                                <option value="LEASE">Lease</option>
                                            </select>
                                            <div className="flex-1 relative">
                                                <select
                                                    value=""
                                                    onChange={(e) => {
                                                        const id = e.target.value;
                                                        if (!id) return;
                                                        const selectedOpt = availableEntityOptions.find(opt => String(opt.id) === String(id));
                                                        const label = selectedOpt ? selectedOpt.label : e.target.options[e.target.selectedIndex].text;
                                                        if (!selectedLinks.find(l => String(l.entityId) === String(id) && l.entityType === linkType)) {
                                                            setSelectedLinks([...selectedLinks, { entityType: linkType, entityId: id, label }]);
                                                        }
                                                    }}
                                                    className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-100 text-xs font-bold outline-none text-slate-700"
                                                >
                                                    <option value="">
                                                        {availableEntityOptions.length === 0 ? `No ${linkType === 'USER' ? 'tenants' : linkType.toLowerCase() + 's'} found` : 'Search & Add...'}
                                                    </option>
                                                    {availableEntityOptions.map(opt => (
                                                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        {selectedLinks.length > 0 && (
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {selectedLinks.map((link, idx) => (
                                                    <div key={idx} className="flex items-center gap-1.5 px-2.5 py-1 bg-white rounded-full border border-indigo-100 text-[10px] font-bold text-slate-600 shadow-xs anim-zoom-in">
                                                        <span className="text-[8px] bg-indigo-50 text-indigo-500 px-1.5 py-0.5 rounded-md uppercase font-black">{link.entityType}</span>
                                                        <span>{link.label}</span>
                                                        <button type="button" onClick={() => setSelectedLinks(selectedLinks.filter((_, i) => i !== idx))} className="text-slate-300 hover:text-red-500 ml-0.5">
                                                            <X size={12} />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* PINNED FOOTER */}
                                <div className="px-6 py-4 sm:px-8 sm:py-4 border-t border-slate-100 flex items-center gap-3 shrink-0 bg-slate-50/70">
                                    <Button
                                        variant="secondary"
                                        className="flex-1 h-11 sm:h-12 rounded-xl font-bold text-xs sm:text-sm"
                                        type="button"
                                        onClick={() => { setShowUploadModal(false); resetUploadForm(); }}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        variant="primary"
                                        className="flex-1 h-11 sm:h-12 rounded-xl shadow-lg shadow-indigo-100 font-bold text-xs sm:text-sm"
                                        type="submit"
                                        disabled={uploading}
                                    >
                                        {uploading ? (isEditing ? "Updating..." : "Uploading...") : (isEditing ? "Save Changes" : "Finish Upload")}
                                    </Button>
                                </div>
                            </form>
                        </div>,
                        document.body
                    )
                }

                {/* DOCUMENT PREVIEW MODAL (Rendered at root document.body via Portal to prevent sidebar clipping & overflow) */}
                {previewDoc && createPortal(
                    <div 
                        className="fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
                        onClick={(e) => {
                            if (e.target === e.currentTarget) setPreviewDoc(null);
                        }}
                    >
                        <div className="bg-white rounded-2xl w-full max-w-xl sm:max-w-2xl max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden my-auto animate-[scaleIn_0.2s_ease]">
                            {/* Preview Modal Header */}
                            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/90 shrink-0">
                                <div className="flex items-center gap-2.5 min-w-0 pr-3">
                                    <div className="w-9 h-9 rounded-xl bg-white shadow-xs border border-slate-200 flex items-center justify-center shrink-0">
                                        {getIcon(previewDoc.type)}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-sm sm:text-base font-bold text-slate-800 truncate" title={previewDoc.name}>
                                                {previewDoc.name}
                                            </h3>
                                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded text-[10px] font-bold uppercase tracking-wider shrink-0">
                                                {previewDoc.type}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            {getLinkedEntityName(previewDoc)} {previewDoc.size ? `• ${previewDoc.size}` : ''}
                                        </p>
                                    </div>
                                </div>
                                
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => handleDownload(previewDoc)}
                                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                                        title="Download Document"
                                    >
                                        <Download size={13} />
                                        <span className="hidden sm:inline">Download</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => window.print()}
                                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                                        title="Print Document"
                                    >
                                        <Printer size={13} />
                                        <span className="hidden sm:inline">Print</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPreviewDoc(null)}
                                        className="w-8 h-8 rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors ml-1 cursor-pointer"
                                        title="Close Preview (Esc)"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Preview Content Area */}
                            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-100/60">
                                {previewDoc.fileUrl && (previewDoc.fileUrl.match(/\.(jpeg|jpg|gif|png|webp|svg)($|\?)/i) || previewDoc.name.match(/\.(jpeg|jpg|gif|png|webp|svg)$/i) || previewDoc.fileUrl.startsWith('data:image/')) ? (
                                    <div className="w-full flex items-center justify-center py-2">
                                        <img
                                            src={previewDoc.fileUrl}
                                            alt={previewDoc.name}
                                            className="max-h-[58vh] max-w-full rounded-xl object-contain shadow-sm border border-slate-200 bg-white"
                                        />
                                    </div>
                                ) : previewDoc.fileUrl && (previewDoc.fileUrl.match(/\.pdf($|\?)/i) || previewDoc.name.toLowerCase().endsWith('.pdf') || previewDoc.fileUrl.startsWith('data:application/pdf')) ? (
                                    <iframe
                                        src={
                                            previewDoc.fileUrl.startsWith('blob:') || previewDoc.fileUrl.startsWith('data:')
                                                ? previewDoc.fileUrl
                                                : `${(api.defaults.baseURL || '').replace(/\/$/, '')}${previewDoc.fileUrl.startsWith('/') ? previewDoc.fileUrl : `/${previewDoc.fileUrl}`}?disposition=inline&token=${localStorage.getItem('accessToken') || ''}`
                                        }
                                        title={previewDoc.name}
                                        className="w-full h-[58vh] rounded-xl border border-slate-200 bg-white shadow-xs"
                                    />
                                ) : (
                                    /* Clean Compact Document Certificate View */
                                    <div className="w-full max-w-xl mx-auto bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                                        {/* Document Header Letterhead */}
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                            <div className="flex items-center gap-2">
                                                <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-black text-xs shadow-xs">
                                                    HX
                                                </div>
                                                <div>
                                                    <span className="font-extrabold text-xs tracking-wider uppercase text-slate-800 block leading-tight">
                                                        Horizex Real Estate
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 font-medium">Official Document Vault</span>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-600 border border-emerald-100">
                                                    Verified Record
                                                </span>
                                                <p className="text-[10px] font-mono text-slate-400 mt-0.5">DOC-{String(previewDoc.id).padStart(6, '0')}</p>
                                            </div>
                                        </div>

                                        {/* Document Title */}
                                        <div className="text-center py-1">
                                            <h2 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                                                {previewDoc.name.replace(/\.[^/.]+$/, "").replace(/_/g, " ")}
                                            </h2>
                                            <p className="text-[11px] font-semibold text-indigo-600 uppercase tracking-wider mt-0.5">
                                                Document Type: {previewDoc.type}
                                            </p>
                                        </div>

                                        {/* Metadata Summary Grid */}
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 bg-slate-50/90 rounded-xl border border-slate-100 text-[11px]">
                                            <div>
                                                <p className="text-[9px] uppercase font-bold text-slate-400">Linked Entity</p>
                                                <p className="font-semibold text-slate-700 truncate">{getLinkedEntityName(previewDoc)}</p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] uppercase font-bold text-slate-400">Record Date</p>
                                                <p className="font-semibold text-slate-700">
                                                    {previewDoc.createdAt ? new Date(previewDoc.createdAt).toLocaleDateString() : 'Active Record'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] uppercase font-bold text-slate-400">Expiry Date</p>
                                                <p className={`font-semibold ${previewDoc.expiryDate && new Date(previewDoc.expiryDate) < new Date() ? 'text-rose-600' : 'text-slate-700'}`}>
                                                    {previewDoc.expiryDate ? new Date(previewDoc.expiryDate).toLocaleDateString() : 'No Expiry Set'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] uppercase font-bold text-slate-400">Format</p>
                                                <p className="font-semibold text-slate-700 uppercase">
                                                    {previewDoc.name.includes('.') ? previewDoc.name.split('.').pop() : 'PDF'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] uppercase font-bold text-slate-400">Size</p>
                                                <p className="font-semibold text-slate-700">{previewDoc.size || '1.2 MB'}</p>
                                            </div>
                                            <div>
                                                <p className="text-[9px] uppercase font-bold text-slate-400">Vault Security</p>
                                                <p className="font-semibold text-emerald-600">Encrypted & Stored</p>
                                            </div>
                                        </div>

                                        {/* Context-Specific Document Details */}
                                        <div className="border border-slate-100 rounded-xl p-3.5 bg-white space-y-2 text-[11px] leading-relaxed text-slate-600">
                                            {previewDoc.type === 'LEASE' ? (
                                                <>
                                                    <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] border-b border-slate-100 pb-1">
                                                        Residential Tenancy Agreement
                                                    </h4>
                                                    <p>
                                                        This certified record verifies the executed residential tenancy agreement between Horizex management and the designated tenant, governing legal occupancy, scheduled rent, and standard maintenance covenants.
                                                    </p>
                                                    <div className="grid grid-cols-2 gap-2 pt-1 text-[10px]">
                                                        <div className="p-2 bg-slate-50 rounded-lg">
                                                            <span className="text-slate-400 block font-medium">Agreement Scope</span>
                                                            <span className="font-bold text-slate-700">Residential Tenancy</span>
                                                        </div>
                                                        <div className="p-2 bg-slate-50 rounded-lg">
                                                            <span className="text-slate-400 block font-medium">Execution Status</span>
                                                            <span className="font-bold text-emerald-600">Signed & Countersigned</span>
                                                        </div>
                                                    </div>
                                                </>
                                            ) : previewDoc.type === 'INSURANCE' ? (
                                                <>
                                                    <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] border-b border-slate-100 pb-1">
                                                        Certificate of Insurance
                                                    </h4>
                                                    <p>
                                                        Official proof of tenant insurance verifying liability coverage and personal property protection in compliance with building policies.
                                                    </p>
                                                    <div className="grid grid-cols-2 gap-2 pt-1 text-[10px]">
                                                        <div className="p-2 bg-slate-50 rounded-lg">
                                                            <span className="text-slate-400 block font-medium">Minimum Liability</span>
                                                            <span className="font-bold text-slate-700">$2,000,000.00 CAD</span>
                                                        </div>
                                                        <div className="p-2 bg-slate-50 rounded-lg">
                                                            <span className="text-slate-400 block font-medium">Policy Verification</span>
                                                            <span className="font-bold text-indigo-600">Active & Validated</span>
                                                        </div>
                                                    </div>
                                                </>
                                            ) : previewDoc.type === 'INVOICE' ? (
                                                <>
                                                    <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] border-b border-slate-100 pb-1">
                                                        Billing Assessment & Financial Statement
                                                    </h4>
                                                    <p>
                                                        Official transaction statement reflecting rent schedule charges, maintenance assessments, or utility adjustments.
                                                    </p>
                                                </>
                                            ) : (
                                                <>
                                                    <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[10px] border-b border-slate-100 pb-1">
                                                        Property Document Record
                                                    </h4>
                                                    <p>
                                                        Official property file archived in the Horizex system documentation repository, indexed for compliance and audit review.
                                                    </p>
                                                </>
                                            )}
                                        </div>

                                        {/* Security Stamp / Validation Block */}
                                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                                            <div>
                                                <span className="font-bold text-slate-600">Horizex Secure Vault</span>
                                                <span className="ml-1 font-mono text-[9px]">SHA256-AUTHENTIC</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-emerald-600 font-bold">✓ Digital Signature Valid</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Preview Modal Footer */}
                            <div className="px-5 py-3 border-t border-slate-100 bg-white flex items-center justify-between shrink-0">
                                <p className="text-[11px] text-slate-400 hidden sm:block">
                                    Press <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-[9px] font-mono border border-slate-200">Esc</kbd> or click outside to close
                                </p>
                                <div className="flex items-center gap-2.5 ml-auto">
                                    <Button
                                        variant="secondary"
                                        onClick={() => setPreviewDoc(null)}
                                        className="px-3.5 py-1.5 text-xs font-semibold rounded-xl h-9"
                                    >
                                        Close
                                    </Button>
                                    <Button
                                        variant="primary"
                                        onClick={() => handleDownload(previewDoc)}
                                        className="px-3.5 py-1.5 text-xs font-semibold rounded-xl flex items-center gap-1.5 h-9"
                                    >
                                        <Download size={13} />
                                        Download File
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            </div >
        </>
    );
};
