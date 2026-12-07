import { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Download,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

function formatFileSize(bytes = 0) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Modal for Admin / Management to upload a required compliance document on a user's behalf
 */
export function UploadUserDocumentModal({ isOpen, user, documentReq, onClose, onSuccess }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setUploading(false);
      setDragActive(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  if (!isOpen || !user || !documentReq) return null;

  const validateAndSelectFile = (file) => {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error('Unsupported file format. Please upload PDF, JPG, PNG, or WEBP.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error('File exceeds the 10 MB maximum size limit.');
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    validateAndSelectFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.warning('Please select a document file to upload.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const res = await apiClient.post(
        `/api/users/${user._id}/documents/${encodeURIComponent(documentReq.code)}`,
        formData
      );

      toast.success(res.data?.message || `${documentReq.name} uploaded successfully`);
      onSuccess?.(res.data?.data?.documents);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Upload {documentReq.name}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Uploading on behalf of <strong className="text-slate-700 dark:text-slate-200">{user.name}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            aria-label="Close modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">
              Code: <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{documentReq.code}</span>
            </span>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                documentReq.isMandatory
                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {documentReq.isMandatory ? 'Mandatory' : 'Optional'}
            </span>
          </div>

          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
              dragActive
                ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                : 'border-slate-300 dark:border-slate-700 hover:border-sky-400 dark:hover:border-sky-600 bg-slate-50/50 dark:bg-slate-800/30'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => validateAndSelectFile(e.target.files?.[0])}
            />

            {selectedFile ? (
              <div className="space-y-3">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Document preview"
                    className="max-h-40 mx-auto rounded-xl border border-slate-200 dark:border-slate-700 object-contain shadow-sm"
                  />
                ) : (
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <FileText className="w-6 h-6" />
                  </div>
                )}

                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-xs mx-auto">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatFileSize(selectedFile.size)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="inline-flex items-center space-x-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Choose a different file</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="w-11 h-11 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Click to browse or drag & drop file here
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Supports PDF, JPG, PNG, WEBP up to 10 MB
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="min-h-[44px] inline-flex items-center space-x-2 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Upload Document</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Modal for Admin / Management to preview or download an uploaded user document
 */
export function ViewUserDocumentModal({ isOpen, user, documentReq, uploadedDoc, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [mimeType, setMimeType] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !user?._id || !documentReq?.code) {
      setBlobUrl(null);
      setError('');
      return;
    }

    let objectUrl = null;
    let isCancelled = false;

    async function fetchDocumentFile() {
      setLoading(true);
      setError('');
      try {
        const res = await apiClient.get(
          `/api/users/${user._id}/documents/${encodeURIComponent(documentReq.code)}/view`,
          { responseType: 'blob' }
        );
        if (isCancelled) return;
        const type = res.headers?.['content-type'] || uploadedDoc?.mimeType || res.data?.type || '';
        objectUrl = URL.createObjectURL(res.data);
        setMimeType(type);
        setBlobUrl(objectUrl);
      } catch (err) {
        if (!isCancelled) {
          setError('Unable to load document preview. Please verify the file exists on the server.');
        }
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }

    fetchDocumentFile();

    return () => {
      isCancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [isOpen, user?._id, documentReq?.code, uploadedDoc?.mimeType]);

  if (!isOpen || !user || !documentReq) return null;

  const isImage = mimeType.startsWith('image/');
  const isPdf = mimeType.includes('pdf');
  const fileName = uploadedDoc?.originalName || uploadedDoc?.fileName || `${documentReq.code}`;

  const handleDownload = () => {
    if (!blobUrl) return;
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              {isImage ? <ImageIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {documentReq.name}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {fileName} {uploadedDoc?.size ? `• ${formatFileSize(uploadedDoc.size)}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview Area */}
        <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 p-4 flex items-center justify-center min-h-[320px]">
          {loading ? (
            <div className="flex flex-col items-center space-y-2 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-sky-600" />
              <span className="text-xs font-medium">Loading document...</span>
            </div>
          ) : error ? (
            <div className="text-center space-y-2 max-w-sm">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>
            </div>
          ) : blobUrl ? (
            isImage ? (
              <img
                src={blobUrl}
                alt={documentReq.name}
                className="max-w-full max-h-[62vh] rounded-xl object-contain shadow-md border border-slate-200 dark:border-slate-800"
              />
            ) : isPdf ? (
              <iframe
                src={blobUrl}
                title={documentReq.name}
                className="w-full h-[62vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
              />
            ) : (
              <div className="text-center space-y-3">
                <FileText className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Preview unavailable for this file type. Use Download to open it.
                </p>
              </div>
            )
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {uploadedDoc?.uploadedAt && (
              <span>
                Uploaded on {new Date(uploadedDoc.uploadedAt).toLocaleDateString('en-IN', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {blobUrl && (
              <>
                <a
                  href={blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Tab</span>
                </a>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="min-h-[40px] inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
