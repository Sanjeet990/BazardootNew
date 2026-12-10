import { useState, useEffect } from 'react';
import { 
  Mail, 
  Phone, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ShieldCheck, 
  UserCheck, 
  LogOut, 
  RefreshCw,
  Sparkles,
  Smartphone,
  MapPin,
  ChevronRight,
  User as UserIcon,
  Ticket,
  HelpCircle,
  PlayCircle,
  ShoppingBag,
  Wallet
} from 'lucide-react';
import { useAuth } from '../atoms/authAtom';
import { setPageMeta } from '../utils/seo';
import { signInWithGooglePopup, isFirebaseConfigured } from '../config/firebase';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';
import RoleSelectorModal from '../components/RoleSelectorModal';

export default function LoginPage({ onBackToHome, onLoginSuccess, onNavigate }) {
  const { user, activeRole, switchRole, loginWithPassword, sendOtp, verifyOtp, loginWithGoogle, logout } = useAuth();
  const [walletEnabled, setWalletEnabled] = useState(false);

  useEffect(() => {
    if (!user?._id) {
      setWalletEnabled(false);
      return;
    }
    let mounted = true;
    apiClient
      .get('/api/wallet/me', { params: { limit: 1 } })
      .then((res) => {
        if (mounted) setWalletEnabled(Boolean(res.data?.data?.walletEnabled));
      })
      .catch(() => {
        if (mounted) setWalletEnabled(false);
      });
    return () => {
      mounted = false;
    };
  }, [user?._id]);

  // Mode: 'password' or 'otp'
  const [loginMode, setLoginMode] = useState('password');
  // OTP sub-tab: 'mobile' or 'email'
  const [otpTab, setOtpTab] = useState('mobile');

  // Password Login State
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP Login State
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);

  // Role Selection Modal State
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [pendingRoles, setPendingRoles] = useState([]);

  // Loading & Error States
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Handle post-login role decision
  const handlePostAuth = (authenticatedUser) => {
    const roles = authenticatedUser?.roles || ['customer'];

    if (roles.length > 1) {
      setPendingRoles(roles);
      setShowRoleModal(true);
    } else {
      switchRole('customer');
      if (onLoginSuccess) {
        onLoginSuccess('customer');
      } else if (onBackToHome) {
        onBackToHome();
      }
    }
  };

  const handleRoleSelected = (selectedRole) => {
    setShowRoleModal(false);
    switchRole(selectedRole);

    if (onLoginSuccess) {
      onLoginSuccess(selectedRole);
    } else if (selectedRole === 'customer') {
      onBackToHome?.();
    }
  };

  useEffect(() => {
    if (user) {
      setPageMeta({
        title: 'Bazardoot - My Account',
        description: 'Manage your Bazardoot account, orders, addresses, and support.',
        keywords: 'bazardoot, my account, profile, orders, addresses'
      });
    } else {
      setPageMeta({
        title: 'Bazardoot - Sign In',
        description: 'Sign in to your Bazardoot account with Password, Mobile/Email OTP or Google.',
        keywords: 'bazardoot, login, sign in, otp, authentication'
      });
    }
  }, [user]);

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer;
    if (resendCountdown > 0) {
      timer = setTimeout(() => setResendCountdown((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [resendCountdown]);

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    if (!identifier.trim() || !password) {
      setErrorMessage('Please enter your email or mobile and password');
      return;
    }

    setLoading(true);
    try {
      const res = await loginWithPassword(identifier.trim(), password);
      toast.success('Successfully signed in!');
      setIdentifier('');
      setPassword('');
      setErrorMessage('');
      setSuccessMessage('');
      handlePostAuth(res?.user || user);
    } catch (err) {
      const msg = err.message || 'Invalid credentials';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    if (!otpIdentifier.trim()) {
      const msg = `Please enter your ${otpTab === 'email' ? 'email address' : '10-digit mobile number'}`;
      setErrorMessage(msg);
      toast.warning(msg);
      return;
    }

    setLoading(true);
    try {
      const res = await sendOtp(otpIdentifier.trim(), otpTab);
      setOtpSent(true);
      setResendCountdown(60);
      if (res.data?.devOtp) {
        setDevOtpHint(res.data.devOtp);
      }
      const msg = res.message || 'Verification code sent!';
      setSuccessMessage(msg);
      toast.success(msg);
    } catch (err) {
      const msg = err.message || 'Failed to send OTP code';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    if (!otpCode.trim()) {
      const msg = 'Please enter the 6-digit verification code';
      setErrorMessage(msg);
      toast.warning(msg);
      return;
    }

    setLoading(true);
    try {
      const res = await verifyOtp(otpIdentifier.trim(), otpTab, otpCode.trim());
      toast.success('Signed in successfully via OTP!');
      setOtpIdentifier('');
      setOtpCode('');
      setDevOtpHint('');
      setErrorMessage('');
      setSuccessMessage('');
      handlePostAuth(res?.user || user);
    } catch (err) {
      const msg = err.message || 'Invalid verification code';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const [showFirebaseKeyGuide, setShowFirebaseKeyGuide] = useState(false);

  const handleGoogleSignIn = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (!isFirebaseConfigured()) {
      setShowFirebaseKeyGuide(true);
      return;
    }

    setLoading(true);
    try {
      const { idToken } = await signInWithGooglePopup();
      const res = await loginWithGoogle(idToken);
      toast.success('Signed in with Google!');
      setErrorMessage('');
      setSuccessMessage('');
      handlePostAuth(res?.user || user);
    } catch (err) {
      if (err.code === 'auth/api-key-missing' || err.code === 'auth/api-key-not-valid') {
        setShowFirebaseKeyGuide(true);
      } else {
        const msg =
          err.code === 'auth/popup-closed-by-user'
            ? 'Sign in popup closed'
            : `Google Sign-In: ${err.message}`;
        setErrorMessage(msg);
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDevGoogleLogin = async (emailToSimulate = 'sanjeet.pathak992@gmail.com') => {
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);
    try {
      const res = await loginWithGoogle(`dev-mock-google:${emailToSimulate}`);
      toast.success(`Signed in as Google account (${emailToSimulate})!`);
      setErrorMessage('');
      setSuccessMessage('');
      setShowFirebaseKeyGuide(false);
      handlePostAuth(res?.user || user);
    } catch (err) {
      const msg = err.message || 'Dev Google login failed';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // If already logged in and not in role selection modal, show My Account page
  if (user && !showRoleModal) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-5">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6 space-y-5 transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-4 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xl shadow-lg shadow-sky-500/20 shrink-0">
                {user.avatar ? (
                  <img src={user.avatar} alt={user.name} className="w-full h-full rounded-2xl object-cover" />
                ) : (
                  user.name?.charAt(0).toUpperCase() || 'U'
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">{user.name}</h1>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                    <UserCheck className="w-3 h-3 mr-1" /> Active
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email || user.mobile || ''}</p>
              </div>
            </div>

            <button
              onClick={() => {
                logout();
                toast.info('You have been signed out.');
              }}
              type="button"
              className="inline-flex items-center justify-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors self-start sm:self-auto"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl space-y-1">
              <span className="text-slate-400">Mobile Number</span>
              <p className="font-semibold text-slate-900 dark:text-white text-sm">{user.mobile || 'Not set'}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl space-y-1">
              <span className="text-slate-400">Active Roles ({user.roles?.length || 1})</span>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {(user.roles || ['customer']).map((role) => (
                  <span
                    key={role}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-sky-600 text-white"
                  >
                    {role.replace('_', ' ')}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('orders') : null)}
            className="group text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 hover:border-sky-400 dark:hover:border-sky-700 transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">My Orders</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Track your orders, shipping status, and payment history.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 mt-1 shrink-0 transition-colors" />
            </div>
          </button>

          {walletEnabled && (
            <button
              type="button"
              onClick={() => (onNavigate ? onNavigate('my-wallet') : null)}
              className="group text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 hover:border-sky-400 dark:hover:border-sky-700 transition-all"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start space-x-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">My Wallet</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Check wallet balance, add money, and view transactions.
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 mt-1 shrink-0 transition-colors" />
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('my-addresses') : null)}
            className="group text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 hover:border-sky-400 dark:hover:border-sky-700 transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">My Addresses</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Add, edit, delete, and set your default delivery address.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 mt-1 shrink-0 transition-colors" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('update-profile') : null)}
            className="group text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 hover:border-sky-400 dark:hover:border-sky-700 transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3.5">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Update Profile</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Update your name and view your account details.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 mt-1 shrink-0 transition-colors" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('my-tickets') : null)}
            className="group text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 hover:border-sky-400 dark:hover:border-sky-700 transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">My Tickets</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Raise support tickets, track replies, and view ticket history.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 mt-1 shrink-0 transition-colors" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('my-faqs') : null)}
            className="group text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 hover:border-sky-400 dark:hover:border-sky-700 transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3.5">
                <div className="w-11 h-11 rounded-2xl bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">FAQs</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Browse frequently asked questions for your role.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 mt-1 shrink-0 transition-colors" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('my-videos') : null)}
            className="group text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 hover:border-sky-400 dark:hover:border-sky-700 transition-all"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3.5">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <PlayCircle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Videos</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Watch help and training videos for your role.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-500 mt-1 shrink-0 transition-colors" />
            </div>
          </button>
        </div>


      </div>
    );
  }

  return (
    <div className="max-w-md w-full mx-auto px-4 py-6 sm:py-10">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 space-y-6 transition-colors">
        
        {/* Header */}
        <div className="text-center space-y-1">
          <img src="/bazardootlogo.svg" alt="Bazardoot" className="h-10 mx-auto w-auto object-contain mb-3" />
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Sign In to Bazardoot
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Access your ecommerce dashboard, orders, and regional tools
          </p>
        </div>

        {/* Mode Selector Tab (Password vs OTP) */}
        <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setLoginMode('password');
              setErrorMessage('');
              setSuccessMessage('');
            }}
            className={`py-2 rounded-xl transition-all ${
              loginMode === 'password'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Password Login
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('otp');
              setErrorMessage('');
              setSuccessMessage('');
            }}
            className={`py-2 rounded-xl transition-all ${
              loginMode === 'otp'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Login with OTP
          </button>
        </div>

        {/* Feedback Messages */}
        {errorMessage && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span className="leading-snug">{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs flex items-start space-x-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span className="leading-snug">{successMessage}</span>
          </div>
        )}

        {/* ======================================================== */}
        {/* OPTION 1: PASSWORD LOGIN FORM                            */}
        {/* ======================================================== */}
        {loginMode === 'password' && (
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            {/* Identifier input */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email or Mobile Number
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="sanjeet@admin.com or 7903003794"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Password input */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('otp');
                    setOtpTab('mobile');
                  }}
                  className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Forgot or login via OTP?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl pl-10 pr-10 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 text-white font-semibold text-sm hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center space-x-2 shadow-lg shadow-sky-600/20 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* ======================================================== */}
        {/* OPTION 2: OTP LOGIN FORM (2 Tabs: Mobile & Email)        */}
        {/* ======================================================== */}
        {loginMode === 'otp' && (
          <div className="space-y-4">
            {/* Sub-tabs: Mobile OTP vs Email OTP */}
            <div className="flex border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setOtpTab('mobile');
                  setOtpSent(false);
                  setOtpIdentifier('');
                  setOtpCode('');
                  setErrorMessage('');
                }}
                className={`flex-1 pb-2.5 text-xs font-semibold flex items-center justify-center space-x-1.5 border-b-2 transition-all ${
                  otpTab === 'mobile'
                    ? 'border-sky-600 text-sky-600 dark:text-sky-400'
                    : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile OTP</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOtpTab('email');
                  setOtpSent(false);
                  setOtpIdentifier('');
                  setOtpCode('');
                  setErrorMessage('');
                }}
                className={`flex-1 pb-2.5 text-xs font-semibold flex items-center justify-center space-x-1.5 border-b-2 transition-all ${
                  otpTab === 'email'
                    ? 'border-sky-600 text-sky-600 dark:text-sky-400'
                    : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email OTP</span>
              </button>
            </div>

            {!otpSent ? (
              /* Step 1: Request OTP */
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {otpTab === 'mobile' ? 'Mobile Number (10 digits)' : 'Email Address'}
                  </label>
                  <div className="relative">
                    {otpTab === 'mobile' ? (
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    ) : (
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    )}
                    <input
                      type={otpTab === 'mobile' ? 'tel' : 'email'}
                      required
                      value={otpIdentifier}
                      onChange={(e) => setOtpIdentifier(e.target.value)}
                      placeholder={otpTab === 'mobile' ? '7903003794' : 'sanjeet@admin.com'}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all placeholder:text-slate-400"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm transition-all flex items-center justify-center space-x-2 shadow-lg shadow-sky-600/20 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>Send Verification Code</span>
                  )}
                </button>
              </form>
            ) : (
              /* Step 2: Enter OTP */
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Sent to {otpIdentifier}</span>
                  <button
                    type="button"
                    onClick={() => setOtpSent(false)}
                    className="text-sky-600 dark:text-sky-400 font-semibold hover:underline"
                  >
                    Change
                  </button>
                </div>

                {devOtpHint && (
                  <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300">
                    <span>Dev Code: </span>
                    <strong className="tracking-widest font-mono text-sm">{devOtpHint}</strong>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="••••••"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-lg tracking-widest text-center font-mono rounded-xl py-2.5 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={resendCountdown > 0 || loading}
                    onClick={handleSendOtp}
                    className="text-sky-600 dark:text-sky-400 font-semibold disabled:text-slate-400 flex items-center space-x-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>
                      {resendCountdown > 0 ? `Resend in ${resendCountdown}s` : 'Resend Code'}
                    </span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 text-white font-semibold text-sm transition-all flex items-center justify-center space-x-2 shadow-lg shadow-sky-600/20 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Verify & Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Divider */}
        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          <span className="flex-shrink mx-4 text-xs uppercase font-medium text-slate-400">
            or continue with
          </span>
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
        </div>

        {/* ======================================================== */}
        {/* OPTION 3: GOOGLE SIGN-IN VIA FIREBASE                   */}
        {/* ======================================================== */}
        <button
          onClick={handleGoogleSignIn}
          type="button"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.99] transition-all flex items-center justify-center space-x-3 shadow-sm disabled:opacity-50"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        {/* Firebase Web API Key Setup Guide / Dev Action */}
        {showFirebaseKeyGuide && (
          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl text-xs space-y-2">
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-1.5 font-bold text-amber-800 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>Firebase Web API Key Notice</span>
              </div>
              <button 
                type="button" 
                onClick={() => setShowFirebaseKeyGuide(false)}
                className="text-amber-600 dark:text-amber-400 font-bold hover:underline"
              >
                ✕
              </button>
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px]">
              The backend service account is active, but Google Sign-In with browser popup requires your Firebase Web API Key in <code className="bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded font-mono text-[10px]">frontend/.env</code>.
            </p>
            <div className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-amber-200/60 dark:border-amber-900/60 font-mono text-[10px] text-slate-700 dark:text-slate-300">
              VITE_FIREBASE_API_KEY=AIzaSy...
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => handleDevGoogleLogin('sanjeet.pathak992@gmail.com')}
                className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors shadow-sm text-center"
              >
                Test Google Sign-In (Dev Simulation)
              </button>
            </div>
          </div>
        )}

        {/* Back to shop link */}
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            ← Return to Home
          </button>
        </div>

      </div>

      {/* Multi-Role Selector Modal Box */}
      <RoleSelectorModal
        isOpen={showRoleModal}
        roles={pendingRoles.length > 0 ? pendingRoles : (user?.roles || [])}
        currentRole={activeRole}
        onSelectRole={handleRoleSelected}
        onClose={() => {
          setShowRoleModal(false);
          handleRoleSelected(activeRole || 'customer');
        }}
      />
    </div>
  );
}
