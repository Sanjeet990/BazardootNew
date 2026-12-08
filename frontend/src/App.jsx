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
  Moon
} from 'lucide-react';
import { useTheme } from './atoms/themeAtom';
import { useAuth } from './atoms/authAtom';
import { useMobileSidebar } from './atoms/dashboardUiAtom';
import { useNotificationSync } from './atoms/notificationAtom';
import ThemeToggleFAB from './components/ThemeToggleFAB';
import GoogleTranslateProvider from './components/GoogleTranslateProvider';
import RoleSwitcherDropdown from './components/RoleSwitcherDropdown';
import NotificationBell from './components/NotificationBell';
import { ROLE_CONFIG } from './components/RoleSelectorModal';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ContactUsPage from './pages/ContactUsPage';
import AboutUsPage from './pages/AboutUsPage';
import UserDetailsPage from './pages/UserDetailsPage';
import NotificationsPage from './pages/NotificationsPage';
import BannedScreen from './components/BannedScreen';
import { setPageMeta } from './utils/seo';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

function AppContent() {
  const getRouteInfo = () => {
    const hash = window.location.hash.replace('#', '').trim();
    if (hash.startsWith('user-details/')) {
      const parts = hash.split('/');
      return { tab: 'user-details', userId: parts[1] || '', roleId: null, hubId: null };
    }
    if (hash.startsWith('regional-hub/')) {
      const parts = hash.split('/');
      return { tab: 'regional-hub', userId: null, roleId: null, hubId: parts[1] || '' };
    }
    if (hash.startsWith('role-faqs/')) {
      const parts = hash.split('/');
      return { tab: 'role-faqs', userId: null, roleId: parts[1] || '', hubId: null };
    }
    if (hash.startsWith('role-videos/')) {
      const parts = hash.split('/');
      return { tab: 'role-videos', userId: null, roleId: parts[1] || '', hubId: null };
    }
    if (['home', 'categories', 'cart', 'profile', 'login', 'dashboard', 'notifications', 'contact', 'about', 'banned'].includes(hash)) {
      return { tab: hash, userId: null, roleId: null, hubId: null };
    }
    return { tab: 'home', userId: null, roleId: null, hubId: null };
  };

  const [routeInfo, setRouteInfo] = useState(getRouteInfo);
  const activeTab = routeInfo.tab;
  const targetUserId = routeInfo.userId;

  const [apiStatus, setApiStatus] = useState({ loading: true, online: false, data: null });
  const { user, activeRole, switchRole, isBanned, bannedMessage, clearBanned, logout } = useAuth();
  const { theme, setTheme, toggleTheme } = useTheme();
  const { toggleMobileSidebar } = useMobileSidebar();
  useNotificationSync(user?._id || user?.id);
  const isDashboardRouteView = ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos'].includes(activeTab);

  // Navigation with browser history sync
  const navigateTo = (tab, replace = false, customUserId = null) => {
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
  const handleHeaderRoleSwitch = (newRole) => {
    if (newRole === activeRole) return;
    switchRole(newRole);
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

  // Auth & RBAC Guard: If already logged in and visiting login page, redirect according to role
  useEffect(() => {
    if (user && activeTab === 'login') {
      if (activeRole === 'customer') {
        navigateTo('home', true);
      } else {
        navigateTo('dashboard', true);
      }
    }

    const isDashboardRoute = ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos'].includes(activeTab);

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
    if (['profile', 'login', 'user-details', 'regional-hub', 'role-faqs', 'role-videos'].includes(activeTab)) return;

    const titles = {
      home: 'Home',
      categories: 'Categories',
      cart: 'Cart',
      dashboard: 'Operations Dashboard',
      contact: 'Contact Us',
      about: 'About Us',
      banned: 'Account Suspended',
    };
    setPageMeta({
      title: `Bazardoot - ${titles[activeTab] || 'Ecommerce'}`,
      description: `Shop seamlessly on Bazardoot - Responsive web ecommerce experience for Desktop, Tablet, and Mobile with native Capacitor support.`,
      keywords: 'ecommerce, responsive, web app, mobile, shopping, bazardoot'
    });
  }, [activeTab]);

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
  }, []);

  const hasManagementRole = user?.roles?.some((r) => r !== 'customer');
  const isManagementActive = hasManagementRole && activeRole !== 'customer';

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'categories', label: 'Categories', icon: Grid },
    ...(isManagementActive ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
    ...(activeTab !== 'dashboard' ? [{ id: 'cart', label: 'Cart', icon: ShoppingBag, badge: '0' }] : []),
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
              {['dashboard', 'user-details', 'role-faqs', 'role-videos'].includes(activeTab) ? (
                <RoleSwitcherDropdown
                  user={user}
                  activeRole={activeRole}
                  onSwitchRole={handleHeaderRoleSwitch}
                />
              ) : (
                <>
                  {user?.roles?.length > 1 && (
                    <RoleSwitcherDropdown
                      user={user}
                      activeRole={activeRole}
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
      <header className="md:hidden sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 pt-2.5 pb-2.5 safe-top transition-colors">
        <div className={`flex items-center justify-between gap-2 ${isDashboardRouteView ? '' : 'mb-2'}`}>
          <div className="flex items-center space-x-2 min-w-0">
            {isDashboardRouteView && (
              <button
                type="button"
                onClick={toggleMobileSidebar}
                aria-label="Open Dashboard Menu"
                className="w-10 h-10 -ml-1 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <div
              onClick={() => navigateTo('home')}
              className="flex items-center space-x-2 cursor-pointer shrink-0"
            >
              <img src="/bazardootlogo.svg" alt="Bazardoot" className="h-7 w-auto object-contain" />
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <NotificationBell onNavigate={navigateTo} compact />
            {isDashboardRouteView && (
              <RoleSwitcherDropdown
                user={user}
                activeRole={activeRole}
                onSwitchRole={handleHeaderRoleSwitch}
              />
            )}
            {user && (
              <button
                onClick={() => navigateTo('profile')}
                type="button"
                className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center text-xs font-bold shrink-0"
              >
                {user.name?.charAt(0).toUpperCase()}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search Input (Retail Storefront only) */}
        {!isDashboardRouteView && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              readOnly
              placeholder="Search products, brands and categories..."
              className="w-full bg-slate-100 dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-200 pl-9 pr-4 py-2 rounded-xl border border-transparent focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>
        )}
      </header>

      {/* ======================================================== */}
      {/* 3. MAIN CONTENT AREA (Responsive Container)              */}
      {/* ======================================================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 space-y-6 pb-24 md:pb-8">
        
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
        ) : ['dashboard', 'user-details', 'regional-hub', 'role-faqs', 'role-videos'].includes(activeTab) ? (
          <DashboardPage
            onNavigate={navigateTo}
            viewingUserId={activeTab === 'user-details' ? targetUserId : null}
            viewingHubId={activeTab === 'regional-hub' ? routeInfo.hubId : null}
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
        ) : activeTab === 'about' ? (
          <AboutUsPage onBackToHome={() => navigateTo('home')} />
        ) : activeTab === 'profile' || activeTab === 'login' ? (
          <LoginPage
            onBackToHome={() => navigateTo('home')}
            onLoginSuccess={handleLoginSuccess}
          />
        ) : (
          <>
            {/* Responsive Hero / Welcome Banner */}
            <div className="rounded-3xl p-6 sm:p-8 lg:p-10 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl relative overflow-hidden">
              <div className="relative z-10 max-w-2xl space-y-3">
                <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-sky-300 backdrop-blur-sm border border-white/10">
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Responsive Web & Native Mobile Ready</span>
                </div>
                
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
                  Welcome to Bazardoot
                </h2>
                
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Full-featured ecommerce web application configured for Desktop, Tablet, and native mobile screens with multi-tier role hierarchy (SPM, DPM, Franchise, Seller) and secure multi-method authentication.
                </p>

                {/* Quick Action Button */}
                <div className="pt-2">
                  <button
                    onClick={() => navigateTo(user ? 'profile' : 'login')}
                    className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-xs transition-all shadow-md"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{user ? 'View Account Details' : 'Sign In with Password / OTP / Google'}</span>
                  </button>
                </div>
              </div>

              {/* Decorative Background Glows */}
              <div className="absolute right-0 top-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
              <div className="absolute right-40 bottom-0 -mb-20 w-64 h-64 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
            </div>

            {/* System & Architecture Status Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Express API Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 flex items-center justify-center text-sky-600 dark:text-sky-400">
                    <Server className="w-5 h-5" />
                  </div>
                  {apiStatus.loading ? (
                    <span className="text-xs font-semibold text-slate-400 animate-pulse">Checking...</span>
                  ) : apiStatus.online ? (
                    <span className="inline-flex items-center text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Port 5000
                    </span>
                  ) : (
                    <span className="inline-flex items-center text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">
                      <AlertCircle className="w-3.5 h-3.5 mr-1" /> Disconnected
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">Express Backend</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Auth & REST API Server</p>
                </div>
              </div>

              {/* MongoDB Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <Database className="w-5 h-5" />
                  </div>
                  <span className="inline-flex items-center text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> bdnewdev
                  </span>
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">Local MongoDB</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Migrations Seeded</p>
                </div>
              </div>

              {/* Role Hierarchy Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950/60 flex items-center justify-center text-violet-600 dark:text-violet-400">
                    <Layers className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40 px-2 py-0.5 rounded-md">
                    SPM + DPM
                  </span>
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">Role Hierarchy</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Super Admin → Admin → SPM → DPM → Franchise → Seller</p>
                </div>
              </div>

              {/* Auth & Tokens Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors flex flex-col justify-between">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center text-teal-600 dark:text-teal-400">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <span className="inline-flex items-center text-xs font-semibold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 rounded-md">
                    24h / 6m Tokens
                  </span>
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">Secure Authentication</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Password, Mobile/Email OTP, Google</p>
                </div>
              </div>

            </div>

            {/* Development Readiness Note */}
            <div className="rounded-2xl p-5 bg-sky-50 dark:bg-sky-950/30 border border-sky-100 dark:border-sky-900/50 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors">
              <div className="text-center sm:text-left">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                  First Super Admin Account Initialized
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  Credentials seeded via migration: <code className="bg-sky-100 dark:bg-sky-900/60 px-1.5 py-0.5 rounded font-mono text-xs">sanjeet@admin.com</code> / <code className="bg-sky-100 dark:bg-sky-900/60 px-1.5 py-0.5 rounded font-mono text-xs">12345</code> (or mobile: <code className="bg-sky-100 dark:bg-sky-900/60 px-1.5 py-0.5 rounded font-mono text-xs">7903003794</code>)
                </p>
              </div>
              <button 
                onClick={() => setActiveTab('profile')}
                className="flex items-center space-x-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-white dark:bg-slate-900 px-4 py-2 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 whitespace-nowrap hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Go to Sign In</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}

      </main>

      {/* ======================================================== */}
      {/* 4. FOOTER (With About Us & Contact Us Links)             */}
      {/* ======================================================== */}
      <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 text-xs text-slate-500 dark:text-slate-400 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4">
            <p>© 2026 Bazardoot Ecommerce. All rights reserved.</p>
            <span>•</span>
            <button
              onClick={() => navigateTo('about')}
              className="text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 font-semibold transition-colors"
            >
              About Us
            </button>
            <span>•</span>
            <button
              onClick={() => navigateTo('contact')}
              className="text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 font-semibold transition-colors"
            >
              Contact Us
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
            <span>Responsive Web (Desktop, Tablet, Mobile)</span>
            <span>•</span>
            <span>MongoDB: bdnewdev</span>
            <span>•</span>
            <span>CapacitorJS Compatible</span>
          </div>
        </div>
      </footer>

      {/* ======================================================== */}
      {/* 5. NATIVE MOBILE BOTTOM NAVIGATION BAR (< md only)       */}
      {/* ======================================================== */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 py-1.5 z-30 safe-bottom transition-colors">
        <div className="flex items-center justify-around">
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
                className={`min-h-[44px] flex flex-col items-center justify-center py-1 px-3 relative transition-all duration-150 ${
                  isActive
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5 stroke-[2.2]" />
                  {item.badge && (
                    <span className="absolute -top-1 -right-2 bg-rose-500 text-white text-[9px] font-bold rounded-full w-3.5 h-3.5 flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] mt-1 font-medium ${isActive ? 'font-semibold' : ''}`}>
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
