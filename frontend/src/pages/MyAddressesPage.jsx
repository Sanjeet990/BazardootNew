import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Edit,
  Home,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../atoms/authAtom';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import UserAddressModal from '../components/UserAddressModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';

function sortAddresses(addresses = []) {
  return [...addresses].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bTime - aTime;
  });
}

export default function MyAddressesPage({ onBack, onNavigate }) {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [addressToEdit, setAddressToEdit] = useState(null);
  const [addressToDelete, setAddressToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [settingDefaultId, setSettingDefaultId] = useState(null);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - My Addresses',
      description: 'Manage your saved delivery addresses on Bazardoot.',
      keywords: 'bazardoot, my addresses, delivery address, shipping address',
    });
  }, []);

  const fetchAddresses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/users/me/addresses');
      setAddresses(sortAddresses(res.data?.data?.addresses || []));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load your addresses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAddresses();
  }, [fetchAddresses]);

  const handleSetDefault = async (addressId) => {
    setSettingDefaultId(addressId);
    try {
      const res = await apiClient.patch(`/api/users/me/addresses/${addressId}/default`);
      const updated = res.data?.data?.addresses;
      if (Array.isArray(updated)) setAddresses(sortAddresses(updated));
      toast.success('Default delivery address updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to set default address.');
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!addressToDelete) return;
    setDeleting(true);
    try {
      const res = await apiClient.delete(`/api/users/me/addresses/${addressToDelete._id}`);
      const updated = res.data?.data?.addresses;
      if (Array.isArray(updated)) setAddresses(sortAddresses(updated));
      toast.success('Address deleted.');
      setAddressToDelete(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete address.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-5">
      <nav className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400">
        <button type="button" onClick={() => onNavigate?.('home')} className="hover:text-sky-600 dark:hover:text-sky-400">Home</button>
        <span>/</span>
        <button type="button" onClick={() => onNavigate?.('profile')} className="hover:text-sky-600 dark:hover:text-sky-400">My Account</button>
        <span>/</span>
        <span className="text-slate-800 dark:text-slate-200 font-semibold">My Addresses</span>
      </nav>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Home className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                My Addresses
              </h1>
              <p className="text-[11px] text-slate-400">
                Manage your saved Indian delivery addresses
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1 rounded-md">
              {addresses.length} Saved
            </span>
            <button
              type="button"
              onClick={() => {
                setAddressToEdit(null);
                setAddressModalOpen(true);
              }}
              className="min-h-[38px] inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors shadow-sm shadow-sky-600/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Address</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center text-xs text-slate-400">
            <RefreshCw className="w-4 h-4 animate-spin mr-2 text-sky-500" />
            Loading your addresses...
          </div>
        ) : addresses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => {
              const LabelIcon =
                addr.label === 'Work' ? Briefcase : addr.label === 'Other' ? MapPin : Home;
              const isSettingDefault = settingDefaultId === addr._id;

              return (
                <div
                  key={addr._id}
                  className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 transition-all ${
                    addr.isDefault
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/80 shadow-sm'
                      : 'bg-slate-50/60 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          <LabelIcon className="w-3 h-3 text-sky-500" />
                          <span>{addr.label || 'Home'}</span>
                        </span>
                        {addr.isDefault && (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <Star className="w-3 h-3 fill-current" />
                            <span>Default</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        PIN: {addr.pincode}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {addr.recipientName}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="inline-flex items-center space-x-1">
                          <Phone className="w-3 h-3 text-emerald-500" />
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            +91 {addr.mobile}
                          </span>
                        </span>
                        {addr.alternateMobile && <span>Alt: +91 {addr.alternateMobile}</span>}
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-0.5">
                      <p>{addr.addressLine1}</p>
                      {addr.addressLine2 && <p>{addr.addressLine2}</p>}
                      {addr.landmark && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Landmark: {addr.landmark}
                        </p>
                      )}
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {addr.city}, {addr.district} - {addr.pincode}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {addr.state}, {addr.country || 'India'}
                      </p>
                      {addr.latitude != null && addr.longitude != null && (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${addr.latitude},${addr.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center space-x-1 text-[11px] font-mono font-semibold text-sky-600 dark:text-sky-400 hover:underline pt-0.5"
                        >
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>
                            Lat {Number(addr.latitude).toFixed(6)}, Lng {Number(addr.longitude).toFixed(6)}
                          </span>
                        </a>
                      )}
                    </div>

                    {addr.deliveryInstructions && (
                      <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Note:</span>{' '}
                        {addr.deliveryInstructions}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
                    <div>
                      {!addr.isDefault ? (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(addr._id)}
                          disabled={isSettingDefault}
                          className="min-h-[36px] inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors disabled:opacity-50"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>{isSettingDefault ? 'Updating...' : 'Set as Default'}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Primary Delivery Address</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAddressToEdit(addr);
                          setAddressModalOpen(true);
                        }}
                        className="min-h-[36px] inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                      >
                        <Edit className="w-3.5 h-3.5 text-sky-500" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddressToDelete(addr)}
                        className="min-h-[36px] inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <MapPin className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                No addresses saved yet
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Add a delivery address to speed up checkout.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAddressToEdit(null);
                setAddressModalOpen(true);
              }}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors shadow-sm shadow-sky-600/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Address</span>
            </button>
          </div>
        )}
      </div>

      <UserAddressModal
        isOpen={addressModalOpen}
        user={user}
        addressToEdit={addressToEdit}
        hasExistingAddresses={addresses.length > 0}
        apiBasePath="/api/users/me/addresses"
        selfService
        onClose={() => {
          setAddressModalOpen(false);
          setAddressToEdit(null);
        }}
        onSuccess={fetchAddresses}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(addressToDelete)}
        title="Delete address"
        message="Are you sure you want to delete this delivery address? This action cannot be undone."
        itemName={
          addressToDelete
            ? `${addressToDelete.label || 'Address'} - ${addressToDelete.recipientName || ''}`.trim()
            : ''
        }
        confirmLabel="Delete Address"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) setAddressToDelete(null);
        }}
      />
    </div>
  );
}
