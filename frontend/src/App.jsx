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
import DeliveryLocationModal, { resolveCoordinatesToLocation } from './components/DeliveryLocationModal';
import ThemeToggleFAB from './components/ThemeToggleFAB';
import GoogleTranslateProvider from './components/GoogleTranslateProvider';
import RoleSwitcherDropdown from './components/RoleSwitcherDropdown';
import NotificationBell from './components/NotificationBell';
import { ROLE_CONFIG } from './components/RoleSelectorModal';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ContactUsPage from './pages/ContactUsPage';
import AboutUsPage from './pages/AboutUsPage';
import CustomPage from './pages/CustomPage';
import UserDetailsPage from './pages/UserDetailsPage';
import NotificationsPage from './pages/NotificationsPage';
import BannedScreen from './components/BannedScreen';
import StorefrontCatalog from './components/StorefrontCatalog';
import StorefrontProductPage from './pages/StorefrontProductPage';
import StorefrontSellerPage from './pages/StorefrontSellerPage';
import { setPageMeta } from './utils/seo';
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
      'profile',
      'login',
      'dashboard',
      'notifications',
      'contact',
      'about',
      'privacy-policy',
      'return-policy',
      'refund-policy',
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
  const { user, activeRole, switchRole, isBanned, bannedMessage, clearBanned, logout } = useAuth();
  const { theme, setTheme, toggleTheme } = useTheme();
  const { location: deliveryLocation, setLocation: setDeliveryLocation } = useDeliveryLocation();
  const [locationModalOpen, setLocationModalOpen] = useState(false);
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
    const detailPrefixes = ['user-details/', 'regional-hub/', 'role-faqs/', 'role-videos/', 'shipping-mode/', 'units/', 'categories/', 'catalog/', 'products/', 'product/', 'seller/', 'commission/', 'gst/', 'offer/', 'coupon/'];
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
  const isDashboardRouteView = ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos', 'shipping-mode', 'units', 'category-detail', 'commission', 'gst', 'offer', 'coupon'].includes(activeTab);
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

    const isDashboardRoute = ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos', 'shipping-mode', 'units', 'category-detail', 'commission', 'gst', 'offer', 'coupon'].includes(activeTab);

    // If not logged in and attempting to access dashboard or governance pages, redirect to login
    if (!user && isDashboardRoute) {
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
    if (['profile', 'login', 'page', 'user-details', 'regional-hub', 'role-faqs', 'role-videos', 'units', 'category-detail', 'commission', 'gst'].includes(activeTab)) return;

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
    ...(!isDashboardRouteView ? [{ id: 'cart', label: 'Cart', icon: ShoppingBag, badge: '0' }] : []),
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

            {/* Desktop Navigation Links */}
            <nav className="flex items-center space-x-1 lg:space-x-2 text-sm font-medium">
              <button 
                onClick={() => navigateTo('home')}
                className={`px-3 py-2 rounded-lg transition-colors ${
                  activeTab === 'home' 
                    ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 font-semibold' 
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Home
              </button>
              <button 
                onClick={() => navigateTo('categories')}
                className={`px-3 py-2 rounded-lg transition-colors ${
                  activeTab === 'categories' 
                    ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 font-semibold' 
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Categories
              </button>
              {isManagementActive && (
                <button 
                  onClick={() => navigateTo('dashboard')}
                  className={`px-3 py-2 rounded-lg transition-colors inline-flex items-center space-x-1.5 ${
                    activeTab === 'dashboard' 
                      ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 font-bold' 
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Dashboard</span>
                </button>
              )}
            </nav>

            {/* Search Bar on Desktop/Tablet */}
            <div className="flex-1 max-w-md relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                readOnly
                placeholder="Search products, brands and categories..."
                className="w-full bg-slate-100 dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-200 pl-10 pr-4 py-2 rounded-xl border border-transparent focus:border-sky-500 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
              />
            </div>

            {/* Desktop Actions (Theme Switcher, Notifications, Role Switcher in Dashboard, Cart, Profile) */}
            <div className="flex items-center space-x-2">
              <div
                className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80"
                role="group"
                aria-label="Color theme switcher"
              >
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-label="Light mode"
                  title="Light mode"
                  className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    theme === 'light'
                      ? 'bg-white text-amber-600 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-label="Dark mode"
                  title="Dark mode"
                  className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    theme === 'dark'
                      ? 'bg-slate-900 text-sky-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Dark</span>
                </button>
              </div>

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
                    <span className="bg-sky-600 text-white text-xs px-1.5 py-0.2 rounded-full font-bold">0</span>
                  </button>
                </>
              )}

              {user ? (
                <button 
                  onClick={() => navigateTo('profile')}
                  type="button" 
                  className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-900 text-sky-800 dark:text-sky-300 text-sm font-semibold transition-colors"
                >
                  <div className="w-6 h-6 rounded-lg bg-sky-600 text-white flex items-center justify-center text-xs font-bold">
                    {user.name?.charAt(0).toUpperCase()}
                  </div>
                  <span className="truncate max-w-[100px]">{user.name}</span>
                </button>
              ) : (
                <button 
                  onClick={() => navigateTo('login')}
                  type="button" 
                  className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors shadow-sm shadow-sky-600/30"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In</span>
                </button>
              )}
            </div>

          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. MOBILE APP HEADER (Visible only on mobile < md)       */}
      {/* ======================================================== */}
      <header className="md:hidden sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 safe-top transition-colors">
        <div className="px-3 h-12 flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            {isDashboardRouteView && (
              <button
                type="button"
                onClick={toggleMobileSidebar}
                aria-label="Open Dashboard Menu"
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
            {user ? (
              <button
                onClick={() => navigateTo('profile')}
                type="button"
                aria-label="Account profile"
                className="w-8 h-8 rounded-full bg-sky-600 text-white flex items-center justify-center text-xs font-bold shrink-0 native-tap shadow-sm"
              >
                {user.name?.charAt(0).toUpperCase()}
              </button>
            ) : (
              <button
                onClick={() => navigateTo('login')}
                type="button"
                className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-[11px] font-semibold native-tap"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search Input + Location Strip (Retail Storefront only) */}
        {!isDashboardRouteView && (
          <>
            <div className="px-3 pb-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  readOnly
                  placeholder="Search Bazardoot products, brands..."
                  className="w-full h-9 bg-slate-100 dark:bg-slate-800 text-[13px] text-slate-800 dark:text-slate-200 pl-9 pr-4 rounded-lg border border-slate-200/70 dark:border-slate-700/70 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>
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
        ) : ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos', 'shipping-mode', 'units', 'category-detail', 'products', 'commission', 'gst', 'offer', 'coupon'].includes(activeTab) ? (
          <DashboardPage
            onNavigate={navigateTo}
            viewingMenuId={activeTab === 'dashboard' ? routeInfo.menuId || null : null}
            viewingUserId={activeTab === 'user-details' ? targetUserId : null}
            viewingHubId={activeTab === 'regional-hub' ? routeInfo.hubId : null}
            viewingShippingModeId={activeTab === 'shipping-mode' ? routeInfo.shippingModeId : null}
            viewingUnitId={activeTab === 'units' ? routeInfo.unitId : null}
            viewingCategoryId={activeTab === 'category-detail' ? routeInfo.categoryId : null}
            viewingProductId={activeTab === 'products' ? routeInfo.productId : null}
            viewingCommissionId={activeTab === 'commission' ? routeInfo.commissionId : null}
            viewingGstId={activeTab === 'gst' ? routeInfo.gstId : null}
            viewingOfferId={activeTab === 'offer' ? routeInfo.offerId : null}
            viewingCouponId={activeTab === 'coupon' ? routeInfo.couponId : null}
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
          />
        ) : activeTab === 'categories' ? (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-6">
            <StorefrontCatalog
              key={routeInfo.categoryId || 'all'}
              initialCategoryId={routeInfo.categoryId || ''}
              onSelectProduct={(p) => navigateTo(`product/${p.slug || p._id}`)}
            />
          </div>
        ) : activeTab === 'profile' || activeTab === 'login' ? (
          <LoginPage
            onBackToHome={() => navigateTo('home')}
            onLoginSuccess={handleLoginSuccess}
          />
        ) : (
          <div className="space-y-2 md:space-y-6">
            {/* 1. Horizontal Quick-Category Strip (Native App Style) */}
            <section className="bg-white dark:bg-slate-900 md:rounded-2xl md:border md:border-slate-200 md:dark:border-slate-800 py-3 px-3 md:px-5">
              <div className="flex items-center justify-between gap-3 overflow-x-auto no-scrollbar snap-x">
                {[
                  { id: 'deals', label: 'Top Deals', icon: Flame, color: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400' },
                  { id: 'groceries', label: 'Fresh Mart', icon: ShoppingBag, color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400' },
                  { id: 'electronics', label: 'Electronics', icon: Smartphone, color: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400' },
                  { id: 'fashion', label: 'Fashion', icon: Sparkles, color: 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400' },
                  { id: 'express', label: 'Express', icon: Zap, color: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400' },
                  { id: 'delivery', label: 'Local Hub', icon: Truck, color: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400' },
                  { id: 'offers', label: 'Coupons', icon: Tag, color: 'bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400' },
                  { id: 'orders', label: 'Orders', icon: Package, color: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
                ].map((cat) => {
                  const CatIcon = cat.icon;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => navigateTo('categories')}
                      className="flex flex-col items-center shrink-0 w-[62px] md:w-auto md:flex-1 snap-start native-tap group"
                    >
                      <div className={`w-12 h-12 md:w-11 md:h-11 rounded-2xl ${cat.color} flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform`}>
                        <CatIcon className="w-5 h-5 stroke-[2]" />
                      </div>
                      <span className="mt-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate max-w-full">
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Compact Native Hero Carousel (Mobile) / Banner (Desktop) */}
            <section className="px-3 md:px-0">
              <div className="flex md:block gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory">
                <div className="snap-center shrink-0 w-[92%] md:w-full rounded-xl md:rounded-3xl p-4 sm:p-8 lg:p-10 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white shadow-md md:shadow-xl relative overflow-hidden">
                  <div className="relative z-10 max-w-2xl space-y-2 md:space-y-3">
                    <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 md:px-3 md:py-1 rounded-full bg-white/10 text-[10px] md:text-xs font-semibold text-sky-300 backdrop-blur-sm border border-white/10">
                      <Zap className="w-3 h-3 md:w-3.5 md:h-3.5" />
                      <span>Fast Local Delivery • Bazardoot</span>
                    </div>

                    <h2 className="text-[18px] sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-snug md:leading-tight">
                      Shop Smarter, Delivered Faster
                    </h2>

                    <p className="text-[12px] sm:text-base text-slate-300 leading-snug md:leading-relaxed line-clamp-2 md:line-clamp-none">
                      Multi-tier hyperlocal commerce connecting nearby franchises, verified sellers, and express delivery right to your doorstep.
                    </p>

                    <div className="pt-1 md:pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigateTo(user ? 'profile' : 'login')}
                        className="inline-flex items-center space-x-1.5 px-3.5 py-2 md:px-5 md:py-2.5 rounded-lg md:rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-[12px] md:text-xs native-tap shadow-md"
                      >
                        <KeyRound className="w-3.5 h-3.5 md:w-4 md:h-4" />
                        <span>{user ? 'My Account' : 'Sign In / Join Free'}</span>
                      </button>
                      {isManagementActive && (
                        <button
                          type="button"
                          onClick={() => navigateTo('dashboard')}
                          className="inline-flex items-center space-x-1.5 px-3.5 py-2 md:px-5 md:py-2.5 rounded-lg md:rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-[12px] md:text-xs native-tap border border-white/15"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5 md:w-4 md:h-4" />
                          <span>Operations</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Decorative Background Glows */}
                  <div className="absolute right-0 top-0 -mr-16 -mt-16 w-56 md:w-80 h-56 md:h-80 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />
                  <div className="absolute right-24 bottom-0 -mb-16 w-44 md:w-64 h-44 md:h-64 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />
                </div>

                {/* Secondary Mobile Promo Slide */}
                <div className="md:hidden snap-center shrink-0 w-[85%] rounded-xl p-4 bg-gradient-to-br from-sky-600 to-indigo-700 text-white shadow-md relative overflow-hidden flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-semibold">
                      HYPERLOCAL NETWORK
                    </span>
                    <h3 className="text-[17px] font-extrabold leading-snug">
                      Become a Verified Seller or Franchise
                    </h3>
                    <p className="text-[12px] text-sky-100 leading-snug line-clamp-2">
                      Manage inventory, regional hubs, and instant payouts from one app.
                    </p>
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => navigateTo('contact')}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-white text-sky-700 font-bold text-[11px] native-tap"
                    >
                      <span>Partner With Us</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Live Storefront Products Grid */}
            <StorefrontCatalog
              compact
              onSeeAll={() => navigateTo('categories')}
              onSelectProduct={(p) => navigateTo(`product/${p.slug || p._id}`)}
            />

            {/* 4. System & Architecture Status Grid (Compact 2x2 on mobile, 4-col on desktop) */}
            <section className="px-3 md:px-0">
              <div className="flex items-center justify-between mb-2 md:mb-3">
                <h3 className="text-[13px] md:text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Platform Status
                </h3>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4">
                {/* Express API Card */}
                <div className="bg-white dark:bg-slate-900 rounded-xl md:rounded-2xl p-3 md:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2 md:mb-3 gap-1">
                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-sky-50 dark:bg-sky-950/60 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                      <Server className="w-4 h-4 md:w-5 md:h-5" />
                    </div>
                    {apiStatus.loading ? (
                      <span className="text-[10px] md:text-xs font-semibold text-slate-400 animate-pulse">Checking...</span>
                    ) : apiStatus.online ? (
                      <span className="inline-flex items-center text-[10px] md:text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 md:px-2 py-0.5 rounded-md">
                        <CheckCircle2 className="w-3 h-3 mr-0.5 md:mr-1" /> 5000
                      </span>
                    ) : (
                      <span className="inline-flex items-center text-[10px] md:text-xs font-semibold text-amber-600 bg-amber-50 px-1.5 md:px-2 py-0.5 rounded-md">
                        <AlertCircle className="w-3 h-3 mr-0.5 md:mr-1" /> Offline
                      </span>
                    )}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-[12px] md:text-sm">Express API</h4>
                    <p className="text-[11px] md:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">Auth & REST Server</p>
                  </div>
                </div>

                {/* MongoDB Card */}
                <div className="bg-white dark:bg-slate-900 rounded-xl md:rounded-2xl p-3 md:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2 md:mb-3 gap-1">
                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                      <Database className="w-4 h-4 md:w-5 md:h-5" />
                    </div>
                    <span className="inline-flex items-center text-[10px] md:text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 md:px-2 py-0.5 rounded-md">
                      <CheckCircle2 className="w-3 h-3 mr-0.5 md:mr-1" /> bdnewdev
                    </span>
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-[12px] md:text-sm">MongoDB</h4>
                    <p className="text-[11px] md:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">Migrations Seeded</p>
                  </div>
                </div>

                {/* Role Hierarchy Card */}
                <div className="bg-white dark:bg-slate-900 rounded-xl md:rounded-2xl p-3 md:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2 md:mb-3 gap-1">
                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-violet-50 dark:bg-violet-950/60 flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
                      <Layers className="w-4 h-4 md:w-5 md:h-5" />
                    </div>
                    <span className="text-[10px] md:text-xs font-semibold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40 px-1.5 md:px-2 py-0.5 rounded-md">
                      SPM + DPM
                    </span>
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-[12px] md:text-sm">Role Hierarchy</h4>
                    <p className="text-[11px] md:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">Multi-tier RBAC</p>
                  </div>
                </div>

                {/* Auth & Tokens Card */}
                <div className="bg-white dark:bg-slate-900 rounded-xl md:rounded-2xl p-3 md:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs transition-colors flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2 md:mb-3 gap-1">
                    <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0">
                      <ShieldCheck className="w-4 h-4 md:w-5 md:h-5" />
                    </div>
                    <span className="inline-flex items-center text-[10px] md:text-xs font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-1.5 md:px-2 py-0.5 rounded-md">
                      24h / 6m
                    </span>
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-[12px] md:text-sm">Secure Auth</h4>
                    <p className="text-[11px] md:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">Password, OTP, Google</p>
                  </div>
                </div>
              </div>
            </section>

            {/* 5. Development Readiness Note */}
            <section className="px-3 md:px-0">
              <div className="rounded-xl md:rounded-2xl p-3.5 md:p-5 bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-colors">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-[13px] md:text-base">
                    First Super Admin Account Initialized
                  </h4>
                  <p className="text-[11px] md:text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                    Seeded: <code className="bg-sky-100 dark:bg-sky-900/60 px-1.5 py-0.5 rounded font-mono text-[11px]">sanjeet@admin.com</code> / <code className="bg-sky-100 dark:bg-sky-900/60 px-1.5 py-0.5 rounded font-mono text-[11px]">12345</code>
                  </p>
                </div>
                <button 
                  type="button"
                  onClick={() => navigateTo('profile')}
                  className="flex items-center space-x-1.5 text-[12px] font-semibold text-sky-700 dark:text-sky-300 bg-white dark:bg-slate-900 px-3.5 py-2 rounded-lg md:rounded-xl shadow-xs border border-slate-200 dark:border-slate-800 whitespace-nowrap native-tap"
                >
                  <span>Go to Sign In</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </section>

            {/* 6. Mobile-Only Native Menu Links (Replaces Web Footer on < md) */}
            <section className="md:hidden bg-white dark:bg-slate-900 border-y border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              <button
                type="button"
                onClick={() => navigateTo('about')}
                className="w-full px-3.5 py-3 flex items-center justify-between text-[13px] font-medium text-slate-700 dark:text-slate-200 native-tap"
              >
                <span className="flex items-center space-x-2.5">
                  <Info className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>About Bazardoot</span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo('contact')}
                className="w-full px-3.5 py-3 flex items-center justify-between text-[13px] font-medium text-slate-700 dark:text-slate-200 native-tap"
              >
                <span className="flex items-center space-x-2.5">
                  <PhoneCall className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Contact & Help Center</span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
              {[
                { id: 'privacy-policy', label: 'Privacy Policy' },
                { id: 'return-policy', label: 'Return Policy' },
                { id: 'refund-policy', label: 'Refund Policy' },
              ].map((policy) => (
                <button
                  key={policy.id}
                  type="button"
                  onClick={() => navigateTo(policy.id)}
                  className="w-full px-3.5 py-3 flex items-center justify-between text-[13px] font-medium text-slate-700 dark:text-slate-200 native-tap"
                >
                  <span className="flex items-center space-x-2.5">
                    <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>{policy.label}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              ))}
            </section>
          </div>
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
