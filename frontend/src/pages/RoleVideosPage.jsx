import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Video,
  Link2,
  Upload,
  Play,
  Plus,
  Search,
  RefreshCw,
  Edit,
  Trash2,
  Power,
  CheckCircle2,
  XCircle,
  X,
  AlertCircle,
  FileVideo,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';

function extractYouTubeIdClient(rawUrl) {
  const urlStr = String(rawUrl || '').trim();
  if (!urlStr) return null;
  try {
    const parsed = new URL(urlStr.startsWith('http') ? urlStr : `https://${urlStr}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(segments[0])) {
        const id = segments[1];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch (_err) {
    return null;
  }
  return null;
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Add / Edit Video Modal (YouTube Link or Direct Video Upload)
 */
function VideoFormModal({ isOpen, roleId, roleName, videoToEdit = null, onClose, onSuccess }) {
  const isEditing = Boolean(videoToEdit);
  const fileInputRef = useRef(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sourceType, setSourceType] = useState('youtube'); // 'youtube' | 'upload'
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setUploadProgress(0);
    setSelectedFile(null);
    if (videoToEdit) {
      setTitle(videoToEdit.title || '');
      setDescription(videoToEdit.description || '');
      setSourceType(videoToEdit.sourceType || 'youtube');
      setYoutubeUrl(videoToEdit.youtubeUrl || '');
      setIsActive(videoToEdit.isActive !== false);
    } else {
      setTitle('');
      setDescription('');
      setSourceType('youtube');
      setYoutubeUrl('');
      setIsActive(true);
    }
  }, [isOpen, videoToEdit]);

  const parsedYouTubeId = useMemo(() => extractYouTubeIdClient(youtubeUrl), [youtubeUrl]);

  if (!isOpen) return null;

  const handleFileChange = (file) => {
    if (!file) return;
    const allowed = [
      'video/mp4',
      'video/webm',
      'video/ogg',
      'video/quicktime',
      'video/x-matroska',
    ];
    if (!allowed.includes(file.type)) {
      toast.warning('Unsupported video format. Please upload MP4, WEBM, OGG, MOV, or MKV.');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.warning('Video file must be under 100 MB.');
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.warning('Video title is required');
      return;
    }

    if (sourceType === 'youtube') {
      if (!parsedYouTubeId) {
        toast.warning('Please enter a valid YouTube video URL');
        return;
      }
    } else {
      const hasExistingUpload = isEditing && videoToEdit?.sourceType === 'upload' && videoToEdit?.filePath;
      if (!selectedFile && !hasExistingUpload) {
        toast.warning('Please select a video file to upload');
        return;
      }
    }

    setSaving(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      formData.append('sourceType', sourceType);
      formData.append('isActive', String(isActive));

      if (sourceType === 'youtube') {
        formData.append('youtubeUrl', youtubeUrl.trim());
      } else if (selectedFile) {
        formData.append('video', selectedFile);
      }

      const config = {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      };

      if (isEditing) {
        await apiClient.put(`/api/roles/${roleId}/videos/${videoToEdit._id}`, formData, config);
        toast.success('Video updated successfully');
      } else {
        await apiClient.post(`/api/roles/${roleId}/videos`, formData, config);
        toast.success(`Video added for ${roleName}`);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save video');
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
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-4 sm:p-6 gap-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shadow-sm">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Edit Video' : 'Add Training / Guide Video'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Role: <span className="font-semibold text-slate-700 dark:text-slate-200">{roleName}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 gap-4">
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
            {/* Source Type Selector */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Video Source *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSourceType('youtube')}
                  className={`min-h-[42px] flex items-center justify-center space-x-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                    sourceType === 'youtube'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-sm shadow-rose-600/20'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Link2 className="w-4 h-4" />
                  <span>YouTube Link</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSourceType('upload')}
                  className={`min-h-[42px] flex items-center justify-center space-x-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                    sourceType === 'upload'
                      ? 'bg-sky-600 text-white border-sky-600 shadow-sm shadow-sky-600/20'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  <span>Direct Upload</span>
                </button>
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Video Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Seller Store Onboarding Walkthrough"
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                required
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Description (Optional)
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of what this video covers..."
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* YouTube Input & Live Thumbnail Preview */}
            {sourceType === 'youtube' ? (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    YouTube Video URL *
                  </label>
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                    className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>

                {parsedYouTubeId ? (
                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
                    <img
                      src={`https://img.youtube.com/vi/${parsedYouTubeId}/mqdefault.jpg`}
                      alt="YouTube preview"
                      className="w-24 h-14 object-cover rounded-xl shrink-0 bg-slate-900"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        Valid YouTube Link Detected
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        Video ID: {parsedYouTubeId}
                      </p>
                    </div>
                  </div>
                ) : youtubeUrl.trim() ? (
                  <p className="text-[11px] text-rose-500 font-medium">
                    Could not recognize a valid YouTube video URL.
                  </p>
                ) : null}
              </div>
            ) : (
              /* Direct Video Upload */
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Upload Video File {isEditing && videoToEdit?.sourceType === 'upload' ? '(Optional to replace)' : '*'}
                </label>

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 dark:hover:border-sky-500 rounded-2xl p-5 text-center cursor-pointer bg-slate-50/60 dark:bg-slate-800/30 transition-colors"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,video/quicktime,video/x-matroska,.mp4,.webm,.ogg,.mov,.mkv"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files?.[0])}
                  />
                  {selectedFile ? (
                    <div className="space-y-1">
                      <FileVideo className="w-7 h-7 mx-auto text-sky-600 dark:text-sky-400" />
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatFileSize(selectedFile.size)} • Click to choose another video
                      </p>
                    </div>
                  ) : isEditing && videoToEdit?.sourceType === 'upload' && videoToEdit?.originalName ? (
                    <div className="space-y-1">
                      <FileVideo className="w-7 h-7 mx-auto text-emerald-600 dark:text-emerald-400" />
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        Current: {videoToEdit.originalName}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatFileSize(videoToEdit.size)} • Click to upload a replacement file
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Upload className="w-7 h-7 mx-auto text-slate-400" />
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Click to select a video file
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Supports MP4, WEBM, OGG, MOV, MKV (Max 100 MB)
                      </p>
                    </div>
                  )}
                </div>

                {saving && selectedFile && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                      <span>Uploading video...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-600 transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Visibility Status */}
            <div
              onClick={() => setIsActive((prev) => !prev)}
              className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between cursor-pointer hover:border-sky-400 transition-colors"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Video Visibility Status
                </p>
                <p className="text-[11px] text-slate-400">
                  {isActive ? 'Enabled and visible to users in this role.' : 'Disabled and hidden from users.'}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  isActive
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isActive ? 'Enabled' : 'Disabled'}
              </span>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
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
              {saving ? 'Saving...' : isEditing ? 'Update Video' : 'Save Video'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * In-App Video Preview Modal (YouTube Embed or Authenticated Direct Video Stream)
 */
function VideoPlayerModal({ isOpen, roleId, video, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loadingStream, setLoadingStream] = useState(false);
  const [streamError, setStreamError] = useState('');

  useEffect(() => {
    if (!isOpen || !video || video.sourceType !== 'upload' || !roleId) {
      setBlobUrl(null);
      setStreamError('');
      return;
    }

    let objectUrl = null;
    let cancelled = false;

    async function loadVideoBlob() {
      setLoadingStream(true);
      setStreamError('');
      try {
        const res = await apiClient.get(
          `/api/roles/${roleId}/videos/${video._id}/stream`,
          { responseType: 'blob' }
        );
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setBlobUrl(objectUrl);
      } catch (_err) {
        if (!cancelled) {
          setStreamError('Unable to load uploaded video stream.');
        }
      } finally {
        if (!cancelled) setLoadingStream(false);
      }
    }

    loadVideoBlob();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, roleId, video]);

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
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {video.title}
            </h3>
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
 * Manage Videos for a specific User Role page
 */
export default function RoleVideosPage({ roleId, onBackToRoles }) {
  const [roleInfo, setRoleInfo] = useState(null);
  const [videos, setVideos] = useState([]);
  const [totalAll, setTotalAll] = useState(0);
  const [totalActive, setTotalActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [videoToEdit, setVideoToEdit] = useState(null);
  const [videoToPreview, setVideoToPreview] = useState(null);
  const [videoToDelete, setVideoToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const fetchVideos = useCallback(async () => {
    if (!roleId) {
      setError('No Role ID provided');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get(`/api/roles/${roleId}/videos`, {
        params: { search, status: statusFilter, source: sourceFilter },
      });
      const data = res.data?.data;
      setRoleInfo(data?.role || null);
      setVideos(data?.videos || []);
      setTotalAll(data?.totalAll || 0);
      setTotalActive(data?.totalActive || 0);

      const label = data?.role?.displayName || data?.role?.name || 'Role';
      setPageMeta({
        title: `Bazardoot - Manage Videos: ${label}`,
        description: `Add, edit, enable, disable, and delete YouTube or uploaded videos for ${label}.`,
        keywords: `role videos, training videos, ${label}, bazardoot`,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load videos for this role');
    } finally {
      setLoading(false);
    }
  }, [roleId, search, statusFilter, sourceFilter]);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  const handleToggleVideo = async (video) => {
    setTogglingId(video._id);
    try {
      const res = await apiClient.patch(`/api/roles/${roleId}/videos/${video._id}/toggle`, {
        isActive: video.isActive === false,
      });
      toast.success(res.data?.message || 'Video status updated');
      fetchVideos();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update video status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!videoToDelete) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/roles/${roleId}/videos/${videoToDelete._id}`);
      toast.success('Video deleted successfully');
      setVideoToDelete(null);
      fetchVideos();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete video');
    } finally {
      setDeleting(false);
    }
  };

  const roleLabel = roleInfo?.displayName || roleInfo?.name || 'User Role';

  if (error && !roleInfo) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <AlertCircle className="w-7 h-7" />
        </div>
        <p className="text-sm font-bold text-slate-900 dark:text-white">{error}</p>
        <button
          type="button"
          onClick={onBackToRoles}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to User Roles</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 flex-1 flex flex-col">
      {/* Top Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <button
            type="button"
            onClick={onBackToRoles}
            className="min-h-[40px] inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Roles</span>
          </button>

          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                  Manage Videos for {roleLabel}
                </h2>
                {roleInfo?.name && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 border border-sky-200 dark:border-sky-800/70">
                    {roleInfo.name}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Add, edit, enable/disable, or delete YouTube &amp; directly uploaded videos for {roleLabel}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            Total: {totalAll}
          </span>
          <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
            Enabled: {totalActive}
          </span>
          <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
            Disabled: {Math.max(0, totalAll - totalActive)}
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => {
              setVideoToEdit(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Video</span>
          </button>

          <button
            type="button"
            onClick={fetchVideos}
            disabled={loading}
            title="Refresh Videos"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search videos..."
              className="w-44 sm:w-56 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
            />
          </div>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
          >
            <option value="all">All Sources</option>
            <option value="youtube">YouTube Link</option>
            <option value="upload">Direct Upload</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Enabled</option>
            <option value="inactive">Disabled</option>
          </select>
        </div>
      </div>

      {/* Videos Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 flex-1 flex flex-col">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading videos for {roleLabel}...</div>
        ) : videos.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {videos.map((video) => {
              const enabled = video.isActive !== false;
              const isYouTube = video.sourceType === 'youtube';
              const isToggling = togglingId === video._id;

              return (
                <div
                  key={video._id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {/* Thumbnail / Preview Trigger */}
                    <div
                      onClick={() => setVideoToPreview(video)}
                      className="relative aspect-video bg-slate-900 cursor-pointer group overflow-hidden"
                    >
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
                            {video.originalName || video.fileName || 'Uploaded Video'}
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

                      {/* Top Badges */}
                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                        <span
                          className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                            isYouTube
                              ? 'bg-rose-600 text-white'
                              : 'bg-sky-600 text-white'
                          }`}
                        >
                          {isYouTube ? <Link2 className="w-3 h-3" /> : <Upload className="w-3 h-3" />}
                          <span>{isYouTube ? 'YouTube' : 'Upload'}</span>
                        </span>

                        <span
                          className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                            enabled
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-700 text-slate-200'
                          }`}
                        >
                          {enabled ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          <span>{enabled ? 'Enabled' : 'Disabled'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Details */}
                    <div className="p-4 space-y-1.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1" title={video.title}>
                        {video.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[2rem]">
                        {video.description || 'No description provided.'}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer Controls */}
                  <div className="px-4 py-3 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleVideo(video)}
                      disabled={isToggling}
                      className={`min-h-[34px] inline-flex items-center space-x-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors disabled:opacity-50 ${
                        enabled
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70 hover:bg-amber-100'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      <span>{isToggling ? 'Updating...' : enabled ? 'Disable' : 'Enable'}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setVideoToEdit(video);
                          setFormModalOpen(true);
                        }}
                        className="min-h-[34px] inline-flex items-center space-x-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                      >
                        <Edit className="w-3 h-3 text-sky-500" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setVideoToDelete(video)}
                        className="min-h-[34px] inline-flex items-center space-x-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 px-6 text-center space-y-3 flex-1 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Video className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {search || statusFilter !== 'all' || sourceFilter !== 'all'
                  ? 'No videos match your filters'
                  : `No videos added for ${roleLabel} yet`}
              </p>
              <p className="text-[11px] text-slate-400 max-w-sm">
                Add onboarding or training videos via YouTube link or direct video upload for {roleLabel} users.
              </p>
            </div>
            {!search && statusFilter === 'all' && sourceFilter === 'all' && (
              <button
                type="button"
                onClick={() => {
                  setVideoToEdit(null);
                  setFormModalOpen(true);
                }}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Video</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Video Modal */}
      <VideoFormModal
        isOpen={formModalOpen}
        roleId={roleId}
        roleName={roleLabel}
        videoToEdit={videoToEdit}
        onClose={() => {
          setFormModalOpen(false);
          setVideoToEdit(null);
        }}
        onSuccess={fetchVideos}
      />

      {/* Video Player Modal */}
      <VideoPlayerModal
        isOpen={Boolean(videoToPreview)}
        roleId={roleId}
        video={videoToPreview}
        onClose={() => setVideoToPreview(null)}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(videoToDelete)}
        title="Delete Video"
        message={`Are you sure you want to permanently delete this video from ${roleLabel}?`}
        itemName={videoToDelete?.title || ''}
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setVideoToDelete(null)}
      />
    </div>
  );
}
