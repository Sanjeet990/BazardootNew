import { useEffect, useState } from 'react';
import { ArrowLeft, Mail, Phone, Save, User } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../atoms/authAtom';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';

export default function UpdateProfilePage({ onBack, onNavigate }) {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Update Profile',
      description: 'Update your Bazardoot account profile details.',
      keywords: 'bazardoot, profile, update profile, account',
    });
  }, []);

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      toast.warning('Name is required.');
      return;
    }
    if (cleanName.length < 2 || cleanName.length > 80) {
      toast.warning('Name must be between 2 and 80 characters.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiClient.patch('/api/auth/me', { name: cleanName });
      const updatedUser = res.data?.data?.user;
      if (updatedUser) {
        setUser(updatedUser);
      }
      toast.success(res.data?.message || 'Profile updated successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-5">
      <nav className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400">
        <button type="button" onClick={() => onNavigate?.('home')} className="hover:text-sky-600 dark:hover:text-sky-400">Home</button>
        <span>/</span>
        <button type="button" onClick={() => onNavigate?.('profile')} className="hover:text-sky-600 dark:hover:text-sky-400">My Account</button>
        <span>/</span>
        <span className="text-slate-800 dark:text-slate-200 font-semibold">Update Profile</span>
      </nav>

      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back</span>
      </button>

      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex items-center space-x-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Update Profile</h1>
            <p className="text-[11px] text-slate-400">Keep your account details up to date</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 max-w-2xl">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Full Name</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all placeholder:text-slate-400"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={user?.email || ''}
                  readOnly
                  className="w-full bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm rounded-xl pl-10 pr-4 py-2.5 cursor-not-allowed"
                />
              </div>
              <p className="text-[11px] text-slate-400">Email cannot be changed here.</p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Mobile Number</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={user?.mobile || ''}
                  readOnly
                  className="w-full bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm rounded-xl pl-10 pr-4 py-2.5 cursor-not-allowed"
                />
              </div>
              <p className="text-[11px] text-slate-400">Mobile number cannot be changed here.</p>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold shadow-sm shadow-sky-600/20 transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
