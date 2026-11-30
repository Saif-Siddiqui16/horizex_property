import React, { useState, useEffect } from 'react';
import { useGetTenantProfileQuery, useUpdateTenantProfileMutation } from '../../store/api/tenantPortalApi';
import { Save, User, Mail, Phone, Building2, Lock, Eye, EyeOff, CheckCircle2, AlertCircle, X } from 'lucide-react';

export const TenantProfile = () => {
    const { data: profileData, isLoading, refetch } = useGetTenantProfileQuery();
    const [updateTenantProfile, { isLoading: isUpdating }] = useUpdateTenantProfileMutation();

    const [profile, setProfile] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        buildingName: '',
        unitNumber: '',
        companyName: '',
    });

    const [passwordData, setPasswordData] = useState({
        newPassword: '',
        confirmPassword: ''
    });

    const [showPassword, setShowPassword] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        if (profileData) {
            const names = (profileData.name || '').split(' ');
            setProfile({
                firstName: profileData.firstName || names[0] || '',
                lastName: profileData.lastName || names.slice(1).join(' ') || '',
                email: profileData.email || '',
                phone: profileData.phone || '',
                buildingName: profileData.buildingName || '',
                unitNumber: profileData.unitNumber || '',
                companyName: profileData.companyName || 'Horizex Real Estate',
            });
        }
    }, [profileData]);

    const handleProfileChange = (e) => {
        const { name, value } = e.target;
        setProfile(prev => ({ ...prev, [name]: value }));
    };

    const handlePasswordChange = (e) => {
        const { name, value } = e.target;
        setPasswordData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage({ type: '', text: '' });

        if (passwordData.newPassword) {
            if (passwordData.newPassword.length < 6) {
                setMessage({ type: 'error', text: 'Password must be at least 6 characters long' });
                return;
            }
            if (passwordData.newPassword !== passwordData.confirmPassword) {
                setMessage({ type: 'error', text: 'Passwords do not match' });
                return;
            }
        }

        try {
            const payload = {
                firstName: profile.firstName,
                lastName: profile.lastName,
                phone: profile.phone,
                ...(passwordData.newPassword ? { password: passwordData.newPassword } : {})
            };

            await updateTenantProfile(payload).unwrap();

            setMessage({ type: 'success', text: 'Your profile has been updated successfully!' });
            setPasswordData({ newPassword: '', confirmPassword: '' });
            refetch();
        } catch (err) {
            console.error('Update Profile Error:', err);
            setMessage({
                type: 'error',
                text: err?.data?.message || err?.message || 'Failed to update profile. Please try again.'
            });
        }
    };

    const initials = (profile.firstName?.[0] || 'D') + (profile.lastName?.[0] || 'T');

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-20">
            {/* Feedback Alert */}
            {message.text && (
                <div className={`p-4 rounded-2xl flex items-center justify-between border shadow-sm transition-all ${
                    message.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}>
                    <div className="flex items-center gap-3">
                        {message.type === 'success' ? (
                            <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
                        ) : (
                            <AlertCircle size={20} className="text-rose-600 shrink-0" />
                        )}
                        <div>
                            <p className="text-sm font-black">{message.type === 'success' ? 'Saved' : 'Error'}</p>
                            <p className="text-xs font-medium opacity-90">{message.text}</p>
                        </div>
                    </div>
                    <button onClick={() => setMessage({ type: '', text: '' })} className="p-1 hover:opacity-70 transition-opacity">
                        <X size={16} />
                    </button>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Top Action Header */}
                <div className="flex items-center justify-between bg-white px-6 py-4 rounded-2xl border border-slate-200 shadow-sm">
                    <div>
                        <h2 className="text-xl font-black text-slate-800 tracking-tight">Tenant Profile</h2>
                        <p className="text-xs text-slate-500 font-medium">Manage your personal credentials, contact info, and security</p>
                    </div>
                    <button
                        type="submit"
                        disabled={isUpdating}
                        className="h-11 px-6 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
                    >
                        {isUpdating ? (
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <Save size={16} />
                        )}
                        {isUpdating ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Left Column: Avatar & Summary */}
                    <div className="md:col-span-1 space-y-6">
                        <div className="bg-white p-8 rounded-[22px] shadow-sm border border-slate-200 flex flex-col items-center">
                            <div className="w-32 h-32 rounded-full overflow-hidden bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white text-4xl font-black shadow-xl border-4 border-white select-none">
                                {initials}
                            </div>

                            <h3 className="mt-5 text-xl font-black text-slate-800 tracking-tight">
                                {profile.firstName} {profile.lastName}
                            </h3>
                            <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full uppercase tracking-wider mt-1.5 border border-blue-100">
                                Active Tenant
                            </span>

                            <div className="w-full h-px bg-slate-100 my-6" />

                            <div className="w-full space-y-3.5 text-xs">
                                <div className="flex items-center gap-3 text-slate-600">
                                    <Mail size={15} className="text-slate-400 shrink-0" />
                                    <span className="font-medium truncate">{profile.email || '—'}</span>
                                </div>
                                <div className="flex items-center gap-3 text-slate-600">
                                    <Phone size={15} className="text-slate-400 shrink-0" />
                                    <span className="font-medium">{profile.phone || '—'}</span>
                                </div>
                                {profile.buildingName && (
                                    <div className="flex items-center gap-3 text-slate-600">
                                        <Building2 size={15} className="text-slate-400 shrink-0" />
                                        <span className="font-medium">
                                            {profile.buildingName} {profile.unitNumber ? `– Unit ${profile.unitNumber}` : ''}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={isUpdating}
                                className="w-full mt-8 py-3 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-2 border border-slate-200 cursor-pointer"
                            >
                                <Save size={14} />
                                <span>Save Changes</span>
                            </button>
                        </div>
                    </div>

                    {/* Right Column: Information & Password */}
                    <div className="md:col-span-2 space-y-6">
                        {/* Account Information */}
                        <div className="bg-white p-8 rounded-[22px] shadow-sm border border-slate-200 space-y-6">
                            <div className="flex items-center gap-2 mb-2">
                                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                                    <User size={18} />
                                </div>
                                <h4 className="text-lg font-bold text-slate-800 tracking-tight">Account Information</h4>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div className="space-y-1.5">
                                    <label className="text-[13px] font-bold text-slate-500 ml-1">First Name</label>
                                    <input
                                        type="text"
                                        name="firstName"
                                        value={profile.firstName}
                                        onChange={handleProfileChange}
                                        required
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all font-medium text-slate-900"
                                        placeholder="First name"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[13px] font-bold text-slate-500 ml-1">Last Name</label>
                                    <input
                                        type="text"
                                        name="lastName"
                                        value={profile.lastName}
                                        onChange={handleProfileChange}
                                        required
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all font-medium text-slate-900"
                                        placeholder="Last name"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div className="space-y-1.5">
                                    <label className="text-[13px] font-bold text-slate-500 ml-1">Email Address</label>
                                    <input
                                        type="email"
                                        value={profile.email}
                                        disabled
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed font-medium"
                                        title="Email cannot be changed"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[13px] font-bold text-slate-500 ml-1">Phone Number</label>
                                    <input
                                        type="tel"
                                        name="phone"
                                        value={profile.phone}
                                        onChange={handleProfileChange}
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all font-medium text-slate-900"
                                        placeholder="+1 (555) 000-0000"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Leased Residence Info */}
                        <div className="bg-white p-8 rounded-[22px] shadow-sm border border-slate-200 space-y-6">
                            <div className="flex items-center gap-2 mb-2">
                                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                    <Building2 size={18} />
                                </div>
                                <h4 className="text-lg font-bold text-slate-800 tracking-tight">Residence Information</h4>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div className="space-y-1.5">
                                    <label className="text-[13px] font-bold text-slate-500 ml-1">Building</label>
                                    <input
                                        type="text"
                                        value={profile.buildingName || 'Horizex Property'}
                                        disabled
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed font-medium"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[13px] font-bold text-slate-500 ml-1">Unit Number</label>
                                    <input
                                        type="text"
                                        value={profile.unitNumber || 'Assigned Unit'}
                                        disabled
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed font-medium"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Password & Security */}
                        <div className="bg-white p-8 rounded-[22px] shadow-sm border border-slate-200 space-y-6">
                            <div className="flex items-center gap-2 mb-2">
                                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                                    <Lock size={18} />
                                </div>
                                <h4 className="text-lg font-bold text-slate-800 tracking-tight">Security & Password</h4>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div className="space-y-1.5">
                                    <label className="text-[13px] font-bold text-slate-500 ml-1">New Password</label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            name="newPassword"
                                            value={passwordData.newPassword}
                                            onChange={handlePasswordChange}
                                            className="w-full h-11 px-4 pr-12 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all font-medium text-slate-900"
                                            placeholder="Leave blank to keep current"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-600 transition-colors"
                                        >
                                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[13px] font-bold text-slate-500 ml-1">Confirm New Password</label>
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        name="confirmPassword"
                                        value={passwordData.confirmPassword}
                                        onChange={handlePasswordChange}
                                        className="w-full h-11 px-4 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all font-medium text-slate-900"
                                        placeholder="Repeat new password"
                                    />
                                </div>
                            </div>
                            <p className="text-xs text-slate-400 font-medium italic">Leave password fields blank if you do not wish to change your password.</p>
                        </div>

                        {/* Bottom Save Button */}
                        <div className="flex justify-end pt-2">
                            <button
                                type="submit"
                                disabled={isUpdating}
                                className="h-12 px-8 bg-zinc-900 hover:bg-zinc-800 text-white rounded-2xl font-black text-sm uppercase tracking-wider shadow-lg shadow-zinc-200 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
                            >
                                {isUpdating ? (
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <Save size={18} />
                                )}
                                {isUpdating ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default TenantProfile;
