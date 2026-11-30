import React, { createContext, useState, useEffect, useRef, useCallback, useContext } from 'react';
import api from '../services/api';
import { SettingsContext } from './SettingsContext';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const { settings } = useContext(SettingsContext);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sessionMessage, setSessionMessage] = useState(null);

  const inactivityTimerRef = useRef(null);
  const sessionTimeoutMinutes = settings?.session_timeout || 60;

  const logout = useCallback((msg = null) => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setError(null);
    if (msg) {
      setSessionMessage(msg);
    }
  }, []);

  // System Settings Dynamic Inactivity Auto-Logout Mechanism
  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }

    if (token && user) {
      const limitMs = sessionTimeoutMinutes * 60 * 1000;
      inactivityTimerRef.current = setTimeout(() => {
        console.warn(`User inactive for ${sessionTimeoutMinutes} minutes. Triggering automatic logout.`);
        logout("Session expired due to inactivity.");
      }, limitMs);
    }
  }, [token, user, logout, sessionTimeoutMinutes]);

  useEffect(() => {
    if (!token || !user) {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      return;
    }

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    const handleUserActivity = () => {
      resetInactivityTimer();
    };

    events.forEach(event => window.addEventListener(event, handleUserActivity));
    resetInactivityTimer();

    return () => {
      events.forEach(event => window.removeEventListener(event, handleUserActivity));
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    };
  }, [token, user, resetInactivityTimer]);

  // Initial Auth Check & Token Validation
  useEffect(() => {
    const initializeAuth = async () => {
      if (token) {
        try {
          const res = await api.get('/auth/me');
          if (res.data.user.status === 'Inactive') {
            logout("Your account is disabled. Please contact your system administrator.");
          } else {
            setUser(res.data.user);
          }
        } catch (err) {
          console.error("Token validation failed, logging out...", err);
          const msg = err.response?.status === 403 
            ? "Your account is disabled. Please contact your system administrator."
            : "Session expired or invalid token. Please log in again.";
          logout(msg);
        }
      }
      setLoading(false);
    };

    initializeAuth();
  }, [token, logout]);

  // Global Axios Interceptor for 401 & 403 Session Revocation
  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      response => response,
      err => {
        if (err.response && (err.response.status === 401 || err.response.status === 403)) {
          const msg = err.response.data?.message || (err.response.status === 403 
            ? "Access Denied / Account Disabled." 
            : "Session expired.");
          if (user) {
            logout(msg);
          }
        }
        return Promise.reject(err);
      }
    );

    return () => {
      api.interceptors.response.eject(interceptor);
    };
  }, [user, logout]);

  const login = async (identifier, password) => {
    setLoading(true);
    setError(null);
    setSessionMessage(null);
    try {
      const res = await api.post('/auth/login', { identifier, password });
      const { token: receivedToken, user: receivedUser } = res.data;
      localStorage.setItem('token', receivedToken);
      setToken(receivedToken);
      setUser(receivedUser);
      setLoading(false);
      return receivedUser;
    } catch (err) {
      setLoading(false);
      const errMsg = err.response?.data?.message || (
        !err.response || err.code === 'ERR_NETWORK' 
          ? 'Cannot connect to backend server. Please verify the backend is running.'
          : 'Login failed. Please check credentials.'
      );
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const adminLogin = async (identifier, password) => {
    setLoading(true);
    setError(null);
    setSessionMessage(null);
    try {
      const res = await api.post('/auth/admin-login', { identifier, password });
      const { token: receivedToken, user: receivedUser } = res.data;
      localStorage.setItem('token', receivedToken);
      setToken(receivedToken);
      setUser(receivedUser);
      setLoading(false);
      return receivedUser;
    } catch (err) {
      setLoading(false);
      const errMsg = err.response?.data?.message || (
        !err.response || err.code === 'ERR_NETWORK' 
          ? 'Cannot connect to backend server. Please verify the backend is running.'
          : 'Admin login failed. Please check credentials.'
      );
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const register = async (username, email, password, role = 'employee', department = 'General', position = 'Staff') => {
    setLoading(true);
    setError(null);
    setSessionMessage(null);
    try {
      const res = await api.post('/auth/register', {
        username,
        email,
        password,
        role,
        department,
        position
      });
      const { token: receivedToken, user: receivedUser } = res.data;
      localStorage.setItem('token', receivedToken);
      setToken(receivedToken);
      setUser(receivedUser);
      setLoading(false);
      return receivedUser;
    } catch (err) {
      setLoading(false);
      const errMsg = err.response?.data?.message || 'Registration failed. Try again.';
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const changePassword = async (old_password, new_password) => {
    try {
      const res = await api.post('/auth/change-password', { old_password, new_password });
      return res.data.message;
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to change password.';
      throw new Error(errMsg);
    }
  };

  const googleLogin = async (credentialData) => {
    setLoading(true);
    setError(null);
    setSessionMessage(null);
    try {
      const payload = typeof credentialData === 'string' ? { credential: credentialData } : credentialData;
      const res = await api.post('/auth/google-login', payload);
      const { token: receivedToken, user: receivedUser } = res.data;
      localStorage.setItem('token', receivedToken);
      setToken(receivedToken);
      setUser(receivedUser);
      setLoading(false);
      return receivedUser;
    } catch (err) {
      setLoading(false);
      const errMsg = err.response?.data?.message || 'Google Sign-In failed. Please try again.';
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        token,
        setToken,
        loading,
        error,
        sessionMessage,
        setSessionMessage,
        login,
        adminLogin,
        register,
        googleLogin,
        logout,
        changePassword,
        setError
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
