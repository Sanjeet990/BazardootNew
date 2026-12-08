import { atom, useAtomState } from '@zedux/react';

const STORAGE_KEY = 'bd_delivery_location';

function getInitialLocation() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.pincode || parsed.city || parsed.label || (parsed.latitude && parsed.longitude))) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export const locationAtom = atom('deliveryLocation', {
  location: getInitialLocation(),
});

export function useDeliveryLocation() {
  const [state, setState] = useAtomState(locationAtom);

  const setLocation = (nextLocation) => {
    try {
      if (nextLocation) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextLocation));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
    setState({ location: nextLocation || null });
  };

  const clearLocation = () => setLocation(null);

  return {
    location: state.location,
    setLocation,
    clearLocation,
  };
}
