import { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Search,
  MapPin,
  PenTool,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Compass,
  Undo2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { useTheme } from '../atoms/themeAtom';
import {
  loadGoogleMaps,
  DARK_MAP_STYLES,
  hasGoogleMapsAuthFailed,
} from '../utils/googleMapsLoader';

const DEFAULT_INDIA_CENTER = { lat: 20.5937, lng: 78.9629 };

const POLYGON_STYLE = {
  fillColor: '#0284c7',
  fillOpacity: 0.25,
  strokeColor: '#0284c7',
  strokeWeight: 2.5,
  editable: true,
  draggable: true,
};

function computeCentroid(points) {
  if (!points || points.length === 0) return null;
  const sum = points.reduce(
    (acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }),
    { lat: 0, lng: 0 }
  );
  return {
    lat: Number((sum.lat / points.length).toFixed(6)),
    lng: Number((sum.lng / points.length).toFixed(6)),
  };
}

function extractPointsFromGooglePolygon(google, polygon) {
  if (!polygon) return { points: [], areaSqKm: 0, center: null };
  const path = polygon.getPath();
  const points = [];
  for (let i = 0; i < path.getLength(); i += 1) {
    const pt = path.getAt(i);
    points.push({
      lat: Number(pt.lat().toFixed(6)),
      lng: Number(pt.lng().toFixed(6)),
    });
  }
  let areaSqKm = 0;
  if (points.length >= 3 && google?.maps?.geometry?.spherical) {
    const areaSqMeters = google.maps.geometry.spherical.computeArea(path);
    areaSqKm = Number((areaSqMeters / 1_000_000).toFixed(2));
  }
  const center = computeCentroid(points);
  return { points, areaSqKm, center };
}

/**
 * Interactive Modal for drawing and saving a Franchise Geofence Service Area on Google Maps.
 * Uses native Google Maps Polygon/Polyline drawing (compatible with Maps JS API v3.65+).
 */
export function ManageFranchiseAreaModal({ isOpen, user, onClose, onSuccess }) {
  const { theme } = useTheme();
  const mapContainerRef = useRef(null);
  const searchInputRef = useRef(null);

  const googleRef = useRef(null);
  const mapRef = useRef(null);
  const activePolygonRef = useRef(null);

  // Native click-to-draw state refs
  const drawListenersRef = useRef([]);
  const tempPolylineRef = useRef(null);
  const tempHoverLineRef = useRef(null);
  const tempPreviewPolyRef = useRef(null);
  const tempMarkersRef = useRef([]);
  const drawPointsRef = useRef([]);

  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState('');
  const [saving, setSaving] = useState(false);

  const [zoneName, setZoneName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [placeSuggestions, setPlaceSuggestions] = useState([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [draftVertexCount, setDraftVertexCount] = useState(0);
  const [polygonPoints, setPolygonPoints] = useState([]);
  const [areaSqKm, setAreaSqKm] = useState(0);
  const [centerCoords, setCenterCoords] = useState(null);

  const clearDrawingSession = useCallback(() => {
    drawListenersRef.current.forEach((l) => l.remove?.());
    drawListenersRef.current = [];
    if (tempPolylineRef.current) {
      tempPolylineRef.current.setMap(null);
      tempPolylineRef.current = null;
    }
    if (tempHoverLineRef.current) {
      tempHoverLineRef.current.setMap(null);
      tempHoverLineRef.current = null;
    }
    if (tempPreviewPolyRef.current) {
      tempPreviewPolyRef.current.setMap(null);
      tempPreviewPolyRef.current = null;
    }
    tempMarkersRef.current.forEach((m) => m.setMap(null));
    tempMarkersRef.current = [];
    drawPointsRef.current = [];
    setDraftVertexCount(0);

    if (mapRef.current) {
      mapRef.current.setOptions({
        draggableCursor: null,
        disableDoubleClickZoom: false,
      });
    }
  }, []);

  const clearPolygonFromMap = useCallback(() => {
    clearDrawingSession();
    if (activePolygonRef.current) {
      activePolygonRef.current.setMap(null);
      activePolygonRef.current = null;
    }
    setPolygonPoints([]);
    setAreaSqKm(0);
    setCenterCoords(null);
  }, [clearDrawingSession]);

  const attachPolygonListeners = useCallback((google, polygon) => {
    const syncPolygonState = () => {
      const { points, areaSqKm: sqKm, center } = extractPointsFromGooglePolygon(google, polygon);
      setPolygonPoints(points);
      setAreaSqKm(sqKm);
      setCenterCoords(center);
    };

    const path = polygon.getPath();
    google.maps.event.addListener(path, 'insert_at', syncPolygonState);
    google.maps.event.addListener(path, 'set_at', syncPolygonState);
    google.maps.event.addListener(path, 'remove_at', syncPolygonState);
    google.maps.event.addListener(polygon, 'dragend', syncPolygonState);
    syncPolygonState();
  }, []);

  const finishDrawingPolygon = useCallback(
    (google, map) => {
      const pts = [...drawPointsRef.current];
      if (pts.length < 3) {
        toast.warning('Click at least 3 points on the map to form a closed service area.');
        return;
      }

      clearDrawingSession();
      if (activePolygonRef.current) {
        activePolygonRef.current.setMap(null);
      }

      const newPoly = new google.maps.Polygon({
        paths: pts,
        ...POLYGON_STYLE,
        map,
      });
      activePolygonRef.current = newPoly;
      setIsDrawing(false);
      attachPolygonListeners(google, newPoly);
    },
    [attachPolygonListeners, clearDrawingSession]
  );

  const activateDrawingOnMap = useCallback(
    (google, map) => {
      clearDrawingSession();
      if (activePolygonRef.current) {
        activePolygonRef.current.setMap(null);
        activePolygonRef.current = null;
      }
      setPolygonPoints([]);
      setAreaSqKm(0);
      setCenterCoords(null);
      setIsDrawing(true);

      map.setOptions({
        draggableCursor: 'crosshair',
        disableDoubleClickZoom: true,
      });

      const refreshDraftShapes = (hoverLatLng = null) => {
        const pts = drawPointsRef.current;

        if (!tempPolylineRef.current) {
          tempPolylineRef.current = new google.maps.Polyline({
            path: pts,
            strokeColor: '#0284c7',
            strokeWeight: 2.5,
            clickable: false,
            map,
          });
        } else {
          tempPolylineRef.current.setPath(pts);
        }

        if (pts.length >= 3) {
          if (!tempPreviewPolyRef.current) {
            tempPreviewPolyRef.current = new google.maps.Polygon({
              paths: pts,
              fillColor: '#0284c7',
              fillOpacity: 0.16,
              strokeOpacity: 0,
              clickable: false,
              map,
            });
          } else {
            tempPreviewPolyRef.current.setPath(pts);
          }
        } else if (tempPreviewPolyRef.current) {
          tempPreviewPolyRef.current.setMap(null);
          tempPreviewPolyRef.current = null;
        }

        if (hoverLatLng && pts.length > 0) {
          const lastPt = pts[pts.length - 1];
          const hoverPath = [lastPt, { lat: hoverLatLng.lat(), lng: hoverLatLng.lng() }];
          if (!tempHoverLineRef.current) {
            tempHoverLineRef.current = new google.maps.Polyline({
              path: hoverPath,
              strokeColor: '#38bdf8',
              strokeOpacity: 0.85,
              strokeWeight: 2,
              clickable: false,
              map,
            });
          } else {
            tempHoverLineRef.current.setPath(hoverPath);
          }
        }
      };

      const clickListener = map.addListener('click', (e) => {
        const pt = {
          lat: Number(e.latLng.lat().toFixed(6)),
          lng: Number(e.latLng.lng().toFixed(6)),
        };

        const isFirstVertex = drawPointsRef.current.length === 0;
        drawPointsRef.current.push(pt);
        setDraftVertexCount(drawPointsRef.current.length);

        const marker = new google.maps.Marker({
          position: pt,
          map,
          title: isFirstVertex ? 'Click first point when ≥3 points to close area' : `Point ${drawPointsRef.current.length}`,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: isFirstVertex ? 7 : 5,
            fillColor: isFirstVertex ? '#10b981' : '#0284c7',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });

        if (isFirstVertex) {
          marker.addListener('click', () => {
            if (drawPointsRef.current.length >= 3) {
              finishDrawingPolygon(google, map);
            }
          });
        }

        tempMarkersRef.current.push(marker);
        refreshDraftShapes(e.latLng);
      });

      const moveListener = map.addListener('mousemove', (e) => {
        if (drawPointsRef.current.length > 0) {
          refreshDraftShapes(e.latLng);
        }
      });

      const dblClickListener = map.addListener('dblclick', () => {
        if (drawPointsRef.current.length >= 3) {
          finishDrawingPolygon(google, map);
        }
      });

      drawListenersRef.current.push(clickListener, moveListener, dblClickListener);
    },
    [clearDrawingSession, finishDrawingPolygon]
  );

  // Listen for Google Maps auth errors
  useEffect(() => {
    const handleAuthError = () => {
      setMapError('GOOGLE_MAPS_AUTH_FAILED');
      setMapLoading(false);
    };
    window.addEventListener('bd:google_maps_auth_error', handleAuthError);
    return () => window.removeEventListener('bd:google_maps_auth_error', handleAuthError);
  }, []);

  // Initialize state and Google Map when modal opens
  useEffect(() => {
    if (!isOpen || !user) return;

    const existingArea = user.franchiseServiceArea || {};
    const ring = existingArea.geometry?.coordinates?.[0] || [];
    const initialPoints = ring
      .map((coord) => ({ lat: Number(coord[1]), lng: Number(coord[0]) }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    // Strip closing duplicate vertex for editing
    if (
      initialPoints.length >= 2 &&
      initialPoints[0].lat === initialPoints[initialPoints.length - 1].lat &&
      initialPoints[0].lng === initialPoints[initialPoints.length - 1].lng
    ) {
      initialPoints.pop();
    }

    setZoneName(existingArea.name || '');
    setSearchQuery(existingArea.searchLocation || '');
    setPolygonPoints(initialPoints);
    setAreaSqKm(existingArea.areaSqKm || 0);
    setCenterCoords(existingArea.center?.lat ? existingArea.center : null);
    setIsDrawing(initialPoints.length === 0);
    setDraftVertexCount(0);
    setMapError('');
    setMapLoading(true);

    let isCancelled = false;

    async function initMap() {
      try {
        const google = await loadGoogleMaps();
        if (isCancelled || !mapContainerRef.current) return;

        googleRef.current = google;

        const initialCenter =
          existingArea.center?.lat && existingArea.center?.lng
            ? { lat: Number(existingArea.center.lat), lng: Number(existingArea.center.lng) }
            : initialPoints[0] || DEFAULT_INDIA_CENTER;

        const map = new google.maps.Map(mapContainerRef.current, {
          center: initialCenter,
          zoom: initialPoints.length >= 3 ? 12 : 5,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          styles: theme === 'dark' ? DARK_MAP_STYLES : null,
        });
        mapRef.current = map;

        // Render existing saved polygon or start drawing mode
        if (initialPoints.length >= 3) {
          const existingPoly = new google.maps.Polygon({
            paths: initialPoints,
            ...POLYGON_STYLE,
            map,
          });
          activePolygonRef.current = existingPoly;
          attachPolygonListeners(google, existingPoly);

          const bounds = new google.maps.LatLngBounds();
          initialPoints.forEach((pt) => bounds.extend(pt));
          map.fitBounds(bounds);
        } else {
          activateDrawingOnMap(google, map);
        }

        setMapLoading(false);
      } catch (err) {
        if (!isCancelled) {
          setMapError(err.message || 'GOOGLE_MAPS_LOAD_ERROR');
          setMapLoading(false);
        }
      }
    }

    initMap();

    return () => {
      isCancelled = true;
      clearDrawingSession();
      if (activePolygonRef.current) {
        activePolygonRef.current.setMap(null);
        activePolygonRef.current = null;
      }
      mapRef.current = null;
    };
  }, [isOpen, user, attachPolygonListeners, clearDrawingSession, activateDrawingOnMap, theme]);

  // Keep Google Maps theme synced when toggling light/dark while modal is open
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setOptions({
        styles: theme === 'dark' ? DARK_MAP_STYLES : null,
      });
    }
  }, [theme]);

  // Fetch Places API (New) Autocomplete suggestions when typing
  useEffect(() => {
    const query = searchQuery.trim();
    if (!isOpen || query.length < 2 || !googleRef.current?.maps?.places?.AutocompleteSuggestion) {
      setPlaceSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { AutocompleteSuggestion } = googleRef.current.maps.places;
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query,
          includedRegionCodes: ['in'],
        });
        if (!cancelled) {
          setPlaceSuggestions(Array.isArray(suggestions) ? suggestions.slice(0, 5) : []);
        }
      } catch {
        if (!cancelled) setPlaceSuggestions([]);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, isOpen]);

  if (!isOpen || !user) return null;

  const handleStartDrawing = () => {
    const google = googleRef.current;
    const map = mapRef.current;
    if (!google || !map) return;
    activateDrawingOnMap(google, map);
  };

  const handleUndoPoint = () => {
    if (drawPointsRef.current.length === 0) return;
    drawPointsRef.current.pop();
    setDraftVertexCount(drawPointsRef.current.length);

    const removedMarker = tempMarkersRef.current.pop();
    if (removedMarker) removedMarker.setMap(null);

    if (tempPolylineRef.current) {
      tempPolylineRef.current.setPath(drawPointsRef.current);
    }
    if (tempPreviewPolyRef.current) {
      if (drawPointsRef.current.length >= 3) {
        tempPreviewPolyRef.current.setPath(drawPointsRef.current);
      } else {
        tempPreviewPolyRef.current.setMap(null);
        tempPreviewPolyRef.current = null;
      }
    }
    if (tempHoverLineRef.current && drawPointsRef.current.length === 0) {
      tempHoverLineRef.current.setMap(null);
      tempHoverLineRef.current = null;
    }
  };

  const handleFinishShape = () => {
    const google = googleRef.current;
    const map = mapRef.current;
    if (!google || !map) return;
    finishDrawingPolygon(google, map);
  };

  const handleClearArea = () => {
    clearPolygonFromMap();
    setIsDrawing(false);
  };

  const handleSelectSuggestion = async (suggestion) => {
    const map = mapRef.current;
    const pred = suggestion?.placePrediction;
    if (!pred || !map) return;

    const textLabel = pred.text?.toString() || '';
    setPlaceSuggestions([]);

    try {
      const place = pred.toPlace();
      await place.fetchFields({ fields: ['location', 'viewport', 'formattedAddress', 'displayName'] });
      if (place.viewport) {
        map.fitBounds(place.viewport);
      } else if (place.location) {
        map.setCenter(place.location);
        map.setZoom(13);
      }
      const label = place.formattedAddress || place.displayName || textLabel;
      setSearchQuery(label);
      setZoneName((prev) => prev || `${(place.displayName || label.split(',')[0]).trim()} Zone`);
    } catch {
      setSearchQuery(textLabel);
    }
  };

  // Search Location using Geocoder
  const handleSearchLocation = (e) => {
    e?.preventDefault();
    const query = searchQuery.trim();
    if (!query || !googleRef.current || !mapRef.current) return;

    setPlaceSuggestions([]);
    const google = googleRef.current;
    const map = mapRef.current;

    if (google.maps.Geocoder) {
      const geocoder = new google.maps.Geocoder();
      geocoder.geocode({ address: query }, (results, status) => {
        if (status === 'OK' && results?.[0]?.geometry) {
          const geom = results[0].geometry;
          if (geom.viewport) {
            map.fitBounds(geom.viewport);
          } else if (geom.location) {
            map.setCenter(geom.location);
            map.setZoom(13);
          }
          const label = results[0].formatted_address || query;
          setSearchQuery(label);
          setZoneName((prev) => prev || `${label.split(',')[0].trim()} Zone`);
        } else {
          toast.warning(`Location "${query}" not found on map.`);
        }
      });
    }
  };

  const handleSave = async () => {
    if (isDrawing && drawPointsRef.current.length >= 3) {
      toast.warning('Please click "Finish Shape" to close your drawn polygon before saving.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiClient.put(`/api/users/${user._id}/franchise-area`, {
        name: zoneName.trim() || searchQuery.split(',')[0]?.trim() || 'Franchise Service Zone',
        searchLocation: searchQuery.trim(),
        coordinates: polygonPoints,
        center: centerCoords,
        areaSqKm,
      });

      toast.success(res.data?.message || `Updated franchise geofence for ${user.name}`);
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save franchise service area');
    } finally {
      setSaving(false);
    }
  };

  const isAuthOrKeyIssue =
    mapError === 'GOOGLE_MAPS_API_KEY_MISSING' ||
    mapError === 'GOOGLE_MAPS_AUTH_FAILED' ||
    hasGoogleMapsAuthFailed();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-3.5 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shadow-sm shrink-0">
              <PenTool className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Franchise Geofence Service Area
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Search a city/location and draw the serviceable polygon boundary for{' '}
                <strong className="text-slate-700 dark:text-slate-200">{user.name}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Zone Label + Drawing Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              placeholder="Zone Name (e.g. Patna Central Franchise Zone)"
              className="w-full bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isDrawing && draftVertexCount > 0 && (
              <button
                type="button"
                onClick={handleUndoPoint}
                className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo Point</span>
              </button>
            )}

            {isDrawing && draftVertexCount >= 3 && (
              <button
                type="button"
                onClick={handleFinishShape}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shadow-md shadow-emerald-600/20"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Finish Shape ({draftVertexCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStartDrawing}
              disabled={mapLoading || Boolean(mapError)}
              className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                isDrawing
                  ? 'bg-sky-600 text-white border-sky-600 shadow-md shadow-sky-600/20'
                  : 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:bg-sky-100'
              } disabled:opacity-50`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>
                {isDrawing
                  ? `Drawing (${draftVertexCount} pts)`
                  : polygonPoints.length >= 3
                  ? 'Redraw Area'
                  : 'Draw Area'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleClearArea}
              disabled={mapLoading || (polygonPoints.length === 0 && !isDrawing && draftVertexCount === 0)}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Google Map Container with Search Bar at Top */}
        <div className="relative flex-1 min-h-[340px] sm:min-h-[400px] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-100 dark:bg-slate-950">
          
          {/* Top-of-Map Search Bar with Places API (New) Suggestions */}
          <div className="absolute top-3 left-3 right-3 z-20 max-w-lg mx-auto">
            <form onSubmit={handleSearchLocation} className="flex items-center gap-2">
              <div className="relative flex-1 shadow-lg rounded-xl">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  disabled={Boolean(mapError)}
                  placeholder="Search city, area, or landmark (e.g. Patna, Bihar)..."
                  className="w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-xs font-medium text-slate-900 dark:text-white pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
                />
              </div>
              <button
                type="submit"
                disabled={Boolean(mapError) || !searchQuery.trim()}
                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-lg transition-colors shrink-0 disabled:opacity-50"
              >
                Search
              </button>
            </form>

            {placeSuggestions.length > 0 && (
              <div className="mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                {placeSuggestions.map((s, idx) => {
                  const text = s.placePrediction?.text?.toString() || '';
                  if (!text) return null;
                  return (
                    <button
                      key={s.placePrediction?.placeId || idx}
                      type="button"
                      onClick={() => handleSelectSuggestion(s)}
                      className="w-full px-3.5 py-2.5 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center space-x-2 transition-colors"
                    >
                      <MapPin className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      <span className="truncate">{text}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Drawing Hint Pill */}
          {!mapLoading && !mapError && (
            <div className="absolute bottom-3 left-3 z-20 pointer-events-none max-w-[80%]">
              <div className="px-3 py-1.5 rounded-xl bg-slate-900/85 dark:bg-slate-950/90 text-white text-[11px] font-medium backdrop-blur-md shadow-md">
                {isDrawing
                  ? draftVertexCount < 3
                    ? 'Click points on the map to outline the service area boundary (minimum 3 points).'
                    : 'Click the green start point, double-click, or press "Finish Shape" to close the area.'
                  : polygonPoints.length >= 3
                  ? 'Drag vertices or edges to fine-tune the geofence area.'
                  : 'Click "Draw Area" to outline the franchise service boundary.'}
              </div>
            </div>
          )}

          {/* Loading Overlay */}
          {mapLoading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-100/80 dark:bg-slate-950/80 backdrop-blur-xs space-y-2">
              <Loader2 className="w-7 h-7 animate-spin text-sky-600" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Loading Google Maps...
              </span>
            </div>
          )}

          {/* Error / API Key Configuration Guide */}
          {mapError && (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-6 bg-slate-50/95 dark:bg-slate-950/95">
              <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-5 shadow-xl space-y-3 text-center">
                <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isAuthOrKeyIssue ? 'Google Maps API Key Required' : 'Unable to Load Google Maps'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isAuthOrKeyIssue
                    ? 'Please verify that Maps JavaScript API, Places API, and Billing are enabled on your Google Cloud key in frontend/.env:'
                    : mapError}
                </p>
                {isAuthOrKeyIssue && (
                  <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200 select-all">
                    VITE_GOOGLE_MAPS_API_KEY=AIzaSy...
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Map Canvas */}
          <div ref={mapContainerRef} className="w-full h-full min-h-[340px] sm:min-h-[400px]" />
        </div>

        {/* Footer Stats & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            {polygonPoints.length >= 3 ? (
              <>
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800/60">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{polygonPoints.length} Boundary Points</span>
                </span>
                {areaSqKm > 0 && (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-bold border border-sky-200 dark:border-sky-800/60">
                    <Compass className="w-3.5 h-3.5" />
                    <span>~{areaSqKm} km²</span>
                  </span>
                )}
              </>
            ) : (
              <span>No geofence boundary drawn (saving will clear existing boundary).</span>
            )}
          </div>

          <div className="flex items-center justify-end space-x-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Geofence'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

/**
 * Read-only Google Map Preview of a saved Franchise Geofence Polygon
 */
export function FranchiseGeofencePreviewMap({ franchiseServiceArea, heightClass = 'h-56' }) {
  const { theme } = useTheme();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const ring = franchiseServiceArea?.geometry?.coordinates?.[0] || [];

  useEffect(() => {
    if (!ring || ring.length < 4 || !containerRef.current) return;

    let isCancelled = false;
    setLoading(true);
    setError('');

    async function renderPreview() {
      try {
        const google = await loadGoogleMaps();
        if (isCancelled || !containerRef.current) return;

        const path = ring.map((coord) => ({
          lat: Number(coord[1]),
          lng: Number(coord[0]),
        }));

        const center =
          franchiseServiceArea?.center?.lat && franchiseServiceArea?.center?.lng
            ? {
                lat: Number(franchiseServiceArea.center.lat),
                lng: Number(franchiseServiceArea.center.lng),
              }
            : path[0];

        const map = new google.maps.Map(containerRef.current, {
          center,
          zoom: 12,
          disableDefaultUI: true,
          zoomControl: true,
          styles: theme === 'dark' ? DARK_MAP_STYLES : null,
        });
        mapRef.current = map;

        new google.maps.Polygon({
          paths: path,
          fillColor: '#0284c7',
          fillOpacity: 0.25,
          strokeColor: '#0284c7',
          strokeWeight: 2,
          editable: false,
          draggable: false,
          map,
        });

        const bounds = new google.maps.LatLngBounds();
        path.forEach((pt) => bounds.extend(pt));
        map.fitBounds(bounds);
        setLoading(false);
      } catch (err) {
        if (!isCancelled) {
          setError(err.message || 'Unable to load map preview');
          setLoading(false);
        }
      }
    }

    renderPreview();

    return () => {
      isCancelled = true;
      mapRef.current = null;
    };
  }, [franchiseServiceArea, theme]);

  if (!ring || ring.length < 4) return null;

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950`}>
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100/80 dark:bg-slate-950/80">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
        </div>
      )}
      {error ? (
        <div className="h-full flex flex-col items-center justify-center p-4 text-center text-xs text-slate-500 dark:text-slate-400">
          <MapPin className="w-5 h-5 text-sky-500 mb-1" />
          <p className="font-semibold">Geofence saved ({ring.length - 1} vertices)</p>
          <p className="text-[11px] opacity-80 mt-0.5">
            Configure a valid Google Maps JS API key in <code className="font-mono">frontend/.env</code> to render the live map preview.
          </p>
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-full" />
      )}
    </div>
  );
}
