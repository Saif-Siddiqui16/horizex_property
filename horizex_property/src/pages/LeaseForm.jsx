import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Home, User, Calendar, DollarSign, Shield, ChevronDown, Bed } from 'lucide-react';
import {
  useGetPropertiesQuery,
  useGetTenantsQuery,
  useGetUnitsQuery,
  useGetVacantBedroomsQuery,
  useGetLeasesQuery,
  useCreateLeaseMutation,
} from '../store';
import { popupAlert } from '../utils/popup';

export const LeaseForm = () => {
  const navigate = useNavigate();

  // RTK Query Hooks
  const { data: buildings = [] } = useGetPropertiesQuery();
  const { data: rawTenants = [] } = useGetTenantsQuery();
  const { data: allUnits = [] } = useGetUnitsQuery({ showInactive: true });
  const { data: rawLeases = [] } = useGetLeasesQuery();
  const [createLease, { isLoading: isCreating }] = useCreateLeaseMutation();

  const [selectedBuilding, setSelectedBuilding] = useState('');
  const [form, setForm] = useState({
    unitId: '',
    bedroomId: '',
    tenantId: '',
    coTenantIds: [],
    startDate: '',
    endDate: '',
    monthlyRent: '',
    securityDeposit: '',
    sendCredentials: false
  });

  // Vacant bedrooms for selected unit
  const { data: rawBedrooms = [] } = useGetVacantBedroomsQuery(
    { unitId: form.unitId },
    { skip: !form.unitId }
  );
  const bedrooms = useMemo(() => form.unitId ? rawBedrooms : [], [form.unitId, rawBedrooms]);

  // Derived tenants list
  const tenants = useMemo(() => {
    return (Array.isArray(rawTenants) ? rawTenants : []).map(t => {
      const fullName = `${t.firstName || ''} ${t.lastName || ''}`.trim();
      const displayName = t.name || fullName || t.companyName || 'Tenant';
      return {
        ...t,
        name: displayName
      };
    });
  }, [rawTenants]);

  // Set of unit IDs that already have an active lease (Full Unit or Bedroom)
  const activeLeasedUnitIds = useMemo(() => {
    const set = new Set();
    (Array.isArray(rawLeases) ? rawLeases : []).forEach(l => {
      const s = String(l.status || '').toUpperCase();
      if (s === 'ACTIVE' || s === 'EXPIRING_SOON' || s === 'PENDING' || s === 'DRAFT') {
        const uId = l.unitId || l.unit?.id;
        if (uId) {
          set.add(String(uId));
        }
      }
    });
    return set;
  }, [rawLeases]);

  // Filter available units for the selected building (only vacant units with no active leases)
  const units = useMemo(() => {
    if (!selectedBuilding) return [];
    return (Array.isArray(allUnits) ? allUnits : []).filter(u => {
      const match = String(u.propertyId || u.property?.id) === String(selectedBuilding);
      if (!match) return false;

      // 1. Exclude if unit already has an active lease in lease registry
      if (activeLeasedUnitIds.has(String(u.id))) return false;

      // 2. Exclude if unit has activeLease attached directly from backend
      if (u.activeLease && String(u.activeLease.status || 'ACTIVE').toUpperCase() !== 'EXPIRED') return false;

      // 3. Exclude if status is OCCUPIED or FULLY BOOKED
      const uStatus = String(u.status || '').toUpperCase();
      if (uStatus === 'OCCUPIED' || uStatus === 'FULLY BOOKED') return false;

      // 4. Exclude if unit is in construction phase / inactive / not ready
      const isConstruction =
        u.classification === 'New Construction' ||
        String(u.classification || '').toLowerCase().includes('construction') ||
        u.unit_status === 'INACTIVE' ||
        u.isActive === false ||
        uStatus === 'IN_CONSTRUCTION' ||
        uStatus === 'UNDER_MAINTENANCE' ||
        uStatus === 'TURNOVER';
      if (isConstruction) return false;

      return true;
    });
  }, [allUnits, selectedBuilding, activeLeasedUnitIds]);

  const handleBuildingChange = (e) => {
    const buildingId = e.target.value;
    setSelectedBuilding(buildingId);
    setForm(prev => ({ ...prev, unitId: '', bedroomId: '', tenantId: '', coTenantIds: [] }));
  };

  const handleUnitChange = (e) => {
    const unitId = e.target.value;
    const selectedUnit = units.find(u => String(u.id) === String(unitId));

    // Check if there is an assigned resident for the whole unit (no bedroom specified)
    const assignedResident = tenants.find(t => {
      const isResidentType = String(t.type || '').toUpperCase() === 'RESIDENT';
      if (!isResidentType) return false;

      const matchesUnit =
        (t.unitId && String(t.unitId) === String(unitId)) ||
        (selectedUnit && (
          (t.unitNumber && String(t.unitNumber).trim().toLowerCase() === String(selectedUnit.unitNumber || selectedUnit.name).trim().toLowerCase()) ||
          (t.unit && String(t.unit).trim().toLowerCase() === String(selectedUnit.unitNumber || selectedUnit.name).trim().toLowerCase())
        ));

      return matchesUnit && !t.bedroomId;
    });

    let targetTenantId = '';
    let newCoTenantIds = [];

    if (assignedResident) {
      if (assignedResident.parentId) {
        targetTenantId = String(assignedResident.parentId);
        newCoTenantIds = [String(assignedResident.id)];
      } else {
        targetTenantId = String(assignedResident.id);
      }
    }

    setForm(prev => ({ ...prev, unitId, bedroomId: '', tenantId: targetTenantId, coTenantIds: newCoTenantIds }));
  };

  const handleBedroomChange = (e) => {
    const bedId = e.target.value;
    if (!bedId) {
      const selectedUnit = units.find(u => String(u.id) === String(form.unitId));
      const unitResident = tenants.find(t => {
        const isResidentType = String(t.type || '').toUpperCase() === 'RESIDENT';
        if (!isResidentType) return false;
        const matchesUnit =
          (t.unitId && String(t.unitId) === String(form.unitId)) ||
          (selectedUnit && (
            (t.unitNumber && String(t.unitNumber).trim().toLowerCase() === String(selectedUnit.unitNumber || selectedUnit.name).trim().toLowerCase()) ||
            (t.unit && String(t.unit).trim().toLowerCase() === String(selectedUnit.unitNumber || selectedUnit.name).trim().toLowerCase())
          ));
        return matchesUnit && !t.bedroomId;
      });

      setForm(prev => ({
        ...prev,
        bedroomId: '',
        tenantId: unitResident?.parentId ? String(unitResident.parentId) : (unitResident?.id ? String(unitResident.id) : ''),
        coTenantIds: unitResident?.parentId ? [String(unitResident.id)] : []
      }));
      return;
    }

    const selectedBed = bedrooms.find(b => String(b.id) === String(bedId));
    const selectedBedNum = String(selectedBed?.bedroomNumber || selectedBed?.roomNumber || selectedBed?.displayName || '').trim();
    const selectedUnit = units.find(u => String(u.id) === String(form.unitId));

    const assignedResident = tenants.find(t => {
      const isResidentType = String(t.type || '').toUpperCase() === 'RESIDENT';
      if (!isResidentType) return false;

      const matchesUnit =
        (t.unitId && String(t.unitId) === String(form.unitId)) ||
        (selectedUnit && (
          (t.unitNumber && String(t.unitNumber).trim().toLowerCase() === String(selectedUnit.unitNumber || selectedUnit.name).trim().toLowerCase()) ||
          (t.unit && String(t.unit).trim().toLowerCase() === String(selectedUnit.unitNumber || selectedUnit.name).trim().toLowerCase())
        ));

      if (!matchesUnit) return false;

      const resBed = String(t.bedroomId || '').trim();
      if (!resBed) return false;

      const bedIdStr = String(bedId).trim();
      const matchesBed =
        resBed.toLowerCase() === bedIdStr.toLowerCase() ||
        (selectedBedNum && resBed.toLowerCase() === selectedBedNum.toLowerCase()) ||
        (selectedBedNum && (resBed.endsWith(`-${bedIdStr}`) || selectedBedNum.endsWith(`-${resBed}`)));

      return Boolean(matchesBed);
    });

    let targetTenantId = '';
    let newCoTenantIds = [];

    if (assignedResident) {
      if (assignedResident.parentId) {
        targetTenantId = String(assignedResident.parentId);
        newCoTenantIds = [String(assignedResident.id)];
      } else {
        targetTenantId = String(assignedResident.id);
      }
    }

    setForm(prev => ({
      ...prev,
      bedroomId: bedId,
      tenantId: targetTenantId,
      coTenantIds: newCoTenantIds
    }));
  };

  const handleSave = async () => {
    if (!form.unitId || !form.tenantId || !form.startDate || !form.endDate) {
      popupAlert('Please fill all required fields (Unit, Tenant, Start Date, End Date)');
      return;
    }

    try {
      const payload = {
        unitId: form.unitId,
        bedroomId: form.bedroomId ? form.bedroomId : null,
        tenantId: form.tenantId,
        coTenantIds: form.coTenantIds || [],
        startDate: form.startDate,
        endDate: form.endDate,
        monthlyRent: parseFloat(form.monthlyRent) || 0,
        rentAmount: parseFloat(form.monthlyRent) || 0,
        securityDeposit: parseFloat(form.securityDeposit) || 0,
        depositAmount: parseFloat(form.securityDeposit) || 0,
        sendCredentials: form.sendCredentials === true
      };

      await createLease(payload).unwrap();
      popupAlert('Lease created successfully.');
      navigate('/leases');
    } catch (error) {
      console.error('Failed to create lease', error);
      const errMsg = error?.data?.error?.message 
        || (error?.data?.error?.details && error.data.error.details.map(d => `${d.field ? d.field + ': ' : ''}${d.issue}`).join(', '))
        || error?.data?.message 
        || error.response?.data?.message 
        || error?.message 
        || 'Error creating lease';
      popupAlert(errMsg);
    }
  };

  return (
    <>
      <div className="max-w-[760px] mx-auto bg-white p-8 rounded-2xl shadow-lg border border-slate-100 anim-slide-up">
        <div className="flex items-center gap-3 mb-8 pb-4 border-b border-slate-100">
          <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
            <Home size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-800 m-0">New Lease</h2>
            <p className="text-slate-500 text-sm mt-1">Create a full unit lease</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Building Selection */}
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">BUILDING NAME</label>
            <div className="relative">
              <Home size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                value={selectedBuilding}
                onChange={handleBuildingChange}
                className="w-full pl-12 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800 appearance-none"
              >
                <option value="">Choose a Building</option>
                {buildings.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <ChevronDown size={18} />
              </div>
            </div>
          </div>

          {/* Unit Selection */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">Unit</label>
            <div className="relative">
              <Home size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                name="unitId"
                value={form.unitId}
                onChange={handleUnitChange}
                disabled={!selectedBuilding}
                className="w-full pl-12 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800 appearance-none disabled:opacity-50"
              >
                <option value="">{selectedBuilding && units.length === 0 ? 'No vacant units available in this building' : 'Select Unit'}</option>
                {units.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.unitNumber || u.name}
                  </option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <ChevronDown size={18} />
              </div>
            </div>
          </div>

          {/* Bedroom Selection (Optional for Full Lease) */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">Bedroom (Optional)</label>
            <div className="relative">
              <Bed size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                name="bedroomId"
                value={form.bedroomId}
                onChange={handleBedroomChange}
                disabled={!form.unitId}
                className="w-full pl-12 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800 appearance-none disabled:opacity-50"
              >
                <option value="">Full Unit (No specific room)</option>
                {Array.isArray(bedrooms) && bedrooms.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.bedroomNumber || b.displayName}
                  </option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                <ChevronDown size={18} />
              </div>
            </div>
          </div>

          {/* Tenant Selection */}
          {(() => {
            const primaryTenants = tenants.filter(t => String(t.type || '').toUpperCase() !== 'RESIDENT');
            const selectedPrimary = tenants.find(t => String(t.id) === String(form.tenantId));
            const isPrimaryCompany = String(selectedPrimary?.type || '').toUpperCase() === 'COMPANY';
            const residentTenants = tenants.filter(t => String(t.type || '').toUpperCase() === 'RESIDENT');

            return (
              <>
                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">Select Primary Tenant</label>
                  <div className="relative">
                    <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <select
                      name="tenantId"
                      value={form.tenantId}
                      onChange={(e) => {
                        const newTenantId = e.target.value;
                        const chosen = tenants.find(t => String(t.id) === String(newTenantId));
                        const isCompany = String(chosen?.type || '').toUpperCase() === 'COMPANY';
                        setForm(prev => ({
                          ...prev,
                          tenantId: newTenantId,
                          coTenantIds: isCompany ? prev.coTenantIds : [],
                        }));
                      }}
                      disabled={!form.unitId}
                      className="w-full pl-12 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800 appearance-none disabled:opacity-50"
                    >
                      <option value="">Select Primary Tenant</option>
                      {primaryTenants.map(t => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <ChevronDown size={18} />
                    </div>
                  </div>
                </div>

                {/* Co-Tenants Selection (Enabled only for Company Primary Tenant -> shows Resident Tenants; muted for Individual) */}
                <div className={`md:col-span-2 transition-opacity ${!isPrimaryCompany ? 'opacity-50 pointer-events-none select-none' : ''}`}>
                  <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">Co-Applicants / Occupants (Optional)</label>
                  <div className="relative">
                    <div className="flex flex-wrap gap-2 mb-2 p-1 min-h-[30px]">
                      {form.coTenantIds.map(id => {
                        const t = tenants.find(tenant => tenant.id.toString() === id.toString());
                        return t ? (
                          <span key={id} className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 border border-indigo-100 rounded-lg text-sm font-medium text-indigo-700">
                            {t.name} {String(t.type || '').toUpperCase() === 'RESIDENT' && t.parentName ? `(Res. of ${t.parentName})` : ''}
                            <button
                              type="button"
                              onClick={() => setForm(prev => ({
                                ...prev,
                                coTenantIds: prev.coTenantIds.filter(cid => cid !== id)
                              }))}
                              className="hover:text-indigo-900"
                            >
                              &times;
                            </button>
                          </span>
                        ) : null;
                      })}
                    </div>
                    <User size={18} className="absolute left-4 top-[50%] -translate-y-1/2 text-slate-400 mt-2" />
                    <select
                      value=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val && !form.coTenantIds.includes(val)) {
                          setForm(prev => ({
                            ...prev,
                            coTenantIds: [...prev.coTenantIds, val]
                          }));
                        }
                      }}
                      disabled={!form.unitId || !form.tenantId || !isPrimaryCompany}
                      className="w-full pl-12 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800 appearance-none disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">
                        {isPrimaryCompany ? 'Add Resident Occupant...' : 'Available only for Company Tenant'}
                      </option>
                      {residentTenants
                        .filter(t => t.id.toString() !== form.tenantId && !form.coTenantIds.includes(t.id.toString()))
                        .map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                    </select>
                    <div className="absolute right-4 top-[50%] -translate-y-1/2 pointer-events-none text-slate-400 mt-2">
                      <ChevronDown size={18} />
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {isPrimaryCompany
                      ? 'Select resident tenants for this company lease.'
                      : 'Muted for Individual tenants — only enabled when a Company Tenant is selected.'}
                  </p>
                </div>
              </>
            );
          })()}

          {/* Dates */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">Start Date</label>
            <div className="relative">
              <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">End Date</label>
            <div className="relative">
              <Calendar size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800"
              />
            </div>
          </div>

          {/* Financials */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">Monthly Rent ($)</label>
            <div className="relative">
              <DollarSign size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                placeholder="0.00"
                type="number"
                value={form.monthlyRent}
                onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">Security Deposit ($)</label>
            <div className="relative">
              <Shield size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                placeholder="0.00"
                type="number"
                value={form.securityDeposit}
                onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })}
                className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 outline-none focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Send Credentials Toggle (Commented out)
        <div className="flex items-center mt-8 mb-4 p-4 bg-blue-50 rounded-xl border border-blue-100">
          <input
            type="checkbox"
            id="sendCredentials"
            className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500 border-gray-300"
            checked={form.sendCredentials}
            onChange={(e) => setForm({ ...form, sendCredentials: e.target.checked })}
          />
          <label htmlFor="sendCredentials" className="ml-3 block text-sm font-medium text-blue-900">
            Send Welcome Credentials
            <span className="block text-xs text-blue-600 font-normal mt-0.5">
              Automatically send login details to the tenant via Email and SMS
            </span>
          </label>
        </div>
        */}

        <div className="flex justify-end gap-4 mt-10 pt-6 border-t border-slate-100">
          <Button variant="secondary" onClick={() => navigate('/leases')}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={isCreating} className="min-w-[140px] shadow-lg shadow-zinc-200">
            {isCreating ? 'Saving...' : 'Save Lease'}
          </Button>
        </div>
      </div>
    </>
  );
};
