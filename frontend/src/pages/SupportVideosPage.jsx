import { useState, useEffect, useCallback } from 'react';
import {
  Video,
  Play,
  Link2,
  Upload,
  Search,
  RefreshCw,
  ShieldCheck,
  FileVideo,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * In-App Support Video Player Modal
 */
function SupportVideoPlayerModal({ isOpen, video, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loadingStream, setLoadingStream] = useState(false);
  const [streamError, setStreamError] = useState('');

  useEffect(() => {
    if (!isOpen || !video || video.sourceType !== 'upload' || !video.roleId) {
      setBlobUrl(null);
      setStreamError('');
      return;
    }

    let objectUrl = null;
    let cancelled = false;

    async function loadStream() {
      setLoadingStream(true);
      setStreamError('');
      try {
        const res = await apiClient.get(
          `/api/roles/support/videos/${video.roleId}/${video._id}/stream`,
          { responseType: 'blob' }
        );
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setBlobUrl(objectUrl);
      } catch (_err) {
        if (!cancelled) {
          setStreamError('Unable to load video stream. Please try again.');
        }
      } finally {
        if (!cancelled) setLoadingStream(false);
      }
    }

    loadStream();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, video]);

  if (!isOpen || !video) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="min-w-0 pr-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {video.title}
              </h3>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                {video.roleDisplayName}
              </span>
            </div>
            {video.description && (
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{video.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center">
          {video.sourceType === 'youtube' ? (
            <iframe
              src={`https://www.youtube.com/embed/${video.youtubeVideoId}?rel=0`}
              title={video.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : loadingStream ? (
            <div className="text-xs text-slate-300">Loading video stream...</div>
          ) : streamError ? (
            <div className="text-xs text-rose-400 px-4 text-center">{streamError}</div>
          ) : blobUrl ? (
            <video src={blobUrl} controls autoPlay className="w-full h-full bg-black" />
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * User Support -> Videos Page
 * Displays ONLY enabled Videos for the logged-in user's role(s),
 * aggregated across all roles if the user holds multiple roles.
 */
export default function SupportVideosPage() {
  const [roles, setRoles] = useState([]);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [activeVideo, setActiveVideo] = useState(null);

  const fetchSupportVideos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/roles/support/videos', {
        params: { search, role: roleFilter, source: sourceFilter },
      });
      const data = res.data?.data;
      setRoles(data?.roles || []);
      setVideos(data?.videos || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load support videos');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, sourceFilter]);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Support Videos',
      description: 'Training and walkthrough videos tailored to your assigned Bazardoot roles.',
      keywords: 'support, training videos, tutorials, bazardoot',
    });
  }, []);

  useEffect(() => {
    fetchSupportVideos();
  }, [fetchSupportVideos]);

  const totalAcrossRoles = roles.reduce((sum, r) => sum + (r.count || 0), 0);
  const hasMultipleRoles = roles.length > 1;

  return (
    <div className="space-y-5 flex-1 flex flex-col">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Support Center — Training &amp; Guide Videos
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {hasMultipleRoles
                ? `Aggregated videos across your ${roles.length} roles (${roles.map((r) => r.displayName).join(', ')})`
                : roles.length === 1
                ? `Walkthrough & training videos for ${roles[0].displayName}`
                : 'Role-specific walkthrough & training videos'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-3 py-1 rounded-xl text-[11px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
            {totalAcrossRoles} Available Video{totalAcrossRoles === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={fetchSupportVideos}
            disabled={loading}
            title="Refresh Videos"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Role Filter Pills + Search & Source Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {hasMultipleRoles ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                roleFilter === 'all'
                  ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All Roles ({totalAcrossRoles})
            </button>
            {roles.map((r) => (
              <button
                key={r.name}
                type="button"
                onClick={() => setRoleFilter(r.name)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  roleFilter === r.name
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {r.displayName} ({r.count})
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-slate-400">
            {roles[0] && (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-500" />
                <span>{roles[0].displayName}</span>
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search videos..."
              className="w-48 sm:w-56 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
          >
            <option value="all">All Sources</option>
            <option value="youtube">YouTube</option>
            <option value="upload">Uploaded</option>
          </select>
        </div>
      </div>

      {/* Videos Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 flex-1 flex flex-col">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading support videos...</div>
        ) : videos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {videos.map((video) => {
              const isYouTube = video.sourceType === 'youtube';
              return (
                <div
                  key={`${video.roleId}-${video._id}`}
                  onClick={() => setActiveVideo(video)}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 overflow-hidden cursor-pointer group hover:border-sky-400 dark:hover:border-sky-600 transition-all flex flex-col justify-between shadow-sm"
                >
                  <div>
                    {/* Thumbnail */}
                    <div className="relative aspect-video bg-slate-900 overflow-hidden">
                      {isYouTube && video.youtubeVideoId ? (
                        <img
                          src={`https://img.youtube.com/vi/${video.youtubeVideoId}/hqdefault.jpg`}
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-300 p-4 text-center">
                          <FileVideo className="w-8 h-8 text-sky-400 mb-1.5" />
                          <span className="text-[11px] font-semibold truncate max-w-full">
                            {video.originalName || 'Training Video'}
                          </span>
                          {video.size > 0 && (
                            <span className="text-[10px] text-slate-400 mt-0.5">
                              {formatFileSize(video.size)}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="absolute inset-0 bg-slate-950/35 group-hover:bg-slate-950/50 transition-colors flex items-center justify-center">
                        <div className="w-11 h-11 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </div>
                      </div>

                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                        <span
                          className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                            isYouTube ? 'bg-rose-600 text-white' : 'bg-sky-600 text-white'
                          }`}
                        >
                          {isYouTube ? <Link2 className="w-3 h-3" /> : <Upload className="w-3 h-3" />}
                          <span>{isYouTube ? 'YouTube' : 'Video'}</span>
                        </span>

                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-900/80 text-white backdrop-blur-sm">
                          {video.roleDisplayName}
                        </span>
                      </div>
                    </div>

                    {/* Text Details */}
                    <div className="p-4 space-y-1.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                        {video.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {video.description || 'Click to watch this guide video.'}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-2.5 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-bold text-sky-600 dark:text-sky-400">
                    <span>Watch Video</span>
                    <Play className="w-3.5 h-3.5" />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 px-6 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Video className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {search || roleFilter !== 'all' || sourceFilter !== 'all'
                ? 'No videos match your filters'
                : 'No videos available for your role(s) yet'}
            </p>
            <p className="text-[11px] text-slate-400 max-w-sm">
              Enabled training and guide videos published for your assigned role(s) will appear here.
            </p>
          </div>
        )}
      </div>

      {/* Video Player Modal */}
      <SupportVideoPlayerModal
        isOpen={Boolean(activeVideo)}
        video={activeVideo}
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}
