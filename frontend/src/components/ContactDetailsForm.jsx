import { useState, useEffect } from 'react';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Building2, 
  Plus, 
  Trash2, 
  Save, 
  RefreshCw, 
  HelpCircle,
  CheckCircle2
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

export default function ContactDetailsForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form State
  const [generalContact, setGeneralContact] = useState({
    phone: '',
    email: '',
    address: '',
  });

  const [departments, setDepartments] = useState([
    { id: 'dept_sales', name: 'Sales Team', phone: '', email: '' },
    { id: 'dept_support', name: 'Customer Support', phone: '', email: '' },
    { id: 'dept_billing', name: 'Billing Team', phone: '', email: '' },
  ]);

  // Load existing contact settings
  const fetchContactDetails = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/site-settings');
      const data = res.data?.data?.contactDetails;
      if (data) {
        setGeneralContact({
          phone: data.phone || '',
          email: data.email || '',
          address: data.address || '',
        });

        if (Array.isArray(data.departments) && data.departments.length > 0) {
          setDepartments(data.departments);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch contact details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContactDetails();
  }, []);

  // Department handlers
  const handleDepartmentChange = (index, field, value) => {
    setDepartments((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleAddDepartment = () => {
    setDepartments((prev) => [
      ...prev,
      {
        id: `dept_${Date.now()}`,
        name: '',
        phone: '',
        email: '',
      },
    ]);
  };

  const handleRemoveDepartment = (index) => {
    setDepartments((prev) => prev.filter((_, i) => i !== index));
  };

  // Save handler
  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        phone: generalContact.phone,
        email: generalContact.email,
        address: generalContact.address,
        departments: departments.filter((d) => d.name.trim().length > 0),
      };

      await apiClient.put('/api/site-settings/contact', payload);
      toast.success('Contact details saved and published successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save contact details.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-3 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-500" />
        <span className="text-xs">Loading contact details from database...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Informational Header Card */}
      <div className="bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 rounded-2xl p-4 sm:p-5 flex items-start space-x-3 text-xs text-sky-900 dark:text-sky-200">
        <HelpCircle className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">Public Contact Configuration</p>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            Configure the primary contact coordinates and departmental lines. Information configured here is automatically rendered on the public <span className="font-semibold text-sky-600 dark:text-sky-400">Contact Us</span> page and footer coordinates across Bazardoot. All fields are optional.
          </p>
        </div>
      </div>

      {/* 1. General Headquarter Details */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Headquarter & General Contacts
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              General Phone No.
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={generalContact.phone}
                onChange={(e) => setGeneralContact({ ...generalContact, phone: e.target.value })}
                placeholder="+91 79030 03794"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              General Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={generalContact.email}
                onChange={(e) => setGeneralContact({ ...generalContact, email: e.target.value })}
                placeholder="support@bazardoot.com"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 transition-colors"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Physical Headquarter Address
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <textarea
                rows={2}
                value={generalContact.address}
                onChange={(e) => setGeneralContact({ ...generalContact, address: e.target.value })}
                placeholder="Bazardoot Headquarters, New Delhi, India"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 transition-colors resize-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Departmental Contacts */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Departmental Lines
            </h2>
            <p className="text-[11px] text-slate-400">
              Dedicated contacts for Sales, Customer Support, Billing, or any custom team.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddDepartment}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-600 dark:text-sky-400 text-xs font-semibold border border-sky-200 dark:border-sky-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Department</span>
          </button>
        </div>

        <div className="space-y-3">
          {departments.map((dept, index) => (
            <div
              key={dept.id || index}
              className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800/80 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {dept.name || `Department #${index + 1}`}
                </span>

                {departments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveDepartment(index)}
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    title="Remove Department"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Department Name
                  </label>
                  <input
                    type="text"
                    value={dept.name}
                    onChange={(e) => handleDepartmentChange(index, 'name', e.target.value)}
                    placeholder="e.g. Sales Team"
                    className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Phone No.
                  </label>
                  <input
                    type="text"
                    value={dept.phone}
                    onChange={(e) => handleDepartmentChange(index, 'phone', e.target.value)}
                    placeholder="+91 79030 00000"
                    className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={dept.email}
                    onChange={(e) => handleDepartmentChange(index, 'email', e.target.value)}
                    placeholder="team@bazardoot.com"
                    className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-sky-600/20 transition-all disabled:opacity-50"
        >
          {saving ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Saving Changes...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Save Contact Details</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
