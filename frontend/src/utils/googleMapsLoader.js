let googleMapsPromise = null;
let googleMapsAuthFailed = false;

export function getGoogleMapsApiKey() {
  return (
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
    import.meta.env.VITE_TRANSLATE_API_KEY ||
    import.meta.env.VITE_FIREBASE_API_KEY ||
    ''
  ).trim();
}

export function hasGoogleMapsAuthFailed() {
  return googleMapsAuthFailed;
}

/**
 * Dynamically loads the Google Maps JavaScript SDK with Places and Geometry libraries.
 * Uses native Polygon/Polyline APIs for drawing (Maps JS >= 3.65 removed DrawingManager).
 */
export function loadGoogleMaps() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps can only be loaded in a browser environment'));
  }

  if (googleMapsAuthFailed) {
    return Promise.reject(new Error('GOOGLE_MAPS_AUTH_FAILED'));
  }

  if (window.google?.maps?.Map) {
    return Promise.resolve(window.google);
  }

  if (googleMapsPromise) {
    return googleMapsPromise;
  }

  const apiKey = getGoogleMapsApiKey();
  if (!apiKey) {
    return Promise.reject(new Error('GOOGLE_MAPS_API_KEY_MISSING'));
  }

  // Register global Google Maps auth failure hook
  const prevAuthFailure = window.gm_authFailure;
  window.gm_authFailure = () => {
    googleMapsAuthFailed = true;
    window.dispatchEvent(new CustomEvent('bd:google_maps_auth_error'));
    if (typeof prevAuthFailure === 'function') {
      prevAuthFailure();
    }
  };

  googleMapsPromise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById('bd-google-maps-script');
    if (existingScript) {
      if (window.google?.maps?.Map) {
        resolve(window.google);
        return;
      }
      existingScript.addEventListener('load', () => {
        if (window.google?.maps?.Map) resolve(window.google);
        else reject(new Error('Google Maps failed to initialize'));
      });
      existingScript.addEventListener('error', () => {
        googleMapsPromise = null;
        reject(new Error('Failed to load Google Maps script'));
      });
      return;
    }

    const script = document.createElement('script');
    script.id = 'bd-google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&libraries=places,geometry`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      if (googleMapsAuthFailed) {
        reject(new Error('GOOGLE_MAPS_AUTH_FAILED'));
        return;
      }
      if (window.google?.maps?.Map) {
        resolve(window.google);
      } else {
        googleMapsPromise = null;
        reject(new Error('Google Maps object not available after script load'));
      }
    };

    script.onerror = () => {
      googleMapsPromise = null;
      reject(new Error('Network error while loading Google Maps'));
    };

    document.head.appendChild(script);
  });

  return googleMapsPromise;
}

/**
 * Clean dark-mode styles for Google Maps
 */
export const DARK_MAP_STYLES = [
  { elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#e2e8f0' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#64748b' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#0f292e' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#334155' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#1e293b' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#475569' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#475569' }] },
];
