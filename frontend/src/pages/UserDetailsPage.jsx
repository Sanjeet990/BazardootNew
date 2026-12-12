import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  ShieldCheck,
  MapPin,
  Compass,
  FileText,
  FileCheck,
  Calendar,
  Mail,
  Phone,
  User,
  Clock,
  Lock,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Edit,
  UserX,
  UserCheck,
  Building2,
  Tag,
  Shield,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Wallet,
  Info,
  Eye,
  Upload,
  Store,
  Globe2,
  Hash,
  Home,
  Briefcase,
  Plus,
  Trash2,
  Star,
  PenTool,
  Landmark,
  MoreVertical
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../atoms/authAtom';
import apiClient from '../utils/apiClient';
import { setPageMeta } from '../utils/seo';
import { getRegionalScope, canRegionalManageTarget } from '../utils/regionalScope';
import { ROLE_CONFIG } from '../components/RoleSelectorModal';
import { UserFormModal, ManageUserRolesModal } from '../components/UserModals';
import {
  ManageStatesModal,
  ManageDistrictsModal,
  ManageSellerAreasModal,
} from '../components/JurisdictionModals';
import {
  ManageFranchiseAreaModal,
  FranchiseGeofencePreviewMap,
} from '../components/FranchiseGeofenceModal';
import { UploadUserDocumentModal, ViewUserDocumentModal } from '../components/UserDocumentModals';
import UserAddressModal from '../components/UserAddressModal';
import BusinessAddressModal from '../components/BusinessAddressModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import ConfirmBanModal from '../components/ConfirmBanModal';
import BankLogo from '../components/BankLogo';
import BankDetailFormPage from '../components/BankDetailFormPage';
import RowActionsMenu from '../components/RowActionsMenu';

export default function UserDetailsPage({ userId, onBackToDashboard }) {
  const { user: currentUser, activeRole } = useAuth();
  const isAdmin = ['super_admin', 'admin'].includes(activeRole);
  const canVerifyUser = ['super_admin', 'admin', 'customer_support_manager'].includes(activeRole);
  // Regional managers (SPM/DPM) manage only in-region targets; bank details
  // and role editing stay global-manager only (API-enforced as well).
  const actorRegionalScope = getRegionalScope(currentUser, activeRole);
  const isRegionalManagerActor = actorRegionalScope.isRegionalManager;
  const [userData, setUserData] = useState(null);
  const [rolesMeta, setRolesMeta] = useState([]);
  const [docTypesMeta, setDocTypesMeta] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  // Modals state
  const [editUserModalOpen, setEditUserModalOpen] = useState(false);
  const [manageRolesModalOpen, setManageRolesModalOpen] = useState(false);
  const [verifyingField, setVerifyingField] = useState(null); // 'email' | 'mobile' | null
  const [manageStatesModalOpen, setManageStatesModalOpen] = useState(false);
  const [manageDistrictsModalOpen, setManageDistrictsModalOpen] = useState(false);
  const [manageSellerAreasModalOpen, setManageSellerAreasModalOpen] = useState(false);
  const [manageFranchiseAreaModalOpen, setManageFranchiseAreaModalOpen] = useState(false);
  const [banModalOpen, setBanModalOpen] = useState(false);
  const [banSubmitting, setBanSubmitting] = useState(false);
  const [uploadDocTarget, setUploadDocTarget] = useState(null);
  const [viewDocTarget, setViewDocTarget] = useState(null);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [addressToEdit, setAddressToEdit] = useState(null);
  const [addressToDelete, setAddressToDelete] = useState(null);
  const [deletingAddress, setDeletingAddress] = useState(false);
  const [settingDefaultAddressId, setSettingDefaultAddressId] = useState(null);
  const [businessAddressMode, setBusinessAddressMode] = useState(null); // 'seller' | 'franchise' | null
  const [activeTab, setActiveTab] = useState('overview');
  const [bankFormTarget, setBankFormTarget] = useState(null); // null | 'new' | bankDetailObj
  const [openBankMenuId, setOpenBankMenuId] = useState(null);
  const [bankDeleteTarget, setBankDeleteTarget] = useState(null);
  const [deletingBank, setDeletingBank] = useState(false);

  const [walletOverride, setWalletOverride] = useState(null); // null | 'inherit' | 'true' | 'false'
  const [walletAdjust, setWalletAdjust] = useState('');
  const [walletNote, setWalletNote] = useState('');
  const [savingWallet, setSavingWallet] = useState(false);

  useEffect(() => {
    const closeBankMenu = () => setOpenBankMenuId(null);
    window.addEventListener('click', closeBankMenu);
    return () => window.removeEventListener('click', closeBankMenu);
  }, []);

  // Fetch single user details & roles metadata
  const fetchUserDetails = useCallback(async () => {
    if (!userId) {
      setError('No User ID provided in URL');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [userRes, rolesRes, docTypesRes] = await Promise.all([
        apiClient.get(`/api/users/${userId}`),
        apiClient.get('/api/roles', { params: { limit: 100 } }).catch(() => ({ data: { data: { roles: [] } } })),
        apiClient.get('/api/document-types', { params: { limit: 100 } }).catch(() => ({ data: { data: { documentTypes: [] } } }))
      ]);

      const fetchedUser = userRes.data?.data?.user;
      if (!fetchedUser) {
        throw new Error('User not found');
      }

      setUserData(fetchedUser);
      setRolesMeta(rolesRes.data?.data?.roles || []);
      setDocTypesMeta(docTypesRes.data?.data?.documentTypes || []);

      setPageMeta({
        title: `Bazardoot - User: ${fetchedUser.name || 'Details'}`,
        description: `Comprehensive profile, jurisdiction, and compliance settings for user ${fetchedUser.name}.`,
        keywords: 'user details, profile, rbac, bazardoot, jurisdiction'
      });
    } catch (err) {
      console.error('[Fetch User Details Error]:', err);
      setError(err.response?.data?.message || err.message || 'Failed to load user details');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchUserDetails();
  }, [fetchUserDetails]);

  const handleCopyId = () => {
    if (!userData?._id) return;
    navigator.clipboard.writeText(userData._id);
    setCopiedId(true);
    toast.success('User ID copied to clipboard');
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleToggleBan = async () => {
    if (!userData) return;
    setBanSubmitting(true);
    try {
      const newStatus = !userData.isActive;
      const res = await apiClient.patch(`/api/users/${userData._id}/ban`, {
        isActive: newStatus,
      });
      const updatedUser = res.data?.data?.user;
      toast.success(
        updatedUser?.isActive
          ? `User ${userData.name} has been unbanned successfully`
          : `User ${userData.name} has been banned`
      );
      setBanModalOpen(false);
      fetchUserDetails();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user ban status');
    } finally {
      setBanSubmitting(false);
    }
  };

  const handleMarkVerified = async (field) => {
    if (!userData?._id || !['email', 'mobile'].includes(field)) return;
    setVerifyingField(field);
    try {
      await apiClient.patch(`/api/users/${userData._id}/verify`, { [field]: true });
      toast.success(`${field === 'email' ? 'Email' : 'Mobile number'} marked as verified`);
      fetchUserDetails();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update verification status');
    } finally {
      setVerifyingField(null);
    }
  };

  const handleSetDefaultAddress = async (addressId) => {
    if (!userData?._id || !addressId) return;
    setSettingDefaultAddressId(addressId);
    try {
      const res = await apiClient.patch(`/api/users/${userData._id}/addresses/${addressId}/default`);
      const updatedAddresses = res.data?.data?.addresses;
      if (Array.isArray(updatedAddresses)) {
        setUserData((prev) => (prev ? { ...prev, addresses: updatedAddresses } : prev));
      } else {
        fetchUserDetails();
      }
      toast.success('Default shipping address updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to set default shipping address');
    } finally {
      setSettingDefaultAddressId(null);
    }
  };

  const handleConfirmDeleteAddress = async () => {
    if (!userData?._id || !addressToDelete?._id) return;
    setDeletingAddress(true);
    try {
      const res = await apiClient.delete(`/api/users/${userData._id}/addresses/${addressToDelete._id}`);
      const updatedAddresses = res.data?.data?.addresses;
      if (Array.isArray(updatedAddresses)) {
        setUserData((prev) => (prev ? { ...prev, addresses: updatedAddresses } : prev));
      } else {
        fetchUserDetails();
      }
      toast.success('Shipping address deleted successfully');
      setAddressToDelete(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete shipping address');
    } finally {
      setDeletingAddress(false);
    }
  };

  // Lookup map for DocumentTypes by code and _id
  const docTypeMap = new Map();
  docTypesMeta.forEach((dt) => {
    if (dt.code) docTypeMap.set(String(dt.code).toLowerCase(), dt);
    if (dt._id) docTypeMap.set(String(dt._id), dt);
  });

  // Derive compliance document requirements for user's assigned roles
  const userRolesList = userData?.roles || ['customer'];
  const docRequirementsMap = new Map();

  for (const roleKey of userRolesList) {
    const roleObj = rolesMeta.find((r) => r.name === roleKey || r.roleKey === roleKey);
    const roleLabel = roleObj?.displayName || ROLE_CONFIG[roleKey]?.label || roleKey;
    const docs = Array.isArray(roleObj?.requiredDocuments) ? roleObj.requiredDocuments : [];

    for (const doc of docs) {
      const rawCode =
        typeof doc === 'string'
          ? doc
          : doc?.code || doc?.documentType?.code || doc?.documentType?._id || doc?.documentType || '';
      const codeKey = String(rawCode).trim().toLowerCase();
      if (!codeKey) continue;

      const isMandatory = typeof doc === 'string' ? true : doc?.isMandatory !== false;
      const docInfo =
        (typeof doc === 'object' && doc?.documentType && typeof doc.documentType === 'object'
          ? doc.documentType
          : null) ||
        docTypeMap.get(codeKey) ||
        docTypeMap.get(String(rawCode).trim()) ||
        null;

      const canonicalKey = (docInfo?.code || codeKey).toLowerCase();
      const existing = docRequirementsMap.get(canonicalKey);

      if (existing) {
        if (!existing.sourceRoles.includes(roleLabel)) {
          existing.sourceRoles.push(roleLabel);
        }
        existing.isMandatory = existing.isMandatory || isMandatory;
      } else {
        const fallbackName = codeKey
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

        docRequirementsMap.set(canonicalKey, {
          code: docInfo?.code || codeKey,
          name: docInfo?.name || fallbackName,
          description: docInfo?.description || '',
          allowedFormats: docInfo?.allowedFormats,
          isMandatory,
          sourceRoles: [roleLabel],
        });
      }
    }
  }

  const uniqueRequiredDocs = Array.from(docRequirementsMap.values());

  const isSPM = userRolesList.includes('spm');
  const isDPM = userRolesList.includes('dpm');
  const isSeller = userRolesList.includes('seller');
  const isFranchise = userRolesList.includes('franchise');
  const canManageThisUser =
    !userData ||
    !isRegionalManagerActor ||
    canRegionalManageTarget(actorRegionalScope, userData, { allowUnassigned: true });
  const sellerAreas = userData?.sellerServiceAreas || {};
  const sellerIsAllIndia = Boolean(sellerAreas.isAllIndia);
  const sellerStates = Array.isArray(sellerAreas.states) ? sellerAreas.states : [];
  const sellerDistricts = Array.isArray(sellerAreas.districts) ? sellerAreas.districts : [];
  const sellerPincodes = Array.isArray(sellerAreas.pincodes) ? sellerAreas.pincodes : [];
  const sellerGranularCount = sellerStates.length + sellerDistricts.length + sellerPincodes.length;

  const franchiseArea = userData?.franchiseServiceArea || {};
  const franchiseRing = franchiseArea.geometry?.coordinates?.[0] || [];
  const hasFranchiseGeofence = franchiseRing.length >= 4;

  const sellerStoreAddr = userData?.sellerStoreAddress || {};
  const hasSellerStoreAddr = Boolean(sellerStoreAddr.addressLine1 && sellerStoreAddr.pincode);
  const franchiseOfficeAddr = userData?.franchiseOfficeAddress || {};
  const hasFranchiseOfficeAddr = Boolean(franchiseOfficeAddr.addressLine1 && franchiseOfficeAddr.pincode);

  const formatTime12h = (timeStr) => {
    if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return timeStr || '';
    const [hStr, mStr] = timeStr.split(':');
    const h = Number(hStr);
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${mStr} ${period}`;
  };

  const renderBusinessAddressCard = ({
    roleLabel,
    title,
    subtitle,
    mode,
    addressObj,
    hasAddress,
    accent,
  }) => {
    const isSellerCard = accent === 'sky';
    const CardIcon = isSellerCard ? Store : Building2;

    return (
      <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  isSellerCard
                    ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                    : 'bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400'
                }`}
              >
                <CardIcon className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">{title}</h4>
                <p className="text-[10px] text-slate-400">{subtitle}</p>
              </div>
            </div>

            {hasAddress ? (
              <span
                className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                  isSellerCard
                    ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60'
                    : 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800/60'
                }`}
              >
                <Hash className="w-3 h-3" />
                <span>PIN: {addressObj.pincode}</span>
              </span>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                Not Set
              </span>
            )}
          </div>

          {hasAddress ? (
            <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-0.5 pt-1">
              {addressObj.businessName && (
                <p className="font-bold text-slate-900 dark:text-white">{addressObj.businessName}</p>
              )}
              <p>{addressObj.addressLine1}</p>
              {addressObj.addressLine2 && <p>{addressObj.addressLine2}</p>}
              {addressObj.landmark && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Landmark: {addressObj.landmark}
                </p>
              )}
              <p className="font-medium text-slate-800 dark:text-slate-200">
                {addressObj.city}, {addressObj.district} — {addressObj.pincode}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {addressObj.state}, {addressObj.country || 'India'}
              </p>
              {addressObj.contactPhone && (
                <p className="inline-flex items-center space-x-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  <Phone className="w-3 h-3 text-emerald-500" />
                  <span>+91 {addressObj.contactPhone}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                {addressObj.gstNumber ? (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                    <FileCheck className="w-3 h-3" />
                    <span>GSTIN: {addressObj.gstNumber}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                    <AlertCircle className="w-3 h-3" />
                    <span>GST Number Missing</span>
                  </span>
                )}

                {mode === 'seller' && addressObj.fssaiLicenseNo && (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/60">
                    <ShieldCheck className="w-3 h-3" />
                    <span>FSSAI: {addressObj.fssaiLicenseNo}</span>
                  </span>
                )}

                {addressObj.latitude != null && addressObj.longitude != null ? (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${addressObj.latitude},${addressObj.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
                  >
                    <MapPin className="w-3 h-3" />
                    <span>
                      GPS: {Number(addressObj.latitude).toFixed(6)},{' '}
                      {Number(addressObj.longitude).toFixed(6)}
                    </span>
                    <ExternalLink className="w-3 h-3 opacity-70" />
                  </a>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                    <MapPin className="w-3 h-3" />
                    <span>GPS location not pinned</span>
                  </span>
                )}
              </div>

              {mode === 'seller' && (
                <div className="pt-1.5">
                  {addressObj.storeTiming?.is24Hours ? (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                      <Clock className="w-3 h-3" />
                      <span>Open 24 Hours</span>
                    </span>
                  ) : addressObj.storeTiming?.openTime && addressObj.storeTiming?.closeTime ? (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                      <Clock className="w-3 h-3" />
                      <span>
                        Timing: {formatTime12h(addressObj.storeTiming.openTime)} –{' '}
                        {formatTime12h(addressObj.storeTiming.closeTime)}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                      <Clock className="w-3 h-3" />
                      <span>Store timing not set</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              No {roleLabel.toLowerCase()} physical address or PIN code recorded yet.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
          <button
            type="button"
            onClick={() => setBusinessAddressMode(mode)}
            className={`min-h-[34px] inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
              isSellerCard
                ? 'bg-sky-600 hover:bg-sky-500 text-white shadow-sm shadow-sky-600/20'
                : 'bg-teal-600 hover:bg-teal-500 text-white shadow-sm shadow-teal-600/20'
            }`}
          >
            <Edit className="w-3.5 h-3.5" />
            <span>{hasAddress ? `Edit ${roleLabel} Address` : `Add ${roleLabel} Address`}</span>
          </button>
        </div>
      </div>
    );
  };

  const uploadedDocsCount = uniqueRequiredDocs.filter((d) =>
    (userData?.documents || []).some((ud) => ud.code?.toLowerCase() === d.code?.toLowerCase())
  ).length;
  const jurisdictionBadge = isSPM || isDPM || isSeller || isFranchise
    ? sellerIsAllIndia && !isSPM && !isDPM && !isFranchise
      ? 'All India'
      : (isSPM ? userData?.assignedStates?.length || 0 : 0) +
        (isDPM ? userData?.assignedDistricts?.length || 0 : 0) +
        (isSeller ? (sellerIsAllIndia ? 1 : sellerGranularCount) : 0) +
        (isFranchise ? (hasFranchiseGeofence ? 1 : 0) : 0)
    : null;

  const sortedAddresses = [...(Array.isArray(userData?.addresses) ? userData.addresses : [])].sort(
    (a, b) => {
      if (Boolean(a.isDefault) !== Boolean(b.isDefault)) return a.isDefault ? -1 : 1;
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    }
  );

  const bankDetailsList = Array.isArray(userData?.bankDetails) ? userData.bankDetails : [];

  const handleDeleteBankDetail = async () => {
    if (!bankDeleteTarget || !userData?._id) return;
    setDeletingBank(true);
    try {
      const res = await apiClient.delete(`/api/users/${userData._id}/bank-details/${bankDeleteTarget._id}`);
      const updated = res.data?.data?.bankDetails;
      if (Array.isArray(updated)) {
        setUserData((prev) => (prev ? { ...prev, bankDetails: updated } : prev));
      }
      toast.success('Bank detail deleted successfully.');
      setBankDeleteTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete bank detail.');
    } finally {
      setDeletingBank(false);
    }
  };

  const detailTabs = [
    { id: 'overview', label: 'Overview & Security', icon: User },
    { id: 'roles', label: 'Roles & Access', icon: ShieldCheck, badge: userRolesList.length },
    { id: 'jurisdictions', label: 'Jurisdictions', icon: MapPin, badge: jurisdictionBadge },
    { id: 'addresses', label: 'Addresses', icon: Home, badge: sortedAddresses.length },
    // Bank details are admin-managed only; regional managers don't see them.
    ...(isRegionalManagerActor
      ? []
      : [{ id: 'bank_details', label: 'Bank Details', icon: Landmark, badge: bankDetailsList.length }]),
    {
      id: 'documents',
      label: 'Documents',
      icon: FileText,
      badge: `${uploadedDocsCount}/${uniqueRequiredDocs.length}`,
    },
  ];

  // Loading state
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 flex items-center justify-center text-sky-600 dark:text-sky-400 animate-spin">
          <RefreshCw className="w-6 h-6" />
        </div>
        <div className="text-center">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Loading User Profile...</h3>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Retrieving user information and role assignments</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !userData) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-5">
        <div className="w-16 h-16 rounded-3xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 flex items-center justify-center text-rose-600 dark:text-rose-400">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div className="text-center max-w-md">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Unable to Load User</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{error || 'User record could not be found or has been removed.'}</p>
        </div>
        <div className="flex items-center space-x-3 pt-2">
          {onBackToDashboard ? (
            <button
              onClick={onBackToDashboard}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center space-x-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Dashboard</span>
            </button>
          ) : (
            <button
              onClick={() => window.close()}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Close Tab
            </button>
          )}
          <button
            onClick={fetchUserDetails}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors flex items-center space-x-1.5 shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      
      {/* ======================================================== */}
      {/* 1. TOP ACTION TOOLBAR                                    */}
      {/* ======================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5 shrink-0">
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              type="button"
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shadow-sm border border-slate-200/80 dark:border-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Back to Users</span>
            </button>
          )}
          <span
            className={`text-[11px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${
              userData.isActive
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
            }`}
          >
            {userData.isActive ? 'Active' : 'Banned'}
          </span>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchUserDetails}
            type="button"
            title="Refresh Details"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-sm shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {canManageThisUser && (
            <button
            onClick={() => setEditUserModalOpen(true)}
            type="button"
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors shadow-sm shrink-0"
          >
            <Edit className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span>Edit</span>
          </button>
          )}

          {!isRegionalManagerActor && (
            <button
            onClick={() => setManageRolesModalOpen(true)}
            type="button"
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors shadow-sm shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span>Roles</span>
          </button>
          )}

          {isSPM && !isRegionalManagerActor && (
            <button
              onClick={() => setManageStatesModalOpen(true)}
              type="button"
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors shadow-sm shrink-0"
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>States</span>
            </button>
          )}

          {isDPM && (!isRegionalManagerActor || activeRole === 'spm') && canManageThisUser && (
            <button
              onClick={() => setManageDistrictsModalOpen(true)}
              type="button"
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors shadow-sm shrink-0"
            >
              <Compass className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Districts</span>
            </button>
          )}

          {isSeller && canManageThisUser && (
            <button
              onClick={() => setManageSellerAreasModalOpen(true)}
              type="button"
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors shadow-sm shrink-0"
            >
              <Store className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>Areas</span>
            </button>
          )}

          {isFranchise && canManageThisUser && (
            <button
              onClick={() => setManageFranchiseAreaModalOpen(true)}
              type="button"
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors shadow-sm shrink-0"
            >
              <PenTool className="w-3.5 h-3.5 text-teal-500 shrink-0" />
              <span>Geofence</span>
            </button>
          )}

          {canManageThisUser && (
            <button
            onClick={() => setBanModalOpen(true)}
            type="button"
            className={`inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shadow-sm border shrink-0 ${
              userData.isActive
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
            }`}
          >
            {userData.isActive ? <UserX className="w-3.5 h-3.5 shrink-0" /> : <UserCheck className="w-3.5 h-3.5 shrink-0" />}
            <span>{userData.isActive ? 'Ban' : 'Unban'}</span>
          </button>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. HERO PROFILE BANNER                                   */}
      {/* ======================================================== */}
      <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-white via-sky-50/70 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-950 text-slate-900 dark:text-white shadow-sm dark:shadow-xl relative overflow-hidden border border-slate-200 dark:border-slate-800 transition-colors">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          
          {/* Avatar & Key Info */}
          <div className="flex items-start sm:items-center space-x-4 sm:space-x-5">
            <div className="relative shrink-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-white flex items-center justify-center font-black text-2xl sm:text-3xl shadow-lg border-2 border-white dark:border-white/20">
                {userData.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              {userData.isActive && (
                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center">
                  <Check className="w-3 h-3 text-white stroke-[3]" />
                </div>
              )}
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center space-x-3">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                  {userData.name}
                </h2>
                {userData.isVerified?.email && (
                  <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/80">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Verified</span>
                  </span>
                )}
              </div>

              {/* Contact Chips */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
                <span className="flex items-center space-x-1.5 bg-white/80 dark:bg-white/10 border border-slate-200/80 dark:border-transparent px-2.5 py-1 rounded-lg backdrop-blur-sm">
                  <Mail className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{userData.email}</span>
                </span>
                <span className="flex items-center space-x-1.5 bg-white/80 dark:bg-white/10 border border-slate-200/80 dark:border-transparent px-2.5 py-1 rounded-lg backdrop-blur-sm">
                  <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{userData.mobile}</span>
                </span>
              </div>

              {/* ID & Copy Button */}
              <div className="flex items-center space-x-2 pt-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">ID: {userData._id}</span>
                <button
                  onClick={handleCopyId}
                  className="p-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
                  title="Copy User ID"
                >
                  {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Quick Metrics Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
            <div className="bg-white/80 dark:bg-white/10 rounded-2xl p-3 backdrop-blur-sm border border-slate-200/80 dark:border-white/10 text-center">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Total Roles</span>
              <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">{userRolesList.length}</p>
            </div>
            <div className="bg-white/80 dark:bg-white/10 rounded-2xl p-3 backdrop-blur-sm border border-slate-200/80 dark:border-white/10 text-center">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Jurisdiction</span>
              <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                {isSPM
                  ? `${userData.assignedStates?.length || 0} State(s)`
                  : isDPM
                  ? `${userData.assignedDistricts?.length || 0} Dist(s)`
                  : isSeller
                  ? sellerIsAllIndia
                    ? 'All India'
                    : `${sellerGranularCount} Area(s)`
                  : isFranchise
                  ? hasFranchiseGeofence
                    ? franchiseArea.areaSqKm > 0
                      ? `${franchiseArea.areaSqKm} km²`
                      : 'Geofenced'
                    : 'Not Set'
                  : 'Global / Store'}
              </p>
            </div>
            <div className="bg-white/80 dark:bg-white/10 rounded-2xl p-3 backdrop-blur-sm border border-slate-200/80 dark:border-white/10 text-center col-span-2 sm:col-span-1">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">Registered</span>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mt-1">
                {userData.createdAt ? new Date(userData.createdAt).toLocaleDateString() : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Ambient Decorative Glows */}
        <div className="absolute right-0 top-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
        <div className="absolute right-40 bottom-0 -mb-20 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
      </div>

      {/* ======================================================== */}
      {/* 2b. INCOMPLETE ACCOUNT WARNING BANNER                    */}
      {/* ======================================================== */}
      {userData.isIncomplete && Array.isArray(userData.incompleteReasons) && userData.incompleteReasons.length > 0 && (
        <div className="rounded-2xl p-4 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
              Account Marked Incomplete ({userData.incompleteReasons.length} item{userData.incompleteReasons.length > 1 ? 's' : ''} pending)
            </p>
            <ul className="text-[11px] text-amber-700 dark:text-amber-300/90 list-disc pl-4 space-y-0.5">
              {userData.incompleteReasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. TAB NAVIGATION BAR                                    */}
      {/* ======================================================== */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-1.5 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {detailTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[42px] flex-1 sm:flex-initial inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge !== null && tab.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. TABBED CONTENT PANELS                                 */}
      {/* ======================================================== */}
      <div>

        {/* TAB 1: OVERVIEW & SECURITY */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Card: Personal & Account Details */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Personal Information</h3>
                    <p className="text-[11px] text-slate-400">Account identity, contact & verification status</p>
                  </div>
                </div>
                {canManageThisUser && (
                  <button
                  type="button"
                  onClick={() => setEditUserModalOpen(true)}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Edit
                </button>
                )}
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">Full Name</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{userData.name}</p>
                </div>

                <div>
                  <span className="text-slate-400 font-medium">Email Address</span>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200 truncate pr-2">{userData.email}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          userData.isVerified?.email
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {userData.isVerified?.email ? 'Verified' : 'Unverified'}
                      </span>
                      {canVerifyUser && !userData.isVerified?.email && (
                        <button
                          type="button"
                          onClick={() => handleMarkVerified('email')}
                          disabled={verifyingField === 'email'}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 disabled:opacity-50"
                          title="Mark email as verified"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{verifyingField === 'email' ? 'Saving...' : 'Mark verified'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 font-medium">Mobile Number</span>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{userData.mobile}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          userData.isVerified?.mobile
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {userData.isVerified?.mobile ? 'Verified' : 'Unverified'}
                      </span>
                      {canVerifyUser && !userData.isVerified?.mobile && (
                        <button
                          type="button"
                          onClick={() => handleMarkVerified('mobile')}
                          disabled={verifyingField === 'mobile'}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 disabled:opacity-50"
                          title="Mark mobile as verified"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{verifyingField === 'mobile' ? 'Saving...' : 'Mark verified'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 font-medium">Account Status</span>
                  <p className="mt-0.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        userData.isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {userData.isActive ? 'Active (Allowed)' : 'Banned (Access Restricted)'}
                    </span>
                  </p>
                  {!userData.isActive && userData.banReason && (
                    <p className="mt-1.5 text-[11px] text-rose-500 bg-rose-50 dark:bg-rose-950/30 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50">
                      <span className="font-semibold">Reason:</span> {userData.banReason}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Card: Account Security & Timestamps */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Security & Audit Trail</h3>
                  <p className="text-[11px] text-slate-400">Authentication provider, activity timestamps & tokens</p>
                </div>
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">Auth Provider</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {userData.googleId ? 'Google OAuth 2.0 & Password' : 'Salt-Hashed Password (bcryptjs)'}
                  </p>
                </div>

                <div>
                  <span className="text-slate-400 font-medium">Created On</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {userData.createdAt ? new Date(userData.createdAt).toLocaleString() : '—'}
                  </p>
                </div>

                <div>
                  <span className="text-slate-400 font-medium">Last Profile Update</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {userData.updatedAt ? new Date(userData.updatedAt).toLocaleString() : '—'}
                  </p>
                </div>

                <div>
                  <span className="text-slate-400 font-medium">Last Activity / Login</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {userData.lastLoginAt ? new Date(userData.lastLoginAt).toLocaleString() : 'Never logged in'}
                  </p>
                </div>

                <div>
                  <span className="text-slate-400 font-medium">Session Policies</span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    24-Hour Access Token • 180-Day Refresh Token with Automatic Rotation & Replay Detection
                  </p>
                </div>
              </div>
            </div>
            </div>

            {/* Office / Store Address Card (Applicable for Seller and Franchise) */}
            {(isSeller || isFranchise) && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Office &amp; Store Physical Address (India)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Registered business location and PIN code for Seller / Franchise operations
                      </p>
                    </div>
                  </div>
                </div>

                <div className={`grid grid-cols-1 ${isSeller && isFranchise ? 'lg:grid-cols-2' : ''} gap-4`}>
                  {isSeller &&
                    renderBusinessAddressCard({
                      roleLabel: 'Store',
                      title: 'Seller Store / Dispatch Address',
                      subtitle: 'Physical store or warehouse dispatch location',
                      mode: 'seller',
                      addressObj: sellerStoreAddr,
                      hasAddress: hasSellerStoreAddr,
                      accent: 'sky',
                    })}

                  {isFranchise &&
                    renderBusinessAddressCard({
                      roleLabel: 'Office',
                      title: 'Franchise Office / Hub Address',
                      subtitle: 'Local zone franchise hub & operations office',
                      mode: 'franchise',
                      addressObj: franchiseOfficeAddr,
                      hasAddress: hasFranchiseOfficeAddr,
                      accent: 'teal',
                    })}
                </div>
              </div>
            )}

            {/* Wallet Override & Balance Control (Admin Only) */}
            {isAdmin && (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Wallet Access & Balance</h3>
                      <p className="text-[11px] text-slate-400">
                        User-level wallet preference overrides the global wallet setting
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-xs font-extrabold">
                    Balance: ₹{Number(userData.walletBalance || 0).toFixed(2)}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Wallet Access Override
                    </label>
                    <select
                      value={
                        walletOverride !== null
                          ? walletOverride
                          : userData.walletEnabled === true
                          ? 'true'
                          : userData.walletEnabled === false
                          ? 'false'
                          : 'inherit'
                      }
                      onChange={(e) => setWalletOverride(e.target.value)}
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="inherit">Inherit Global Setting</option>
                      <option value="true">Enabled for User (Overrides Global)</option>
                      <option value="false">Disabled for User (Overrides Global)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Adjust Balance (+ / - ₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={walletAdjust}
                      onChange={(e) => setWalletAdjust(e.target.value)}
                      placeholder="e.g. 100 or -50"
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Adjustment Note
                    </label>
                    <input
                      type="text"
                      value={walletNote}
                      onChange={(e) => setWalletNote(e.target.value)}
                      placeholder="Optional reason"
                      className="w-full rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingWallet}
                    onClick={async () => {
                      setSavingWallet(true);
                      try {
                        const effectiveOverride =
                          walletOverride !== null
                            ? walletOverride
                            : userData.walletEnabled === true
                            ? 'true'
                            : userData.walletEnabled === false
                            ? 'false'
                            : 'inherit';
                        const payload = {
                          walletEnabled:
                            effectiveOverride === 'inherit' ? null : effectiveOverride === 'true',
                          adjustAmount: walletAdjust ? Number(walletAdjust) : 0,
                          note: walletNote,
                        };
                        await apiClient.patch(`/api/users/${userId}/wallet`, payload);
                        toast.success('User wallet settings updated.');
                        setWalletOverride(null);
                        setWalletAdjust('');
                        setWalletNote('');
                        fetchUserDetails();
                      } catch (err) {
                        toast.error(err.response?.data?.message || 'Failed to update wallet settings.');
                      } finally {
                        setSavingWallet(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
                  >
                    {savingWallet ? 'Saving...' : 'Save Wallet Settings'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ROLES & ACCESS */}
        {activeTab === 'roles' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Assigned Roles & Tiers</h3>
                  <p className="text-[11px] text-slate-400">Multi-tier role privileges and organizational levels</p>
                </div>
              </div>
              {!isRegionalManagerActor && (
                <button
                type="button"
                onClick={() => setManageRolesModalOpen(true)}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Change Roles
              </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {userRolesList.map((roleKey) => {
                const conf = ROLE_CONFIG[roleKey] || {};
                const dbRole = rolesMeta.find((r) => r.name === roleKey || r.roleKey === roleKey);
                const displayName = dbRole?.displayName || conf.label || roleKey;
                const level = dbRole?.level || conf.level || 10;
                const department = dbRole?.department || conf.department || 'General';
                const desc = dbRole?.description || conf.desc || 'Standard role privileges';

                return (
                  <div
                    key={roleKey}
                    className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {displayName}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/40 shrink-0">
                          Lvl {level}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {desc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/50 dark:border-slate-700/50 text-[10px] text-slate-400">
                      <span className="uppercase font-semibold tracking-wider">Dept: {department}</span>
                      {roleKey === 'customer' && (
                        <span className="font-bold text-sky-600 dark:text-sky-400">Mandatory Base Role</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: GEOGRAPHIC GOVERNANCE & JURISDICTIONS */}
        {activeTab === 'jurisdictions' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Geographic Governance & Jurisdictions</h3>
                  <p className="text-[11px] text-slate-400">Assigned States, Union Territories, or Districts</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {isSPM && (
                  <button
                    type="button"
                    onClick={() => setManageStatesModalOpen(true)}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    Manage States
                  </button>
                )}
                {isDPM && (
                  <button
                    type="button"
                    onClick={() => setManageDistrictsModalOpen(true)}
                    className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                  >
                    Manage Districts
                  </button>
                )}
                {isSeller && (
                  <button
                    type="button"
                    onClick={() => setManageSellerAreasModalOpen(true)}
                    className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Manage Service Areas
                  </button>
                )}
                {isFranchise && (
                  <button
                    type="button"
                    onClick={() => setManageFranchiseAreaModalOpen(true)}
                    className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    {hasFranchiseGeofence ? 'Edit Geofence' : 'Draw Geofence'}
                  </button>
                )}
              </div>
            </div>

            {/* SPM State Assignment Section */}
            {isSPM && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    State Project Manager (SPM) Assigned States:
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                    {userData.assignedStates?.length || 0} States / UTs
                  </span>
                </div>

                {userData.assignedStates && userData.assignedStates.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                    {userData.assignedStates.map((state) => (
                      <span
                        key={state}
                        className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shadow-sm"
                      >
                        {state}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between">
                    <span>No states assigned to this SPM user yet.</span>
                    <button
                      type="button"
                      onClick={() => setManageStatesModalOpen(true)}
                      className="font-bold underline"
                    >
                      Assign States Now
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* DPM District Assignment Section */}
            {isDPM && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    District Project Manager (DPM) Assigned Districts:
                  </span>
                  <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md">
                    {userData.assignedDistricts?.length || 0} Districts
                  </span>
                </div>

                {userData.assignedDistricts && userData.assignedDistricts.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                    {userData.assignedDistricts.map((item, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 shadow-sm"
                      >
                        {item.district} <span className="text-[10px] text-amber-600/70 dark:text-amber-400/70">({item.state})</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between">
                    <span>No districts assigned to this DPM user yet.</span>
                    <button
                      type="button"
                      onClick={() => setManageDistrictsModalOpen(true)}
                      className="font-bold underline"
                    >
                      Assign Districts Now
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Seller Serviceable Areas Section */}
            {isSeller && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Seller Serviceable Areas:
                  </span>
                  <div className="flex items-center gap-2">
                    {hasSellerStoreAddr && (
                      <span className="text-[11px] font-mono font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/60 px-2 py-0.5 rounded-md">
                        Store PIN: {sellerStoreAddr.pincode}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 rounded-md">
                      {sellerIsAllIndia
                        ? 'All India'
                        : `${sellerStates.length} State(s) • ${sellerDistricts.length} Dist(s) • ${sellerPincodes.length} PIN(s)`}
                    </span>
                  </div>
                </div>

                {renderBusinessAddressCard({
                  roleLabel: 'Store',
                  title: 'Seller Store / Dispatch Address',
                  subtitle: 'Physical store address & indexed PIN code',
                  mode: 'seller',
                  addressObj: sellerStoreAddr,
                  hasAddress: hasSellerStoreAddr,
                  accent: 'sky',
                })}

                {sellerIsAllIndia ? (
                  <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                        <Globe2 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          All India Coverage Active
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          This seller can fulfill orders across every State, District, and PIN code in India.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : sellerGranularCount > 0 ? (
                  <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                    {sellerStates.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          States / UTs ({sellerStates.length})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {sellerStates.map((st) => (
                            <span
                              key={st}
                              className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60"
                            >
                              {st}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {sellerDistricts.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Districts ({sellerDistricts.length})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {sellerDistricts.map((item, idx) => (
                            <span
                              key={idx}
                              className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60"
                            >
                              {item.district} <span className="text-[10px] opacity-75">({item.state})</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {sellerPincodes.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          PIN Codes ({sellerPincodes.length})
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {sellerPincodes.map((pin) => (
                            <span
                              key={pin}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/60"
                            >
                              <Hash className="w-3 h-3" />
                              <span>{pin}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/40 text-xs text-sky-700 dark:text-sky-300 flex items-center justify-between">
                    <span>No serviceable areas assigned to this Seller user yet.</span>
                    <button
                      type="button"
                      onClick={() => setManageSellerAreasModalOpen(true)}
                      className="font-bold underline"
                    >
                      Assign Service Areas Now
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Franchise Geofence Service Area Section */}
            {isFranchise && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Franchise Geofence Service Area:
                  </span>
                  <div className="flex items-center gap-2">
                    {hasFranchiseOfficeAddr && (
                      <span className="text-[11px] font-mono font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/60 px-2 py-0.5 rounded-md">
                        Office PIN: {franchiseOfficeAddr.pincode}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 rounded-md">
                      {hasFranchiseGeofence
                        ? franchiseArea.areaSqKm > 0
                          ? `~${franchiseArea.areaSqKm} km² (${franchiseRing.length - 1} pts)`
                          : `${franchiseRing.length - 1} Boundary Points`
                        : 'No Geofence'}
                    </span>
                  </div>
                </div>

                {renderBusinessAddressCard({
                  roleLabel: 'Office',
                  title: 'Franchise Office / Hub Address',
                  subtitle: 'Physical office address & indexed PIN code',
                  mode: 'franchise',
                  addressObj: franchiseOfficeAddr,
                  hasAddress: hasFranchiseOfficeAddr,
                  accent: 'teal',
                })}

                {hasFranchiseGeofence ? (
                  <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">
                          {franchiseArea.name || 'Franchise Service Zone'}
                        </p>
                        {franchiseArea.searchLocation && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Location: {franchiseArea.searchLocation}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setManageFranchiseAreaModalOpen(true)}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-colors shadow-sm"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Redraw / Edit Area</span>
                      </button>
                    </div>

                    <FranchiseGeofencePreviewMap franchiseServiceArea={franchiseArea} />
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/40 text-xs text-teal-700 dark:text-teal-300 flex items-center justify-between gap-3">
                    <span>No geofence service area drawn for this Franchise user yet.</span>
                    <button
                      type="button"
                      onClick={() => setManageFranchiseAreaModalOpen(true)}
                      className="font-bold underline shrink-0"
                    >
                      Draw Geofence Now
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* General users without SPM/DPM/Seller/Franchise roles */}
            {!isSPM && !isDPM && !isSeller && !isFranchise && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-2">
                <Info className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  This user holds non-regional administrative or customer roles. Regional territory assignments (States / Districts / Seller Areas / Franchise Geofence) are applicable for SPM, DPM, Seller, and Franchise tiers.
                </span>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SAVED SHIPPING ADDRESSES (INDIA) */}
        {activeTab === 'addresses' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 animate-in fade-in duration-150">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <Home className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Shipping &amp; Delivery Addresses
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Indian shipping addresses stored for {userData.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1 rounded-md">
                  {sortedAddresses.length} Saved
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAddressToEdit(null);
                    setAddressModalOpen(true);
                  }}
                  className="min-h-[38px] inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors shadow-sm shadow-sky-600/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Address</span>
                </button>
              </div>
            </div>

            {sortedAddresses.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sortedAddresses.map((addr) => {
                  const LabelIcon =
                    addr.label === 'Work'
                      ? Briefcase
                      : addr.label === 'Other'
                      ? MapPin
                      : Home;
                  const isSettingDefault = settingDefaultAddressId === addr._id;

                  return (
                    <div
                      key={addr._id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 transition-all ${
                        addr.isDefault
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/80 shadow-sm'
                          : 'bg-slate-50/60 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="space-y-2.5">
                        {/* Badges Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                              <LabelIcon className="w-3 h-3 text-sky-500" />
                              <span>{addr.label || 'Home'}</span>
                            </span>

                            {addr.isDefault && (
                              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <Star className="w-3 h-3 fill-current" />
                                <span>Default</span>
                              </span>
                            )}
                          </div>

                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            PIN: {addr.pincode}
                          </span>
                        </div>

                        {/* Recipient & Contact */}
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {addr.recipientName}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            <span className="inline-flex items-center space-x-1">
                              <Phone className="w-3 h-3 text-emerald-500" />
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                +91 {addr.mobile}
                              </span>
                            </span>
                            {addr.alternateMobile && (
                              <span>Alt: +91 {addr.alternateMobile}</span>
                            )}
                          </div>
                        </div>

                        {/* Full Indian Shipping Address */}
                        <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-0.5">
                          <p>{addr.addressLine1}</p>
                          {addr.addressLine2 && <p>{addr.addressLine2}</p>}
                          {addr.landmark && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Landmark: {addr.landmark}
                            </p>
                          )}
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {addr.city}, {addr.district} — {addr.pincode}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {addr.state}, {addr.country || 'India'}
                          </p>
                          {addr.latitude != null && addr.longitude != null && (
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${addr.latitude},${addr.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center space-x-1 text-[11px] font-mono font-semibold text-sky-600 dark:text-sky-400 hover:underline pt-0.5"
                            >
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span>
                                Lat {Number(addr.latitude).toFixed(6)}, Lng{' '}
                                {Number(addr.longitude).toFixed(6)}
                              </span>
                            </a>
                          )}
                        </div>

                        {addr.deliveryInstructions && (
                          <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              Note:
                            </span>{' '}
                            {addr.deliveryInstructions}
                          </div>
                        )}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
                        <div>
                          {!addr.isDefault ? (
                            <button
                              type="button"
                              onClick={() => handleSetDefaultAddress(addr._id)}
                              disabled={isSettingDefault}
                              className="min-h-[36px] inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors disabled:opacity-50"
                            >
                              <Star className="w-3.5 h-3.5" />
                              <span>{isSettingDefault ? 'Updating...' : 'Set as Default'}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Primary Delivery Address</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setAddressToEdit(addr);
                              setAddressModalOpen(true);
                            }}
                            className="min-h-[36px] inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                          >
                            <Edit className="w-3.5 h-3.5 text-sky-500" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddressToDelete(addr)}
                            className="min-h-[36px] inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <MapPin className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    No Shipping Addresses Saved Yet
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    This user hasn&apos;t stored any Indian shipping addresses yet. You can add a delivery address on behalf of {userData.name}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddressToEdit(null);
                    setAddressModalOpen(true);
                  }}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors shadow-sm shadow-sky-600/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Address on Behalf</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: COMPLIANCE & REQUIRED DOCUMENTS (LISTVIEW) */}
        {activeTab === 'documents' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 animate-in fade-in duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Role Compliance & Required Documents</h3>
                  <p className="text-[11px] text-slate-400">Documents configured for verification of user&apos;s roles</p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40 px-2.5 py-1 rounded-md">
                {uploadedDocsCount} / {uniqueRequiredDocs.length} Uploaded
              </span>
            </div>

            {uniqueRequiredDocs.length > 0 ? (
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/70 overflow-hidden">
                {uniqueRequiredDocs.map((doc) => {
                  const isMandatory = doc.isMandatory;
                  const uploadedDoc = (userData.documents || []).find(
                    (ud) => ud.code?.toLowerCase() === doc.code?.toLowerCase()
                  );
                  const isUploaded = Boolean(uploadedDoc);

                  return (
                    <div
                      key={doc.code}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 transition-colors hover:bg-sky-50/40 dark:hover:bg-slate-800/60 even:bg-slate-50/60 dark:even:bg-slate-800/30"
                    >
                      {/* Left: Document Info */}
                      <div className="flex items-start space-x-3 min-w-0 flex-1">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            isUploaded
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/60'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {isUploaded ? <FileCheck className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {doc.name}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0 ${
                                isMandatory
                                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {isMandatory ? 'Mandatory' : 'Optional'}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                              {doc.code}
                            </span>
                          </div>

                          {doc.description && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              {doc.description}
                            </p>
                          )}

                          <p className="text-[10px] text-slate-400">
                            Required by: <strong className="text-slate-700 dark:text-slate-300">{doc.sourceRoles.join(', ')}</strong>
                          </p>
                        </div>
                      </div>

                      {/* Right: Upload Status + Action Button */}
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-800">
                        <div className="text-left sm:text-right min-w-0">
                          {isUploaded ? (
                            <>
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/60">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Uploaded</span>
                              </span>
                              <p
                                className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate max-w-[160px]"
                                title={uploadedDoc.originalName || uploadedDoc.fileName}
                              >
                                {uploadedDoc.originalName || uploadedDoc.fileName}
                              </p>
                            </>
                          ) : (
                            <>
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/60">
                                <Clock className="w-3 h-3" />
                                <span>Not Uploaded</span>
                              </span>
                              <p className="text-[10px] text-slate-400 mt-1">
                                Pending submission
                              </p>
                            </>
                          )}
                        </div>

                        {isUploaded ? (
                          <button
                            type="button"
                            onClick={() => setViewDocTarget({ docReq: doc, uploadedDoc })}
                            className="min-h-[38px] inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shadow-sm shadow-emerald-600/20 shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setUploadDocTarget(doc)}
                            className="min-h-[38px] inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors shadow-sm shadow-sky-600/20 shrink-0"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-2">
                <Info className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  No specific document requirements configured yet for this user&apos;s active roles. Document requirements can be adjusted under <strong className="text-slate-700 dark:text-slate-300">User Management → User Roles → Document Settings</strong>.
                </span>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: BANK DETAILS (ADMIN MANAGED + SEPARATE VIEW/EDIT/ADD PAGE) */}
        {activeTab === 'bank_details' && !isRegionalManagerActor && (
          <div className="space-y-4">
            {bankFormTarget ? (
              <BankDetailFormPage
                userId={userData._id}
                userName={userData.name}
                bankDetail={bankFormTarget.bankDetail}
                initialMode={bankFormTarget.mode}
                isAdmin={isAdmin}
                onBack={() => setBankFormTarget(null)}
                onSaved={(updatedList) => {
                  setUserData((prev) => (prev ? { ...prev, bankDetails: updatedList } : prev));
                  setBankFormTarget(null);
                }}
              />
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                      <Landmark className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      <span>Banking &amp; Payout Accounts</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Verified bank accounts and UPI details for {userData.name}
                    </p>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setBankFormTarget({ bankDetail: null, mode: 'add' })}
                      className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Bank Account</span>
                    </button>
                  )}
                </div>

                {bankDetailsList.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
                    <Landmark className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      No Bank Accounts Added Yet
                    </h4>
                    <p className="text-xs text-slate-400">
                      {isAdmin
                        ? 'Click "Add Bank Account" to add banking details for this user.'
                        : 'No banking details have been configured for this user yet.'}
                    </p>
                  </div>
                ) : (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs">
                    <div className="overflow-x-hidden">
                      <table className="table-fixed w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            <th className="px-3 py-3 w-[52%] md:w-[30%]">Bank &amp; Branch</th>
                            <th className="hidden md:table-cell px-3 py-3 md:w-[16%]">IFSC</th>
                            <th className="px-3 py-3 w-[34%] md:w-[26%]">Account</th>
                            <th className="hidden md:table-cell px-3 py-3 md:w-[16%]">UPI ID</th>
                            <th className="px-2 sm:px-3 py-3 w-[14%] md:w-[12%] text-right">
                              <span className="hidden sm:inline">Actions</span>
                              <span className="sm:hidden sr-only">Actions</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          {bankDetailsList.map((bank, idx) => (
                            <tr
                              key={bank._id || idx}
                              onClick={() => setBankFormTarget({ bankDetail: bank, mode: 'view' })}
                              className="cursor-pointer hover:bg-sky-50/60 dark:hover:bg-slate-800/70 even:bg-slate-50 dark:even:bg-slate-800/50 transition-colors"
                            >
                              <td className="px-3 py-3 min-w-0">
                                <div className="flex items-center space-x-2.5 min-w-0">
                                  <BankLogo bankName={bank.bankName} size="sm" />
                                  <div className="min-w-0">
                                    <p
                                      title={bank.bankName}
                                      className="font-bold text-slate-900 dark:text-white truncate"
                                    >
                                      {bank.bankName}
                                    </p>
                                    <p
                                      title={bank.branchName}
                                      className="text-[11px] text-slate-500 dark:text-slate-400 truncate"
                                    >
                                      {bank.branchName}
                                    </p>
                                    <p className="md:hidden text-[10px] font-mono font-semibold text-sky-600 dark:text-sky-400 truncate mt-0.5">
                                      {bank.ifsc}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="hidden md:table-cell px-3 py-3 min-w-0">
                                <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 truncate block">
                                  {bank.ifsc}
                                </span>
                              </td>

                              <td className="px-3 py-3 min-w-0">
                                <div className="min-w-0">
                                  <p
                                    title={bank.accountName}
                                    className="font-semibold text-slate-800 dark:text-slate-200 truncate"
                                  >
                                    {bank.accountName}
                                  </p>
                                  <p
                                    title={bank.accountNumber}
                                    className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate"
                                  >
                                    {bank.accountNumber}
                                  </p>
                                </div>
                              </td>

                              <td className="hidden md:table-cell px-3 py-3 min-w-0">
                                <span
                                  title={bank.upiId || '—'}
                                  className="text-slate-600 dark:text-slate-300 truncate block"
                                >
                                  {bank.upiId || '—'}
                                </span>
                              </td>

                              <td
                                className="px-2 sm:px-3 py-3 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <RowActionsMenu
                                  actions={[
                                    {
                                      label: 'View',
                                      icon: Eye,
                                      iconClass: 'text-slate-500',
                                      onClick: () =>
                                        setBankFormTarget({ bankDetail: bank, mode: 'view' }),
                                    },
                                    ...(isAdmin
                                      ? [
                                          {
                                            label: 'Edit',
                                            icon: Edit,
                                            iconClass: 'text-sky-600 dark:text-sky-400',
                                            onClick: () =>
                                              setBankFormTarget({ bankDetail: bank, mode: 'edit' }),
                                          },
                                          {
                                            label: 'Delete',
                                            icon: Trash2,
                                            danger: true,
                                            onClick: () => setBankDeleteTarget(bank),
                                          },
                                        ]
                                      : []),
                                  ]}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

      </div>

      {/* Delete Bank Detail Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(bankDeleteTarget)}
        title="Delete Bank Account"
        message={`Are you sure you want to delete ${bankDeleteTarget?.bankName} (${bankDeleteTarget?.accountNumber})?`}
        onClose={() => setBankDeleteTarget(null)}
        onConfirm={handleDeleteBankDetail}
        loading={deletingBank}
      />

      {/* ======================================================== */}
      {/* 4. REUSABLE MODALS WIRED UP                              */}
      {/* ======================================================== */}
      
      {/* Edit User Modal */}
      <UserFormModal
        isOpen={editUserModalOpen}
        userToEdit={userData}
        regionalRestrictions={isRegionalManagerActor ? actorRegionalScope : null}
        onClose={() => setEditUserModalOpen(false)}
        onSuccess={() => {
          setEditUserModalOpen(false);
          fetchUserDetails();
        }}
      />

      {/* Manage User Roles Modal */}
      <ManageUserRolesModal
        isOpen={manageRolesModalOpen}
        user={userData}
        onClose={() => setManageRolesModalOpen(false)}
        onSuccess={() => {
          setManageRolesModalOpen(false);
          fetchUserDetails();
        }}
      />

      {/* Manage SPM States Modal */}
      <ManageStatesModal
        isOpen={manageStatesModalOpen}
        user={userData}
        onClose={() => setManageStatesModalOpen(false)}
        onSuccess={() => {
          setManageStatesModalOpen(false);
          fetchUserDetails();
        }}
      />

      {/* Manage DPM Districts Modal */}
      <ManageDistrictsModal
        isOpen={manageDistrictsModalOpen}
        user={userData}
        onClose={() => setManageDistrictsModalOpen(false)}
        onSuccess={() => {
          setManageDistrictsModalOpen(false);
          fetchUserDetails();
        }}
      />

      {/* Manage Seller Serviceable Areas Modal */}
      <ManageSellerAreasModal
        isOpen={manageSellerAreasModalOpen}
        user={userData}
        onClose={() => setManageSellerAreasModalOpen(false)}
        onSuccess={() => {
          setManageSellerAreasModalOpen(false);
          fetchUserDetails();
        }}
      />

      {/* Manage Franchise Geofence Service Area Modal */}
      <ManageFranchiseAreaModal
        isOpen={manageFranchiseAreaModalOpen}
        user={userData}
        onClose={() => setManageFranchiseAreaModalOpen(false)}
        onSuccess={() => {
          setManageFranchiseAreaModalOpen(false);
          fetchUserDetails();
        }}
      />

      {/* Upload User Document on Behalf Modal */}
      <UploadUserDocumentModal
        isOpen={Boolean(uploadDocTarget)}
        user={userData}
        documentReq={uploadDocTarget}
        onClose={() => setUploadDocTarget(null)}
        onSuccess={() => {
          setUploadDocTarget(null);
          fetchUserDetails();
        }}
      />

      {/* View Uploaded User Document Modal */}
      <ViewUserDocumentModal
        isOpen={Boolean(viewDocTarget)}
        user={userData}
        documentReq={viewDocTarget?.docReq}
        uploadedDoc={viewDocTarget?.uploadedDoc}
        onClose={() => setViewDocTarget(null)}
      />

      {/* Add / Edit User Shipping Address Modal (On Behalf of User) */}
      <UserAddressModal
        isOpen={addressModalOpen}
        user={userData}
        addressToEdit={addressToEdit}
        hasExistingAddresses={sortedAddresses.length > 0}
        onClose={() => {
          setAddressModalOpen(false);
          setAddressToEdit(null);
        }}
        onSuccess={fetchUserDetails}
      />

      {/* Seller Store / Franchise Office Address Modal */}
      <BusinessAddressModal
        isOpen={Boolean(businessAddressMode)}
        user={userData}
        mode={businessAddressMode || 'seller'}
        onClose={() => setBusinessAddressMode(null)}
        onSuccess={fetchUserDetails}
      />

      {/* Confirm Delete User Shipping Address Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(addressToDelete)}
        title="Delete Shipping Address"
        message={`Are you sure you want to remove this shipping address for ${userData.name}? This action cannot be undone.`}
        itemName={
          addressToDelete
            ? `${addressToDelete.recipientName} — ${addressToDelete.addressLine1}, ${addressToDelete.city}, ${addressToDelete.state} (${addressToDelete.pincode})`
            : ''
        }
        loading={deletingAddress}
        onConfirm={handleConfirmDeleteAddress}
        onClose={() => setAddressToDelete(null)}
      />

      {/* Themed Ban / Unban Confirmation Dialog */}
      <ConfirmBanModal
        isOpen={banModalOpen}
        user={userData}
        loading={banSubmitting}
        onConfirm={handleToggleBan}
        onClose={() => setBanModalOpen(false)}
      />

    </div>
  );
}
