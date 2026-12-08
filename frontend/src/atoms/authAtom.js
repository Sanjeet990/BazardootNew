import { useEffect, useCallback } from 'react';
import { atom, useAtomState } from '@zedux/react';
import apiClient from '../utils/apiClient';

const getInitialUser = () => {
  return apiClient.getUser();
};

const getInitialActiveRole = () => {
  const user = apiClient.getUser();
  const stored = localStorage.getItem('bd_active_role');
  if (user && user.roles && stored && user.roles.includes(stored)) {
    return stored;
  }
  return 'customer';
};

// Zedux Atomic state for global authentication
export const authAtom = atom('auth', () => ({
  user: getInitialUser(),
  loading: true,
  activeRole: getInitialActiveRole(),
  isBanned: false,
  bannedMessage: '',
}));

export function useAuth() {
  const [authState, setAuthState] = useAtomState(authAtom);
  const { user, loading, activeRole, isBanned, bannedMessage } = authState;

  const switchRole = useCallback((newRole) => {
    localStorage.setItem('bd_active_role', newRole);
    setAuthState((prev) => ({
      ...prev,
      activeRole: newRole,
    }));
    return newRole;
  }, [setAuthState]);

  const clearBanned = useCallback(() => {
    setAuthState((prev) => ({
      ...prev,
      isBanned: false,
      bannedMessage: '',
    }));
  }, [setAuthState]);

  // Synchronize session on expired auth event or banned account event
  useEffect(() => {
    const handleSessionExpired = () => {
      setAuthState((prev) => ({
        ...prev,
        user: null,
        loading: false,
        activeRole: 'customer',
      }));
      localStorage.removeItem('bd_active_role');
    };

    const handleUserBanned = (e) => {
      setAuthState({
        user: null,
        loading: false,
        activeRole: 'customer',
        isBanned: true,
        bannedMessage:
          e?.detail?.message ||
          "You're banned. Contact the customer support to get unbanned.",
      });
      localStorage.removeItem('bd_access_token');
      localStorage.removeItem('bd_refresh_token');
      localStorage.removeItem('bd_user');
      localStorage.removeItem('bd_active_role');
    };

    window.addEventListener('bd:auth_session_expired', handleSessionExpired);
    window.addEventListener('bd:user_banned', handleUserBanned);
    return () => {
      window.removeEventListener('bd:auth_session_expired', handleSessionExpired);
      window.removeEventListener('bd:user_banned', handleUserBanned);
    };
  }, [setAuthState]);

  // Check current session on mount via ApiClient
  useEffect(() => {
    let isMounted = true;

    async function checkSession() {
      try {
        const response = await apiClient.get('/api/auth/me');
        const currentUser = response.data?.data?.user;

        if (currentUser && isMounted) {
          apiClient.setTokens({ user: currentUser });
          const stored = localStorage.getItem('bd_active_role');
          const validRole =
            stored && currentUser.roles?.includes(stored)
              ? stored
              : currentUser.roles?.find((r) => r !== 'customer') || 'customer';

          setAuthState({
            user: currentUser,
            loading: false,
            activeRole: validRole,
          });
          localStorage.setItem('bd_active_role', validRole);
        } else if (isMounted) {
          setAuthState((prev) => ({ ...prev, loading: false }));
        }
      } catch (error) {
        if (isMounted) {
          setAuthState({
            user: null,
            loading: false,
            activeRole: 'customer',
          });
          apiClient.clearTokens();
          localStorage.removeItem('bd_active_role');
        }
      }
    }

    checkSession();

    return () => {
      isMounted = false;
    };
  }, [setAuthState]);

  // 1. Password Login
  const loginWithPassword = async (identifier, password) => {
    try {
      const response = await apiClient.post('/api/auth/login', { identifier, password });
      const responseData = response.data?.data || response.data;
      const authenticatedUser = responseData?.user;

      apiClient.setTokens({
        accessToken: responseData?.accessToken,
        refreshToken: responseData?.refreshToken,
        user: authenticatedUser,
      });

      const defaultRole = authenticatedUser?.roles?.find((r) => r !== 'customer') || 'customer';
      setAuthState({
        user: authenticatedUser,
        loading: false,
        activeRole: defaultRole,
      });
      localStorage.setItem('bd_active_role', defaultRole);

      return { ...response.data, user: authenticatedUser };
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Login failed';
      throw new Error(message);
    }
  };

  // 2. Send OTP
  const sendOtp = async (identifier, type) => {
    try {
      const response = await apiClient.post('/api/auth/send-otp', { identifier, type });
      return response.data;
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Failed to send OTP';
      throw new Error(message);
    }
  };

  // 3. Verify OTP & Login
  const verifyOtp = async (identifier, type, otp, name) => {
    try {
      const response = await apiClient.post('/api/auth/verify-otp', {
        identifier,
        type,
        otp,
        name,
      });
      const responseData = response.data?.data || response.data;
      const authenticatedUser = responseData?.user;

      apiClient.setTokens({
        accessToken: responseData?.accessToken,
        refreshToken: responseData?.refreshToken,
        user: authenticatedUser,
      });

      const defaultRole = authenticatedUser?.roles?.find((r) => r !== 'customer') || 'customer';
      setAuthState({
        user: authenticatedUser,
        loading: false,
        activeRole: defaultRole,
      });
      localStorage.setItem('bd_active_role', defaultRole);

      return { ...response.data, user: authenticatedUser };
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'OTP verification failed';
      throw new Error(message);
    }
  };

  // 4. Google Login
  const loginWithGoogle = async (idToken) => {
    try {
      const response = await apiClient.post('/api/auth/google', { idToken });
      const responseData = response.data?.data || response.data;
      const authenticatedUser = responseData?.user;

      apiClient.setTokens({
        accessToken: responseData?.accessToken,
        refreshToken: responseData?.refreshToken,
        user: authenticatedUser,
      });

      const defaultRole = authenticatedUser?.roles?.find((r) => r !== 'customer') || 'customer';
      setAuthState({
        user: authenticatedUser,
        loading: false,
        activeRole: defaultRole,
      });
      localStorage.setItem('bd_active_role', defaultRole);

      return { ...response.data, user: authenticatedUser };
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Google sign-in failed';
      throw new Error(message);
    }
  };

  // 5. Logout
  const logout = async () => {
    try {
      const refreshToken = apiClient.getRefreshToken();
      await apiClient.post('/api/auth/logout', refreshToken ? { refreshToken } : {});
    } catch (e) {
      console.error('Logout error:', e);
    } finally {
      setAuthState({
        user: null,
        loading: false,
        activeRole: 'customer',
        isBanned: false,
        bannedMessage: '',
      });
      apiClient.clearTokens();
      localStorage.removeItem('bd_active_role');
    }
  };

  const refreshUser = async () => {
    const response = await apiClient.get('/api/auth/me');
    const currentUser = response.data?.data?.user;
    if (currentUser) {
      apiClient.setTokens({ user: currentUser });
      setAuthState((prev) => ({ ...prev, user: currentUser }));
    }
    return currentUser;
  };

  const setUser = (nextUser) => {
    if (nextUser) {
      apiClient.setTokens({ user: nextUser });
    }
    setAuthState((prev) => ({ ...prev, user: nextUser || null }));
  };

  return {
    user,
    loading,
    isAuthenticated: Boolean(user),
    activeRole,
    switchRole,
    isBanned,
    bannedMessage,
    clearBanned,
    apiClient,
    loginWithPassword,
    sendOtp,
    verifyOtp,
    loginWithGoogle,
    logout,
    refreshUser,
    setUser,
  };
}

export default authAtom;
