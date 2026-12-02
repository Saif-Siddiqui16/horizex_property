import React, { useState, useEffect, useRef } from 'react';
import api from '../api/client';
import { Building2, ChevronDown, Check } from 'lucide-react';

export const BuildingSelector = () => {
    const [buildings, setBuildings] = useState([]);
    const [selectedId, setSelectedId] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchBuildings = async () => {
        try {
            // Read properties from API first to be fresh and accurate
            let allProps = [];
            try {
                const res = await api.get('/api/admin/properties');
                allProps = Array.isArray(res.data?.data) ? res.data.data : (Array.isArray(res.data) ? res.data : []);
                if (allProps.length > 0) {
                    localStorage.setItem('cached_properties', JSON.stringify(allProps));
                    localStorage.removeItem('mock_properties');
                }
            } catch (apiErr) {
                const stored = localStorage.getItem('cached_properties') || localStorage.getItem('mock_properties');
                if (stored) {
                    try {
                        allProps = JSON.parse(stored);
                    } catch (e) {}
                }
            }

            // Filter buildings by current active company if one is selected
            const activeCompanyId = localStorage.getItem('global_selected_company_id');
            let filtered = allProps;
            if (activeCompanyId && activeCompanyId !== 'all' && activeCompanyId !== '') {
                filtered = allProps.filter(p => String(p.companyId) === String(activeCompanyId));
            }

            setBuildings(filtered);

            // Verify if saved building is still in the valid list
            const savedBuildingId = localStorage.getItem('global_selected_building_id') || '';
            if (savedBuildingId) {
                const exists = filtered.some(b => b.id.toString() === savedBuildingId.toString());
                if (exists) {
                    setSelectedId(savedBuildingId);
                } else {
                    localStorage.setItem('global_selected_building_id', '');
                    setSelectedId('');
                }
            } else {
                setSelectedId('');
            }
        } catch (error) {
            console.error('Failed to load buildings for selector', error);
        }
    };

    useEffect(() => {
        fetchBuildings();

        const handleSync = () => {
            fetchBuildings();
        };

        window.addEventListener('companyChanged', handleSync);
        window.addEventListener('buildingChanged', handleSync);
        window.addEventListener('storage', handleSync);

        return () => {
            window.removeEventListener('companyChanged', handleSync);
            window.removeEventListener('buildingChanged', handleSync);
            window.removeEventListener('storage', handleSync);
        };
    }, []);

    const selectBuilding = (val) => {
        localStorage.setItem('global_selected_building_id', val);
        setSelectedId(val);
        setIsOpen(false);

        if (val) {
            const foundBuilding = buildings.find((b) => b.id.toString() === val.toString());
            if (foundBuilding && foundBuilding.companyId) {
                const currentComp = localStorage.getItem('global_selected_company_id');
                if (currentComp && currentComp !== 'all' && currentComp !== foundBuilding.companyId.toString()) {
                    localStorage.setItem('global_selected_company_id', foundBuilding.companyId.toString());
                    localStorage.setItem('companyContext', foundBuilding.companyId.toString());
                }
            }
        }

        window.dispatchEvent(new Event('buildingChanged'));
        window.dispatchEvent(new Event('companyChanged'));
    };

    if (user.role === 'TENANT') return null;

    const selectedBuilding = buildings.find((b) => String(b.id) === String(selectedId));
    const displayLabel = selectedBuilding ? selectedBuilding.name : 'All Buildings';

    return (
        <div ref={dropdownRef} className="relative w-[150px] sm:w-[195px] shrink-0">
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className="w-full h-9 flex items-center justify-between gap-2 px-3 py-1.5 bg-zinc-50 hover:bg-zinc-100/80 rounded-[var(--radius-md)] border border-zinc-200 transition-colors cursor-pointer outline-none"
            >
                <div className="flex items-center gap-2 min-w-0">
                    <Building2 size={15} className="hidden sm:block text-zinc-400 shrink-0" />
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
                        onClick={() => selectBuilding('')}
                        className={`w-full px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer ${
                            selectedId === ''
                                ? 'bg-blue-50 text-blue-700 font-semibold'
                                : 'text-zinc-700 hover:bg-zinc-50 font-medium'
                        }`}
                    >
                        <span className="truncate">All Buildings</span>
                        {selectedId === '' && <Check size={14} className="shrink-0 text-blue-600" />}
                    </button>
                    {buildings.map((b) => {
                        const isActive = String(selectedId) === String(b.id);
                        return (
                            <button
                                key={b.id}
                                type="button"
                                onClick={() => selectBuilding(String(b.id))}
                                className={`w-full px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer ${
                                    isActive
                                        ? 'bg-blue-50 text-blue-700 font-semibold'
                                        : 'text-zinc-700 hover:bg-zinc-50 font-medium'
                                }`}
                            >
                                <span className="truncate">{b.name}</span>
                                {isActive && <Check size={14} className="shrink-0 text-blue-600" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default BuildingSelector;
