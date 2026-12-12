import { useState, useEffect } from 'react';
import { 
  Home, 
  Grid, 
  ShoppingBag, 
  User, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  Server, 
  Database,
  Smartphone,
  Layers,
  ShieldCheck,
  ChevronRight,
  LogIn,
  KeyRound,
  LayoutDashboard,
  Menu,
  Sun,
  Moon,
  MapPin,
  Sparkles,
  Zap,
  Tag,
  Truck,
  Headphones,
  Info,
  PhoneCall,
  ChevronDown,
  Star,
  Flame,
  Package
} from 'lucide-react';
import { useTheme } from './atoms/themeAtom';
import { useAuth } from './atoms/authAtom';
import { useMobileSidebar } from './atoms/dashboardUiAtom';
import { useNotificationSync } from './atoms/notificationAtom';
import { useDeliveryLocation } from './atoms/locationAtom';
import { useCart } from './atoms/cartAtom';
import DeliveryLocationModal, { resolveCoordinatesToLocation } from './components/DeliveryLocationModal';
import CategorySidebar from './components/CategorySidebar';
import ThemeToggleFAB from './components/ThemeToggleFAB';
import GoogleTranslateProvider from './components/GoogleTranslateProvider';
import RoleSwitcherDropdown from './components/RoleSwitcherDropdown';
import AccountMenuDropdown from './components/AccountMenuDropdown';
import NotificationBell from './components/NotificationBell';
import { ROLE_CONFIG } from './components/RoleSelectorModal';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ContactUsPage from './pages/ContactUsPage';
import AboutUsPage from './pages/AboutUsPage';
import MyAddressesPage from './pages/MyAddressesPage';
import UpdateProfilePage from './pages/UpdateProfilePage';
import SupportTicketsPage from './pages/SupportTicketsPage';
import SupportFaqsPage from './pages/SupportFaqsPage';
import SupportVideosPage from './pages/SupportVideosPage';
import SearchPage from './pages/SearchPage';
import CustomPage from './pages/CustomPage';
import UserDetailsPage from './pages/UserDetailsPage';
import NotificationsPage from './pages/NotificationsPage';
import BannedScreen from './components/BannedScreen';
import StorefrontCatalog from './components/StorefrontCatalog';
import HomepageRenderer from './components/HomepageRenderer';
import StorefrontProductPage from './pages/StorefrontProductPage';
import StorefrontSellerPage from './pages/StorefrontSellerPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage from './pages/OrdersPage';
import MyWalletPage from './pages/MyWalletPage';
import { setPageMeta } from './utils/seo';
import apiClient from './utils/apiClient';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const humanizeMenuId = (id = '') =>
  id
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();

/**
 * Single source of truth for hash -> route parsing. Used both by the initial
 * route state and by imperative navigation so in-app transitions and browser
 * history (back/forward) always resolve to the same page.
 */
function parseHash(hash) {
  const clean = String(hash || '').replace('#', '').trim();
  const parts = clean.split('/');

  if (clean.startsWith('user-details/')) {
    return { tab: 'user-details', menuId: null, userId: parts[1] || '', roleId: null, hubId: null, shippingModeId: null };
  }
  if (clean.startsWith('page/')) {
    return {
      tab: 'page',
      menuId: null,
      pageSlug: decodeURIComponent(parts.slice(1).join('/') || ''),
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
    };
  }
  if (clean.startsWith('regional-hub/')) {
    return { tab: 'regional-hub', menuId: null, userId: null, roleId: null, hubId: parts[1] || '', shippingModeId: null };
  }
  if (clean.startsWith('shipping-mode/')) {
    return {
      tab: 'shipping-mode',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: parts[1] || 'new',
    };
  }
  if (clean.startsWith('role-faqs/')) {
    return { tab: 'role-faqs', menuId: null, userId: null, roleId: parts[1] || '', hubId: null, shippingModeId: null };
  }
  if (clean.startsWith('role-videos/')) {
    return { tab: 'role-videos', menuId: null, userId: null, roleId: parts[1] || '', hubId: null, shippingModeId: null };
  }
  if (clean.startsWith('units/')) {
    return {
      tab: 'units',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: parts[1] || 'new',
    };
  }
  // #categories/<id> is the admin dashboard category detail/form page.
  // Bare #categories is the retail storefront catalog (tab: 'categories'),
  // so the two must not share a tab name — otherwise storefront links
  // (e.g. the product-page breadcrumb) render the admin dashboard.
  if (clean.startsWith('categories/')) {
    return {
      tab: 'category-detail',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: parts[1] || 'new',
    };
  }
  // #catalog/<categoryId> is the storefront catalog pre-filtered to a category.
  if (clean.startsWith('catalog/')) {
    return {
      tab: 'categories',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: parts[1] || null,
    };
  }
  // #search/<query> storefront product search results
  if (clean.startsWith('search')) {
    const q = clean.startsWith('search/')
      ? decodeURIComponent(clean.slice('search/'.length))
      : '';
    return {
      tab: 'search',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      searchQuery: q,
    };
  }
  if (clean.startsWith('admin-order/')) {
    return {
      tab: 'admin-order',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      adminOrderId: parts[1] || '',
    };
  }
  if (clean.startsWith('admin-return/')) {
    return {
      tab: 'admin-return',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      adminReturnId: parts[1] || '',
    };
  }
  if (clean.startsWith('checkout/')) {
    return {
      tab: 'checkout',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      checkoutGroupKey: decodeURIComponent(parts.slice(1).join('/') || ''),
    };
  }
  if (clean.startsWith('order-payment/')) {
    return {
      tab: 'orders',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      verifyOrderId: parts[1]?.split('?')[0] || '',
    };
  }
  if (clean.startsWith('wallet-payment/')) {
    return {
      tab: 'my-wallet',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      verifyWalletTxId: parts[1]?.split('?')[0] || '',
    };
  }
  if (clean.startsWith('seller/')) {
    return {
      tab: 'seller-store',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      sellerStoreId: parts[1] || '',
    };
  }
  if (clean.startsWith('product/')) {
    return {
      tab: 'product-detail',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      productSlugOrId: decodeURIComponent(parts.slice(1).join('/') || ''),
    };
  }
  if (clean.startsWith('products/')) {
    return {
      tab: 'products',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: null,
      productId: parts[1] || 'new',
    };
  }
  if (clean.startsWith('commission/')) {
    return {
      tab: 'commission',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: null,
      commissionId: parts[1] || 'new',
      gstId: null,
    };
  }
  if (clean.startsWith('gst/')) {
    return {
      tab: 'gst',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: null,
      commissionId: null,
      gstId: parts[1] || 'new',
    };
  }
  if (clean.startsWith('payment-record/')) {
    return {
      tab: 'payment-record',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: null,
      paymentRecordId: parts[1] || 'new',
    };
  }
  if (clean.startsWith('my-payment/')) {
    return {
      tab: 'my-payment',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: null,
      payoutId: parts[1] || '',
    };
  }
  if (clean.startsWith('offer/')) {
    return {
      tab: 'offer',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: null,
      offerId: parts[1] || 'new',
      couponId: null,
    };
  }
  if (clean.startsWith('coupon/')) {
    return {
      tab: 'coupon',
      menuId: null,
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
      unitId: null,
      categoryId: null,
      offerId: null,
      couponId: parts[1] || 'new',
    };
  }
  if (clean.startsWith('home?previewHomepage=')) {
    const previewHomepageId = decodeURIComponent(clean.split('previewHomepage=')[1]?.split('&')[0] || '');
    return {
      tab: 'home',
      menuId: null,
      previewHomepageId,
    };
  }
  if (clean.startsWith('home?previewHeaderMenu=')) {
    const previewHeaderMenuId = decodeURIComponent(clean.split('previewHeaderMenu=')[1]?.split('&')[0] || '');
    return {
      tab: 'home',
      menuId: null,
      previewHeaderMenuId,
    };
  }
  if (clean.startsWith('dashboard/')) {
    return {
      tab: 'dashboard',
      menuId: decodeURIComponent(parts[1] || ''),
      userId: null,
      roleId: null,
      hubId: null,
      shippingModeId: null,
    };
  }
  if (
    [
      'home',
      'categories',
      'cart',
      'orders',
      'my-wallet',
      'profile',
      'login',
      'dashboard',
      'notifications',
      'contact',
      'about',
      'privacy-policy',
      'return-policy',
      'refund-policy',
      'my-addresses',
      'update-profile',
      'my-tickets',
      'my-faqs',
      'my-videos',
      'banned',
    ].includes(clean)
  ) {
    return { tab: clean, menuId: null, userId: null, roleId: null, hubId: null, shippingModeId: null };
  }
  return { tab: 'home', menuId: null, userId: null, roleId: null, hubId: null, shippingModeId: null };
}

function AppContent() {
  const getRouteInfo = () => parseHash(window.location.hash);

  const [routeInfo, setRouteInfo] = useState(getRouteInfo);
  const activeTab = routeInfo.tab;
  const targetUserId = routeInfo.userId;

  const [apiStatus, setApiStatus] = useState({ loading: true, online: false, data: null });
  const [footerColumns, setFooterColumns] = useState([]);
  const [headerMenu, setHeaderMenu] = useState(null);
  const { user, activeRole, switchRole, isBanned, bannedMessage, clearBanned, logout } = useAuth();
  const { theme, setTheme, toggleTheme } = useTheme();
  const { location: deliveryLocation, setLocation: setDeliveryLocation } = useDeliveryLocation();
  const { totalCount: cartCount } = useCart();
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [categorySidebarOpen, setCategorySidebarOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [locationAttempted, setLocationAttempted] = useState(false);
  const { toggleMobileSidebar } = useMobileSidebar();
  useNotificationSync(user?._id || user?.id);

  // Navigation with browser history sync
  const navigateTo = (tab, replace = false, customUserId = null) => {
    // Custom page route target, e.g. footer link target "page/<slug>".
    if (typeof tab === 'string' && tab.startsWith('page/')) {
      const pageSlug = decodeURIComponent(tab.slice('page/'.length));
      const nextInfo = {
        tab: 'page',
        pageSlug,
        userId: null,
        roleId: null,
        hubId: null,
        shippingModeId: null,
      };
      setRouteInfo(nextInfo);
      const pageHash = `#page/${encodeURIComponent(pageSlug)}`;
      if (window.location.hash !== pageHash) {
        if (replace) {
          window.history.replaceState(nextInfo, '', pageHash);
        } else {
          window.history.pushState(nextInfo, '', pageHash);
        }
      }
      return;
    }

    // Dashboard sub-page routes, e.g. "dashboard/media_gallery".
    if (typeof tab === 'string' && tab.startsWith('dashboard/')) {
      const menuId = tab.slice('dashboard/'.length);
      const nextInfo = {
        tab: 'dashboard',
        menuId,
        userId: null,
        roleId: null,
        hubId: null,
        shippingModeId: null,
      };
      setRouteInfo(nextInfo);
      const menuHash = `#dashboard/${menuId}`;
      if (window.location.hash !== menuHash) {
        if (replace) {
          window.history.replaceState(nextInfo, '', menuHash);
        } else {
          window.history.pushState(nextInfo, '', menuHash);
        }
      }
      return;
    }

    // Dashboard detail sub-pages (users, hubs, roles, shipping modes) also get
    // their own deep links so they can be shared/bookmarked and survive reload.
    const detailPrefixes = ['home?previewHomepage=', 'home?previewHeaderMenu=', 'user-details/', 'regional-hub/', 'role-faqs/', 'role-videos/', 'shipping-mode/', 'units/', 'categories/', 'catalog/', 'search', 'products/', 'product/', 'seller/', 'checkout/', 'order-payment/', 'wallet-payment/', 'admin-order/', 'admin-return/', 'commission/', 'gst/', 'offer/', 'coupon/', 'payment-record/', 'my-payment/'];
    if (typeof tab === 'string' && detailPrefixes.some((prefix) => tab.startsWith(prefix))) {
      const nextInfo = parseHash(`#${tab}`);
      setRouteInfo(nextInfo);
      const targetHash = `#${tab}`;
      if (window.location.hash !== targetHash) {
        if (replace) {
          window.history.replaceState(nextInfo, '', targetHash);
        } else {
          window.history.pushState(nextInfo, '', targetHash);
        }
      }
      return;
    }

    setRouteInfo({ tab, userId: customUserId });
    const targetHash = tab === 'user-details' && customUserId ? `#user-details/${customUserId}` : `#${tab}`;
    if (window.location.hash !== targetHash) {
      if (replace) {
        window.history.replaceState({ tab, userId: customUserId }, '', targetHash);
      } else {
        window.history.pushState({ tab, userId: customUserId }, '', targetHash);
      }
    }
  };

  // Header role switcher handler
  const isDashboardRouteView = ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos', 'shipping-mode', 'units', 'category-detail', 'commission', 'gst', 'offer', 'coupon', 'payment-record', 'my-payment'].includes(activeTab);
  // On retail storefront pages the effective portal is "customer", even if the
  // user has a management role selected in state (so the switcher reflects the
  // page they're actually on and can jump to the management portal in one click).
  const effectiveActiveRole = isDashboardRouteView ? activeRole : 'customer';

  const handleHeaderRoleSwitch = (newRole) => {
    if (newRole === effectiveActiveRole) return;
    if (newRole !== activeRole) {
      switchRole(newRole);
    }
    toast.info(`Switched portal to ${ROLE_CONFIG[newRole]?.label || newRole}`);

    if (newRole === 'customer') {
      navigateTo('home', true);
    } else {
      navigateTo('dashboard', true);
    }
  };

  // Login redirect rule:
  // If user is customer, redirect to / (#home)
  // If user is anything other than customer, redirect to dashboard (#dashboard)
  const handleLoginSuccess = (selectedRole) => {
    if (selectedRole === 'customer') {
      navigateTo('home', true);
    } else {
      navigateTo('dashboard', true);
    }
  };

  // Listen to browser Back/Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const info = getRouteInfo();
      setRouteInfo(info);
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  // Keep header search input in sync with the search route
  useEffect(() => {
    if (activeTab === 'search') {
      setHeaderSearch(routeInfo.searchQuery || '');
    }
  }, [activeTab, routeInfo.searchQuery]);

  // Reset scroll position to top whenever the route (tab / sub-page) changes,
  // so navigating between pages always starts from the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [routeInfo]);

  // Auth & RBAC Guard: If already logged in and visiting login page, redirect according to role
  useEffect(() => {
    if (user && activeTab === 'login') {
      if (activeRole === 'customer') {
        navigateTo('home', true);
      } else {
        navigateTo('dashboard', true);
      }
    }

    const isDashboardRoute = ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos', 'shipping-mode', 'units', 'category-detail', 'admin-order', 'admin-return', 'commission', 'gst', 'offer', 'coupon', 'payment-record', 'my-payment'].includes(activeTab);

    // If not logged in and attempting to access dashboard or governance pages, redirect to login
    if (!user && isDashboardRoute) {
      navigateTo('login', true);
    }

    // My Addresses / Update Profile / My Tickets / My FAQs / My Videos are logged-in customer pages
    if (
      !user &&
      ['my-addresses', 'update-profile', 'my-tickets', 'my-faqs', 'my-videos'].includes(activeTab)
    ) {
      navigateTo('login', true);
    }

    // STRICT RBAC GUARD: Customer role cannot access the management dashboard or governance pages!
    if (user && isDashboardRoute && activeRole === 'customer') {
      navigateTo('home', true);
      toast.warning('Access restricted: Customer portal cannot access the management operations.');
    }
  }, [user, activeTab, activeRole]);

  // Banned Account Redirect Guard
  useEffect(() => {
    if (isBanned && activeTab !== 'banned') {
      navigateTo('banned', true);
    }
  }, [isBanned, activeTab]);

  // Update Page Title and Meta Tags based on active view
  useEffect(() => {
    if (['profile', 'login', 'page', 'user-details', 'regional-hub', 'role-faqs', 'role-videos', 'units', 'category-detail', 'commission', 'gst', 'offer', 'coupon', 'payment-record', 'my-payment', 'my-addresses', 'my-wallet', 'update-profile', 'my-tickets', 'my-faqs', 'my-videos', 'search'].includes(activeTab)) return;

    const titles = {
      home: 'Home',
      categories: 'Categories',
      cart: 'Cart',
      dashboard: 'Operations Dashboard',
      contact: 'Contact Us',
      about: 'About Us',
      'privacy-policy': 'Privacy Policy',
      'return-policy': 'Return Policy',
      'refund-policy': 'Refund Policy',
      banned: 'Account Suspended',
    };
    const dashboardMenuTitle =
      activeTab === 'dashboard' && routeInfo.menuId ? humanizeMenuId(routeInfo.menuId) : '';
    setPageMeta({
      title: dashboardMenuTitle
        ? `Bazardoot - ${dashboardMenuTitle} · Operations Dashboard`
        : `Bazardoot - ${titles[activeTab] || 'Ecommerce'}`,
      description: `Shop seamlessly on Bazardoot - Responsive web ecommerce experience for Desktop, Tablet, and Mobile with native Capacitor support.`,
      keywords: 'ecommerce, responsive, web app, mobile, shopping, bazardoot'
    });
  }, [activeTab, routeInfo.menuId]);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error('API response was not ok');
        return res.json();
      })
      .then((data) => {
        setApiStatus({ loading: false, online: true, data });
      })
      .catch((err) => {
        setApiStatus({ loading: false, online: false, data: null, error: err.message });
      });

    fetch('/api/site-settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (Array.isArray(json?.data?.footerColumns)) {
          setFooterColumns(json.data.footerColumns);
        }
      })
      .catch(() => {});

    const handleFooterUpdated = (e) => {
      if (Array.isArray(e.detail)) {
        setFooterColumns(e.detail);
      }
    };
    window.addEventListener('bd:footer-updated', handleFooterUpdated);
    return () => window.removeEventListener('bd:footer-updated', handleFooterUpdated);
  }, []);

  const hasManagementRole = user?.roles?.some((r) => r !== 'customer');
  const isManagementActive = hasManagementRole && activeRole !== 'customer';
  const isStorefrontView = !isDashboardRouteView && activeTab !== 'login' && activeTab !== 'banned' && !isBanned;

  // Fetch dynamic Header Menu based on selected location (or previewHeaderMenuId)
  useEffect(() => {
    let active = true;
    apiClient
      .get('/api/header-menus/storefront', {
        params: {
          state: deliveryLocation?.state || '',
          district: deliveryLocation?.district || deliveryLocation?.city || deliveryLocation?.label || '',
          city: deliveryLocation?.city || '',
          pincode: deliveryLocation?.pincode || '',
          previewId: routeInfo.previewHeaderMenuId || '',
        },
      })
      .then((res) => {
        if (active) setHeaderMenu(res.data?.data || null);
      })
      .catch(() => {
        if (active) setHeaderMenu(null);
      });
    return () => {
      active = false;
    };
  }, [
    deliveryLocation?.state,
    deliveryLocation?.district,
    deliveryLocation?.city,
    deliveryLocation?.label,
    deliveryLocation?.pincode,
    routeInfo.previewHeaderMenuId,
  ]);

  const handleHeaderMenuItemClick = (item) => {
    if (!item?.target) return;
    if (item.openInNewTab || item.target.startsWith('http://') || item.target.startsWith('https://')) {
      window.open(item.target, item.openInNewTab ? '_blank' : '_self', 'noopener,noreferrer');
      return;
    }
    navigateTo(item.target.replace(/^#/, ''));
  };

  // First-time retail storefront location auto-detection
  useEffect(() => {
    if (!isStorefrontView || deliveryLocation || locationAttempted) return;
    setLocationAttempted(true);

    if (!navigator.geolocation) {
      setLocationModalOpen(true);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const resolved = await resolveCoordinatesToLocation(
            pos.coords.latitude,
            pos.coords.longitude
          );
          setDeliveryLocation(resolved);
        } catch {
          setLocationModalOpen(true);
        }
      },
      () => {
        // Permission denied or unavailable -> show non-dismissible modal
        setLocationModalOpen(true);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  }, [isStorefrontView, deliveryLocation, locationAttempted, setDeliveryLocation]);

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'categories', label: 'Categories', icon: Grid },
    ...(isManagementActive ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
    ...(!isDashboardRouteView ? [{ id: 'cart', label: 'Cart', icon: ShoppingBag, badge: String(cartCount) }] : []),
    { id: user ? 'profile' : 'login', label: user ? 'Profile' : 'Sign In', icon: user ? User : LogIn },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      
      {/* ======================================================== */}
      {/* 1. DESKTOP & TABLET HEADER (Hidden on mobile < md)       */}
      {/* ======================================================== */}
      <header className="hidden md:block sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-6">
            
            {/* Brand Logo */}
            <div 
              onClick={() => navigateTo('home')}
              className="flex items-center space-x-3 cursor-pointer shrink-0 py-1"
            >
              <img src="/bazardootlogo.svg" alt="Bazardoot" className="h-9 w-auto object-contain" />
            </div>

            {/* Amazon-Style Delivery Location Selector (Storefront only) */}
            {!isDashboardRouteView && (
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-left transition-colors shrink-0 max-w-[180px]"
              >
                <MapPin className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div className="min-w-0 leading-tight">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {user ? `Deliver to ${user.name.split(' ')[0]}` : 'Deliver to'}
                  </p>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {deliveryLocation
                      ? [deliveryLocation.label || deliveryLocation.city, deliveryLocation.pincode]
                          .filter(Boolean)
                          .join(' ')
                      : 'Select location'}
                  </p>
                </div>
              </button>
            )}


            {/* Search Bar on Desktop/Tablet */}
            <form
              className="flex-1 max-w-md relative"
              onSubmit={(e) => {
                e.preventDefault();
                const q = headerSearch.trim();
                navigateTo(q ? `search/${encodeURIComponent(q)}` : 'search');
              }}
            >
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Search products, brands and categories..."
                className="w-full bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 pl-10 pr-4 py-2 rounded-xl border border-transparent focus:border-sky-500 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
              />
            </form>

            {/* Desktop Actions (Notifications, Role Switcher, Cart, Account Menu) */}
            <div className="flex items-center space-x-2">

              <NotificationBell onNavigate={navigateTo} />

              {/* In Dashboard / User Details: Cart is REMOVED, Role Switcher is shown! */}
              {/* In Store: Cart is shown, and Role Switcher is shown if user has multiple roles */}
              {isDashboardRouteView ? (
                <RoleSwitcherDropdown
                  user={user}
                  activeRole={effectiveActiveRole}
                  onSwitchRole={handleHeaderRoleSwitch}
                />
              ) : (
                <>
                  {user?.roles?.length > 1 && (
                    <RoleSwitcherDropdown
                      user={user}
                      activeRole={effectiveActiveRole}
                      onSwitchRole={handleHeaderRoleSwitch}
                    />
                  )}
                  <button 
                    onClick={() => navigateTo('cart')}
                    type="button" 
                    className="flex items-center space-x-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Cart</span>
                    <span className="bg-sky-600 text-white text-xs px-1.5 py-0.2 rounded-full font-bold">{cartCount}</span>
                  </button>
                </>
              )}

              <AccountMenuDropdown
                user={user}
                isManagementActive={isManagementActive}
                onNavigate={navigateTo}
                onLogout={async () => {
                  await logout();
                  navigateTo('home', true);
                  toast.info('You have been signed out.');
                }}
              />
            </div>

          </div>
        </div>

        {/* Dynamic Header Menu Sub-Bar */}
        <div className="border-t border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2.5 h-9">
            {!isDashboardRouteView && (
              <button
                type="button"
                onClick={() => setCategorySidebarOpen(true)}
                aria-label="Open categories menu"
                title="Browse Categories"
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0 border-r border-slate-200/80 dark:border-slate-800 pr-3"
              >
                <Menu className="w-4 h-4" />
                <span>All</span>
              </button>
            )}
            <nav className="flex items-center gap-1 lg:gap-1.5 flex-1 min-w-0 text-xs font-medium overflow-x-auto no-scrollbar">
              {Array.isArray(headerMenu?.items) && headerMenu.items.length > 0 ? (
                headerMenu.items.map((item) => {
                  const cleanTarget = String(item.target || '').replace(/^#/, '');
                  const isActive =
                    activeTab === cleanTarget ||
                    (cleanTarget.startsWith('page/') &&
                      activeTab === 'page' &&
                      routeInfo.pageSlug === cleanTarget.slice('page/'.length));
                  return (
                    <button
                      key={item.id || item.label}
                      type="button"
                      onClick={() => handleHeaderMenuItemClick(item)}
                      className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 font-semibold'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })
              ) : (
                <>
                  <button
                    onClick={() => navigateTo('home')}
                    className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === 'home'
                        ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Home
                  </button>
                  <button
                    onClick={() => navigateTo('categories')}
                    className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === 'categories'
                        ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Categories
                  </button>
                </>
              )}
            </nav>
          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. MOBILE APP HEADER (Visible only on mobile < md)       */}
      {/* ======================================================== */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 safe-top transition-colors">
        <div className="px-3 h-12 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            {isDashboardRouteView ? (
              <button
                type="button"
                onClick={toggleMobileSidebar}
                aria-label="Open Dashboard Menu"
                className="w-10 h-10 -ml-1.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 native-tap shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCategorySidebarOpen(true)}
                aria-label="Open Categories Menu"
                className="w-10 h-10 -ml-1.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 native-tap shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <div
              onClick={() => navigateTo('home')}
              className="flex items-center cursor-pointer shrink-0 native-tap"
            >
              <img src="/bazardootlogo.svg" alt="Bazardoot" className="h-6 w-auto object-contain" />
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            <NotificationBell onNavigate={navigateTo} compact />
            {isDashboardRouteView && (
              <RoleSwitcherDropdown
                user={user}
                activeRole={effectiveActiveRole}
                onSwitchRole={handleHeaderRoleSwitch}
              />
            )}
            <AccountMenuDropdown
              user={user}
              isManagementActive={isManagementActive}
              onNavigate={navigateTo}
              onLogout={async () => {
                await logout();
                navigateTo('home', true);
                toast.info('You have been signed out.');
              }}
              compact
            />
          </div>
        </div>

        {/* Mobile Search Input + Location Strip (Retail Storefront only) */}
        {!isDashboardRouteView && (
          <>
            <div className="px-3 pb-2">
              <form
                className="relative"
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = headerSearch.trim();
                  navigateTo(q ? `search/${encodeURIComponent(q)}` : 'search');
                }}
              >
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  placeholder="Search Bazardoot products, brands..."
                  className="w-full h-9 bg-slate-100 dark:bg-slate-800 text-[13px] text-slate-800 dark:text-slate-200 pl-9 pr-4 rounded-lg border border-slate-200/70 dark:border-slate-700/70 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </form>
            </div>
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="w-full px-3 py-1.5 bg-sky-50/90 dark:bg-slate-800/80 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-300 text-left"
            >
              <div className="flex items-center space-x-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="truncate font-medium">
                  {deliveryLocation
                    ? `Deliver to ${user ? `${user.name.split(' ')[0]} • ` : ''}${[
                        deliveryLocation.label || deliveryLocation.city,
                        deliveryLocation.pincode,
                      ]
                        .filter(Boolean)
                        .join(' ')}`
                    : user
                    ? `Deliver to ${user.name.split(' ')[0]} • Select location`
                    : 'Delivering across India • Select location'}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
              </div>
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                Change
              </span>
            </button>
            {Array.isArray(headerMenu?.items) && headerMenu.items.length > 0 && (
              <nav className="px-3 py-1.5 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar text-xs font-semibold">
                {headerMenu.items.map((item) => (
                  <button
                    key={item.id || item.label}
                    type="button"
                    onClick={() => handleHeaderMenuItemClick(item)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 native-tap"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            )}
          </>
        )}
      </header>

      {/* ======================================================== */}
      {/* 3. MAIN CONTENT AREA (Responsive Container)              */}
      {/* ======================================================== */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto pb-24 md:pb-8 ${
          !isDashboardRouteView && ['home', 'categories', 'cart'].includes(activeTab)
            ? 'px-0 md:px-6 lg:px-8 py-0 md:py-6 lg:py-8 space-y-2 md:space-y-6'
            : 'px-3 sm:px-6 lg:px-8 py-3 sm:py-6 lg:py-8 space-y-4 md:space-y-6'
        }`}
      >
        {routeInfo.previewHeaderMenuId && (
          <div className="mx-3 md:mx-0 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <span>
              <strong>Header Menu Preview:</strong>{' '}
              {headerMenu?.title || 'Loading...'} ({headerMenu?.scope?.toUpperCase() || '—'})
            </span>
            <button
              type="button"
              onClick={() => navigateTo('dashboard/header_menus')}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold"
            >
              Exit Preview
            </button>
          </div>
        )}
        
        {/* Render Active View: Banned, Contact, About, Dashboard, Login, or Retail Home */}
        {isBanned || activeTab === 'banned' ? (
          <BannedScreen
            message={bannedMessage}
            onBackToHome={() => {
              clearBanned();
              navigateTo('home', true);
            }}
            onLogout={async () => {
              await logout();
              clearBanned();
              navigateTo('login', true);
              toast.info('You have been signed out.');
            }}
          />
        ) : ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos', 'shipping-mode', 'units', 'category-detail', 'products', 'admin-order', 'admin-return', 'commission', 'gst', 'offer', 'coupon', 'payment-record', 'my-payment'].includes(activeTab) ? (
          <DashboardPage
            onNavigate={navigateTo}
            viewingMenuId={activeTab === 'dashboard' ? routeInfo.menuId || null : null}
            viewingUserId={activeTab === 'user-details' ? targetUserId : null}
            viewingHubId={activeTab === 'regional-hub' ? routeInfo.hubId : null}
            viewingShippingModeId={activeTab === 'shipping-mode' ? routeInfo.shippingModeId : null}
            viewingUnitId={activeTab === 'units' ? routeInfo.unitId : null}
            viewingCategoryId={activeTab === 'category-detail' ? routeInfo.categoryId : null}
            viewingProductId={activeTab === 'products' ? routeInfo.productId : null}
            viewingOrderId={activeTab === 'admin-order' ? routeInfo.adminOrderId : null}
            viewingReturnId={activeTab === 'admin-return' ? routeInfo.adminReturnId : null}
            viewingCommissionId={activeTab === 'commission' ? routeInfo.commissionId : null}
            viewingGstId={activeTab === 'gst' ? routeInfo.gstId : null}
            viewingOfferId={activeTab === 'offer' ? routeInfo.offerId : null}
            viewingCouponId={activeTab === 'coupon' ? routeInfo.couponId : null}
            viewingPaymentRecordId={activeTab === 'payment-record' ? routeInfo.paymentRecordId : null}
            viewingPayoutId={activeTab === 'my-payment' ? routeInfo.payoutId : null}
            viewingRoleContent={
              activeTab === 'role-faqs'
                ? { mode: 'faqs', roleId: routeInfo.roleId }
                : activeTab === 'role-videos'
                ? { mode: 'videos', roleId: routeInfo.roleId }
                : null
            }
          />
        ) : activeTab === 'notifications' ? (
          <NotificationsPage onNavigate={navigateTo} />
        ) : activeTab === 'contact' ? (
          <ContactUsPage onBackToHome={() => navigateTo('home')} />
        ) : activeTab === 'page' ? (
          <CustomPage
            slug={routeInfo.pageSlug}
            onBackToHome={() => navigateTo('home')}
          />
        ) : ['about', 'privacy-policy', 'return-policy', 'refund-policy'].includes(activeTab) ? (
          <AboutUsPage
            pageKey={
              {
                about: 'aboutUs',
                'privacy-policy': 'privacyPolicy',
                'return-policy': 'returnPolicy',
                'refund-policy': 'refundPolicy',
              }[activeTab]
            }
            onBackToHome={() => navigateTo('home')}
          />
        ) : activeTab === 'cart' ? (
          <CartPage
            onBackToStore={() => navigateTo('categories')}
            onCheckoutGroup={(gk) => navigateTo(`checkout/${encodeURIComponent(gk)}`)}
            onSelectProduct={(p) => navigateTo(`product/${p.slug || p._id}`)}
            onRequireLogin={() => navigateTo('login')}
          />
        ) : activeTab === 'checkout' ? (
          <CheckoutPage
            groupKey={routeInfo.checkoutGroupKey}
            onBackToCart={() => navigateTo('cart')}
            onOrderSuccess={() => navigateTo('orders')}
          />
        ) : activeTab === 'orders' ? (
          <OrdersPage
            verifyOrderId={routeInfo.verifyOrderId || ''}
            onBackToStore={() => navigateTo('home')}
          />
        ) : activeTab === 'my-wallet' ? (
          <MyWalletPage
            verifyTxId={routeInfo.verifyWalletTxId || ''}
            onBackToStore={() => navigateTo('home')}
          />
        ) : activeTab === 'seller-store' ? (
          <StorefrontSellerPage
            sellerId={routeInfo.sellerStoreId}
            onBack={() => navigateTo('categories')}
            onSelectProduct={(p) => navigateTo(`product/${p.slug || p._id}`)}
          />
        ) : activeTab === 'product-detail' ? (
          <StorefrontProductPage
            productId={routeInfo.productSlugOrId}
            onBack={() => navigateTo('categories')}
            onSelectCategory={(categoryId) => navigateTo(categoryId ? `catalog/${categoryId}` : 'categories')}
            onSelectSeller={(sid) => sid && navigateTo(`seller/${sid}`)}
            onSelectProduct={(p) => navigateTo(`product/${p.slug || p._id}`)}
            onGoToCart={() => navigateTo('cart')}
            onCheckoutGroup={(gk) => navigateTo(user ? `checkout/${encodeURIComponent(gk)}` : 'login')}
          />
        ) : activeTab === 'search' ? (
          <SearchPage
            query={routeInfo.searchQuery || ''}
            deliveryLocation={deliveryLocation}
            onSelectProduct={(p) => navigateTo(`product/${p.slug || p._id}`)}
          />
        ) : activeTab === 'categories' ? (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6">
            <StorefrontCatalog
              key={routeInfo.categoryId || 'all'}
              initialCategoryId={routeInfo.categoryId || ''}
              onSelectProduct={(p) => navigateTo(`product/${p.slug || p._id}`)}
            />
          </div>
        ) : activeTab === 'my-addresses' ? (
          <MyAddressesPage onBack={() => navigateTo('profile')} onNavigate={navigateTo} />
        ) : activeTab === 'update-profile' ? (
          <UpdateProfilePage onBack={() => navigateTo('profile')} onNavigate={navigateTo} />
        ) : activeTab === 'my-tickets' ? (
          <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-4">
            <nav className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button type="button" onClick={() => navigateTo('home')} className="hover:text-sky-600 dark:hover:text-sky-400">Home</button>
              <span>/</span>
              <button type="button" onClick={() => navigateTo('profile')} className="hover:text-sky-600 dark:hover:text-sky-400">My Account</button>
              <span>/</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">My Tickets</span>
            </nav>
            <SupportTicketsPage />
          </div>
        ) : activeTab === 'my-faqs' ? (
          <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-4">
            <nav className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button type="button" onClick={() => navigateTo('home')} className="hover:text-sky-600 dark:hover:text-sky-400">Home</button>
              <span>/</span>
              <button type="button" onClick={() => navigateTo('profile')} className="hover:text-sky-600 dark:hover:text-sky-400">My Account</button>
              <span>/</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">FAQs</span>
            </nav>
            <SupportFaqsPage />
          </div>
        ) : activeTab === 'my-videos' ? (
          <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-4">
            <nav className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button type="button" onClick={() => navigateTo('home')} className="hover:text-sky-600 dark:hover:text-sky-400">Home</button>
              <span>/</span>
              <button type="button" onClick={() => navigateTo('profile')} className="hover:text-sky-600 dark:hover:text-sky-400">My Account</button>
              <span>/</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">Videos</span>
            </nav>
            <SupportVideosPage />
          </div>
        ) : activeTab === 'profile' || activeTab === 'login' ? (
          <LoginPage
            onBackToHome={() => navigateTo('home')}
            onLoginSuccess={handleLoginSuccess}
            onNavigate={navigateTo}
          />
        ) : (
          <HomepageRenderer
            previewHomepageId={routeInfo.previewHomepageId || ''}
            onExitPreview={() => navigateTo('dashboard/homepages')}
            onNavigate={(t) => navigateTo(t)}
            onSelectProduct={(p) => navigateTo(`product/${p.slug || p._id}`)}
            onSelectCategory={(categoryId) => navigateTo(categoryId ? `catalog/${categoryId}` : 'categories')}
          />
        )}

      </main>

      {/* ======================================================== */}
      {/* 4. DESKTOP DYNAMIC FOOTER (Hidden on mobile < md)        */}
      {/* ======================================================== */}
      <footer className="hidden md:block mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-8 text-xs text-slate-500 dark:text-slate-400 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {footerColumns.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
              {footerColumns.map((col) => (
                <div key={col.id || col.title} className="space-y-2.5 min-w-0">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white truncate">
                    {col.title}
                  </h4>
                  <ul className="space-y-1.5">
                    {(col.links || []).map((lnk) => (
                      <li key={lnk.id || lnk.label}>
                        {lnk.type === 'external' ? (
                          <a
                            href={lnk.target}
                            target={lnk.openInNewTab ? '_blank' : undefined}
                            rel={lnk.openInNewTab ? 'noopener noreferrer' : undefined}
                            className="text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 font-medium transition-colors block truncate"
                          >
                            {lnk.label}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              navigateTo(lnk.target);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 font-medium transition-colors text-left block truncate w-full"
                          >
                            {lnk.label}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
            <p>© 2026 Bazardoot Ecommerce. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
              <span>Responsive Web (Desktop, Tablet, Mobile)</span>
              <span>•</span>
              <span>MongoDB: bdnewdev</span>
              <span>•</span>
              <span>CapacitorJS Compatible</span>
            </div>
          </div>
        </div>
      </footer>

      {/* ======================================================== */}
      {/* 5. NATIVE MOBILE BOTTOM NAVIGATION BAR (< md only)       */}
      {/* ======================================================== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-2 z-30 safe-bottom transition-colors">
        <div className="flex items-center justify-around h-[58px]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeTab === item.id ||
              (item.id === 'dashboard' && isDashboardRouteView);
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                type="button"
                className={`min-h-[44px] min-w-[56px] flex flex-col items-center justify-center px-2 relative native-tap ${
                  isActive
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 w-7 h-[2.5px] rounded-b-full bg-sky-600 dark:bg-sky-400" />
                )}
                <div className="relative">
                  <Icon className={`w-[21px] h-[21px] ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  {item.badge && (
                    <span className="absolute -top-1 -right-2 bg-rose-500 text-white text-[9px] font-bold rounded-full min-w-[15px] h-[15px] px-1 flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] leading-none mt-1 ${isActive ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ======================================================== */}
      {/* 6. FLOATING ACTION BUTTON (FAB) FOR DARK/LIGHT THEME     */}
      {/* ======================================================== */}
      <ThemeToggleFAB />

      {/* Delivery Location Modal (Non-dismissible if no location is set on storefront) */}
      <DeliveryLocationModal
        isOpen={isStorefrontView && locationModalOpen}
        mandatory={!deliveryLocation}
        user={user}
        currentLocation={deliveryLocation}
        onSelectLocation={(loc) => {
          setDeliveryLocation(loc);
          setLocationModalOpen(false);
        }}
        onClose={() => setLocationModalOpen(false)}
      />

      {/* Root-Level Categories Left Sidebar (Frontsite customer portal only) */}
      <CategorySidebar
        isOpen={!isDashboardRouteView && categorySidebarOpen}
        onClose={() => setCategorySidebarOpen(false)}
        activeCategoryId={routeInfo.categoryId || ''}
        onSelectCategory={(categoryId) => {
          setCategorySidebarOpen(false);
          navigateTo(categoryId ? `catalog/${categoryId}` : 'categories');
        }}
      />

      {/* Global Toast Container matching active theme */}
      <ToastContainer
        theme={theme}
        position="top-right"
        autoClose={3500}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />

    </div>
  );
}

export default function App() {
  return (
    <GoogleTranslateProvider>
      <AppContent />
    </GoogleTranslateProvider>
  );
}
