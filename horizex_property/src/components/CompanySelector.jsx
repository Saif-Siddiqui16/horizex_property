import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Briefcase, ChevronDown, Check } from 'lucide-react';
import { useGetCompaniesQuery, setCompanyContext } from '../store';

export const CompanySelector = () => {
    const dispatch = useDispatch();
    const effectiveCompanyId = useSelector((state) => state.auth?.effectiveCompanyId);
    const { data: companiesRaw = [] } = useGetCompaniesQuery();

    const companies = useMemo(() => {
        if (Array.isArray(companiesRaw) && companiesRaw.length > 0) {
            try {
                localStorage.setItem('cached_companies', JSON.stringify(companiesRaw));
                localStorage.removeItem('mock_companies');
            } catch (e) {}
            return companiesRaw;
        }
        try {
            const stored = localStorage.getItem('cached_companies') || localStorage.getItem('mock_companies');
            if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (e) {}
        return Array.isArray(companiesRaw) ? companiesRaw : [];
    }, [companiesRaw]);

    const [selectedId, setSelectedId] = useState(() => {
        return localStorage.getItem('global_selected_company_id') || '';
    });
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    // Synchronize default company selection on companies data load
    useEffect(() => {
        if (!companies || companies.length === 0) return;

        const saved = localStorage.getItem('global_selected_company_id') || effectiveCompanyId;
        const exists = saved && companies.some(c => c.id.toString() === saved.toString());

        if (exists) {
            setSelectedId(saved);
            dispatch(setCompanyContext(saved));
            localStorage.setItem('companyContext', saved);
        } else {
            setSelectedId('');
            dispatch(setCompanyContext(null));
            localStorage.setItem('global_selected_company_id', '');
            localStorage.setItem('companyContext', '');
        }
    }, [companies, dispatch]);

    // Keep state in sync with external storage/building changes
    useEffect(() => {
        const handleStorageChange = () => {
            const current = localStorage.getItem('global_selected_company_id') || '';
            setSelectedId(current);
            dispatch(setCompanyContext(current || null));
        };

        window.addEventListener('companyChanged', handleStorageChange);
        window.addEventListener('buildingChanged', handleStorageChange);
        window.addEventListener('storage', handleStorageChange);
        return () => {
            window.removeEventListener('companyChanged', handleStorageChange);
            window.removeEventListener('buildingChanged', handleStorageChange);
            window.removeEventListener('storage', handleStorageChange);
        };
    }, [dispatch]);

    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const selectCompany = (val) => {
        setSelectedId(val);
        setIsOpen(false);
        dispatch(setCompanyContext(val || null));
        localStorage.setItem('global_selected_company_id', val);
        localStorage.setItem('companyContext', val);
        // Reset building selection when switching company
        localStorage.setItem('global_selected_building_id', '');
        window.dispatchEvent(new Event('companyChanged'));
        window.dispatchEvent(new Event('buildingChanged'));
    };

    // If user has no company access (like basic Tenant), don't render.
    if (user.role === 'TENANT') return null;

    const selectedCompany = companies.find((c) => String(c.id) === String(selectedId));
    const displayLabel = selectedCompany ? selectedCompany.name : 'All Companies';

    return (
        <div ref={dropdownRef} className="relative w-[150px] sm:w-[195px] shrink-0">
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className="w-full h-9 flex items-center justify-between gap-2 px-3 py-1.5 bg-zinc-50 hover:bg-zinc-100/80 rounded-[var(--radius-md)] border border-zinc-200 transition-colors cursor-pointer outline-none"
            >
                <div className="flex items-center gap-2 min-w-0">
                    <Briefcase size={15} className="hidden sm:block text-zinc-400 shrink-0" />
                    <span className="text-zinc-800 font-semibold text-xs sm:text-sm truncate">
                        {displayLabel}
                    </span>
                </div>
                <ChevronDown
                    size={14}
                    className={`text-zinc-400 shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                />
            </button>

            {isOpen && (
                <div className="absolute left-0 mt-1.5 w-60 bg-white rounded-xl border border-zinc-200 shadow-lg py-1.5 z-50 max-h-64 overflow-y-auto">
                    <button
                        type="button"
                        onClick={() => selectCompany('')}
                        className={`w-full px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer ${
                            selectedId === ''
                                ? 'bg-blue-50 text-blue-700 font-semibold'
                                : 'text-zinc-700 hover:bg-zinc-50 font-medium'
                        }`}
                    >
                        <span className="truncate">All Companies</span>
                        {selectedId === '' && <Check size={14} className="shrink-0 text-blue-600" />}
                    </button>
                    {companies.map((c) => {
                        const isActive = String(selectedId) === String(c.id);
                        return (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => selectCompany(String(c.id))}
                                className={`w-full px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer ${
                                    isActive
                                        ? 'bg-blue-50 text-blue-700 font-semibold'
                                        : 'text-zinc-700 hover:bg-zinc-50 font-medium'
                                }`}
                            >
                                <span className="truncate">{c.name}</span>
                                {isActive && <Check size={14} className="shrink-0 text-blue-600" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default CompanySelector;
