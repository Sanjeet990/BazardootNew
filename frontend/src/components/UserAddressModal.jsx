import { useState, useEffect, useMemo } from 'react';
import {
  X,
  MapPin,
  MapPinned,
  Home,
  Briefcase,
  Phone,
  User,
  Star,
  Check,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import LocationPickerMap from './LocationPickerMap';

const ADDRESS_LABELS = [
  { id: 'Home', label: 'Home', icon: Home },
  { id: 'Work', label: 'Work', icon: Briefcase },
  { id: 'Other', label: 'Other', icon: MapPin },
];

const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
const INDIAN_PINCODE_REGEX = /^[1-9][0-9]{5}$/;

function normalizeMobile(raw) {
  const digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91') && digits.length === 13) return digits.slice(3);
  if (digits.startsWith('91') && digits.length === 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits;
}

/**
 * Modal to Add or Edit an Indian Shipping Address on behalf of a user.
 */
export default function UserAddressModal({
  isOpen,
  user,
  addressToEdit = null,
  hasExistingAddresses = false,
  onClose,
  onSuccess,
  // Optional: override the API base (e.g. '/api/users/me/addresses' for self-service).
  // Defaults to admin path `/api/users/:id/addresses`.
  apiBasePath = '',
  selfService = false,
}) {
  const isEditing = Boolean(addressToEdit);

  const [statesList, setStatesList] = useState([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [saving, setSaving] = useState(false);

  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [mobile, setMobile] = useState('');
  const [alternateMobile, setAlternateMobile] = useState('');
  const [pincode, setPincode] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  // Fetch India States & Districts master list
  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    async function fetchStates() {
      setLoadingStates(true);
      try {
        const res = await apiClient.get('/api/states');
        if (active) {
          setStatesList(res.data?.data?.states || []);
        }
      } catch (_err) {
        if (active) {
          toast.error('Failed to load States & Districts of India');
        }
      } finally {
        if (active) setLoadingStates(false);
      }
    }

    fetchStates();
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Populate fields when modal opens
  useEffect(() => {
    if (!isOpen || !user) return;

    if (addressToEdit) {
      setLabel(addressToEdit.label || 'Home');
      setRecipientName(addressToEdit.recipientName || '');
      setMobile(addressToEdit.mobile || '');
      setAlternateMobile(addressToEdit.alternateMobile || '');
      setPincode(addressToEdit.pincode || '');
      setAddressLine1(addressToEdit.addressLine1 || '');
      setAddressLine2(addressToEdit.addressLine2 || '');
      setLandmark(addressToEdit.landmark || '');
      setCity(addressToEdit.city || '');
      setStateName(addressToEdit.state || '');
      setDistrict(addressToEdit.district || '');
      setLatitude(addressToEdit.latitude ?? '');
      setLongitude(addressToEdit.longitude ?? '');
      setDeliveryInstructions(addressToEdit.deliveryInstructions || '');
      setIsDefault(Boolean(addressToEdit.isDefault));
    } else {
      const normalizedUserMobile = normalizeMobile(user.mobile || '');
      setLabel('Home');
      setRecipientName(user.name || '');
      setMobile(INDIAN_MOBILE_REGEX.test(normalizedUserMobile) ? normalizedUserMobile : '');
      setAlternateMobile('');
      setPincode('');
      setAddressLine1('');
      setAddressLine2('');
      setLandmark('');
      setCity('');
      setStateName('');
      setDistrict('');
      setLatitude('');
      setLongitude('');
      setDeliveryInstructions('');
      setIsDefault(!hasExistingAddresses);
    }
  }, [isOpen, user, addressToEdit, hasExistingAddresses]);

  const availableDistricts = useMemo(() => {
    const matched = statesList.find((s) => s.name === stateName);
    const list = Array.isArray(matched?.districts) ? [...matched.districts] : [];
    if (district && stateName && !list.includes(district)) {
      list.unshift(district);
    }
    return list;
  }, [statesList, stateName, district]);

  if (!isOpen || !user) return null;

  const handleStateChange = (newState) => {
    setStateName(newState);
    const matched = statesList.find((s) => s.name === newState);
    const nextDistricts = matched?.districts || [];
    if (!nextDistricts.includes(district)) {
      setDistrict('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const cleanMobile = normalizeMobile(mobile);
    const cleanAlt = alternateMobile.trim() ? normalizeMobile(alternateMobile) : '';
    const cleanPin = pincode.trim();

    if (!recipientName.trim()) {
      toast.warning('Recipient full name is required');
      return;
    }
    if (!INDIAN_MOBILE_REGEX.test(cleanMobile)) {
      toast.warning('Enter a valid 10-digit Indian mobile number (starting with 6-9)');
      return;
    }
    if (cleanAlt && !INDIAN_MOBILE_REGEX.test(cleanAlt)) {
      toast.warning('Alternate mobile must be a valid 10-digit Indian mobile number');
      return;
    }
    if (!INDIAN_PINCODE_REGEX.test(cleanPin)) {
      toast.warning('Enter a valid 6-digit Indian PIN code');
      return;
    }
    if (!addressLine1.trim()) {
      toast.warning('Flat / House No. / Building / Street is required');
      return;
    }
    if (!city.trim()) {
      toast.warning('City / Town / Village is required');
      return;
    }
    if (!stateName.trim()) {
      toast.warning('Please select a State / Union Territory');
      return;
    }
    if (!district.trim()) {
      toast.warning('Please select a District');
      return;
    }

    const rawLat = String(latitude ?? '').trim();
    const rawLng = String(longitude ?? '').trim();
    const hasLat = rawLat !== '';
    const hasLng = rawLng !== '';
    let finalLatitude = null;
    let finalLongitude = null;

    if (hasLat !== hasLng) {
      toast.warning('Enter both latitude and longitude, or pick the exact point on the map');
      return;
    }
    if (hasLat && hasLng) {
      finalLatitude = Number(rawLat);
      finalLongitude = Number(rawLng);
      if (!Number.isFinite(finalLatitude) || finalLatitude < -90 || finalLatitude > 90) {
        toast.warning('Latitude must be a number between -90 and 90');
        return;
      }
      if (!Number.isFinite(finalLongitude) || finalLongitude < -180 || finalLongitude > 180) {
        toast.warning('Longitude must be a number between -180 and 180');
        return;
      }
      finalLatitude = Number(finalLatitude.toFixed(6));
      finalLongitude = Number(finalLongitude.toFixed(6));
    }

    const payload = {
      label,
      recipientName: recipientName.trim(),
      mobile: cleanMobile,
      alternateMobile: cleanAlt,
      pincode: cleanPin,
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      district: district.trim(),
      state: stateName.trim(),
      latitude: finalLatitude,
      longitude: finalLongitude,
      deliveryInstructions: deliveryInstructions.trim(),
      isDefault,
    };

    const base = apiBasePath || `/api/users/${user._id}/addresses`;

    setSaving(true);
    try {
      if (isEditing) {
        await apiClient.put(`${base}/${addressToEdit._id}`, payload);
        toast.success('Shipping address updated successfully');
      } else {
        await apiClient.post(base, payload);
        toast.success(selfService ? 'Shipping address added' : `Shipping address added for ${user.name}`);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save shipping address');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shadow-sm">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Edit Shipping Address' : 'Add Shipping Address'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {selfService ? (
                  'Save an Indian delivery address to your account'
                ) : (
                  <>
                    Indian delivery address on behalf of{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{user.name}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            disabled={saving}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 gap-4">
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
            {/* Address Type Pills */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Address Type
              </label>
              <div className="flex items-center gap-2">
                {ADDRESS_LABELS.map((item) => {
                  const Icon = item.icon;
                  const active = label === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLabel(item.id)}
                      className={`min-h-[38px] inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        active
                          ? 'bg-sky-600 text-white border-sky-600 shadow-sm shadow-sky-600/20'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recipient Name + PIN Code */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Recipient Full Name *
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar Sharma"
                    className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    required
                  />
                </div>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  PIN Code (6 digits) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="e.g. 800001"
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs font-mono font-semibold text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  required
                />
              </div>
            </div>

            {/* Mobile + Alternate Mobile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  10-Digit Mobile Number *
                </label>
                <div className="flex items-center bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 focus-within:border-sky-500 overflow-hidden">
                  <span className="px-2.5 py-2.5 text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 border-r border-slate-200 dark:border-slate-700 shrink-0">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full bg-transparent text-xs text-slate-900 dark:text-white px-3 py-2.5 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Alternate Phone (Optional)
                </label>
                <div className="flex items-center bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 focus-within:border-sky-500 overflow-hidden">
                  <span className="px-2.5 py-2.5 text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 border-r border-slate-200 dark:border-slate-700 shrink-0 flex items-center">
                    <Phone className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={alternateMobile}
                    onChange={(e) => setAlternateMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="Optional 10-digit number"
                    className="w-full bg-transparent text-xs text-slate-900 dark:text-white px-3 py-2.5 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Address Line 1 */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Flat, House No., Building, Company, Apartment *
              </label>
              <input
                type="text"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder="e.g. Flat 302, Sai Residency, Plot 14"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                required
              />
            </div>

            {/* Address Line 2 + Landmark */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Area, Street, Sector, Village / Locality
                </label>
                <input
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="e.g. Boring Road, Sri Krishnapuri"
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Landmark (Optional)
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g. Near Hanuman Mandir / Metro Gate 2"
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* City, State/UT, District */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  City / Town / Village *
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Patna"
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  State / Union Territory *
                </label>
                <select
                  value={stateName}
                  onChange={(e) => handleStateChange(e.target.value)}
                  disabled={loadingStates}
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  required
                >
                  <option value="">
                    {loadingStates ? 'Loading states...' : 'Select State / UT'}
                  </option>
                  {statesList.map((st) => (
                    <option key={st.code} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  District *
                </label>
                {availableDistricts.length > 0 ? (
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    disabled={!stateName}
                    className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                    required
                  >
                    <option value="">Select District</option>
                    {availableDistricts.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    disabled={!stateName}
                    placeholder={stateName ? 'Enter district' : 'Select state first'}
                    className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 disabled:opacity-60"
                    required
                  />
                )}
              </div>
            </div>

            {/* Exact Latitude / Longitude with Map Picker */}
            <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center space-x-2">
                <MapPinned className="w-4 h-4 text-sky-500 shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Exact Location (Latitude &amp; Longitude)
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Pin the precise delivery point on the map for accurate routing.
                  </p>
                </div>
              </div>

              <LocationPickerMap
                latitude={latitude}
                longitude={longitude}
                onChange={({ latitude: lat, longitude: lng }) => {
                  setLatitude(lat === null ? '' : String(lat));
                  setLongitude(lng === null ? '' : String(lng));
                }}
                onAddressResolved={({ pincode: detectedPin, city: detectedCity }) => {
                  if (detectedPin) {
                    const cleanPin = String(detectedPin).replace(/\D/g, '').slice(0, 6);
                    if (cleanPin.length === 6) {
                      setPincode((prev) => (prev ? prev : cleanPin));
                    }
                  }
                  if (detectedCity) {
                    setCity((prev) => (prev ? prev : detectedCity));
                  }
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    min="-90"
                    max="90"
                    inputMode="decimal"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="e.g. 25.594095"
                    className="w-full bg-white dark:bg-slate-900 text-xs font-mono font-semibold text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    min="-180"
                    max="180"
                    inputMode="decimal"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="e.g. 85.137566"
                    className="w-full bg-white dark:bg-slate-900 text-xs font-mono font-semibold text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>
            </div>

            {/* Delivery Instructions */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Delivery Instructions (Optional)
              </label>
              <input
                type="text"
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder="e.g. Call 10 mins before arrival, leave parcel with security guard"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Default Address Toggle */}
            <div
              onClick={() => {
                if (!hasExistingAddresses && !isEditing) return;
                setIsDefault((prev) => !prev);
              }}
              className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                !hasExistingAddresses && !isEditing
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 cursor-default'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 cursor-pointer hover:border-sky-400'
              }`}
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isDefault
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Star className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Make this the Default Shipping Address
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {!hasExistingAddresses && !isEditing
                      ? 'First saved address is automatically set as default.'
                      : 'Used automatically as the primary delivery address during checkout.'}
                  </p>
                </div>
              </div>

              <div
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ml-3 transition-colors ${
                  isDefault
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                }`}
              >
                {isDefault && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
            <span className="text-[11px] text-slate-400">
              Country: <strong className="text-slate-600 dark:text-slate-300">India</strong> • Verified 6-digit PIN & 10-digit mobile
            </span>
            <div className="flex items-center justify-end space-x-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 active:scale-[0.98] disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : isEditing
                  ? 'Update Address'
                  : 'Save Address'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
