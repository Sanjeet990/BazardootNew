import { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  ShieldCheck, 
  Store, 
  Building2, 
  Users, 
  ShoppingBag, 
  TrendingUp, 
  DollarSign, 
  Package,
  MessageSquare,
  CreditCard,
  RotateCcw,
  ArrowLeftRight, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight, 
  Search, 
  Filter, 
  MoreVertical, 
  LogOut, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle,
  AlertTriangle,
  Eye,
  Edit,
  Trash2,
  UserCheck,
  UserX,
  UserPlus,
  ShieldPlus,
  LayoutDashboard,
  Layers,
  ChevronRight as BreadcrumbArrow,
  SlidersHorizontal,
  X,
  Menu,
  Lock,
  KeyRound,
  RefreshCw,
  PhoneCall,
  FileText,
  FileCheck,
  FilePlus,
  Files,
  MapPin,
  Compass,
  PenTool,
  HelpCircle,
  Video,
  Ticket,
  UserCog,
  Sun,
  Moon,
  Truck,
  Columns3,
  Newspaper,
  Images,
  Bot,
  Box,
  Shapes,
  Tag,
  Receipt,
  Wallet,
  LayoutTemplate,
  ClipboardCheck,
  ArrowUpRight,
  ArrowDownLeft,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../atoms/authAtom';
import { useTheme } from '../atoms/themeAtom';
import { useMobileSidebar, useDashboardTarget } from '../atoms/dashboardUiAtom';
import { ROLE_CONFIG } from '../components/RoleSelectorModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import ConfirmBanModal from '../components/ConfirmBanModal';
import { UserFormModal, ManageUserRolesModal } from '../components/UserModals';
import UserChangePasswordModal from '../components/UserChangePasswordModal';
import { RoleFormModal, RoleDocumentSettingsModal } from '../components/RoleModals';
import { DocumentTypeFormModal } from '../components/DocumentTypeModals';
import { ManageStatesModal, ManageDistrictsModal, ManageSellerAreasModal } from '../components/JurisdictionModals';
import { ManageFranchiseAreaModal } from '../components/FranchiseGeofenceModal';
import ContactDetailsForm from '../components/ContactDetailsForm';
import AboutUsEditor from '../components/AboutUsEditor';
import UserDetailsPage from './UserDetailsPage';
import RegionalHubDetailsPage from './RegionalHubDetailsPage';
import RoleFaqsPage from './RoleFaqsPage';
import RoleVideosPage from './RoleVideosPage';
import SupportFaqsPage from './SupportFaqsPage';
import SupportVideosPage from './SupportVideosPage';
import SupportTicketsPage from './SupportTicketsPage';
import ManageTicketsPage from './ManageTicketsPage';
import ShippingModesPage from './ShippingModesPage';
import ShippingModeFormPage from './ShippingModeFormPage';
import UnitsPage from './UnitsPage';
import UnitsFormPage from './UnitsFormPage';
import CategoriesPage from './CategoriesPage';
import CategoryFormPage from './CategoryFormPage';
import ProductsPage from './ProductsPage';
import ProductFormPage from './ProductFormPage';
import ProductReviewsPage from './ProductReviewsPage';
import PaymentGatewaysPage from './PaymentGatewaysPage';
import OrderWalletSettingsPage from './OrderWalletSettingsPage';
import AdminPaymentsPage from './AdminPaymentsPage';
import AdminPaymentRecordsPage from './AdminPaymentRecordsPage';
import PaymentRecordFormPage from './PaymentRecordFormPage';
import MyPaymentsPage from './MyPaymentsPage';
import PayoutDetailsPage from './PayoutDetailsPage';
import OperationsOverviewPage from './OperationsOverviewPage';
import PayoutAuditTrailPage from './PayoutAuditTrailPage';
import AdminOrdersPage from './AdminOrdersPage';
import AdminOrderDetailsPage from './AdminOrderDetailsPage';
import AdminReturnsPage from './AdminReturnsPage';
import AdminReturnDetailsPage from './AdminReturnDetailsPage';
import CommissionsPage from './CommissionsPage';
import CommissionFormPage from './CommissionFormPage';
import GstPage from './GstPage';
import GstFormPage from './GstFormPage';
import OffersPage from './OffersPage';
import OfferFormPage from './OfferFormPage';
import CouponsPage from './CouponsPage';
import CouponFormPage from './CouponFormPage';
import FooterManagementPage from './FooterManagementPage';
import PagesManagementPage from './PagesManagementPage';
import HomepagesPage from './HomepagesPage';
import HomepageRequestsPage from './HomepageRequestsPage';
import HeaderMenusPage from './HeaderMenusPage';
import HeaderMenuRequestsPage from './HeaderMenuRequestsPage';
import MediaGalleryPage from './MediaGalleryPage';
import AiConfigPage from './AiConfigPage';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import {
  getRegionalScope,
  formatRegionalScopeLabel,
} from '../utils/regionalScope';

/**
 * Menu Category & Item Definitions with Strict RBAC
 */
const MENU_SCHEMA = [
  {
    category: 'Core Operations',
    id: 'core_ops',
    items: [
      {
        id: 'overview',
        label: 'Operations Overview',
        icon: LayoutDashboard,
        roles: ['*'], // All management roles
        breadcrumb: ['Dashboard', 'Core Operations', 'Overview'],
      },
    ],
  },
  {
    category: 'User Management',
    id: 'user_management',
    // SPM/DPM get the Users page too, hard-scoped by the API to their own
    // state/district sellers & franchises (SPM also sees/manages DPMs).
    roles: ['super_admin', 'admin', 'customer_support_manager', 'customer_support_agent', 'spm', 'dpm'],
    items: [
      {
        id: 'users',
        label: 'Users',
        icon: Users,
        roles: ['super_admin', 'admin', 'customer_support_manager', 'customer_support_agent', 'spm', 'dpm'],
        breadcrumb: ['Dashboard', 'User Management', 'Users'],
      },
      {
        id: 'roles',
        label: 'User Roles',
        icon: ShieldCheck,
        roles: ['super_admin', 'admin', 'customer_support_manager', 'customer_support_agent'],
        breadcrumb: ['Dashboard', 'User Management', 'User Roles'],
      },
      {
        id: 'document_types',
        label: 'Document Types',
        icon: FileCheck,
        roles: ['super_admin', 'admin', 'customer_support_manager', 'customer_support_agent'],
        breadcrumb: ['Dashboard', 'User Management', 'Document Types'],
      },
    ],
  },
  {
    category: 'Site Management',
    id: 'site_management',
    roles: ['super_admin', 'admin'],
    items: [
      {
        id: 'contact_details',
        label: 'Contact Details',
        icon: PhoneCall,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Site Management', 'Contact Details'],
      },
      {
        id: 'about_us',
        label: 'About Us',
        icon: FileText,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Site Management', 'About Us'],
      },
      {
        id: 'privacy_policy',
        label: 'Privacy Policy',
        icon: Lock,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Site Management', 'Privacy Policy'],
      },
      {
        id: 'return_policy',
        label: 'Return Policy',
        icon: RefreshCw,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Site Management', 'Return Policy'],
      },
      {
        id: 'refund_policy',
        label: 'Refund Policy',
        icon: DollarSign,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Site Management', 'Refund Policy'],
      },
      {
        id: 'footer_management',
        label: 'Footer Management',
        icon: Columns3,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Site Management', 'Footer Management'],
      },
      {
        id: 'pages',
        label: 'Pages',
        icon: Newspaper,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Site Management', 'Pages'],
      },
    ],
  },
  {
    category: 'Homepage',
    id: 'homepage_management_section',
    roles: ['super_admin', 'admin', 'customer_support_manager', 'spm', 'dpm'],
    items: [
      {
        id: 'homepages',
        label: 'Homepage Management',
        icon: LayoutTemplate,
        roles: ['super_admin', 'admin', 'customer_support_manager', 'spm', 'dpm'],
        breadcrumb: ['Dashboard', 'Homepage', 'Homepage Management'],
      },
      {
        id: 'homepage_requests',
        label: 'Homepage Requests',
        icon: ClipboardCheck,
        roles: ['super_admin', 'admin', 'customer_support_manager'],
        breadcrumb: ['Dashboard', 'Homepage', 'Homepage Requests'],
      },
      {
        id: 'header_menus',
        label: 'Header Menu Management',
        icon: Menu,
        roles: ['super_admin', 'admin', 'customer_support_manager', 'spm', 'dpm'],
        breadcrumb: ['Dashboard', 'Homepage', 'Header Menu Management'],
      },
      {
        id: 'header_menu_requests',
        label: 'Header Menu Requests',
        icon: ClipboardCheck,
        roles: ['super_admin', 'admin', 'customer_support_manager'],
        breadcrumb: ['Dashboard', 'Homepage', 'Header Menu Requests'],
      },
    ],
  },
  {
    category: 'Shipping Modes',
    id: 'shipping_modes_section',
    roles: ['super_admin', 'admin'],
    items: [
      {
        id: 'shipping_modes',
        label: 'Shipping Modes',
        icon: Truck,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Shipping Modes'],
      },
    ],
  },
  {
    category: 'Catalog',
    id: 'catalog',
    roles: ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'],
    items: [
      {
        id: 'products',
        label: 'Products',
        icon: Package,
        roles: ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager', 'seller'],
        breadcrumb: ['Dashboard', 'Catalog', 'Products'],
      },
      {
        id: 'pending_products',
        label: 'Pending Product Requests',
        icon: ClipboardCheck,
        roles: ['super_admin', 'admin', 'spm', 'dpm', 'customer_support_manager'],
        breadcrumb: ['Dashboard', 'Catalog', 'Pending Product Requests'],
      },
      {
        id: 'orders',
        label: 'Orders',
        icon: ShoppingBag,
        roles: ['super_admin', 'admin', 'customer_support_manager', 'spm', 'dpm', 'franchise', 'seller'],
        breadcrumb: ['Dashboard', 'Catalog', 'Orders'],
      },
      {
        id: 'returns',
        label: 'Returns',
        icon: RotateCcw,
        roles: ['super_admin', 'admin', 'customer_support_manager', 'spm', 'dpm', 'franchise', 'seller'],
        breadcrumb: ['Dashboard', 'Catalog', 'Returns'],
      },
      {
        id: 'product_reviews',
        label: 'Comments & Reviews',
        icon: MessageSquare,
        roles: ['super_admin', 'admin', 'customer_support_manager'],
        breadcrumb: ['Dashboard', 'Catalog', 'Comments & Reviews'],
      },
      {
        id: 'units',
        label: 'Units',
        icon: Box,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Catalog', 'Units'],
      },
      {
        id: 'categories',
        label: 'Categories',
        icon: Shapes,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Catalog', 'Categories'],
      },
    ],
  },
  {
    category: 'Promotions',
    id: 'promotions',
    items: [
      {
        id: 'offers',
        label: 'Offers',
        icon: Tag,
        roles: ['super_admin', 'admin', 'spm', 'dpm', 'seller'],
        breadcrumb: ['Dashboard', 'Promotions', 'Offers'],
      },
      {
        id: 'coupons',
        label: 'Coupons',
        icon: Ticket,
        roles: ['super_admin', 'admin', 'sales_manager', 'customer_support_manager', 'seller'],
        breadcrumb: ['Dashboard', 'Promotions', 'Coupons'],
      },
    ],
  },
  {
    // Finance & Tax: platform commission + GST configuration.
    // Strictly restricted to Super Admin & Admin.
    category: 'Finance & Tax',
    id: 'finance',
    roles: ['super_admin', 'admin'],
    items: [
      {
        id: 'commissions',
        label: 'Commission Configuration',
        icon: Wallet,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Finance & Tax', 'Commission Configuration'],
      },
      {
        id: 'gst',
        label: 'GST Configuration',
        icon: Receipt,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Finance & Tax', 'GST Configuration'],
      },
      {
        id: 'payment_gateways',
        label: 'Payment Gateways',
        icon: CreditCard,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Finance & Tax', 'Payment Gateways'],
      },
      {
        id: 'order_wallet_settings',
        label: 'Wallet & Order Rules',
        icon: Wallet,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Finance & Tax', 'Wallet & Order Rules'],
      },
    ],
  },
  {
    category: 'Payments',
    id: 'payments_section',
    roles: ['super_admin', 'admin', 'customer_support_manager', 'seller', 'franchise', 'delivery_partner'],
    items: [
      {
        id: 'my_payments',
        label: 'My Payments',
        icon: Wallet,
        roles: ['seller', 'franchise', 'delivery_partner'],
        strictRoles: true,
        breadcrumb: ['Dashboard', 'Payments', 'My Payments'],
      },
      {
        id: 'payments_to_pay',
        label: 'To Pay',
        icon: ArrowUpRight,
        roles: ['super_admin', 'admin', 'customer_support_manager'],
        breadcrumb: ['Dashboard', 'Payments', 'To Pay'],
      },
      {
        id: 'payments_to_receive',
        label: 'To Receive',
        icon: ArrowDownLeft,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Payments', 'To Receive'],
      },
      {
        id: 'payment_records',
        label: 'Records',
        icon: BookOpen,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Payments', 'Records'],
      },
      {
        id: 'payout_audit',
        label: 'Audit Trail',
        icon: ShieldCheck,
        roles: ['super_admin', 'admin', 'customer_support_manager'],
        breadcrumb: ['Dashboard', 'Payments', 'Audit Trail'],
      },
    ],
  },
  {
    // Media & AI: the gallery is available to every operational (non-customer)
    // management role, but each user only sees/manages their own uploads.
    category: 'Media & AI',
    id: 'media_ai',
    roles: ['*'], // All management roles
    items: [
      {
        id: 'media_gallery',
        label: 'Media Gallery',
        icon: Images,
        roles: ['*'], // Visible to all management roles; scoped by uploader server-side
        breadcrumb: ['Dashboard', 'Media & AI', 'Media Gallery'],
      },
      {
        id: 'ai_config',
        label: 'AI Configuration',
        icon: Bot,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Media & AI', 'AI Configuration'],
      },
    ],
  },
  {
    category: 'Governance & Regional',
    id: 'governance',
    roles: ['super_admin', 'admin', 'spm', 'dpm', 'franchise'],
    items: [
      {
        id: 'hubs',
        label: 'Regional Hubs',
        icon: Building2,
        roles: ['super_admin', 'admin', 'spm', 'dpm', 'franchise'],
        breadcrumb: ['Dashboard', 'Governance & Regional', 'Regional Hubs'],
      },
    ],
  },
  {
    category: 'Support',
    id: 'support',
    roles: ['*'],
    items: [
      {
        id: 'support_faqs',
        label: 'FAQs',
        icon: HelpCircle,
        roles: ['*'],
        breadcrumb: ['Dashboard', 'Support', 'FAQs'],
      },
      {
        id: 'support_videos',
        label: 'Videos',
        icon: Video,
        roles: ['*'],
        breadcrumb: ['Dashboard', 'Support', 'Videos'],
      },
      {
        id: 'support_tickets',
        label: 'Tickets',
        icon: Ticket,
        roles: ['*'],
        breadcrumb: ['Dashboard', 'Support', 'Tickets'],
      },
      {
        id: 'manage_tickets',
        label: 'Manage Tickets',
        icon: UserCog,
        roles: ['super_admin', 'admin'],
        breadcrumb: ['Dashboard', 'Support', 'Manage Tickets'],
      },
    ],
  },
];

/**
 * Menu item lookup helper used for URL-based routing and RBAC route guards.
 * Mirrors the sidebar visibility rules: a menu is reachable only when both its
 * category and its item are authorized for the active role.
 */
function findMenuItem(menuId) {
  for (const category of MENU_SCHEMA) {
    const item = category.items.find((entry) => entry.id === menuId);
    if (item) return { category, item };
  }
  return null;
}

function canAccessMenu(menuId, role) {
  if (!menuId) return false;
  const match = findMenuItem(menuId);
  if (!match) return false;
  const allows = (roles, strictRoles = false) => {
    if (!roles || roles.includes('*')) return true;
    if (strictRoles) return roles.includes(role);
    if (role === 'super_admin') return true;
    return roles.includes(role);
  };
  return allows(match.category.roles, false) && allows(match.item.roles, Boolean(match.item.strictRoles));
}

export default function DashboardPage({
  onNavigate,
  viewingMenuId = null,
  viewingUserId = null,
  viewingHubId = null,
  viewingRoleContent = null,
  viewingShippingModeId = null,
  viewingUnitId = null,
  viewingCategoryId = null,
  viewingProductId = null,
  viewingOrderId = null,
  viewingReturnId = null,
  viewingCommissionId = null,
  viewingGstId = null,
  viewingOfferId = null,
  viewingCouponId = null,
  viewingPaymentRecordId = null,
  viewingPayoutId = null,
}) {
  const { user, activeRole, switchRole, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  // "Change Password" row action is only available to Admin / Super Admin / technical Support Manager
  const currentUserRoles = user?.roles?.length ? user.roles : activeRole ? [activeRole] : [];
  const canChangeUserPassword = Boolean(
    currentUserRoles.includes('super_admin') ||
      currentUserRoles.includes('admin') ||
      currentUserRoles.includes('customer_support_manager')
  );

  // Regional managers (SPM = state, DPM = district): the Users panel and
  // several row actions are scoped to their jurisdiction (API-enforced).
  const regionalScope = getRegionalScope(user, activeRole);
  const isRegionalManager = regionalScope.isRegionalManager;
  const regionalScopeLabel = formatRegionalScopeLabel(regionalScope);

  // Selected User ID when viewing user details within dashboard
  const [selectedUserId, setSelectedUserId] = useState(viewingUserId);
  // Selected Regional Hub ID when viewing franchise hub map & details
  const [selectedHubId, setSelectedHubId] = useState(viewingHubId);
  // Selected Role FAQs / Videos sub-page
  const [selectedRoleContent, setSelectedRoleContent] = useState(viewingRoleContent);
  // Selected Shipping Mode ID ('new' or ObjectId) when viewing/adding/editing on a separate page
  const [selectedShippingModeId, setSelectedShippingModeId] = useState(viewingShippingModeId);
  const [shippingModeInitialMode, setShippingModeInitialMode] = useState('view');
  // Selected Unit ID ('new' or ObjectId) when viewing/adding/editing on a separate page
  const [selectedUnitId, setSelectedUnitId] = useState(viewingUnitId);
  const [unitInitialMode, setUnitInitialMode] = useState('view');
  // Selected Category ID ('new' or ObjectId) when viewing/adding/editing on a separate page
  const [selectedCategoryId, setSelectedCategoryId] = useState(viewingCategoryId);
  const [categoryInitialMode, setCategoryInitialMode] = useState('view');
  // Selected Product ID ('new' or ObjectId) when viewing/adding/editing on a separate page
  const [selectedProductId, setSelectedProductId] = useState(viewingProductId);
  const [productInitialMode, setProductInitialMode] = useState('view');
  const [productReturnMenu, setProductReturnMenu] = useState('products');
  // Selected Order ID when viewing order details
  const [selectedOrderId, setSelectedOrderId] = useState(viewingOrderId);
  // Selected Return ID when viewing return details
  const [selectedReturnId, setSelectedReturnId] = useState(viewingReturnId);
  // Selected Commission ID ('new' or ObjectId) when viewing/adding/editing on a separate page
  const [selectedCommissionId, setSelectedCommissionId] = useState(viewingCommissionId);
  const [commissionInitialMode, setCommissionInitialMode] = useState('view');
  // Selected GST slab ID ('new' or ObjectId) when viewing/adding/editing on a separate page
  const [selectedGstId, setSelectedGstId] = useState(viewingGstId);
  const [gstInitialMode, setGstInitialMode] = useState('view');
  // Selected Offer ID ('new' or ObjectId) when viewing/adding/editing on a separate page
  const [selectedOfferId, setSelectedOfferId] = useState(viewingOfferId);
  const [offerInitialMode, setOfferInitialMode] = useState('view');
  // Selected Coupon ID ('new' or ObjectId) when viewing/adding/editing on a separate page
  const [selectedCouponId, setSelectedCouponId] = useState(viewingCouponId);
  const [couponInitialMode, setCouponInitialMode] = useState('view');
  // Selected Payment Record ID ('new' or ObjectId) when viewing/adding/editing the passbook
  const [selectedPaymentRecordId, setSelectedPaymentRecordId] = useState(viewingPaymentRecordId);
  const [paymentRecordInitialMode, setPaymentRecordInitialMode] = useState('view');
  // Selected partner payout ID when viewing My Payments details
  const [selectedPayoutId, setSelectedPayoutId] = useState(viewingPayoutId);

  useEffect(() => {
    setSelectedUserId(viewingUserId);
    if (viewingUserId) {
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setActiveMenuId('users');
    }
  }, [viewingUserId]);

  useEffect(() => {
    setSelectedHubId(viewingHubId);
    if (viewingHubId) {
      setSelectedUserId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setActiveMenuId('hubs');
    }
  }, [viewingHubId]);

  useEffect(() => {
    setSelectedRoleContent(viewingRoleContent);
    if (viewingRoleContent?.roleId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedShippingModeId(null);
      setActiveMenuId('roles');
    }
  }, [viewingRoleContent]);

  useEffect(() => {
    setSelectedShippingModeId(viewingShippingModeId);
    if (viewingShippingModeId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setActiveMenuId('shipping_modes');
    }
  }, [viewingShippingModeId]);

  useEffect(() => {
    setSelectedUnitId(viewingUnitId);
    if (viewingUnitId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setActiveMenuId('units');
    }
  }, [viewingUnitId]);

  useEffect(() => {
    setSelectedCategoryId(viewingCategoryId);
    if (viewingCategoryId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedProductId(null);
      setActiveMenuId('categories');
    }
  }, [viewingCategoryId]);

  useEffect(() => {
    setSelectedProductId(viewingProductId);
    if (viewingProductId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setSelectedOrderId(null);
      setActiveMenuId('products');
    }
  }, [viewingProductId]);

  useEffect(() => {
    setSelectedOrderId(viewingOrderId);
    if (viewingOrderId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setSelectedProductId(null);
      setSelectedReturnId(null);
      setActiveMenuId('orders');
    }
  }, [viewingOrderId]);

  useEffect(() => {
    setSelectedReturnId(viewingReturnId);
    if (viewingReturnId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setSelectedProductId(null);
      setSelectedOrderId(null);
      setActiveMenuId('returns');
    }
  }, [viewingReturnId]);

  useEffect(() => {
    setSelectedCommissionId(viewingCommissionId);
    if (viewingCommissionId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setSelectedGstId(null);
      setActiveMenuId('commissions');
    }
  }, [viewingCommissionId]);

  useEffect(() => {
    setSelectedGstId(viewingGstId);
    if (viewingGstId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setSelectedCommissionId(null);
      setActiveMenuId('gst');
    }
  }, [viewingGstId]);

  useEffect(() => {
    setSelectedOfferId(viewingOfferId);
    if (viewingOfferId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setActiveMenuId('offers');
    }
  }, [viewingOfferId]);

  useEffect(() => {
    setSelectedCouponId(viewingCouponId);
    if (viewingCouponId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setSelectedOfferId(null);
      setActiveMenuId('coupons');
    }
  }, [viewingCouponId]);

  useEffect(() => {
    setSelectedPaymentRecordId(viewingPaymentRecordId);
    if (viewingPaymentRecordId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setSelectedOfferId(null);
      setSelectedCouponId(null);
      setSelectedPayoutId(null);
      setActiveMenuId('payment_records');
    }
  }, [viewingPaymentRecordId]);

  useEffect(() => {
    setSelectedPayoutId(viewingPayoutId);
    if (viewingPayoutId) {
      setSelectedUserId(null);
      setSelectedHubId(null);
      setSelectedRoleContent(null);
      setSelectedShippingModeId(null);
      setSelectedUnitId(null);
      setSelectedCategoryId(null);
      setSelectedOfferId(null);
      setSelectedCouponId(null);
      setSelectedPaymentRecordId(null);
      setActiveMenuId('my_payments');
    }
  }, [viewingPayoutId]);

  // STRICT RBAC & ROUTE GUARD:
  // If user is operating under the customer role, they cannot access the operations dashboard.
  // Immediately redirect back to the retail store (/)!
  useEffect(() => {
    if (activeRole === 'customer') {
      onNavigate('home', true);
    }
  }, [activeRole, onNavigate]);

  if (activeRole === 'customer') {
    return null;
  }
  
  // Navigation & UI state
  const { dashboardTarget, clearMenuTarget } = useDashboardTarget();
  const [activeMenuId, setActiveMenuId] = useState(() => {
    if (viewingUserId) return 'users';
    if (viewingHubId) return 'hubs';
    if (viewingRoleContent) return 'roles';
    if (viewingShippingModeId) return 'shipping_modes';
    if (viewingUnitId) return 'units';
    if (viewingCategoryId) return 'categories';
    if (viewingProductId) return 'products';
    if (viewingOrderId) return 'orders';
    if (viewingReturnId) return 'returns';
    if (viewingCommissionId) return 'commissions';
    if (viewingGstId) return 'gst';
    if (viewingOfferId) return 'offers';
    if (viewingCouponId) return 'coupons';
    if (viewingPaymentRecordId) return 'payment_records';
    if (viewingPayoutId) return 'my_payments';
    if (dashboardTarget?.menuId && canAccessMenu(dashboardTarget.menuId, activeRole)) {
      return dashboardTarget.menuId;
    }
    if (viewingMenuId && canAccessMenu(viewingMenuId, activeRole)) {
      return viewingMenuId;
    }
    // Partner roles (seller / franchise / delivery partner) land on their own
    // "My Payments" panel after login.
    if (['seller', 'franchise', 'delivery_partner'].includes(activeRole) && canAccessMenu('my_payments', activeRole)) {
      return 'my_payments';
    }
    return 'overview';
  });
  const [menuFilter, setMenuFilter] = useState('');
  const { mobileSidebarOpen: mobileMenuOpen, setMobileSidebarOpen: setMobileMenuOpen } = useMobileSidebar();

  useEffect(() => {
    if (!dashboardTarget?.menuId || !dashboardTarget?.nonce) return;
    setSelectedUserId(null);
    setSelectedHubId(null);
    setSelectedRoleContent(null);
    setSelectedShippingModeId(null);
    const canManageTickets = activeRole === 'super_admin' || activeRole === 'admin';
    if (dashboardTarget.menuId === 'manage_tickets' && !canManageTickets) {
      setActiveMenuId('support_tickets');
    } else {
      setActiveMenuId(dashboardTarget.menuId);
    }
    clearMenuTarget();
  }, [dashboardTarget?.nonce, dashboardTarget?.menuId, activeRole, clearMenuTarget]);

  // URL-DRIVEN ROUTING: each dashboard page owns a bookmarkable hash link
  // (e.g. #dashboard/media_gallery). The URL is the source of truth for
  // which menu page is displayed, which also enables back/forward navigation.
  useEffect(() => {
    if (!viewingMenuId) return;
    if (!canAccessMenu(viewingMenuId, activeRole)) {
      toast.warning('Access restricted: your role cannot open that dashboard page.');
      onNavigate?.('dashboard/overview', true);
      setActiveMenuId('overview');
      return;
    }
    setActiveMenuId(viewingMenuId);
  }, [viewingMenuId, activeRole, onNavigate]);

  // Keep the hash in sync with the active menu so the address bar always shows
  // a shareable link for the current page (normalizes legacy "#dashboard").
  useEffect(() => {
    if (selectedUserId || selectedHubId || selectedRoleContent || selectedShippingModeId || selectedUnitId || selectedCategoryId || selectedProductId || selectedOrderId || selectedReturnId || selectedCommissionId || selectedGstId || selectedOfferId || selectedCouponId || selectedPaymentRecordId || selectedPayoutId) return;
    if (!activeMenuId) return;
    if (viewingMenuId && viewingMenuId !== activeMenuId && canAccessMenu(viewingMenuId, activeRole)) {
      return;
    }
    const menuHash = `#dashboard/${activeMenuId}`;
    if (window.location.hash === menuHash) return;
    onNavigate?.(`dashboard/${activeMenuId}`, true);
  }, [
    activeMenuId,
    viewingMenuId,
    activeRole,
    selectedUserId,
    selectedHubId,
    selectedRoleContent,
    selectedShippingModeId,
    selectedUnitId,
    selectedCategoryId,
    selectedProductId,
    selectedOrderId,
    selectedReturnId,
    selectedCommissionId,
    selectedGstId,
    selectedOfferId,
    selectedCouponId,
    selectedPaymentRecordId,
    selectedPayoutId,
    onNavigate,
  ]);

  // Common pagination constant (15 items per page)
  const ITEMS_PER_PAGE = 15;

  // Active role config
  const currentRoleConfig = ROLE_CONFIG[activeRole] || {
    label: activeRole?.replace('_', ' ').toUpperCase() || 'USER',
    icon: ShieldCheck,
    color: 'from-sky-600 to-indigo-600',
    badge: 'Portal',
  };
  const RoleIcon = currentRoleConfig.icon;

  // RBAC Menu Filtering:
  // Strict Zero-Trust UI: Evaluates which menu items are authorized for the activeRole.
  // If an entire category has 0 accessible items, that category is completely hidden!
  const hasRolePermission = useCallback(
    (allowedRoles, options = {}) => {
      if (!allowedRoles || allowedRoles.includes('*')) return true;
      // Some items (e.g. "My Payments") are intentionally restricted to
      // specific operational roles and must not be surfaced to super_admin.
      if (options.strictRoles) return allowedRoles.includes(activeRole);
      if (activeRole === 'super_admin') return true;
      return allowedRoles.includes(activeRole);
    },
    [activeRole]
  );

  const visibleMenuSchema = useMemo(() => {
    return MENU_SCHEMA.map((cat) => {
      // Check category-level RBAC if defined
      if (cat.roles && !hasRolePermission(cat.roles)) {
        return null;
      }

      // Filter category items by RBAC and text search
      const authorizedItems = cat.items.filter((item) =>
        hasRolePermission(item.roles, { strictRoles: Boolean(item.strictRoles) })
      );
      const searchedItems = authorizedItems.filter((item) =>
        item.label.toLowerCase().includes(menuFilter.toLowerCase())
      );

      // If no items remain visible in this category, hide the whole category!
      if (searchedItems.length === 0) return null;

      return {
        ...cat,
        items: searchedItems,
      };
    }).filter(Boolean);
  }, [hasRolePermission, menuFilter]);

  // Current active item metadata
  const currentMenuItem = useMemo(() => {
    if (selectedUserId) {
      return {
        id: 'users',
        label: 'User Profile & Governance',
        breadcrumb: ['Dashboard', 'User Management', 'Users', 'User Details'],
      };
    }
    if (selectedHubId) {
      return {
        id: 'hubs',
        label: 'Regional Hub & Service Area',
        breadcrumb: ['Dashboard', 'Governance & Regional', 'Regional Hubs', 'Hub Details'],
      };
    }
    if (selectedRoleContent?.roleId) {
      const isFaqs = selectedRoleContent.mode === 'faqs';
      const roleSuffix = selectedRoleContent.roleLabel ? `for ${selectedRoleContent.roleLabel}` : 'for User Role';
      return {
        id: 'roles',
        label: isFaqs ? `Manage FAQs ${roleSuffix}` : `Manage Videos ${roleSuffix}`,
        breadcrumb: ['Dashboard', 'User Management', 'User Roles', isFaqs ? 'FAQs' : 'Videos'],
      };
    }
    for (const cat of MENU_SCHEMA) {
      const match = cat.items.find((i) => i.id === activeMenuId);
      if (match) return match;
    }
    return MENU_SCHEMA[0].items[0];
  }, [selectedUserId, selectedRoleContent, activeMenuId]);

  // -------------------------------------------------------------
  // USERS SUB-VIEW STATE & ACTIONS
  // -------------------------------------------------------------
  const [usersList, setUsersList] = useState([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [usersSearch, setUsersSearch] = useState('');
  const [usersRoleFilter, setUsersRoleFilter] = useState('all');
  const [usersStatusFilter, setUsersStatusFilter] = useState('all');
  const [usersLoading, setUsersLoading] = useState(false);

  // User Modals
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState(null);
  const [manageRolesModalOpen, setManageRolesModalOpen] = useState(false);
  const [userForRoles, setUserForRoles] = useState(null);
  const [manageStatesModalOpen, setManageStatesModalOpen] = useState(false);
  const [userForStates, setUserForStates] = useState(null);
  const [manageDistrictsModalOpen, setManageDistrictsModalOpen] = useState(false);
  const [userForDistricts, setUserForDistricts] = useState(null);
  const [manageSellerAreasModalOpen, setManageSellerAreasModalOpen] = useState(false);
  const [userForSellerAreas, setUserForSellerAreas] = useState(null);
  const [manageFranchiseAreaModalOpen, setManageFranchiseAreaModalOpen] = useState(false);
  const [userForFranchiseArea, setUserForFranchiseArea] = useState(null);
  const [userDeleteModalOpen, setUserDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [userBanModalOpen, setUserBanModalOpen] = useState(false);
  const [userToBan, setUserToBan] = useState(null);
  const [userToChangePassword, setUserToChangePassword] = useState(null);
  const [userChangePasswordModalOpen, setUserChangePasswordModalOpen] = useState(false);
  const [userBanLoading, setUserBanLoading] = useState(false);
  const [userActionMenuId, setUserActionMenuId] = useState(null);
  const [incompletePopoverId, setIncompletePopoverId] = useState(null);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await apiClient.get('/api/users', {
        params: {
          page: usersPage,
          limit: ITEMS_PER_PAGE,
          search: usersSearch,
          role: usersRoleFilter,
          status: usersStatusFilter,
        },
      });
      const data = res.data?.data;
      setUsersList(data?.users || []);
      setUsersTotal(data?.total || 0);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch users');
    } finally {
      setUsersLoading(false);
    }
  }, [usersPage, usersSearch, usersRoleFilter, usersStatusFilter]);

  useEffect(() => {
    if (activeMenuId === 'users') {
      fetchUsers();
    }
  }, [activeMenuId, fetchUsers]);

  // Ban / Unban User Confirmation
  const handleConfirmToggleBan = async () => {
    if (!userToBan) return;
    setUserBanLoading(true);
    try {
      const newStatus = !userToBan.isActive;
      await apiClient.patch(`/api/users/${userToBan._id}/ban`, { isActive: newStatus });
      toast.success(newStatus ? `Unbanned ${userToBan.name}` : `Banned ${userToBan.name}`);
      setUserBanModalOpen(false);
      setUserToBan(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user status');
    } finally {
      setUserBanLoading(false);
    }
  };

  // View User in a new tab showing all details
  const handleViewUser = (u) => {
    if (!u?._id) return;
    window.open(`#user-details/${u._id}`, '_blank');
  };

  // Delete User Confirmation
  const handleDeleteUserConfirm = async () => {
    if (!userToDelete) return;
    try {
      await apiClient.delete(`/api/users/${userToDelete._id}`);
      toast.success(`Deleted user ${userToDelete.name}`);
      setUserDeleteModalOpen(false);
      setUserToDelete(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete user');
    }
  };

  // -------------------------------------------------------------
  // ROLES SUB-VIEW STATE & ACTIONS (Full Server-Side Search Callback)
  // -------------------------------------------------------------
  const [rolesList, setRolesList] = useState([]);
  const [rolesTotal, setRolesTotal] = useState(0);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesSearch, setRolesSearch] = useState('');
  const [rolesPage, setRolesPage] = useState(1);

  // Role Modals
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleToEdit, setRoleToEdit] = useState(null);
  const [roleDeleteModalOpen, setRoleDeleteModalOpen] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState(null);
  const [roleActionMenuId, setRoleActionMenuId] = useState(null);
  const [roleDocSettingsModalOpen, setRoleDocSettingsModalOpen] = useState(false);
  const [roleForDocSettings, setRoleForDocSettings] = useState(null);

  const fetchRoles = useCallback(async () => {
    setRolesLoading(true);
    try {
      const res = await apiClient.get('/api/roles', {
        params: {
          search: rolesSearch,
          page: rolesPage,
          limit: ITEMS_PER_PAGE,
        },
      });
      const data = res.data?.data;
      setRolesList(data?.roles || []);
      setRolesTotal(data?.total || 0);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch roles');
    } finally {
      setRolesLoading(false);
    }
  }, [rolesSearch, rolesPage]);

  useEffect(() => {
    if (activeMenuId === 'roles') {
      fetchRoles();
    }
  }, [activeMenuId, fetchRoles]);

  // Delete Role Confirmation
  const handleDeleteRoleConfirm = async () => {
    if (!roleToDelete) return;
    try {
      await apiClient.delete(`/api/roles/${roleToDelete._id}`);
      toast.success(`Deleted role ${roleToDelete.displayName}`);
      setRoleDeleteModalOpen(false);
      setRoleToDelete(null);
      fetchRoles();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete role');
    }
  };

  // -------------------------------------------------------------
  // DOCUMENT TYPES SUB-VIEW STATE & ACTIONS (Full Server-Side Search Callback)
  // -------------------------------------------------------------
  const [docTypesList, setDocTypesList] = useState([]);
  const [docTypesTotal, setDocTypesTotal] = useState(0);
  const [docTypesPage, setDocTypesPage] = useState(1);
  const [docTypesSearch, setDocTypesSearch] = useState('');
  const [docTypesLoading, setDocTypesLoading] = useState(false);

  // Document Type Modals
  const [docTypeModalOpen, setDocTypeModalOpen] = useState(false);
  const [docTypeToEdit, setDocTypeToEdit] = useState(null);
  const [docTypeDeleteModalOpen, setDocTypeDeleteModalOpen] = useState(false);
  const [docTypeToDelete, setDocTypeToDelete] = useState(null);
  const [docTypeActionMenuId, setDocTypeActionMenuId] = useState(null);

  const fetchDocTypes = useCallback(async () => {
    setDocTypesLoading(true);
    try {
      const res = await apiClient.get('/api/document-types', {
        params: {
          search: docTypesSearch,
          page: docTypesPage,
          limit: ITEMS_PER_PAGE,
        },
      });
      const data = res.data?.data;
      setDocTypesList(data?.documentTypes || []);
      setDocTypesTotal(data?.total || 0);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch document types');
    } finally {
      setDocTypesLoading(false);
    }
  }, [docTypesSearch, docTypesPage]);

  useEffect(() => {
    if (activeMenuId === 'document_types') {
      fetchDocTypes();
    }
  }, [activeMenuId, fetchDocTypes]);

  // Delete Document Type Confirmation
  const handleDeleteDocTypeConfirm = async () => {
    if (!docTypeToDelete) return;
    try {
      await apiClient.delete(`/api/document-types/${docTypeToDelete._id}`);
      toast.success(`Deleted document type '${docTypeToDelete.name}'`);
      setDocTypeDeleteModalOpen(false);
      setDocTypeToDelete(null);
      fetchDocTypes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete document type');
    }
  };

  // -------------------------------------------------------------
  // REGIONAL HUBS SUB-VIEW STATE & ACTIONS (Franchise Geofences)
  // -------------------------------------------------------------
  const [hubsList, setHubsList] = useState([]);
  const [hubsTotal, setHubsTotal] = useState(0);
  const [hubsPage, setHubsPage] = useState(1);
  const [hubsSearch, setHubsSearch] = useState('');
  const [hubsStatusFilter, setHubsStatusFilter] = useState('all');
  const [hubsLoading, setHubsLoading] = useState(false);
  const [hubActionMenuId, setHubActionMenuId] = useState(null);

  const fetchHubs = useCallback(async () => {
    setHubsLoading(true);
    try {
      const res = await apiClient.get('/api/hubs', {
        params: {
          page: hubsPage,
          limit: ITEMS_PER_PAGE,
          search: hubsSearch,
          status: hubsStatusFilter,
        },
      });
      const data = res.data?.data;
      setHubsList(data?.hubs || []);
      setHubsTotal(data?.total || 0);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch regional hubs');
    } finally {
      setHubsLoading(false);
    }
  }, [hubsPage, hubsSearch, hubsStatusFilter]);

  useEffect(() => {
    if (activeMenuId === 'hubs' && !selectedHubId) {
      fetchHubs();
    }
  }, [activeMenuId, selectedHubId, fetchHubs]);

  const handleViewHub = (hub) => {
    setSelectedUserId(null);
    setSelectedRoleContent(null);
    setSelectedHubId(hub._id);
    onNavigate?.(`regional-hub/${hub._id}`);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-3xl shadow-xl overflow-hidden transition-colors flex flex-col md:flex-row min-h-0 md:min-h-[750px]">
      
      {/* Mobile Slide-Over Hamburger Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm md:hidden animate-in fade-in duration-150"
          aria-hidden="true"
        />
      )}

      {/* ======================================================== */}
      {/* LEFT PANE: RBAC MENU (Slide-over Drawer on Mobile, Docked on Desktop) */}
      {/* ======================================================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-white dark:bg-slate-950 md:bg-slate-50/70 md:dark:bg-slate-950/60 border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col shrink-0 shadow-2xl md:shadow-none transform transition-transform duration-200 ease-out md:static md:translate-x-0 md:z-auto md:w-64 lg:w-72 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Mobile Drawer Header */}
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800 md:hidden">
          <div className="flex items-center space-x-2">
            <img src="/bazardootlogo.svg" alt="Bazardoot" className="h-6 w-auto object-contain" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Menu
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close Menu"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Top: Menu Item Filter Input */}
        <div className="pb-3 border-b border-slate-200 dark:border-slate-800/80 mb-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={menuFilter}
              onChange={(e) => setMenuFilter(e.target.value)}
              placeholder="Filter menu items..."
              className="w-full bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 focus:outline-none focus:border-sky-500 shadow-sm"
            />
            {menuFilter && (
              <button
                onClick={() => setMenuFilter('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Menu Categories & Items List */}
        <nav className="flex-1 space-y-4 overflow-y-auto pr-1">
          {visibleMenuSchema.length > 0 ? (
            visibleMenuSchema.map((cat) => (
              <div key={cat.id} className="space-y-1">
                {/* Category Header */}
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-3 py-1">
                  {cat.category}
                </h4>

                {/* Items in Category */}
                <div className="space-y-0.5">
                  {cat.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeMenuId === item.id;

                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setSelectedUserId(null);
                          setSelectedHubId(null);
                          setSelectedRoleContent(null);
                          setSelectedShippingModeId(null);
                          setSelectedUnitId(null);
                          setSelectedCategoryId(null);
                          setSelectedProductId(null);
                          setSelectedOrderId(null);
                          setSelectedReturnId(null);
                          setSelectedCommissionId(null);
                          setSelectedGstId(null);
                          setSelectedOfferId(null);
                          setSelectedCouponId(null);
                          setActiveMenuId(item.id);
                          setMobileMenuOpen(false);
                          // Give every dashboard page its own shareable link.
                          onNavigate?.(`dashboard/${item.id}`);
                        }}
                        type="button"
                        className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                          isActive
                            ? 'bg-sky-600 text-white shadow-md shadow-sky-600/20 font-bold'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400 dark:text-slate-500'}`} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-6 text-xs text-slate-400">
              No menu items match &quot;{menuFilter}&quot;
            </div>
          )}
        </nav>

        {/* Sidebar Theme Switcher */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 mt-auto space-y-3">
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80"
            role="group"
            aria-label="Theme mode"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center space-x-1.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                theme === 'light'
                  ? 'bg-white text-amber-600 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center space-x-1.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                theme === 'dark'
                  ? 'bg-slate-900 text-sky-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
          </div>

          {/* User quick status footer */}
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center space-x-2 truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate font-medium">{user?.name}</span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {activeRole}
          </span>
          </div>
        </div>
      </aside>

      {/* ======================================================== */}
      {/* RIGHT PANE: CONTENT AREA                                 */}
      {/* Top: H1 Page Name, Breadcrumb, and Portal Switcher       */}
      {/* ======================================================== */}
      <main className="flex-1 flex flex-col p-4 sm:p-6 lg:p-8 overflow-x-hidden space-y-5 min-w-0">
        
        {/* Top Header Bar: Page Name, Breadcrumb, and Storefront Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="min-w-0">
            {/* H1 Page Name */}
            <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
              {currentMenuItem?.label || 'Dashboard'}
            </h1>

            {/* Breadcrumb */}
            <nav className="flex flex-wrap items-center gap-1 text-xs text-slate-400 dark:text-slate-500 mt-1" aria-label="Breadcrumb">
              {(currentMenuItem?.breadcrumb || ['Dashboard', 'Overview']).map((crumb, idx, arr) => (
                <div key={idx} className="flex items-center space-x-1">
                  <span className={idx === arr.length - 1 ? 'font-semibold text-sky-600 dark:text-sky-400' : ''}>
                    {crumb}
                  </span>
                  {idx < arr.length - 1 && <BreadcrumbArrow className="w-3 h-3 text-slate-300 dark:text-slate-600" />}
                </div>
              ))}
            </nav>
          </div>

          {/* Right Header Controls: Quick Return to Retail Storefront */}
          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={() => onNavigate('home')}
              type="button"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200/80 dark:border-slate-700 transition-colors shadow-sm"
              title="Return to Retail Storefront"
            >
              <Store className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Storefront</span>
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* CONTENT VIEW 1: USERS MANAGEMENT (OR USER DETAILS)       */}
        {/* Lists all users with Edit, Delete (Modal), Ban, Roles    */}
        {/* Top button: Add User                                     */}
        {/* ======================================================== */}
        {selectedUserId && (
          <UserDetailsPage
            userId={selectedUserId}
            onBackToDashboard={() => {
              setSelectedUserId(null);
              onNavigate?.('dashboard/users', true);
            }}
          />
        )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: REGIONAL HUB DETAILS (MAP + FRANCHISE)     */}
        {/* ======================================================== */}
        {!selectedUserId && !selectedRoleContent && selectedHubId && (
          <RegionalHubDetailsPage
            hubId={selectedHubId}
            onBackToHubs={() => {
              setSelectedHubId(null);
              onNavigate?.('dashboard/hubs', true);
            }}
            onViewUserProfile={(uId) => {
              setSelectedHubId(null);
              setSelectedUserId(uId);
              setActiveMenuId('users');
              onNavigate?.(`user-details/${uId}`);
            }}
          />
        )}

        {/* ======================================================== */}
        {/* CONTENT VIEW 1: USERS MANAGEMENT                         */}
        {/* Lists all users with Edit, Delete (Modal), Ban, Roles    */}
        {/* Top button: Add User                                     */}
        {/* ======================================================== */}
        {!selectedUserId && !selectedHubId && activeMenuId === 'users' && (
          <div className="space-y-4 flex-1 flex flex-col">

            {/* Regional jurisdiction banner (SPM / DPM only) */}
            {isRegionalManager && (
              <div className={`flex flex-wrap items-center gap-2 px-4 py-3 rounded-2xl border text-xs font-semibold ${
                regionalScope.hasJurisdiction
                  ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
              }`}>
                <MapPin className="w-4 h-4 shrink-0" />
                {regionalScope.hasJurisdiction ? (
                  <span>
                    {activeRole === 'spm'
                      ? <>You are viewing sellers, franchises &amp; DPMs in your assigned state(s): <strong>{regionalScopeLabel}</strong>.</>
                      : <>You are viewing sellers &amp; franchises in your assigned district(s): <strong>{regionalScopeLabel}</strong>.</>}
                  </span>
                ) : (
                  <span>
                    No {activeRole === 'spm' ? 'states' : 'districts'} are assigned to your account yet, so no regional users are shown. Please contact an Admin to assign your jurisdiction.
                  </span>
                )}
              </div>
            )}

            {/* Top Toolbar: Add User Button & Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                {(!isRegionalManager || regionalScope.hasJurisdiction) && (
                  <button
                    onClick={() => {
                      setUserToEdit(null);
                      setUserModalOpen(true);
                    }}
                    type="button"
                    className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 active:scale-[0.98]"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{isRegionalManager ? 'Add Regional User' : 'Add User'}</span>
                  </button>
                )}

                <button
                  onClick={fetchUsers}
                  disabled={usersLoading}
                  type="button"
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Refresh User List"
                >
                  <RefreshCw className={`w-4 h-4 ${usersLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {/* Search & Filters */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-initial">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={usersSearch}
                    onChange={(e) => {
                      setUsersSearch(e.target.value);
                      setUsersPage(1);
                    }}
                    placeholder="Search name, email, mobile..."
                    className="w-full sm:w-60 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <select
                  value={usersRoleFilter}
                  onChange={(e) => {
                    setUsersRoleFilter(e.target.value);
                    setUsersPage(1);
                  }}
                  className="w-full sm:w-auto bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
                >
                  {isRegionalManager ? (
                    <>
                      <option value="all">All Regional Roles</option>
                      <option value="seller">Seller</option>
                      <option value="franchise">Franchise</option>
                      {activeRole === 'spm' && <option value="dpm">DPM</option>}
                    </>
                  ) : (
                    <>
                      <option value="all">All Roles</option>
                      <option value="super_admin">Super Admin</option>
                      <option value="admin">Admin</option>
                      <option value="spm">SPM</option>
                      <option value="dpm">DPM</option>
                      <option value="franchise">Franchise</option>
                      <option value="seller">Seller</option>
                      <option value="sales_manager">Sales Manager</option>
                      <option value="sales_executive">Sales Executive</option>
                      <option value="billing_manager">Billing Manager</option>
                      <option value="billing_executive">Billing Executive</option>
                      <option value="customer_support_manager">Customer Support Manager</option>
                      <option value="customer_support_agent">Customer Support Agent</option>
                      <option value="warehouse_manager">Warehouse Manager</option>
                      <option value="delivery_partner">Delivery Partner</option>
                      <option value="customer">Customer</option>
                    </>
                  )}
                </select>

                <select
                  value={usersStatusFilter}
                  onChange={(e) => {
                    setUsersStatusFilter(e.target.value);
                    setUsersPage(1);
                  }}
                  className="w-full sm:w-auto bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Banned</option>
                </select>
              </div>
            </div>

            {/* Users Data Table with Even/Odd Striping & 15 Items/Page */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex-1 flex flex-col bg-white dark:bg-slate-900">
              {/* Mobile Card List (< md) */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/60 flex-1">
                {usersList.length > 0 ? (
                  usersList.map((u, idx) => {
                    const isNearBottom = usersList.length > 3
                      ? idx >= usersList.length - 2
                      : idx === usersList.length - 1 && usersList.length > 1;

                    return (
                      <div
                        key={u._id}
                        onClick={() => handleViewUser(u)}
                        className="p-3.5 space-y-2.5 cursor-pointer hover:bg-sky-50/50 dark:hover:bg-slate-800/60 even:bg-slate-50/50 dark:even:bg-slate-800/20"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start space-x-2.5 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                              {u.name?.charAt(0).toUpperCase() || 'U'}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <p className="font-bold text-xs text-slate-900 dark:text-white truncate">{u.name}</p>
                                {u.isIncomplete && (
                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 fill-amber-500/15 shrink-0" />
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{u.email}</p>
                              <p className="text-[11px] text-slate-400 truncate">{u.mobile}</p>
                            </div>
                          </div>

                          <div onClick={(e) => e.stopPropagation()} className="relative shrink-0">
                            <button
                              onClick={() => setUserActionMenuId(userActionMenuId === u._id ? null : u._id)}
                              type="button"
                              aria-label="Row Actions"
                              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {userActionMenuId === u._id && (
                              <>
                                <div className="fixed inset-0 z-40" onClick={() => setUserActionMenuId(null)} />
                                <div
                                  className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left ${
                                    isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                  }`}
                                >
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setUserActionMenuId(null);
                                      handleViewUser(u);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-sky-500" />
                                    <span>View Details</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setUserToEdit(u);
                                      setUserModalOpen(true);
                                      setUserActionMenuId(null);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <Edit className="w-3.5 h-3.5 text-slate-500" />
                                    <span>Edit User</span>
                                  </button>
                                  {!isRegionalManager && (
                                    <button
                                    onClick={() => {
                                      setUserForRoles(u);
                                      setManageRolesModalOpen(true);
                                      setUserActionMenuId(null);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                                    <span>Manage Roles</span>
                                  </button>
                                  )}
                                  {canChangeUserPassword && (
                                    <button
                                      onClick={() => {
                                        setUserToChangePassword(u);
                                        setUserChangePasswordModalOpen(true);
                                        setUserActionMenuId(null);
                                      }}
                                      className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                    >
                                      <KeyRound className="w-3.5 h-3.5 text-sky-500" />
                                      <span>Change Password</span>
                                    </button>
                                  )}
                                  {!isRegionalManager && u.roles?.includes('spm') && (
                                    <button
                                      onClick={() => {
                                        setUserForStates(u);
                                        setManageStatesModalOpen(true);
                                        setUserActionMenuId(null);
                                      }}
                                      className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                    >
                                      <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                                      <span>Manage States</span>
                                    </button>
                                  )}
                                  {(!isRegionalManager || activeRole === 'spm') && u.roles?.includes('dpm') && (
                                    <button
                                      onClick={() => {
                                        setUserForDistricts(u);
                                        setManageDistrictsModalOpen(true);
                                        setUserActionMenuId(null);
                                      }}
                                      className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                    >
                                      <Compass className="w-3.5 h-3.5 text-amber-500" />
                                      <span>Manage Districts</span>
                                    </button>
                                  )}
                                  {u.roles?.includes('seller') && (
                                    <button
                                      onClick={() => {
                                        setUserForSellerAreas(u);
                                        setManageSellerAreasModalOpen(true);
                                        setUserActionMenuId(null);
                                      }}
                                      className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                    >
                                      <Store className="w-3.5 h-3.5 text-sky-500" />
                                      <span>Manage Service Areas</span>
                                    </button>
                                  )}
                                  {u.roles?.includes('franchise') && (
                                    <button
                                      onClick={() => {
                                        setUserForFranchiseArea(u);
                                        setManageFranchiseAreaModalOpen(true);
                                        setUserActionMenuId(null);
                                      }}
                                      className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                    >
                                      <PenTool className="w-3.5 h-3.5 text-teal-500" />
                                      <span>Manage Geofence</span>
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      setUserToBan(u);
                                      setUserBanModalOpen(true);
                                      setUserActionMenuId(null);
                                    }}
                                    className={`w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                                      u.isActive
                                        ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                        : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                    }`}
                                  >
                                    {u.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                                    <span>{u.isActive ? 'Ban Account' : 'Unban Account'}</span>
                                  </button>
                                  <div className="border-t border-slate-100 dark:border-slate-800 my-1" />
                                  <button
                                    onClick={() => {
                                      setUserToDelete(u);
                                      setUserDeleteModalOpen(true);
                                      setUserActionMenuId(null);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete User</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              u.isActive
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {u.isActive ? 'Active' : 'Banned'}
                          </span>
                          {u.isIncomplete && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                              <AlertTriangle className="w-3 h-3 text-amber-500" />
                              <span>Incomplete</span>
                            </span>
                          )}
                          {(u.roles || ['customer']).map((role) => (
                            <span
                              key={role}
                              className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            >
                              {role.replace('_', ' ')}
                            </span>
                          ))}
                        </div>

                        {u.isIncomplete && u.incompleteReasons?.length > 0 && (
                          <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            {u.incompleteReasons.join(' • ')}
                          </p>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="py-10 text-center text-xs text-slate-400">
                    {usersLoading ? 'Loading users...' : 'No users found matching query.'}
                  </div>
                )}
              </div>

              {/* Desktop / Tablet Table (>= md) */}
              <div className="hidden md:block w-full flex-1">
                <table className="w-full table-fixed text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 uppercase tracking-wider font-bold text-[11px] border-b border-slate-200 dark:border-slate-800">
                      <th className="py-3 px-3.5 w-[26%]">User</th>
                      <th className="py-3 px-3 w-[20%]">Contact</th>
                      <th className="py-3 px-3 w-[21%]">Assigned Roles</th>
                      <th className="py-3 px-2 w-[13%] text-center">Status</th>
                      <th className="py-3 px-2 w-[10%] text-center">Registered</th>
                      <th className="py-3 px-4 w-[10%] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                    {usersList.length > 0 ? (
                      usersList.map((u, idx) => {
                        const isNearBottom = usersList.length > 3
                          ? idx >= usersList.length - 2
                          : idx === usersList.length - 1 && usersList.length > 1;

                        return (
                          <tr
                            key={u._id}
                            onClick={() => handleViewUser(u)}
                            title="Click to view full user profile in a new tab"
                            className="transition-colors cursor-pointer hover:bg-sky-50/70 dark:hover:bg-slate-800/80 even:bg-slate-50/60 dark:even:bg-slate-800/30"
                          >
                            <td className="py-3.5 px-3.5">
                              <div className="flex items-start space-x-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                                  {u.name?.charAt(0).toUpperCase() || 'U'}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <p className="font-bold text-slate-900 dark:text-white truncate" title={u.name}>{u.name}</p>
                                    {u.isIncomplete && (
                                      <AlertTriangle
                                        className="w-3.5 h-3.5 text-amber-500 fill-amber-500/15 shrink-0"
                                        title={(u.incompleteReasons || []).join(' • ')}
                                      />
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-400 font-mono truncate" title={u._id}>{u._id}</p>

                                  {u.isIncomplete && u.incompleteReasons?.length > 0 && (
                                    <div className="relative mt-1" onClick={(e) => e.stopPropagation()}>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setIncompletePopoverId(incompletePopoverId === u._id ? null : u._id)
                                        }
                                        title={u.incompleteReasons.join(' • ')}
                                        className="max-w-full inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:underline text-left"
                                      >
                                        <span className="truncate">
                                          {u.incompleteReasons[0]}
                                          {u.incompleteReasons.length > 1
                                            ? ` (+${u.incompleteReasons.length - 1} more)`
                                            : ''}
                                        </span>
                                      </button>

                                      {incompletePopoverId === u._id && (
                                        <>
                                          <div
                                            className="fixed inset-0 z-40"
                                            onClick={() => setIncompletePopoverId(null)}
                                          />
                                          <div
                                            className={`absolute left-0 w-72 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/80 rounded-2xl shadow-2xl p-3 z-50 space-y-2 text-left animate-in fade-in zoom-in-95 duration-100 ${
                                              isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                            }`}
                                          >
                                            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                                                <span>Incomplete ({u.incompleteReasons.length})</span>
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => setIncompletePopoverId(null)}
                                                className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                            <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 list-disc pl-4">
                                              {u.incompleteReasons.map((reason, rIdx) => (
                                                <li key={rIdx}>{reason}</li>
                                              ))}
                                            </ul>
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300 min-w-0">
                              <p className="truncate" title={u.email}>{u.email}</p>
                              <p className="text-[11px] text-slate-400 truncate" title={u.mobile}>{u.mobile}</p>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="flex flex-wrap gap-1 max-h-12 overflow-hidden">
                                {(u.roles || ['customer']).map((role) => {
                                  let extraLabel = '';
                                  let tooltipTitle = role.replace('_', ' ');
                                  if (role === 'spm' && u.assignedStates?.length > 0) {
                                    extraLabel = ` (${u.assignedStates.length} State${u.assignedStates.length > 1 ? 's' : ''})`;
                                    tooltipTitle = `SPM: ${u.assignedStates.join(', ')}`;
                                  } else if (role === 'dpm' && u.assignedDistricts?.length > 0) {
                                    extraLabel = ` (${u.assignedDistricts.length} Dist${u.assignedDistricts.length > 1 ? 's' : ''})`;
                                    tooltipTitle = `DPM: ${u.assignedDistricts.map((d) => `${d.district} (${d.state})`).join(', ')}`;
                                  } else if (role === 'seller' && u.sellerServiceAreas) {
                                    const areas = u.sellerServiceAreas;
                                    if (areas.isAllIndia) {
                                      extraLabel = ' (All India)';
                                      tooltipTitle = 'Seller: All India Coverage';
                                    } else {
                                      const areaCount =
                                        (areas.states?.length || 0) +
                                        (areas.districts?.length || 0) +
                                        (areas.pincodes?.length || 0);
                                      if (areaCount > 0) {
                                        extraLabel = ` (${areaCount} Area${areaCount > 1 ? 's' : ''})`;
                                        const parts = [];
                                        if (areas.states?.length) parts.push(`${areas.states.length} State(s)`);
                                        if (areas.districts?.length) parts.push(`${areas.districts.length} Dist(s)`);
                                        if (areas.pincodes?.length) parts.push(`${areas.pincodes.length} PIN(s)`);
                                        tooltipTitle = `Seller: ${parts.join(', ')}`;
                                      }
                                    }
                                  } else if (
                                    role === 'franchise' &&
                                    u.franchiseServiceArea?.geometry?.coordinates?.[0]?.length >= 4
                                  ) {
                                    const fArea = u.franchiseServiceArea;
                                    extraLabel = fArea.areaSqKm > 0 ? ` (${fArea.areaSqKm} km²)` : ' (Geofence)';
                                    tooltipTitle = `Franchise: ${fArea.name || fArea.searchLocation || 'Custom Geofence'}`;
                                  }

                                  return (
                                    <span
                                      key={role}
                                      title={tooltipTitle}
                                      className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 truncate"
                                    >
                                      {role.replace('_', ' ')}{extraLabel}
                                    </span>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="py-3.5 px-2 text-center">
                              <div className="inline-flex flex-col items-center gap-1">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                    u.isActive
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {u.isActive ? 'Active' : 'Banned'}
                                </span>
                                {u.isIncomplete && (
                                  <span
                                    title={(u.incompleteReasons || []).join(' • ')}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70"
                                  >
                                    <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                                    <span>Incomplete</span>
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-2 text-center text-slate-500 dark:text-slate-400 text-[11px]">
                              {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                            </td>
                            
                            {/* Right Triple-Dot Dropdown Actions (Directional to prevent clipping) */}
                            <td onClick={(e) => e.stopPropagation()} className="py-3.5 px-4 text-right">
                              <div className="relative inline-block text-left">
                                <button
                                  onClick={() => setUserActionMenuId(userActionMenuId === u._id ? null : u._id)}
                                  type="button"
                                  aria-label="Row Actions"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>

                                {userActionMenuId === u._id && (
                                  <>
                                    <div className="fixed inset-0 z-40" onClick={() => setUserActionMenuId(null)} />
                                    <div
                                      className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left animate-in fade-in zoom-in-95 duration-100 ${
                                        isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                      }`}
                                    >
                                      {/* View User Details Option */}
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setUserActionMenuId(null);
                                          handleViewUser(u);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-sky-500" />
                                        <span>View Details</span>
                                      </button>

                                      <button
                                        onClick={() => {
                                          setUserToEdit(u);
                                          setUserModalOpen(true);
                                          setUserActionMenuId(null);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                      >
                                        <Edit className="w-3.5 h-3.5 text-slate-500" />
                                        <span>Edit User</span>
                                      </button>

                                      {!isRegionalManager && (
                                        <button
                                        onClick={() => {
                                          setUserForRoles(u);
                                          setManageRolesModalOpen(true);
                                          setUserActionMenuId(null);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                      >
                                        <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                                        <span>Manage Roles</span>
                                      </button>
                                      )}

                                      {canChangeUserPassword && (
                                        <button
                                          onClick={() => {
                                            setUserToChangePassword(u);
                                            setUserChangePasswordModalOpen(true);
                                            setUserActionMenuId(null);
                                          }}
                                          className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                        >
                                          <KeyRound className="w-3.5 h-3.5 text-sky-500" />
                                          <span>Change Password</span>
                                        </button>
                                      )}

                                      {/* SPM: Manage States Option */}
                                      {!isRegionalManager && u.roles?.includes('spm') && (
                                        <button
                                          onClick={() => {
                                            setUserForStates(u);
                                            setManageStatesModalOpen(true);
                                            setUserActionMenuId(null);
                                          }}
                                          className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                        >
                                          <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                                          <span>Manage States</span>
                                        </button>
                                      )}

                                      {/* DPM: Manage Districts Option */}
                                      {(!isRegionalManager || activeRole === 'spm') && u.roles?.includes('dpm') && (
                                        <button
                                          onClick={() => {
                                            setUserForDistricts(u);
                                            setManageDistrictsModalOpen(true);
                                            setUserActionMenuId(null);
                                          }}
                                          className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                        >
                                          <Compass className="w-3.5 h-3.5 text-amber-500" />
                                          <span>Manage Districts</span>
                                        </button>
                                      )}

                                      {/* Seller: Manage Serviceable Areas Option */}
                                      {u.roles?.includes('seller') && (
                                        <button
                                          onClick={() => {
                                            setUserForSellerAreas(u);
                                            setManageSellerAreasModalOpen(true);
                                            setUserActionMenuId(null);
                                          }}
                                          className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                        >
                                          <Store className="w-3.5 h-3.5 text-sky-500" />
                                          <span>Manage Service Areas</span>
                                        </button>
                                      )}

                                      {/* Franchise: Manage Geofence Area Option */}
                                      {u.roles?.includes('franchise') && (
                                        <button
                                          onClick={() => {
                                            setUserForFranchiseArea(u);
                                            setManageFranchiseAreaModalOpen(true);
                                            setUserActionMenuId(null);
                                          }}
                                          className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                        >
                                          <PenTool className="w-3.5 h-3.5 text-teal-500" />
                                          <span>Manage Geofence</span>
                                        </button>
                                      )}

                                      <button
                                        onClick={() => {
                                          setUserToBan(u);
                                          setUserBanModalOpen(true);
                                          setUserActionMenuId(null);
                                        }}
                                        className={`w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                                          u.isActive
                                            ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                            : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                        }`}
                                      >
                                        {u.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                                        <span>{u.isActive ? 'Ban Account' : 'Unban Account'}</span>
                                      </button>

                                      <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                                      <button
                                        onClick={() => {
                                          setUserToDelete(u);
                                          setUserDeleteModalOpen(true);
                                          setUserActionMenuId(null);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Delete User</span>
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          {usersLoading ? 'Loading users...' : 'No users found matching query.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination (15 items/page) */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div>
                  Showing <span className="font-bold text-slate-700 dark:text-slate-200">{usersList.length}</span> of{' '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">{usersTotal}</span> users (15 per page)
                </div>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => setUsersPage((p) => Math.max(p - 1, 1))}
                    disabled={usersPage === 1}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200">
                    Page {usersPage} of {Math.ceil(usersTotal / ITEMS_PER_PAGE) || 1}
                  </span>
                  <button
                    onClick={() => setUsersPage((p) => p + 1)}
                    disabled={usersPage >= Math.ceil(usersTotal / ITEMS_PER_PAGE)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* CONTENT VIEW 2: USER ROLES MANAGEMENT (OR ROLE FAQS/VIDS)*/}
        {/* ======================================================== */}
        {!selectedUserId && selectedRoleContent?.mode === 'faqs' && (
          <RoleFaqsPage
            roleId={selectedRoleContent.roleId}
            onBackToRoles={() => {
              setSelectedRoleContent(null);
              setActiveMenuId('roles');
              onNavigate?.('dashboard/roles', true);
            }}
          />
        )}

        {!selectedUserId && selectedRoleContent?.mode === 'videos' && (
          <RoleVideosPage
            roleId={selectedRoleContent.roleId}
            onBackToRoles={() => {
              setSelectedRoleContent(null);
              setActiveMenuId('roles');
              onNavigate?.('dashboard/roles', true);
            }}
          />
        )}

        {!selectedUserId && !selectedRoleContent && activeMenuId === 'roles' && (
          <div className="space-y-4 flex-1 flex flex-col">
            
            {/* Top Toolbar: Add Role Button & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    setRoleToEdit(null);
                    setRoleModalOpen(true);
                  }}
                  type="button"
                  className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-md shadow-purple-600/20 active:scale-[0.98]"
                >
                  <ShieldPlus className="w-4 h-4" />
                  <span>Add Role</span>
                </button>

                <button
                  onClick={fetchRoles}
                  disabled={rolesLoading}
                  type="button"
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Refresh Roles"
                >
                  <RefreshCw className={`w-4 h-4 ${rolesLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="relative w-full sm:w-auto">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={rolesSearch}
                  onChange={(e) => {
                    setRolesSearch(e.target.value);
                    setRolesPage(1);
                  }}
                  placeholder="Search roles or department..."
                  className="w-full sm:w-60 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            {/* Roles Data Table */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex-1 flex flex-col bg-white dark:bg-slate-900">
              {/* Mobile Card List (< md) */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/60 flex-1">
                {rolesList.length > 0 ? (
                  rolesList.map((r, idx) => {
                    const isCoreRole = ['super_admin', 'customer', 'admin'].includes(r.name);
                    const isNearBottom = rolesList.length > 3
                      ? idx >= rolesList.length - 2
                      : idx === rolesList.length - 1 && rolesList.length > 1;

                    return (
                      <div
                        key={r._id || r.name}
                        className="p-3.5 space-y-2 even:bg-slate-50/50 dark:even:bg-slate-800/20"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                              {r.displayName}
                            </p>
                            <span className="font-mono text-[11px] font-bold text-purple-600 dark:text-purple-400 break-all">
                              {r.name}
                            </span>
                            {r.description && (
                              <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                                {r.description}
                              </p>
                            )}
                          </div>

                          <div className="relative shrink-0">
                            <button
                              onClick={() => setRoleActionMenuId(roleActionMenuId === r._id ? null : r._id)}
                              type="button"
                              aria-label="Row Actions"
                              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {roleActionMenuId === r._id && (
                              <>
                                <div className="fixed inset-0 z-40" onClick={() => setRoleActionMenuId(null)} />
                                <div
                                  className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left ${
                                    isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                  }`}
                                >
                                  <button
                                    onClick={() => {
                                      setRoleToEdit(r);
                                      setRoleModalOpen(true);
                                      setRoleActionMenuId(null);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <Edit className="w-3.5 h-3.5 text-purple-500" />
                                    <span>Edit Role</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setRoleForDocSettings(r);
                                      setRoleDocSettingsModalOpen(true);
                                      setRoleActionMenuId(null);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <FileCheck className="w-3.5 h-3.5 text-indigo-500" />
                                    <span>Document Settings</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setRoleActionMenuId(null);
                                      setSelectedRoleContent({
                                        mode: 'faqs',
                                        roleId: r._id,
                                        roleLabel: r.displayName || r.name,
                                      });
                                      onNavigate?.(`role-faqs/${r._id}`);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
                                    <span>FAQs</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setRoleActionMenuId(null);
                                      setSelectedRoleContent({
                                        mode: 'videos',
                                        roleId: r._id,
                                        roleLabel: r.displayName || r.name,
                                      });
                                      onNavigate?.(`role-videos/${r._id}`);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <Video className="w-3.5 h-3.5 text-sky-500" />
                                    <span>Videos</span>
                                  </button>
                                  {!isCoreRole && (
                                    <button
                                      onClick={() => {
                                        setRoleToDelete(r);
                                        setRoleDeleteModalOpen(true);
                                        setRoleActionMenuId(null);
                                      }}
                                      className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete Role</span>
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="capitalize px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                            {r.department?.replace('_', ' ')}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            Lvl {r.level}
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {r.userCount || 0} user(s)
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-10 text-center text-xs text-slate-400">
                    {rolesLoading ? 'Loading roles...' : 'No roles matching query.'}
                  </div>
                )}
              </div>

              {/* Desktop / Tablet Table (>= md) */}
              <div className="hidden md:block w-full flex-1">
                <table className="w-full table-fixed text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 uppercase tracking-wider font-bold text-[11px] border-b border-slate-200 dark:border-slate-800">
                      <th className="py-3 px-3.5 w-[23%]">Role Key</th>
                      <th className="py-3 px-3 w-[25%]">Display Name & Desc</th>
                      <th className="py-3 px-3 w-[18%]">Department</th>
                      <th className="py-3 px-2 w-[8%] text-center">Level</th>
                      <th className="py-3 px-2 w-[14%] text-center">Assigned Users</th>
                      <th className="py-3 px-4 w-[12%] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                    {rolesList.length > 0 ? (
                      rolesList.map((r, idx) => {
                        const isCoreRole = ['super_admin', 'customer', 'admin'].includes(r.name);
                        const isNearBottom = rolesList.length > 3
                          ? idx >= rolesList.length - 2
                          : idx === rolesList.length - 1 && rolesList.length > 1;

                        return (
                          <tr
                            key={r._id || r.name}
                            className="transition-colors hover:bg-sky-50/50 dark:hover:bg-slate-800/80 even:bg-slate-50/60 dark:even:bg-slate-800/30"
                          >
                            <td className="py-3.5 px-3.5 min-w-0">
                              <span className="font-mono font-bold text-purple-600 dark:text-purple-400 block truncate" title={r.name}>
                                {r.name}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white truncate" title={r.displayName}>
                                {r.displayName}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate" title={r.description || ''}>
                                {r.description || 'System defined role'}
                              </p>
                            </td>
                            <td className="py-3.5 px-3 min-w-0">
                              <span className="capitalize text-slate-600 dark:text-slate-300 truncate block" title={r.department?.replace('_', ' ')}>
                                {r.department?.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-3.5 px-2 text-center">
                              <span className="inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                Lvl {r.level}
                              </span>
                            </td>
                            <td className="py-3.5 px-2 text-center font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {r.userCount || 0} user(s)
                            </td>

                            {/* Triple-Dot Actions (Directional to prevent clipping) */}
                            <td className="py-3.5 px-4 text-right">
                              <div className="relative inline-block text-left">
                                <button
                                  onClick={() => setRoleActionMenuId(roleActionMenuId === r._id ? null : r._id)}
                                  type="button"
                                  aria-label="Row Actions"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>

                                {roleActionMenuId === r._id && (
                                  <>
                                    <div className="fixed inset-0 z-40" onClick={() => setRoleActionMenuId(null)} />
                                    <div
                                      className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left animate-in fade-in zoom-in-95 duration-100 ${
                                        isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                      }`}
                                    >
                                      <button
                                        onClick={() => {
                                          setRoleToEdit(r);
                                          setRoleModalOpen(true);
                                          setRoleActionMenuId(null);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                      >
                                        <Edit className="w-3.5 h-3.5 text-purple-500" />
                                        <span>Edit Role</span>
                                      </button>

                                      <button
                                        onClick={() => {
                                          setRoleForDocSettings(r);
                                          setRoleDocSettingsModalOpen(true);
                                          setRoleActionMenuId(null);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                      >
                                        <FileCheck className="w-3.5 h-3.5 text-indigo-500" />
                                        <span>Document Settings</span>
                                      </button>

                                      <button
                                        onClick={() => {
                                          setRoleActionMenuId(null);
                                          setSelectedRoleContent({
                                            mode: 'faqs',
                                            roleId: r._id,
                                            roleLabel: r.displayName || r.name,
                                          });
                                          onNavigate?.(`role-faqs/${r._id}`);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                      >
                                        <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
                                        <span>FAQs</span>
                                      </button>

                                      <button
                                        onClick={() => {
                                          setRoleActionMenuId(null);
                                          setSelectedRoleContent({
                                            mode: 'videos',
                                            roleId: r._id,
                                            roleLabel: r.displayName || r.name,
                                          });
                                          onNavigate?.(`role-videos/${r._id}`);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                      >
                                        <Video className="w-3.5 h-3.5 text-sky-500" />
                                        <span>Videos</span>
                                      </button>

                                      {!isCoreRole && (
                                        <button
                                          onClick={() => {
                                            setRoleToDelete(r);
                                            setRoleDeleteModalOpen(true);
                                            setRoleActionMenuId(null);
                                          }}
                                          className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          <span>Delete Role</span>
                                        </button>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          {rolesLoading ? 'Loading roles...' : 'No roles matching query.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Roles Pagination (15 items/page) */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div>
                  Showing <span className="font-bold text-slate-700 dark:text-slate-200">{rolesList.length}</span> of{' '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">{rolesTotal}</span> roles (15 per page)
                </div>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => setRolesPage((p) => Math.max(p - 1, 1))}
                    disabled={rolesPage === 1}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200">
                    Page {rolesPage} of {Math.ceil(rolesTotal / ITEMS_PER_PAGE) || 1}
                  </span>
                  <button
                    onClick={() => setRolesPage((p) => p + 1)}
                    disabled={rolesPage >= Math.ceil(rolesTotal / ITEMS_PER_PAGE)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: DOCUMENT TYPES MANAGEMENT                  */}
        {/* Lists all document types with Add, Edit, Delete (Modal)   */}
        {/* Server-side search & pagination                          */}
        {/* ======================================================== */}
        {activeMenuId === 'document_types' && (
          <div className="space-y-4 flex-1 flex flex-col">
            
            {/* Top Toolbar: Add Document Type Button & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    setDocTypeToEdit(null);
                    setDocTypeModalOpen(true);
                  }}
                  type="button"
                  className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 active:scale-[0.98]"
                >
                  <FilePlus className="w-4 h-4" />
                  <span>Add Document Type</span>
                </button>

                <button
                  onClick={fetchDocTypes}
                  disabled={docTypesLoading}
                  type="button"
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Refresh Document Types"
                >
                  <RefreshCw className={`w-4 h-4 ${docTypesLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="relative w-full sm:w-auto">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={docTypesSearch}
                  onChange={(e) => {
                    setDocTypesSearch(e.target.value);
                    setDocTypesPage(1);
                  }}
                  placeholder="Search document name or code..."
                  className="w-full sm:w-60 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Document Types Data Table */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex-1 flex flex-col bg-white dark:bg-slate-900">
              {/* Mobile Card List (< md) */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/60 flex-1">
                {docTypesList.length > 0 ? (
                  docTypesList.map((d, idx) => {
                    const isNearBottom = docTypesList.length > 3
                      ? idx >= docTypesList.length - 2
                      : idx === docTypesList.length - 1 && docTypesList.length > 1;

                    return (
                      <div
                        key={d._id || d.code}
                        className="p-3.5 space-y-2 even:bg-slate-50/50 dark:even:bg-slate-800/20"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start space-x-2.5 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 border border-sky-200/50 dark:border-sky-800/50">
                              <FileCheck className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                                {d.name}
                              </p>
                              <span className="font-mono text-[11px] font-bold text-sky-600 dark:text-sky-400 break-all">
                                {d.code}
                              </span>
                            </div>
                          </div>

                          <div className="relative shrink-0">
                            <button
                              onClick={() => setDocTypeActionMenuId(docTypeActionMenuId === d._id ? null : d._id)}
                              type="button"
                              aria-label="Row Actions"
                              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {docTypeActionMenuId === d._id && (
                              <>
                                <div className="fixed inset-0 z-40" onClick={() => setDocTypeActionMenuId(null)} />
                                <div
                                  className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left ${
                                    isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                  }`}
                                >
                                  <button
                                    onClick={() => {
                                      setDocTypeToEdit(d);
                                      setDocTypeModalOpen(true);
                                      setDocTypeActionMenuId(null);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    <Edit className="w-3.5 h-3.5 text-sky-500" />
                                    <span>Edit Document Type</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setDocTypeToDelete(d);
                                      setDocTypeDeleteModalOpen(true);
                                      setDocTypeActionMenuId(null);
                                    }}
                                    className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete Document Type</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 flex-1 min-w-0">
                            {d.description || '—'}
                          </p>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                              d.isActive
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {d.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-10 text-center text-xs text-slate-400">
                    {docTypesLoading ? 'Loading document types...' : 'No document types matching query.'}
                  </div>
                )}
              </div>

              {/* Desktop / Tablet Table (>= md) */}
              <div className="hidden md:block w-full flex-1">
                <table className="w-full table-fixed text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 uppercase tracking-wider font-bold text-[11px] border-b border-slate-200 dark:border-slate-800">
                      <th className="py-3 px-3.5 w-[32%]">Document Name</th>
                      <th className="py-3 px-3 w-[22%]">Code</th>
                      <th className="py-3 px-3 w-[24%]">Description</th>
                      <th className="py-3 px-2 w-[10%] text-center">Status</th>
                      <th className="py-3 px-4 w-[12%] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                    {docTypesList.length > 0 ? (
                      docTypesList.map((d, idx) => {
                        const isNearBottom = docTypesList.length > 3
                          ? idx >= docTypesList.length - 2
                          : idx === docTypesList.length - 1 && docTypesList.length > 1;

                        return (
                          <tr
                            key={d._id || d.code}
                            className="transition-colors hover:bg-sky-50/50 dark:hover:bg-slate-800/80 even:bg-slate-50/60 dark:even:bg-slate-800/30"
                          >
                            <td className="py-3.5 px-3.5">
                              <div className="flex items-center space-x-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 border border-sky-200/50 dark:border-sky-800/50">
                                  <FileCheck className="w-4 h-4" />
                                </div>
                                <span className="font-bold text-slate-900 dark:text-white truncate block" title={d.name}>
                                  {d.name}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <span className="font-mono font-bold text-sky-600 dark:text-sky-400 truncate block" title={d.code}>
                                {d.code}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">
                              <p className="truncate" title={d.description || ''}>
                                {d.description || '—'}
                              </p>
                            </td>
                            <td className="py-3.5 px-2 text-center">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  d.isActive
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {d.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>

                            {/* Triple-Dot Actions (Directional to prevent clipping) */}
                            <td className="py-3.5 px-4 text-right">
                              <div className="relative inline-block text-left">
                                <button
                                  onClick={() => setDocTypeActionMenuId(docTypeActionMenuId === d._id ? null : d._id)}
                                  type="button"
                                  aria-label="Row Actions"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>

                                {docTypeActionMenuId === d._id && (
                                  <>
                                    <div className="fixed inset-0 z-40" onClick={() => setDocTypeActionMenuId(null)} />
                                    <div
                                      className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left animate-in fade-in zoom-in-95 duration-100 ${
                                        isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                      }`}
                                    >
                                      <button
                                        onClick={() => {
                                          setDocTypeToEdit(d);
                                          setDocTypeModalOpen(true);
                                          setDocTypeActionMenuId(null);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                      >
                                        <Edit className="w-3.5 h-3.5 text-sky-500" />
                                        <span>Edit Document Type</span>
                                      </button>

                                      <button
                                        onClick={() => {
                                          setDocTypeToDelete(d);
                                          setDocTypeDeleteModalOpen(true);
                                          setDocTypeActionMenuId(null);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Delete Document Type</span>
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          {docTypesLoading ? 'Loading document types...' : 'No document types matching query.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination (15 items/page) */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div>
                  Showing <span className="font-bold text-slate-700 dark:text-slate-200">{docTypesList.length}</span> of{' '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">{docTypesTotal}</span> document types (15 per page)
                </div>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => setDocTypesPage((p) => Math.max(p - 1, 1))}
                    disabled={docTypesPage === 1}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200">
                    Page {docTypesPage} of {Math.ceil(docTypesTotal / ITEMS_PER_PAGE) || 1}
                  </span>
                  <button
                    onClick={() => setDocTypesPage((p) => p + 1)}
                    disabled={docTypesPage >= Math.ceil(docTypesTotal / ITEMS_PER_PAGE)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* CONTENT VIEW 3: OVERVIEW / KPI SUMMARY                   */}
        {/* ======================================================== */}
        {activeMenuId === 'overview' && (
          <OperationsOverviewPage
            onNavigateToPay={() => {
              setSelectedPayoutId(null);
              setActiveMenuId('payments_to_pay');
              onNavigate?.('dashboard/payments_to_pay', true);
            }}
          />
        )}

        {/* ======================================================== */}
        {/* CONTENT VIEW 4: SITE MANAGEMENT - CONTACT DETAILS         */}
        {/* ======================================================== */}
        {activeMenuId === 'contact_details' && (
          <ContactDetailsForm />
        )}

        {/* ======================================================== */}
        {/* CONTENT VIEW 5: SITE MANAGEMENT - ABOUT US & POLICIES     */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          ['about_us', 'privacy_policy', 'return_policy', 'refund_policy'].includes(activeMenuId) && (
            <AboutUsEditor
              pageKey={
                {
                  about_us: 'aboutUs',
                  privacy_policy: 'privacyPolicy',
                  return_policy: 'returnPolicy',
                  refund_policy: 'refundPolicy',
                }[activeMenuId]
              }
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          selectedShippingModeId && (
            <ShippingModeFormPage
              modeId={selectedShippingModeId}
              initialMode={selectedShippingModeId === 'new' ? 'add' : shippingModeInitialMode}
              onBack={() => {
                setSelectedShippingModeId(null);
                onNavigate?.('dashboard/shipping_modes', true);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'footer_management' && <FooterManagementPage />}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'pages' && <PagesManagementPage />}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'homepages' && (
            <HomepagesPage
              onPreviewHomepage={(id) => {
                onNavigate?.(`home?previewHomepage=${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'homepage_requests' && (
            <HomepageRequestsPage
              onPreviewHomepage={(id) => {
                onNavigate?.(`home?previewHomepage=${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'header_menus' && (
            <HeaderMenusPage
              onPreviewHeaderMenu={(id) => {
                onNavigate?.(`home?previewHeaderMenu=${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'header_menu_requests' && (
            <HeaderMenuRequestsPage
              onPreviewHeaderMenu={(id) => {
                onNavigate?.(`home?previewHeaderMenu=${id}`);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: MEDIA & AI - GALLERY & AI CONFIGURATION     */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'media_gallery' &&
          hasRolePermission(['*']) && <MediaGalleryPage />}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'ai_config' &&
          hasRolePermission(['super_admin', 'admin']) && <AiConfigPage />}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          activeMenuId === 'shipping_modes' && (
            <ShippingModesPage
              onOpenForm={(id, mode = 'view') => {
                setShippingModeInitialMode(mode);
                setSelectedShippingModeId(id);
                onNavigate?.(`shipping-mode/${id}`);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: CATALOG - UNITS                               */}
        {/* Paginated list of catalog units with Add / Edit / Delete   */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          activeMenuId === 'units' && (
            <UnitsPage
              onOpenForm={(id, mode = 'view') => {
                setUnitInitialMode(mode);
                setSelectedUnitId(id);
                onNavigate?.(`units/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          selectedUnitId && (
            <UnitsFormPage
              unitId={selectedUnitId}
              initialUnit={selectedUnitId === 'new' ? 'add' : unitInitialMode}
              onBack={() => {
                setSelectedUnitId(null);
                onNavigate?.('dashboard/units', true);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: CATALOG - PRODUCTS                          */}
        {/* Paginated list of products with Add / Edit / Approve / Delete */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          activeMenuId === 'products' && (
            <ProductsPage
              onOpenForm={(id, mode = 'view') => {
                setProductReturnMenu('products');
                setProductInitialMode(mode);
                setSelectedProductId(id);
                onNavigate?.(`products/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          activeMenuId === 'pending_products' && (
            <ProductsPage
              pendingOnly
              onOpenForm={(id, mode = 'view') => {
                setProductReturnMenu('pending_products');
                setProductInitialMode(mode);
                setSelectedProductId(id);
                onNavigate?.(`products/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          selectedProductId && (
            <ProductFormPage
              productId={selectedProductId}
              initialMode={selectedProductId === 'new' ? 'add' : productInitialMode}
              onBack={() => {
                const returnMenu = productReturnMenu || 'products';
                setSelectedProductId(null);
                onNavigate?.(`dashboard/${returnMenu}`, true);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          activeMenuId === 'orders' && (
            <AdminOrdersPage
              onOpenOrder={(id) => {
                setSelectedOrderId(id);
                onNavigate?.(`admin-order/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          selectedOrderId && (
            <AdminOrderDetailsPage
              orderId={selectedOrderId}
              onBack={() => {
                setSelectedOrderId(null);
                onNavigate?.('dashboard/orders', true);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          !selectedReturnId &&
          activeMenuId === 'returns' && (
            <AdminReturnsPage
              onOpenReturn={(id) => {
                setSelectedReturnId(id);
                onNavigate?.(`admin-return/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          selectedReturnId && (
            <AdminReturnDetailsPage
              returnId={selectedReturnId}
              onBack={() => {
                setSelectedReturnId(null);
                onNavigate?.('dashboard/returns', true);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          !selectedReturnId &&
          activeMenuId === 'payment_gateways' && <PaymentGatewaysPage />}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          !selectedReturnId &&
          activeMenuId === 'order_wallet_settings' && <OrderWalletSettingsPage />}

        {/* ======================================================== */}
        {/* CONTENT VIEW: MY PAYMENTS (SELLER / FRANCHISE / DOOT)     */}
        {/* ======================================================== */}
        {!selectedPayoutId && activeMenuId === 'my_payments' && (
          <MyPaymentsPage
            onOpenPayout={(payoutId) => {
              setSelectedPayoutId(payoutId);
              onNavigate?.(`my-payment/${payoutId}`);
            }}
          />
        )}

        {selectedPayoutId && (
          <PayoutDetailsPage
            payoutId={selectedPayoutId}
            onBack={() => {
              setSelectedPayoutId(null);
              const backMenu = ['seller', 'franchise', 'delivery_partner'].includes(activeRole)
                ? 'dashboard/my_payments'
                : 'dashboard/payments_to_pay';
              onNavigate?.(backMenu, true);
            }}
          />
        )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          !selectedReturnId &&
          !selectedPayoutId &&
          activeMenuId === 'payout_audit' && (
            <PayoutAuditTrailPage />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          !selectedReturnId &&
          !selectedPayoutId &&
          (activeMenuId === 'payments_to_pay' || activeMenuId === 'payments_to_receive') && (
            <AdminPaymentsPage
              direction={activeMenuId === 'payments_to_receive' ? 'to_receive' : 'to_pay'}
              onOpenOrder={(oId) => {
                setSelectedOrderId(oId);
                onNavigate?.(`admin-order/${oId}`);
              }}
              onOpenPayout={(payoutId) => {
                setSelectedPayoutId(payoutId);
                onNavigate?.(`my-payment/${payoutId}`);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: PAYMENTS - RECORDS (PASSBOOK)               */}
        {/* Dr / Cr ledger of the whole system with filters & export  */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          !selectedReturnId &&
          !selectedPaymentRecordId &&
          activeMenuId === 'payment_records' && (
            <AdminPaymentRecordsPage
              onOpenRecord={(id, mode = 'view') => {
                setPaymentRecordInitialMode(mode);
                setSelectedPaymentRecordId(id);
                onNavigate?.(`payment-record/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          !selectedOrderId &&
          !selectedReturnId &&
          selectedPaymentRecordId && (
            <PaymentRecordFormPage
              recordId={selectedPaymentRecordId}
              initialMode={selectedPaymentRecordId === 'new' ? 'add' : paymentRecordInitialMode}
              onBack={() => {
                setSelectedPaymentRecordId(null);
                onNavigate?.('dashboard/payment_records', true);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedProductId &&
          activeMenuId === 'product_reviews' && <ProductReviewsPage />}

        {/* ======================================================== */}
        {/* CONTENT VIEW: CATALOG - CATEGORIES                        */}
        {/* Paginated list of catalog categories with Add / Edit / Delete */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          activeMenuId === 'categories' && (
            <CategoriesPage
              onOpenForm={(id, mode = 'view') => {
                setCategoryInitialMode(mode);
                setSelectedCategoryId(id);
                onNavigate?.(`categories/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          selectedCategoryId && (
            <CategoryFormPage
              categoryId={selectedCategoryId}
              initialCategory={selectedCategoryId === 'new' ? 'add' : categoryInitialMode}
              onBack={() => {
                setSelectedCategoryId(null);
                onNavigate?.('dashboard/categories', true);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: FINANCE & TAX - COMMISSION CONFIGURATION     */}
        {/* Platform commission for Sellers / Franchises / Doots       */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedCommissionId &&
          activeMenuId === 'commissions' &&
          hasRolePermission(['super_admin', 'admin']) && (
            <CommissionsPage
              onOpenForm={(id, mode = 'view') => {
                setCommissionInitialMode(mode);
                setSelectedCommissionId(id);
                onNavigate?.(`commission/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          selectedCommissionId &&
          hasRolePermission(['super_admin', 'admin']) && (
            <CommissionFormPage
              commissionId={selectedCommissionId}
              initialCommission={selectedCommissionId === 'new' ? 'add' : commissionInitialMode}
              onBack={() => {
                setSelectedCommissionId(null);
                onNavigate?.('dashboard/commissions', true);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: FINANCE & TAX - GST CONFIGURATION           */}
        {/* Manage all Indian GST slabs (add / edit / delete)         */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedCommissionId &&
          !selectedGstId &&
          activeMenuId === 'gst' &&
          hasRolePermission(['super_admin', 'admin']) && (
            <GstPage
              onOpenForm={(id, mode = 'view') => {
                setGstInitialMode(mode);
                setSelectedGstId(id);
                onNavigate?.(`gst/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedCommissionId &&
          selectedGstId &&
          hasRolePermission(['super_admin', 'admin']) && (
            <GstFormPage
              gstId={selectedGstId}
              initialGst={selectedGstId === 'new' ? 'add' : gstInitialMode}
              onBack={() => {
                setSelectedGstId(null);
                onNavigate?.('dashboard/gst', true);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: PROMOTIONS - OFFERS                           */}
        {/* Paginated list of offers with Add / Edit / Delete / Invalidate */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedOfferId &&
          activeMenuId === 'offers' && (
            <OffersPage
              onOpenForm={(id, mode = 'view') => {
                setOfferInitialMode(mode);
                setSelectedOfferId(id);
                onNavigate?.(`offer/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          selectedOfferId && (
            <OfferFormPage
              offerId={selectedOfferId}
              initialOffer={selectedOfferId === 'new' ? 'add' : offerInitialMode}
              onBack={() => {
                setSelectedOfferId(null);
                onNavigate?.('dashboard/offers', true);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW: PROMOTIONS - COUPONS                          */}
        {/* Paginated list of coupons with Add / Edit / Delete           */}
        {/* ======================================================== */}
        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          !selectedOfferId &&
          !selectedCouponId &&
          activeMenuId === 'coupons' && (
            <CouponsPage
              onOpenForm={(id, mode = 'view') => {
                setCouponInitialMode(mode);
                setSelectedCouponId(id);
                onNavigate?.(`coupon/${id}`);
              }}
            />
          )}

        {!selectedUserId &&
          !selectedRoleContent &&
          !selectedHubId &&
          !selectedShippingModeId &&
          !selectedUnitId &&
          !selectedCategoryId &&
          selectedCouponId && (
            <CouponFormPage
              couponId={selectedCouponId}
              initialCoupon={selectedCouponId === 'new' ? 'add' : couponInitialMode}
              onBack={() => {
                setSelectedCouponId(null);
                onNavigate?.('dashboard/coupons', true);
              }}
            />
          )}

        {/* ======================================================== */}
        {/* CONTENT VIEW 6: SUPPORT - FAQS, VIDEOS & TICKETS         */}
        {/* ======================================================== */}
        {!selectedUserId && !selectedRoleContent && activeMenuId === 'support_faqs' && (
          <SupportFaqsPage />
        )}

        {!selectedUserId && !selectedRoleContent && activeMenuId === 'support_videos' && (
          <SupportVideosPage />
        )}

        {!selectedUserId && !selectedRoleContent && activeMenuId === 'support_tickets' && (
          <SupportTicketsPage />
        )}

        {!selectedUserId &&
          !selectedRoleContent &&
          activeMenuId === 'manage_tickets' &&
          hasRolePermission(['super_admin', 'admin']) && <ManageTicketsPage />}

        {/* ======================================================== */}
        {/* CONTENT VIEW: GOVERNANCE & REGIONAL - REGIONAL HUBS      */}
        {/* Paginated list of Franchise hubs & geofence service areas*/}
        {/* Clicking a hub opens RegionalHubDetailsPage (map + info) */}
        {/* ======================================================== */}
        {!selectedUserId && !selectedRoleContent && !selectedHubId && activeMenuId === 'hubs' && (
          <div className="space-y-4 flex-1 flex flex-col">
            {/* Top Toolbar: Refresh, Search & Status Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <button
                  onClick={fetchHubs}
                  disabled={hubsLoading}
                  type="button"
                  className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${hubsLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh Hubs</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-initial">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={hubsSearch}
                    onChange={(e) => {
                      setHubsSearch(e.target.value);
                      setHubsPage(1);
                    }}
                    placeholder="Search franchise, zone, or city..."
                    className="w-full sm:w-64 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <select
                  value={hubsStatusFilter}
                  onChange={(e) => {
                    setHubsStatusFilter(e.target.value);
                    setHubsPage(1);
                  }}
                  className="w-full sm:w-auto bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
                >
                  <option value="all">All Hubs</option>
                  <option value="geofenced">Geofenced Only</option>
                  <option value="pending">Pending Geofence</option>
                  <option value="active">Active Accounts</option>
                  <option value="banned">Banned Accounts</option>
                </select>
              </div>
            </div>

            {/* Regional Hubs Data Table + Mobile Card List */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex-1 flex flex-col bg-white dark:bg-slate-900">
              {/* Mobile Card List (< md) */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/60 flex-1">
                {hubsList.length > 0 ? (
                  hubsList.map((hub) => {
                    const fArea = hub.franchiseServiceArea || {};
                    const hasGeofence = (fArea.geometry?.coordinates?.[0]?.length || 0) >= 4;

                    return (
                      <div
                        key={hub._id}
                        onClick={() => handleViewHub(hub)}
                        className="p-3.5 space-y-2.5 cursor-pointer hover:bg-sky-50/50 dark:hover:bg-slate-800/60 even:bg-slate-50/50 dark:even:bg-slate-800/20"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center space-x-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 border border-teal-200/60 dark:border-teal-800/60">
                              <Building2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                                {fArea.name || `${hub.name} Hub`}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Franchise: {hub.name}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                              hasGeofence
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {hasGeofence ? 'Geofenced' : 'Pending'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">{fArea.searchLocation || hub.email}</span>
                          <span className="font-semibold text-teal-600 dark:text-teal-400 shrink-0 ml-2">
                            {hasGeofence
                              ? fArea.areaSqKm > 0
                                ? `~${fArea.areaSqKm} km²`
                                : `${fArea.geometry.coordinates[0].length - 1} pts`
                              : 'Not drawn'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-8 px-4 text-center text-xs text-slate-400">
                    {hubsLoading ? 'Loading regional hubs...' : 'No franchise regional hubs found.'}
                  </div>
                )}
              </div>

              {/* Desktop Table (md+) */}
              <div className="hidden md:block w-full flex-1">
                <table className="w-full table-fixed text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 uppercase tracking-wider font-bold text-[11px] border-b border-slate-200 dark:border-slate-800">
                      <th className="py-3 px-3.5 w-[26%]">Service Zone & Location</th>
                      <th className="py-3 px-3 w-[25%]">Associated Franchise</th>
                      <th className="py-3 px-3 w-[19%]">Coverage Area</th>
                      <th className="py-3 px-2 w-[18%] text-center">Geofence Status</th>
                      <th className="py-3 px-4 w-[12%] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                    {hubsList.length > 0 ? (
                      hubsList.map((hub, idx) => {
                        const fArea = hub.franchiseServiceArea || {};
                        const ring = fArea.geometry?.coordinates?.[0] || [];
                        const hasGeofence = ring.length >= 4;
                        const isNearBottom = hubsList.length > 3
                          ? idx >= hubsList.length - 2
                          : idx === hubsList.length - 1 && hubsList.length > 1;
                        const canEditGeo = ['super_admin', 'admin'].includes(activeRole);
                        const canViewProfile = [
                          'super_admin',
                          'admin',
                          'customer_support_manager',
                          'customer_support_agent',
                        ].includes(activeRole);

                        return (
                          <tr
                            key={hub._id}
                            onClick={() => handleViewHub(hub)}
                            className="cursor-pointer transition-colors hover:bg-sky-50/50 dark:hover:bg-slate-800/80 even:bg-slate-50/60 dark:even:bg-slate-800/30"
                          >
                            <td className="py-3.5 px-3.5">
                              <div className="flex items-center space-x-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 border border-teal-200/50 dark:border-teal-800/50">
                                  <MapPin className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <p
                                    className="font-bold text-slate-900 dark:text-white truncate"
                                    title={fArea.name || `${hub.name} Hub`}
                                  >
                                    {fArea.name || `${hub.name} Hub`}
                                  </p>
                                  <p
                                    className="text-[11px] text-slate-400 truncate"
                                    title={fArea.searchLocation || 'No location set'}
                                  >
                                    {fArea.searchLocation || 'No location searched'}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-3 min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white truncate" title={hub.name}>
                                {hub.name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={hub.email}>
                                {hub.email} • {hub.mobile}
                              </p>
                            </td>

                            <td className="py-3.5 px-3 min-w-0">
                              {hasGeofence ? (
                                <div>
                                  <p className="font-bold text-teal-600 dark:text-teal-400 truncate">
                                    {fArea.areaSqKm > 0 ? `~${fArea.areaSqKm} km²` : 'Custom Polygon'}
                                  </p>
                                  <p className="text-[11px] text-slate-400 truncate">
                                    {ring.length - 1} boundary vertices
                                  </p>
                                </div>
                              ) : (
                                <span className="text-slate-400 text-[11px]">Not configured</span>
                              )}
                            </td>

                            <td className="py-3.5 px-2 text-center">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  hasGeofence
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {hasGeofence ? 'Geofenced' : 'Pending'}
                              </span>
                            </td>

                            {/* Triple-Dot Actions */}
                            <td onClick={(e) => e.stopPropagation()} className="py-3.5 px-4 text-right">
                              <div className="relative inline-block text-left">
                                <button
                                  onClick={() => setHubActionMenuId(hubActionMenuId === hub._id ? null : hub._id)}
                                  type="button"
                                  aria-label="Row Actions"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </button>

                                {hubActionMenuId === hub._id && (
                                  <>
                                    <div className="fixed inset-0 z-40" onClick={() => setHubActionMenuId(null)} />
                                    <div
                                      className={`absolute right-0 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-left animate-in fade-in zoom-in-95 duration-100 ${
                                        isNearBottom ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setHubActionMenuId(null);
                                          handleViewHub(hub);
                                        }}
                                        className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                                      >
                                        <MapPin className="w-3.5 h-3.5" />
                                        <span>View Map &amp; Details</span>
                                      </button>

                                      {canEditGeo && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setUserForFranchiseArea(hub);
                                            setManageFranchiseAreaModalOpen(true);
                                            setHubActionMenuId(null);
                                          }}
                                          className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                        >
                                          <PenTool className="w-3.5 h-3.5" />
                                          <span>{hasGeofence ? 'Edit Geofence' : 'Draw Geofence'}</span>
                                        </button>
                                      )}

                                      {canViewProfile && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setHubActionMenuId(null);
                                            handleViewUser(hub);
                                          }}
                                          className="w-full flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                        >
                                          <Eye className="w-3.5 h-3.5 text-slate-500" />
                                          <span>View User Profile</span>
                                        </button>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          {hubsLoading ? 'Loading regional hubs...' : 'No franchise regional hubs matching query.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination (15 items/page) */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div>
                  Showing <span className="font-bold text-slate-700 dark:text-slate-200">{hubsList.length}</span> of{' '}
                  <span className="font-bold text-slate-700 dark:text-slate-200">{hubsTotal}</span> regional hub(s) (15 per page)
                </div>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => setHubsPage((p) => Math.max(p - 1, 1))}
                    disabled={hubsPage === 1}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200">
                    Page {hubsPage} of {Math.ceil(hubsTotal / ITEMS_PER_PAGE) || 1}
                  </span>
                  <button
                    onClick={() => setHubsPage((p) => p + 1)}
                    disabled={hubsPage >= Math.ceil(hubsTotal / ITEMS_PER_PAGE)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ======================================================== */}
      {/* DIALOGS & MODAL BOXES (No JS browser alerts/confirms!)    */}
      {/* ======================================================== */}

      {/* 1. User Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={userDeleteModalOpen}
        title="Delete User Account"
        message="Are you sure you want to delete this user? Their profile, roles, and session access will be permanently removed."
        itemName={userToDelete ? `${userToDelete.name} (${userToDelete.email})` : ''}
        onConfirm={handleDeleteUserConfirm}
        onClose={() => {
          setUserDeleteModalOpen(false);
          setUserToDelete(null);
        }}
      />

      {/* 1b. User Ban / Unban Confirmation Modal */}
      <ConfirmBanModal
        isOpen={userBanModalOpen}
        user={userToBan}
        loading={userBanLoading}
        onConfirm={handleConfirmToggleBan}
        onClose={() => {
          setUserBanModalOpen(false);
          setUserToBan(null);
        }}
      />

      {/* 2. Role Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={roleDeleteModalOpen}
        title="Delete System Role"
        message="Are you sure you want to delete this role? This cannot be undone."
        itemName={roleToDelete ? `${roleToDelete.displayName} (${roleToDelete.name})` : ''}
        onConfirm={handleDeleteRoleConfirm}
        onClose={() => {
          setRoleDeleteModalOpen(false);
          setRoleToDelete(null);
        }}
      />

      {/* 3. Add / Edit User Modal */}
      <UserFormModal
        isOpen={userModalOpen}
        userToEdit={userToEdit}
        regionalRestrictions={isRegionalManager ? regionalScope : null}
        onClose={() => {
          setUserModalOpen(false);
          setUserToEdit(null);
        }}
        onSuccess={fetchUsers}
      />

      {/* 4. Manage Roles Modal */}
      <ManageUserRolesModal
        isOpen={manageRolesModalOpen}
        user={userForRoles}
        onClose={() => {
          setManageRolesModalOpen(false);
          setUserForRoles(null);
        }}
        onSuccess={fetchUsers}
      />

      {/* 4b. Change Password Modal (Admin / Super Admin / technical Support Manager) */}
      <UserChangePasswordModal
        isOpen={userChangePasswordModalOpen}
        user={userToChangePassword}
        onClose={() => {
          setUserChangePasswordModalOpen(false);
          setUserToChangePassword(null);
        }}
        onSuccess={() => {
          fetchUsers();
        }}
      />

      {/* 5. Add / Edit Role Modal */}
      <RoleFormModal
        isOpen={roleModalOpen}
        roleToEdit={roleToEdit}
        onClose={() => {
          setRoleModalOpen(false);
          setRoleToEdit(null);
        }}
        onSuccess={fetchRoles}
      />

      {/* 6. Role Document Settings Modal */}
      <RoleDocumentSettingsModal
        isOpen={roleDocSettingsModalOpen}
        role={roleForDocSettings}
        onClose={() => {
          setRoleDocSettingsModalOpen(false);
          setRoleForDocSettings(null);
        }}
        onSuccess={fetchRoles}
      />

      {/* 7. Add / Edit Document Type Modal */}
      <DocumentTypeFormModal
        isOpen={docTypeModalOpen}
        docToEdit={docTypeToEdit}
        onClose={() => {
          setDocTypeModalOpen(false);
          setDocTypeToEdit(null);
        }}
        onSuccess={fetchDocTypes}
      />

      {/* 8. Document Type Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={docTypeDeleteModalOpen}
        title="Delete Document Type"
        message="Are you sure you want to delete this document type? This may affect role document requirements."
        itemName={docTypeToDelete ? `${docTypeToDelete.name} (${docTypeToDelete.code})` : ''}
        onConfirm={handleDeleteDocTypeConfirm}
        onClose={() => {
          setDocTypeDeleteModalOpen(false);
          setDocTypeToDelete(null);
        }}
      />

      {/* 9. Manage States Jurisdiction Modal (SPM) */}
      <ManageStatesModal
        isOpen={manageStatesModalOpen}
        user={userForStates}
        onClose={() => {
          setManageStatesModalOpen(false);
          setUserForStates(null);
        }}
        onSuccess={fetchUsers}
      />

      {/* 10. Manage Districts Jurisdiction Modal (DPM) */}
      <ManageDistrictsModal
        isOpen={manageDistrictsModalOpen}
        user={userForDistricts}
        onClose={() => {
          setManageDistrictsModalOpen(false);
          setUserForDistricts(null);
        }}
        onSuccess={fetchUsers}
      />

      {/* 11. Manage Seller Serviceable Areas Modal */}
      <ManageSellerAreasModal
        isOpen={manageSellerAreasModalOpen}
        user={userForSellerAreas}
        onClose={() => {
          setManageSellerAreasModalOpen(false);
          setUserForSellerAreas(null);
        }}
        onSuccess={fetchUsers}
      />

      {/* 12. Manage Franchise Geofence Modal */}
      <ManageFranchiseAreaModal
        isOpen={manageFranchiseAreaModalOpen}
        user={userForFranchiseArea}
        onClose={() => {
          setManageFranchiseAreaModalOpen(false);
          setUserForFranchiseArea(null);
        }}
        onSuccess={() => {
          fetchUsers();
          if (activeMenuId === 'hubs') {
            fetchHubs();
          }
        }}
      />

    </div>
  );
}
