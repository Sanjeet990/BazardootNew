import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, LocateFixed, MapPinned, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { useTheme } from '../atoms/themeAtom';
import { DARK_MAP_STYLES, loadGoogleMaps } from '../utils/googleMapsLoader';

const DEFAULT_INDIA_CENTER = { lat: 20.5937, lng: 78.9629 };

function parseCoordinate(value) {
  if (value === '' || value === null || value === undefined) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function formatCoordinate(value) {
  return Number.isFinite(value) ? value.toFixed(6) : '—';
}

/**
 * Reusable Google Maps picker for capturing the exact latitude/longitude of an
 * Indian address. Users can search a place, tap/drag a pin, or use their
 * device's current location. Falls back gracefully to manual coordinate entry.
 */
export default function LocationPickerMap({
  latitude,
  longitude,
  onChange,
  onAddressResolved,
  heightClass = 'h-56',
}) {
  const { theme } = useTheme();

  const mapContainerRef = useRef(null);
  const googleRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onAddressResolvedRef = useRef(onAddressResolved);
  const coordinatesRef = useRef({ latitude, longitude });
  const isMountedRef = useRef(true);

  coordinatesRef.current = { latitude, longitude };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [detectedAddress, setDetectedAddress] = useState('');

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onAddressResolvedRef.current = onAddressResolved;
  }, [onAddressResolved]);

  function reverseGeocode(position) {
    const google = googleRef.current;
    if (!google?.maps?.Geocoder) return;

    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ location: position }, (results, status) => {
      if (!isMountedRef.current) return;
      if (status !== 'OK' || !results?.[0]) {
        setDetectedAddress('');
        return;
      }

      const result = results[0];
      const components = result.address_components || [];
      const findComponent = (type) =>
        components.find((component) => component.types?.includes(type))?.long_name || '';

      setDetectedAddress(result.formatted_address || '');
      onAddressResolvedRef.current?.({
        formattedAddress: result.formatted_address || '',
        pincode: findComponent('postal_code'),
        city:
          findComponent('locality') ||
          findComponent('sublocality_level_1') ||
          findComponent('administrative_area_level_3'),
        district: findComponent('administrative_area_level_2'),
        state: findComponent('administrative_area_level_1'),
      });
    });
  }

  function buildMarker(google, map, position) {
    const marker = new google.maps.Marker({
      position,
      map,
      draggable: true,
      title: 'Exact location',
    });

    marker.addListener('dragend', () => {
      const next = marker.getPosition();
      if (next) applyPoint(next.lat(), next.lng());
    });

    return marker;
  }

  function applyPoint(lat, lng, { pan = false, zoom = 16 } = {}) {
    const google = googleRef.current;
    const map = mapRef.current;
    if (!google || !map) return;

    const position = { lat, lng };
    if (markerRef.current) {
      markerRef.current.setPosition(position);
    } else {
      markerRef.current = buildMarker(google, map, position);
    }

    if (pan) {
      map.panTo(position);
      map.setZoom(Math.max(map.getZoom() || zoom, zoom));
    }

    onChangeRef.current?.({
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
    });
    reverseGeocode(position);
  }

  // Initialize the map once per mount (the parent modal unmounts on close).
  useEffect(() => {
    let cancelled = false;
    let clickListener = null;

    async function initMap() {
      if (!mapContainerRef.current) return;

      try {
        const google = await loadGoogleMaps();
        if (cancelled || !mapContainerRef.current) return;

        googleRef.current = google;

        // Read the latest coordinates (the parent form may populate them in an
        // effect that runs while the Google Maps SDK is still loading).
        const initialLat = parseCoordinate(coordinatesRef.current.latitude);
        const initialLng = parseCoordinate(coordinatesRef.current.longitude);
        const hasInitialPoint = initialLat !== null && initialLng !== null;
        const center = hasInitialPoint
          ? { lat: initialLat, lng: initialLng }
          : DEFAULT_INDIA_CENTER;

        const map = new google.maps.Map(mapContainerRef.current, {
          center,
          zoom: hasInitialPoint ? 16 : 5,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: false,
          styles: theme === 'dark' ? DARK_MAP_STYLES : null,
        });
        mapRef.current = map;

        if (hasInitialPoint) {
          markerRef.current = buildMarker(google, map, center);
          reverseGeocode(center);
        }

        clickListener = map.addListener('click', (event) => {
          if (!event.latLng) return;
          applyPoint(event.latLng.lat(), event.latLng.lng());
        });

        setMapLoading(false);
      } catch (err) {
        if (cancelled) return;
        setMapError(err?.message || 'GOOGLE_MAPS_LOAD_ERROR');
        setMapLoading(false);
      }
    }

    initMap();

    return () => {
      cancelled = true;
      clickListener?.remove?.();
      if (markerRef.current) {
        markerRef.current.setMap(null);
        markerRef.current = null;
      }
      mapRef.current = null;
      googleRef.current = null;
    };
    // Mount-only: initial coordinates are read here, later changes are synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep marker in sync when coordinates are changed from the manual inputs.
  useEffect(() => {
    const google = googleRef.current;
    const map = mapRef.current;
    if (!google || !map) return;

    const lat = parseCoordinate(latitude);
    const lng = parseCoordinate(longitude);

    if (lat === null || lng === null) {
      if (markerRef.current) {
        markerRef.current.setMap(null);
        markerRef.current = null;
      }
      return;
    }

    const position = { lat, lng };

    if (markerRef.current) {
      const current = markerRef.current.getPosition();
      if (
        current &&
        Math.abs(current.lat() - lat) < 1e-7 &&
        Math.abs(current.lng() - lng) < 1e-7
      ) {
        return;
      }
      markerRef.current.setPosition(position);
    } else {
      markerRef.current = buildMarker(google, map, position);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude]);

  // Keep map theme in sync with the app theme while the picker is open.
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setOptions({
        styles: theme === 'dark' ? DARK_MAP_STYLES : null,
      });
    }
  }, [theme]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.warning('Geolocation is not supported by this browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!isMountedRef.current) return;
        setLocating(false);
        setSearchQuery('');
        applyPoint(position.coords.latitude, position.coords.longitude, {
          pan: true,
          zoom: 17,
        });
      },
      () => {
        if (!isMountedRef.current) return;
        setLocating(false);
        toast.warning('Unable to read your current location. Please pick the point on the map.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleSearch = async (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();

    const query = searchQuery.trim();
    if (!query || searching) return;

    const google = googleRef.current;
    if (!google?.maps) {
      toast.warning('Map is still loading. Please try again in a moment.');
      return;
    }

    setSearching(true);

    let location = null;
    let label = '';
    let geocodeStatus = '';
    let blockedByApiConfig = false;

    try {
      // 1) Places API (New): same API path used by the franchise geofence search.
      const Place = google.maps.places?.Place;
      if (Place?.searchByText) {
        try {
          const { places } = await Place.searchByText({
            textQuery: query,
            fields: ['location', 'formattedAddress', 'displayName'],
            includedRegionCodes: ['in'],
            language: 'en',
          });
          const place = Array.isArray(places) ? places[0] : null;
          if (place?.location) {
            location = place.location;
            label = place.formattedAddress || place.displayName || query;
          }
        } catch {
          blockedByApiConfig = true;
        }
      }

      // 2) Places API (New) autocomplete suggestions fallback.
      if (!location && google.maps.places?.AutocompleteSuggestion) {
        try {
          const { suggestions } = await google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: query,
            includedRegionCodes: ['in'],
          });
          const prediction = suggestions?.[0]?.placePrediction;
          if (prediction) {
            const place = prediction.toPlace();
            await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
            if (place.location) {
              location = place.location;
              label = place.formattedAddress || place.displayName || query;
            }
          }
        } catch {
          blockedByApiConfig = true;
        }
      }

      // 3) Legacy Places fallback.
      if (!location && google.maps.places?.AutocompleteService) {
        try {
          const predictions = await new Promise((resolve) => {
            new google.maps.places.AutocompleteService().getPlacePredictions(
              { input: query, componentRestrictions: { country: 'in' } },
              (results, status) => resolve({ results, status })
            );
          });
          const firstPrediction = predictions.results?.[0];
          if (firstPrediction?.place_id && google.maps.places?.PlacesService && mapRef.current) {
            const details = await new Promise((resolve) => {
              const service = new google.maps.places.PlacesService(mapRef.current);
              service.getDetails(
                {
                  placeId: firstPrediction.place_id,
                  fields: ['geometry', 'formatted_address', 'name'],
                },
                (result, status) => resolve({ result, status })
              );
            });
            if (details.result?.geometry?.location) {
              location = details.result.geometry.location;
              label = details.result.formatted_address || details.result.name || query;
            }
          }
        } catch {
          blockedByApiConfig = true;
        }
      }

      // 4) Geocoder fallback.
      if (!location && google.maps.Geocoder) {
        const geocode = await new Promise((resolve) => {
          new google.maps.Geocoder().geocode(
            { address: query, componentRestrictions: { country: 'in' } },
            (results, status) => resolve({ results, status })
          );
        });
        geocodeStatus = geocode.status || '';
        if (geocode.results?.[0]?.geometry?.location) {
          location = geocode.results[0].geometry.location;
          label = geocode.results[0].formatted_address || query;
        } else if (geocodeStatus === 'REQUEST_DENIED') {
          blockedByApiConfig = true;
        }
      }

      if (!isMountedRef.current) return;

      if (location) {
        setSearchQuery(label || query);
        applyPoint(location.lat(), location.lng(), { pan: true, zoom: 16 });
      } else if (blockedByApiConfig || geocodeStatus === 'REQUEST_DENIED') {
        toast.error(
          'Google blocked the map search request. Enable the Places / Geocoding API for the Maps API key (or tap the map to pick the point manually).'
        );
      } else {
        toast.warning(
          `Couldn't find "${query}" on the map. Try a more specific area, or tap the map to pick the point.`
        );
      }
    } catch {
      if (isMountedRef.current) {
        toast.error('Map search failed. Please try again or tap the map to pick the point.');
      }
    } finally {
      if (isMountedRef.current) setSearching(false);
    }
  };

  const latValue = parseCoordinate(latitude);
  const lngValue = parseCoordinate(longitude);
  const hasPoint = latValue !== null && lngValue !== null;
  const mapUnavailable = Boolean(mapError);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center space-x-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <MapPinned className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          <span>Tap the map or drag the pin to set the exact location</span>
        </span>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="min-h-[32px] inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 border border-slate-200 dark:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5" />
          )}
          <span>{locating ? 'Locating...' : 'Use my location'}</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                event.stopPropagation();
                handleSearch(event);
              }
            }}
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Search address, landmark or area..."
            disabled={mapUnavailable}
            className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 disabled:opacity-60"
          />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          disabled={searching || !searchQuery.trim() || mapUnavailable}
          className="min-h-[36px] inline-flex items-center space-x-1 px-3 py-2 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
        >
          {searching ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">Find</span>
        </button>
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
        <div ref={mapContainerRef} className={`${heightClass} w-full`} />

        {mapLoading && !mapUnavailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-100/85 dark:bg-slate-800/85 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
            Loading map...
          </div>
        )}

        {mapUnavailable && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-4 text-center bg-slate-100 dark:bg-slate-800">
            <AlertCircle className="w-5 h-5 text-amber-500" />
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {mapError === 'GOOGLE_MAPS_API_KEY_MISSING' || mapError === 'GOOGLE_MAPS_AUTH_FAILED'
                ? 'Map unavailable (Google Maps API key issue).'
                : 'Could not load the map.'}
            </p>
            <p className="text-[10px] text-slate-400">
              You can still enter latitude &amp; longitude manually below.
            </p>
          </div>
        )}

        {!mapLoading && !mapUnavailable && detectedAddress && (
          <div
            className="absolute bottom-2 left-2 right-2 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-sm text-[10px] text-slate-600 dark:text-slate-300 truncate"
            title={detectedAddress}
          >
            <span className="font-semibold text-slate-700 dark:text-slate-200">Detected: </span>
            {detectedAddress}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
        <span>{hasPoint ? 'Exact point selected' : 'No point selected yet'}</span>
        <span className="font-mono font-semibold text-slate-500 dark:text-slate-400">
          {hasPoint ? `${formatCoordinate(latValue)}, ${formatCoordinate(lngValue)}` : '—'}
        </span>
      </div>
    </div>
  );
}
