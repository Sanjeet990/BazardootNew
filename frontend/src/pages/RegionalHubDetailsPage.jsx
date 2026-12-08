import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Building2,
  MapPin,
  PenTool,
  RefreshCw,
  Mail,
  Phone,
  CheckCircle2,
  AlertCircle,
  Compass,
  Calendar,
  ExternalLink,
  ShieldCheck,
  User,
  Navigation,
} from 'lucide-react';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { useAuth } from '../atoms/authAtom';
import {
  ManageFranchiseAreaModal,
  FranchiseGeofencePreviewMap,
} from '../components/FranchiseGeofenceModal';

export default function RegionalHubDetailsPage({ hubId, onBackToHubs, onViewUserProfile }) {
  const { activeRole } = useAuth();
  const [hub, setHub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editGeofenceOpen, setEditGeofenceOpen] = useState(false);

  const canEditGeofence = ['super_admin', 'admin'].includes(activeRole);
  const canViewUserProfile = [
    'super_admin',
    'admin',
    'customer_support_manager',
    'customer_support_agent',
  ].includes(activeRole);

  const fetchHubDetails = useCallback(async () => {
    if (!hubId) {
      setError('No Regional Hub ID provided');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get(`/api/hubs/${hubId}`);
      const fetchedHub = res.data?.data?.hub;
      if (!fetchedHub) {
        throw new Error('Regional Hub not found');
      }

      setHub(fetchedHub);
      const zoneTitle = fetchedHub.franchiseServiceArea?.name || fetchedHub.name || 'Hub Details';
      setPageMeta({
        title: `Bazardoot - Regional Hub: ${zoneTitle}`,
        description: `Service area geofence map and franchise partner details for ${zoneTitle}.`,
        keywords: 'regional hub, franchise, geofence, service area, bazardoot',
      });
    } catch (err) {
      console.error('[Fetch Regional Hub Error]:', err);
      setError(err.response?.data?.message || err.message || 'Failed to load regional hub');
    } finally {
      setLoading(false);
    }
  }, [hubId]);

  useEffect(() => {
    fetchHubDetails();
  }, [fetchHubDetails]);

  if (loading) {
    return (
      <div className="min-h-[55vh] flex flex-col items-center justify-center p-8 space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400 animate-spin">
          <RefreshCw className="w-6 h-6" />
        </div>
        <div className="text-center">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Loading Regional Hub...</h3>
          <p className="text-xs text-slate-400 mt-1">Retrieving geofence boundary and franchise details</p>
        </div>
      </div>
    );
  }

  if (error || !hub) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-5">
        <div className="w-16 h-16 rounded-3xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div className="text-center max-w-md space-y-1.5">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Unable to Load Regional Hub</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {error || 'The requested regional hub could not be found.'}
          </p>
        </div>
        {onBackToHubs && (
          <button
            type="button"
            onClick={onBackToHubs}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Regional Hubs</span>
          </button>
        )}
      </div>
    );
  }

  const area = hub.franchiseServiceArea || {};
  const ring = area.geometry?.coordinates?.[0] || [];
  const hasGeofence = ring.length >= 4;
  const vertexCount = hasGeofence ? ring.length - 1 : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          {onBackToHubs && (
            <button
              type="button"
              onClick={onBackToHubs}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200/80 dark:border-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Back to Regional Hubs</span>
            </button>
          )}
          <span
            className={`text-[11px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider whitespace-nowrap ${
              hasGeofence
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
            }`}
          >
            {hasGeofence ? 'Geofence Active' : 'Pending Geofence'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchHubDetails}
            title="Refresh Hub Details"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-sm"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {canEditGeofence && (
            <button
              type="button"
              onClick={() => setEditGeofenceOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap bg-teal-600 hover:bg-teal-500 text-white transition-colors shadow-sm shadow-teal-600/20"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{hasGeofence ? 'Edit Geofence' : 'Draw Geofence'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Grid: Map (2 cols) + Associated Franchise Card (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left/Main: Geofence Area on Google Map */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {area.name || 'Franchise Service Area'}
                </h3>
                <p className="text-[11px] text-slate-400 truncate">
                  {area.searchLocation || 'Geofenced service coverage zone'}
                </p>
              </div>
            </div>

            {hasGeofence && (
              <div className="flex items-center gap-2 shrink-0">
                {area.areaSqKm > 0 && (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                    <Compass className="w-3.5 h-3.5" />
                    <span>~{area.areaSqKm} km²</span>
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {vertexCount} Vertices
                </span>
              </div>
            )}
          </div>

          {hasGeofence ? (
            <>
              <FranchiseGeofencePreviewMap
                franchiseServiceArea={area}
                heightClass="h-[360px] sm:h-[430px]"
              />

              {/* Geofence Metadata Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Center Coordinates
                  </span>
                  <p className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-1 flex items-center space-x-1">
                    <Navigation className="w-3 h-3 text-teal-500 shrink-0" />
                    <span>
                      {area.center?.lat && area.center?.lng
                        ? `${area.center.lat}, ${area.center.lng}`
                        : '—'}
                    </span>
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Coverage Area
                  </span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-1">
                    {area.areaSqKm > 0 ? `${area.areaSqKm} sq. km` : 'Custom Polygon'}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Last Updated
                  </span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-1">
                    {area.updatedAt
                      ? new Date(area.updatedAt).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })
                      : '—'}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="h-72 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <MapPin className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  No Geofence Service Area Drawn Yet
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This franchise hub does not have a polygon service boundary configured on the map yet.
                </p>
              </div>
              {canEditGeofence && (
                <button
                  type="button"
                  onClick={() => setEditGeofenceOpen(true)}
                  className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-sm transition-colors"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Draw Service Area Now</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Associated Franchise Partner Card */}
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Associated Franchise
                </h3>
                <p className="text-[11px] text-slate-400">Franchise partner operating this hub</p>
              </div>
            </div>

            {/* Franchise Identity */}
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center font-black text-lg shadow-md shrink-0">
                {hub.name?.charAt(0).toUpperCase() || 'F'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-2">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {hub.name}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                      hub.isActive
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {hub.isActive ? 'Active' : 'Banned'}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                  ID: {hub._id}
                </p>
              </div>
            </div>

            {/* Contact & Account Metadata */}
            <div className="space-y-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-start space-x-2.5">
                <Mail className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Email Address
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 break-all">
                    {hub.email}
                  </span>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <Phone className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Mobile Number
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {hub.mobile || 'Not provided'}
                  </span>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <Calendar className="w-4 h-4 text-violet-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Registered On
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {hub.createdAt
                      ? new Date(hub.createdAt).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                    Assigned Roles
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(hub.roles || ['franchise']).map((r) => (
                      <span
                        key={r}
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                      >
                        {r.replace('_', ' ')}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {canViewUserProfile && onViewUserProfile && (
              <button
                type="button"
                onClick={() => onViewUserProfile(hub._id)}
                className="w-full min-h-[42px] inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity shadow-sm"
              >
                <User className="w-4 h-4" />
                <span>Open Full User Profile</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

      </div>

      {/* Edit Geofence Modal */}
      {canEditGeofence && (
        <ManageFranchiseAreaModal
          isOpen={editGeofenceOpen}
          user={hub}
          onClose={() => setEditGeofenceOpen(false)}
          onSuccess={() => {
            setEditGeofenceOpen(false);
            fetchHubDetails();
          }}
        />
      )}
    </div>
  );
}
