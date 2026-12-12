import { useState, useEffect } from 'react';
import { X, UserPlus, Edit3, ShieldCheck, Check, Lock } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

const AVAILABLE_ROLES = [
  { id: 'super_admin', label: 'Super Admin', desc: 'Platform Governance' },
  { id: 'admin', label: 'Admin', desc: 'Platform Supervisor' },
  { id: 'spm', label: 'SPM', desc: 'State Project Manager' },
  { id: 'dpm', label: 'DPM', desc: 'District Project Manager' },
  { id: 'franchise', label: 'Franchise', desc: 'Zone Franchise' },
  { id: 'seller', label: 'Seller', desc: 'Merchant / Store' },
  { id: 'sales_manager', label: 'Sales Manager', desc: 'Field Sales' },
  { id: 'billing_manager', label: 'Billing Manager', desc: 'Finance' },
  { id: 'customer_support_manager', label: 'Support Manager', desc: 'Customer Service' },
  { id: 'customer_support_agent', label: 'Support Agent', desc: 'Customer Service' },
  { id: 'warehouse_manager', label: 'Warehouse Manager', desc: 'Logistics' },
  { id: 'delivery_partner', label: 'Delivery Partner', desc: 'Fulfillment' },
  { id: 'customer', label: 'Customer', desc: 'Mandatory Base Role', locked: true },
];

/**
 * Add / Edit User Modal
 */
export function UserFormModal({ isOpen, userToEdit = null, onClose, onSuccess, regionalRestrictions = null }) {
  if (!isOpen) return null;

  const isEditing = Boolean(userToEdit);
  // Regional managers (SPM/DPM): may create only seller/franchise (+DPM for
  // SPM) users and may never change roles when editing — mirrors the
  // server-side guard in userController.
  const isRegionalRestricted = Boolean(regionalRestrictions?.isRegionalManager);
  const lockRoleChanges = isRegionalRestricted && isEditing;
  const visibleRoles = isRegionalRestricted && !isEditing
    ? AVAILABLE_ROLES.filter((r) => r.locked || (regionalRestrictions.allowedTargetRoles || []).includes(r.id))
    : AVAILABLE_ROLES;
  const [name, setName] = useState(userToEdit?.name || '');
  const [email, setEmail] = useState(userToEdit?.email || '');
  const [mobile, setMobile] = useState(userToEdit?.mobile || '');
  const [password, setPassword] = useState('');
  const [selectedRoles, setSelectedRoles] = useState(userToEdit?.roles || ['customer']);
  const [loading, setLoading] = useState(false);

  const toggleRole = (roleId) => {
    if (roleId === 'customer') return; // Mandatory role
    if (selectedRoles.includes(roleId)) {
      setSelectedRoles(selectedRoles.filter((r) => r !== roleId));
    } else {
      setSelectedRoles([...selectedRoles, roleId]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !mobile.trim()) {
      toast.warning('Please fill in all required fields');
      return;
    }

    if (!isEditing && (!password || password.length < 5)) {
      toast.warning('Password must be at least 5 characters');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile.trim(),
        roles: [...new Set([...selectedRoles, 'customer'])],
      };

      if (!isEditing) {
        payload.password = password;
        await apiClient.post('/api/users', payload);
        toast.success('User created successfully');
      } else {
        await apiClient.put(`/api/users/${userToEdit._id}`, payload);
        toast.success('User updated successfully');
      }

      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-5 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shadow-sm">
              {isEditing ? <Edit3 className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Edit User Details' : 'Add New Platform User'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isEditing ? `Modifying user ID: ${userToEdit._id}` : 'Create user with assigned RBAC roles'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto flex-1 pr-1">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ramesh Kumar"
              className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ramesh@example.com"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mobile Number *
              </label>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="9876543210"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                required
              />
            </div>
          </div>

          {!isEditing && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Password * (minimum 5 chars)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                required={!isEditing}
              />
            </div>
          )}

          {/* Role Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Assigned Roles (Customer is mandatory)
              </label>
              <span className="text-[10px] text-sky-600 dark:text-sky-400 font-bold">
                {selectedRoles.length} selected
              </span>
            </div>

            {lockRoleChanges && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                Roles are locked for regional managers and can only be changed by an Admin.
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {visibleRoles.map((r) => {
                const isSelected = selectedRoles.includes(r.id);
                const isLocked = r.locked || lockRoleChanges;

                return (
                  <div
                    key={r.id}
                    onClick={() => !isLocked && toggleRole(r.id)}
                    className={`flex items-center justify-between p-2 rounded-xl text-xs border select-none transition-all ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    } ${isLocked ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                  >
                    <span className="truncate">{r.label}</span>
                    {isLocked ? (
                      <Lock className="w-3 h-3 text-sky-600 dark:text-sky-400 ml-1 shrink-0" />
                    ) : (
                      isSelected && <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 ml-1 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={onClose}
              type="button"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? 'Saving...' : isEditing ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}

/**
 * Manage User Roles Modal
 */
export function ManageUserRolesModal({ isOpen, user, onClose, onSuccess }) {
  if (!isOpen || !user) return null;

  const [selectedRoles, setSelectedRoles] = useState(user.roles || ['customer']);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setSelectedRoles(user.roles || ['customer']);
    }
  }, [user]);

  const toggleRole = (roleId) => {
    if (roleId === 'customer') return;
    if (selectedRoles.includes(roleId)) {
      setSelectedRoles(selectedRoles.filter((r) => r !== roleId));
    } else {
      setSelectedRoles([...selectedRoles, roleId]);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const finalRoles = [...new Set([...selectedRoles, 'customer'])];
      await apiClient.patch(`/api/users/${user._id}/roles`, { roles: finalRoles });
      toast.success(`Updated roles for ${user.name}`);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update roles');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
        
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Manage Roles
              </h3>
              <p className="text-xs text-slate-400">
                {user.name} ({user.email})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Select all roles to assign to this user. Note that the customer role is mandatory across all accounts.
        </p>

        <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
          {AVAILABLE_ROLES.map((r) => {
            const isSelected = selectedRoles.includes(r.id);
            const isLocked = r.locked;

            return (
              <div
                key={r.id}
                onClick={() => !isLocked && toggleRole(r.id)}
                className={`flex items-center justify-between p-2.5 rounded-xl text-xs border cursor-pointer select-none transition-all ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 font-bold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                } ${isLocked ? 'cursor-not-allowed opacity-80' : ''}`}
              >
                <span className="truncate">{r.label}</span>
                {isLocked ? (
                  <Lock className="w-3 h-3 text-indigo-600 dark:text-indigo-400 ml-1 shrink-0" />
                ) : (
                  isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ml-1 shrink-0" />
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={onClose}
            type="button"
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={loading}
            type="button"
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? 'Saving...' : 'Apply Roles'}
          </button>
        </div>

      </div>
    </div>
  );
}
