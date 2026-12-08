import { useState, useEffect } from 'react';
import apiClient from '../utils/apiClient';
import { createPortal } from 'react-dom';
import {
  MapPin,
  LocateFixed,
  Hash,
  Map as MapIcon,
  Home,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import LocationPickerMap from './LocationPickerMap';
import { loadGoogleMaps } from '../utils/googleMapsLoader';

/**
 * Reverse-geocode lat/lng using Google Maps Geocoder (if available) or Nominatim fallback.
 */
export async function resolveCoordinatesToLocation(lat, lng) {
  // 1. Try Google Maps Geocoder if available
  try {
    const google = await loadGoogleMaps();
    if (google?.maps?.Geocoder) {
      const geocoder = new google.maps.Geocoder();
      const result = await new Promise((resolve) => {
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
          if (status === 'OK' && results?.[0]) resolve(results[0]);
          else resolve(null);
        });
      });
      if (result) {
        const comps = result.address_components || [];
        const find = (type) => comps.find((c) => c.types?.includes(type))?.long_name || '';
        const pincode = find('postal_code');
        const city =
          find('locality') ||
          find('sublocality_level_1') ||
          find('administrative_area_level_3') ||
          find('administrative_area_level_2');
        const district = find('administrative_area_level_2');
        const state = find('administrative_area_level_1');
        return {
          label: city || district || pincode || 'Current Location',
          city,
          district,
          state,
          pincode,
          formattedAddress: result.formatted_address || '',
          latitude: lat,
          longitude: lng,
          source: 'gps',
        };
      }
    }
  } catch {
    // Fall through to Nominatim
  }

  // 2. Fallback: OpenStreetMap Nominatim
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&addressdetails=1`
    );
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const pincode = addr.postcode || '';
      const city = addr.city || addr.town || addr.village || addr.suburb || addr.county || '';
      const district = addr.state_district || addr.county || '';
      const state = addr.state || '';
      return {
        label: city || district || pincode || 'Current Location',
        city,
        district,
        state,
        pincode,
        formattedAddress: data?.display_name || '',
        latitude: lat,
        longitude: lng,
        source: 'gps',
      };
    }
  } catch {
    // Ignore
  }

  return {
    label: `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
    city: '',
    district: '',
    state: '',
    pincode: '',
    formattedAddress: '',
    latitude: lat,
    longitude: lng,
    source: 'gps',
  };
}

export default function DeliveryLocationModal({
  isOpen,
  mandatory = false,
  user = null,
  currentLocation = null,
  onSelectLocation,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('pincode'); // 'pincode' | 'map' | 'addresses'
  const [detecting, setDetecting] = useState(false);
  const [fetchedAddresses, setFetchedAddresses] = useState(null);

  // Pin code state
  const [pincodeInput, setPincodeInput] = useState(currentLocation?.pincode || '');
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeError, setPincodeError] = useState('');

  // Map picker state
  const [mapLat, setMapLat] = useState(currentLocation?.latitude ?? null);
  const [mapLng, setMapLng] = useState(currentLocation?.longitude ?? null);
  const [mapResolved, setMapResolved] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setPincodeInput(currentLocation?.pincode || '');
      setPincodeError('');
      setMapLat(currentLocation?.latitude ?? null);
      setMapLng(currentLocation?.longitude ?? null);
      setMapResolved(null);
      if (!user && activeTab === 'addresses') {
        setActiveTab('pincode');
      }
    }
  }, [isOpen, currentLocation, user, activeTab]);

  // Always fetch fresh saved addresses when the modal opens so newly added/edited
  // addresses (e.g. from My Addresses page) appear without a hard refresh.
  useEffect(() => {
    if (!isOpen || !user) {
      return;
    }
    let active = true;
    apiClient
      .get('/api/users/me/addresses')
      .then((res) => {
        if (active) setFetchedAddresses(res.data?.data?.addresses || []);
      })
      .catch(() => {
        // Fall back to addresses embedded on the user object.
      });
    return () => {
      active = false;
    };
  }, [isOpen, user?._id]);

  if (!isOpen) return null;

  const savedAddresses = Array.isArray(fetchedAddresses)
    ? fetchedAddresses
    : Array.isArray(user?.addresses)
    ? user.addresses
    : [];

  const handleDetectAutomatically = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser. Please enter a pin code or select on map.');
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const resolved = await resolveCoordinatesToLocation(
            pos.coords.latitude,
            pos.coords.longitude
          );
          toast.success(`Location detected: ${resolved.label}${resolved.pincode ? ` ${resolved.pincode}` : ''}`);
          onSelectLocation(resolved);
        } catch {
          toast.error('Unable to resolve your coordinates. Please use pin code or map.');
        } finally {
          setDetecting(false);
        }
      },
      (err) => {
        setDetecting(false);
        if (err.code === err.PERMISSION_DENIED) {
          toast.warning('Location permission denied. Please enter your pin code or drop a pin on the map.');
        } else {
          toast.warning('Could not detect location automatically. Please set it manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleApplyPincode = async (e) => {
    e.preventDefault();
    const clean = pincodeInput.trim();
    if (!/^\d{6}$/.test(clean)) {
      setPincodeError('Please enter a valid 6-digit Indian pin code.');
      return;
    }
    setPincodeError('');
    setPincodeLoading(true);
    try {
      let city = '';
      let district = '';
      let state = '';

      // Lookup Indian postal pin code details (with timeout + Nominatim fallback)
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(`https://api.postalpincode.in/pincode/${clean}`, {
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (res.ok) {
          const json = await res.json();
          const po = json?.[0]?.PostOffice?.[0];
          if (po) {
            city = po.Block && po.Block !== 'NA' ? po.Block : po.Name || '';
            district = po.District || '';
            state = po.State || '';
          }
        }
      } catch {
        // Fallback below if postal API times out or is unreachable
      }

      if (!district || !state) {
        try {
          const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(
              clean
            )}&country=India&format=json&addressdetails=1`
          );
          if (nomRes.ok) {
            const nomJson = await nomRes.json();
            const addr = nomJson?.[0]?.address || {};
            if (!city) city = addr.city || addr.town || addr.village || addr.county || '';
            if (!district) district = addr.state_district || addr.county || '';
            if (!state) state = addr.state || '';
          }
        } catch {
          // Ignore fallback error
        }
      }

      const loc = {
        label: city || district || clean,
        city,
        district,
        state,
        pincode: clean,
        formattedAddress: [city, district, state, clean].filter(Boolean).join(', '),
        latitude: null,
        longitude: null,
        source: 'pincode',
      };
      toast.success(`Delivery location set to ${loc.label} ${clean}`);
      onSelectLocation(loc);
    } finally {
      setPincodeLoading(false);
    }
  };

  const handleConfirmMapLocation = () => {
    if (!Number.isFinite(Number(mapLat)) || !Number.isFinite(Number(mapLng))) {
      toast.warning('Please search or tap on the map to drop a location marker first.');
      return;
    }
    const loc = {
      label: mapResolved?.city || mapResolved?.district || mapResolved?.pincode || 'Pinned Location',
      city: mapResolved?.city || '',
      district: mapResolved?.district || '',
      state: mapResolved?.state || '',
      pincode: mapResolved?.pincode || '',
      formattedAddress: mapResolved?.formattedAddress || `${Number(mapLat).toFixed(4)}, ${Number(mapLng).toFixed(4)}`,
      latitude: Number(mapLat),
      longitude: Number(mapLng),
      source: 'map',
    };
    toast.success(`Delivery location set to ${loc.label}${loc.pincode ? ` ${loc.pincode}` : ''}`);
    onSelectLocation(loc);
  };

  const handleSelectSavedAddress = (addr) => {
    const loc = {
      label: addr.city || addr.district || addr.label || addr.pincode,
      city: addr.city || '',
      district: addr.district || '',
      state: addr.state || '',
      pincode: addr.pincode || '',
      formattedAddress: [addr.addressLine1, addr.city, addr.state, addr.pincode].filter(Boolean).join(', '),
      latitude: addr.latitude ?? null,
      longitude: addr.longitude ?? null,
      source: 'address',
    };
    toast.success(`Delivery location set to ${loc.label}${loc.pincode ? ` ${loc.pincode}` : ''}`);
    onSelectLocation(loc);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!mandatory) onClose?.();
      }}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Choose Your Delivery Location
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mandatory
                  ? 'Please set your location to see accurate product availability and quick delivery options.'
                  : 'Update your delivery location for accurate availability and shipping.'}
              </p>
            </div>
          </div>

          {!mandatory && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close location modal"
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Auto Detect Button */}
        <button
          type="button"
          onClick={handleDetectAutomatically}
          disabled={detecting}
          className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-950/70 text-xs font-bold transition-colors disabled:opacity-60"
        >
          {detecting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LocateFixed className="w-4 h-4" />
          )}
          <span>{detecting ? 'Detecting your location...' : 'Detect My Location Automatically'}</span>
        </button>

        {/* Mode Tabs */}
        <div className={`grid gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 ${user ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <button
            type="button"
            onClick={() => setActiveTab('pincode')}
            className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'pincode'
                ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            <span>Pin Code</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'map'
                ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Select on Map</span>
          </button>

          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('addresses')}
              className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'addresses'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>Saved Addresses</span>
            </button>
          )}
        </div>

        {/* Tab 1: Pin Code */}
        {activeTab === 'pincode' && (
          <form onSubmit={handleApplyPincode} className="space-y-3 pt-1">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Enter Indian Pin Code (6 digits)
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  value={pincodeInput}
                  onChange={(e) => {
                    setPincodeInput(e.target.value.replace(/\D/g, ''));
                    setPincodeError('');
                  }}
                  placeholder="e.g., 835204 or 800001"
                  className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  disabled={pincodeLoading}
                  className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
                >
                  {pincodeLoading ? 'Checking...' : 'Apply'}
                </button>
              </div>
              {pincodeError && (
                <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center space-x-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{pincodeError}</span>
                </p>
              )}
            </div>
          </form>
        )}

        {/* Tab 2: Map Picker (with location search & marker) */}
        {activeTab === 'map' && (
          <div className="space-y-3">
            <LocationPickerMap
              latitude={mapLat}
              longitude={mapLng}
              heightClass="h-60"
              onChange={({ latitude, longitude }) => {
                setMapLat(latitude);
                setMapLng(longitude);
              }}
              onAddressResolved={(info) => {
                setMapResolved(info);
              }}
            />

            {mapResolved?.formattedAddress && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-800 dark:text-emerald-300 flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{mapResolved.formattedAddress}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmMapLocation}
              className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors"
            >
              Confirm Map Location
            </button>
          </div>
        )}

        {/* Tab 3: Saved Addresses (Logged-in users only) */}
        {activeTab === 'addresses' && user && (
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {savedAddresses.length === 0 ? (
              <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                You don&apos;t have any saved addresses yet. Use Pin Code or Select on Map above.
              </div>
            ) : (
              savedAddresses.map((addr, idx) => (
                <button
                  key={addr._id || idx}
                  type="button"
                  onClick={() => handleSelectSavedAddress(addr)}
                  className="w-full text-left p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-sky-500 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {addr.label || 'Saved Address'}
                      </span>
                      {addr.isDefault && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {[addr.addressLine1, addr.addressLine2, addr.landmark].filter(Boolean).join(', ')}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {[addr.city, addr.district, addr.state].filter(Boolean).join(', ')} — {addr.pincode}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 shrink-0">
                    Deliver Here
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
