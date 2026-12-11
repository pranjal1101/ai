import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { setUnauthorizedHandler } from '../services/api';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../services/authService';

const AuthContext = createContext(null);

// Deduplicates initial /auth/me check across React StrictMode double-mounts
let initialSessionPromise = null;

function restoreSessionOnce() {
  if (!initialSessionPromise) {
    initialSessionPromise = fetchCurrentUser().finally(() => {
      initialSessionPromise = null;
    });
  }
  return initialSessionPromise;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');
  const hadActiveUserRef = useRef(false);

  useEffect(() => {
    hadActiveUserRef.current = Boolean(user);
  }, [user]);

  useEffect(() => {
    let cancelled = false;

    restoreSessionOnce()
      .then((payload) => {
        if (cancelled) return;
        setUser(payload?.data?.user || null);
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
      })
      .finally(() => {
        if (cancelled) return;
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((errorData) => {
      if (hadActiveUserRef.current) {
        setSessionNotice(
          errorData?.message || 'Your session has expired. Please sign in again.'
        );
      }
      setUser(null);
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const payload = await loginUser(credentials);
    const authenticatedUser = payload?.data?.user || null;
    setUser(authenticatedUser);
    setSessionNotice('');
    return authenticatedUser;
  }, []);

  const register = useCallback(async (registrationData) => {
    const payload = await registerUser(registrationData);
    const authenticatedUser = payload?.data?.user || null;
    setUser(authenticatedUser);
    setSessionNotice('');
    return authenticatedUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setSessionNotice('');
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const payload = await fetchCurrentUser();
      const currentUser = payload?.data?.user || null;
      setUser(currentUser);
      return currentUser;
    } catch (error) {
      if (error?.response?.status === 401) {
        if (hadActiveUserRef.current) {
          setSessionNotice(
            error.response?.data?.message ||
              'Your session has expired. Please sign in again.'
          );
        }
        setUser(null);
      }
      throw error;
    }
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice('');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        sessionNotice,
        login,
        register,
        logout,
        refreshUser,
        clearSessionNotice,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContext;
