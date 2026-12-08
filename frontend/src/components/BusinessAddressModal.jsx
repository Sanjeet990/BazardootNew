import { useState, useEffect, useMemo } from 'react';
import { X, Store, Building2, Phone, Hash, Copy, Clock, Check, FileCheck2, MapPinned } from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import LocationPickerMap from './LocationPickerMap';

const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
const INDIAN_PINCODE_REGEX = /^[1-9][0-9]{5}$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const FSSAI_REGEX = /^[0-9]{14}$/;

function normalizeMobile(raw) {
  const digits = String(raw || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91') && digits.length === 13) return digits.slice(3);
  if (digits.startsWith('91') && digits.length === 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits;
}

/**
 * Reusable Modal to configure Seller Store Address or Franchise Office Address
 * with Indian address fields and a dedicated 6-digit PIN code field.
 */
export default function BusinessAddressModal({
  isOpen,
  user,
  mode = 'seller', // 'seller' | 'franchise'
  onClose,
  onSuccess,
}) {
  const isSellerMode = mode === 'seller';
  const targetField = isSellerMode ? 'sellerStoreAddress' : 'franchiseOfficeAddress';
  const otherField = isSellerMode ? 'franchiseOfficeAddress' : 'sellerStoreAddress';

  const [statesList, setStatesList] = useState([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [saving, setSaving] = useState(false);

  const [businessName, setBusinessName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [fssaiLicenseNo, setFssaiLicenseNo] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [pincode, setPincode] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [is24Hours, setIs24Hours] = useState(false);
  const [openTime, setOpenTime] = useState('');
  const [closeTime, setCloseTime] = useState('');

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

  useEffect(() => {
    if (!isOpen || !user) return;
    const current = user[targetField] || {};
    setBusinessName(current.businessName || '');
    setGstNumber(current.gstNumber || '');
    setFssaiLicenseNo(current.fssaiLicenseNo || '');
    setContactPhone(current.contactPhone || '');
    setPincode(current.pincode || '');
    setAddressLine1(current.addressLine1 || '');
    setAddressLine2(current.addressLine2 || '');
    setLandmark(current.landmark || '');
    setCity(current.city || '');
    setStateName(current.state || '');
    setDistrict(current.district || '');
    setLatitude(current.latitude ?? '');
    setLongitude(current.longitude ?? '');
    setIs24Hours(Boolean(current.storeTiming?.is24Hours));
    setOpenTime(current.storeTiming?.openTime || '');
    setCloseTime(current.storeTiming?.closeTime || '');
  }, [isOpen, user, targetField]);

  const availableDistricts = useMemo(() => {
    const matched = statesList.find((s) => s.name === stateName);
    const list = Array.isArray(matched?.districts) ? [...matched.districts] : [];
    if (district && stateName && !list.includes(district)) {
      list.unshift(district);
    }
    return list;
  }, [statesList, stateName, district]);

  if (!isOpen || !user) return null;

  const otherAddress = user[otherField];
  const hasOtherAddress = Boolean(otherAddress?.addressLine1 && otherAddress?.pincode);

  const handleCopyFromOther = () => {
    if (!hasOtherAddress) return;
    setBusinessName(otherAddress.businessName || businessName);
    setGstNumber(otherAddress.gstNumber || gstNumber);
    setContactPhone(otherAddress.contactPhone || '');
    setPincode(otherAddress.pincode || '');
    setAddressLine1(otherAddress.addressLine1 || '');
    setAddressLine2(otherAddress.addressLine2 || '');
    setLandmark(otherAddress.landmark || '');
    setCity(otherAddress.city || '');
    setStateName(otherAddress.state || '');
    setDistrict(otherAddress.district || '');
    setLatitude(otherAddress.latitude ?? '');
    setLongitude(otherAddress.longitude ?? '');
    toast.info(
      isSellerMode
        ? 'Copied address from Franchise Office'
        : 'Copied address from Seller Store'
    );
  };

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

    const cleanPhone = contactPhone.trim() ? normalizeMobile(contactPhone) : '';
    const cleanPin = pincode.trim();
    const cleanGst = gstNumber.trim().toUpperCase();
    const cleanFssai = fssaiLicenseNo.trim();

    if (!cleanGst) {
      toast.warning('GST Number is required');
      return;
    }
    if (!GSTIN_REGEX.test(cleanGst)) {
      toast.warning('Enter a valid 15-character Indian GST Number (e.g. 27AAPFU0939F1ZV)');
      return;
    }
    if (isSellerMode && cleanFssai && !FSSAI_REGEX.test(cleanFssai)) {
      toast.warning('FSSAI License No. must be a valid 14-digit numeric code');
      return;
    }
    if (cleanPhone && !INDIAN_MOBILE_REGEX.test(cleanPhone)) {
      toast.warning('Contact phone must be a valid 10-digit Indian mobile number (starting with 6-9)');
      return;
    }
    if (!INDIAN_PINCODE_REGEX.test(cleanPin)) {
      toast.warning('Please enter a valid 6-digit Indian PIN code');
      return;
    }
    if (!addressLine1.trim()) {
      toast.warning('Shop / Office No., Building, or Street is required');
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

    if (rawLat === '' || rawLng === '') {
      toast.warning(
        isSellerMode
          ? 'Pick the exact store location on the map to capture latitude & longitude'
          : 'Pick the exact office location on the map to capture latitude & longitude'
      );
      return;
    }

    let finalLatitude = Number(rawLat);
    let finalLongitude = Number(rawLng);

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

    if (isSellerMode && !is24Hours) {
      if (!openTime || !closeTime) {
        toast.warning('Please enter both store open and close times, or select 24 Hours Opened');
        return;
      }
      if (openTime === closeTime) {
        toast.warning('Open time and close time cannot be the same; select 24 Hours Opened instead');
        return;
      }
    }

    const endpoint = isSellerMode
      ? `/api/users/${user._id}/seller-store-address`
      : `/api/users/${user._id}/franchise-office-address`;

    setSaving(true);
    try {
      await apiClient.put(endpoint, {
        businessName: businessName.trim(),
        gstNumber: cleanGst,
        contactPhone: cleanPhone,
        pincode: cleanPin,
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim(),
        landmark: landmark.trim(),
        city: city.trim(),
        district: district.trim(),
        state: stateName.trim(),
        latitude: finalLatitude,
        longitude: finalLongitude,
        ...(isSellerMode
          ? {
              fssaiLicenseNo: cleanFssai,
              storeTiming: {
                is24Hours,
                openTime: is24Hours ? '' : openTime,
                closeTime: is24Hours ? '' : closeTime,
              },
            }
          : {}),
      });
      toast.success(
        isSellerMode
          ? `Updated Seller Store address for ${user.name}`
          : `Updated Franchise Office address for ${user.name}`
      );
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save office/store address');
    } finally {
      setSaving(false);
    }
  };

  const Icon = isSellerMode ? Store : Building2;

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
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm ${
                isSellerMode
                  ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                  : 'bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400'
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isSellerMode ? 'Seller Store / Dispatch Address' : 'Franchise Office / Hub Address'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Full physical Indian address, PIN code &amp; exact coordinates for{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">{user.name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasOtherAddress && (
              <button
                type="button"
                onClick={handleCopyFromOther}
                className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <Copy className="w-3 h-3" />
                <span>{isSellerMode ? 'Copy Office Addr' : 'Copy Store Addr'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 gap-4">
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
            {/* Business / Store / Office Name + PIN Code + Contact Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isSellerMode ? 'Store / Shop Name' : 'Franchise / Office Name'}
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder={
                    isSellerMode
                      ? 'e.g. Maa Tara Electronics'
                      : 'e.g. Patna Central Franchise Hub'
                  }
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  PIN Code (6 digits) *
                </label>
                <div className="relative">
                  <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="800001"
                    className="w-full bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-white pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    required
                  />
                </div>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isSellerMode ? 'Store Phone (Optional)' : 'Office Phone (Optional)'}
                </label>
                <div className="flex items-center bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 focus-within:border-sky-500 overflow-hidden">
                  <span className="px-2.5 py-2.5 text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 border-r border-slate-200 dark:border-slate-700 shrink-0 flex items-center">
                    <Phone className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit mobile"
                    className="w-full bg-transparent text-xs text-slate-900 dark:text-white px-3 py-2.5 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Compliance Registrations: Mandatory GSTIN + Optional Seller FSSAI */}
            <div className={`grid grid-cols-1 ${isSellerMode ? 'sm:grid-cols-2' : ''} gap-3`}>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  GST Number (GSTIN - 15 chars) *
                </label>
                <div className="relative">
                  <FileCheck2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={15}
                    value={gstNumber}
                    onChange={(e) =>
                      setGstNumber(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))
                    }
                    placeholder="e.g. 10AAPCU9603R1ZM"
                    className="w-full bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold uppercase text-slate-900 dark:text-white pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                    required
                  />
                </div>
              </div>

              {isSellerMode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    FSSAI License No. (Optional - 14 digits)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    value={fssaiLicenseNo}
                    onChange={(e) =>
                      setFssaiLicenseNo(e.target.value.replace(/\D/g, '').slice(0, 14))
                    }
                    placeholder="e.g. 10012011000168 (Food / Grocery)"
                    className="w-full bg-slate-50 dark:bg-slate-800 text-xs font-mono font-semibold text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>
              )}
            </div>

            {/* Address Line 1 */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isSellerMode
                  ? 'Shop / Plot No., Building, Market, Street *'
                  : 'Office / Suite No., Building, Complex, Street *'}
              </label>
              <input
                type="text"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder={
                  isSellerMode
                    ? 'e.g. Shop 14, Ground Floor, City Plaza, Main Road'
                    : 'e.g. Suite 204, 2nd Floor, Commerce Tower, Station Road'
                }
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                required
              />
            </div>

            {/* Address Line 2 + Landmark */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Area, Colony, Sector, Industrial Estate
                </label>
                <input
                  type="text"
                  value={addressLine2}
                  onChange={(e) => setAddressLine2(e.target.value)}
                  placeholder="e.g. Fraser Road, Commercial Zone"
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
                  placeholder="e.g. Near Dakbungalow Chauraha"
                  className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* City, State, District */}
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
                <MapPinned
                  className={`w-4 h-4 shrink-0 ${
                    isSellerMode ? 'text-sky-500' : 'text-teal-500'
                  }`}
                />
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Exact {isSellerMode ? 'Store' : 'Office'} Location (Latitude &amp; Longitude) *
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Pin the precise {isSellerMode ? 'store / dispatch' : 'office / hub'} point on the
                    map for geofencing, routing &amp; deliveries.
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
                    Latitude *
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
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Longitude *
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
                    required
                  />
                </div>
              </div>
            </div>

            {/* Seller Store Timing (Open/Close Time or 24 Hours Opened) */}
            {isSellerMode && (
              <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-sky-500" />
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Store Timing *
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Specify daily opening &amp; closing hours or mark as open 24 hours
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIs24Hours(false)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                        !is24Hours
                          ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      Open / Close Time
                    </button>
                    <button
                      type="button"
                      onClick={() => setIs24Hours(true)}
                      className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                        is24Hours
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {is24Hours && <Check className="w-3 h-3 stroke-[2.5]" />}
                      <span>24 Hours Opened</span>
                    </button>
                  </div>
                </div>

                {!is24Hours ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Open Time *
                      </label>
                      <input
                        type="time"
                        value={openTime}
                        onChange={(e) => setOpenTime(e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Close Time *
                      </label>
                      <input
                        type="time"
                        value={closeTime}
                        onChange={(e) => setCloseTime(e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                        required
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 flex items-center space-x-2">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>This seller store is marked as Open 24 Hours every day.</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
            <span className="text-[11px] text-slate-400">
              PIN code &amp; GPS coordinates are stored separately for hub &amp; courier routing.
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
                className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold transition-all shadow-md active:scale-[0.98] disabled:opacity-50 ${
                  isSellerMode
                    ? 'bg-sky-600 hover:bg-sky-700 shadow-sky-600/20'
                    : 'bg-teal-600 hover:bg-teal-700 shadow-teal-600/20'
                }`}
              >
                {saving
                  ? 'Saving...'
                  : isSellerMode
                  ? 'Save Store Address'
                  : 'Save Office Address'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
