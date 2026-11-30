import React, { createContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

export const SettingsContext = createContext();

export const SettingsProvider = ({ children }) => {
  const [settings, setSettings] = useState({
    company_name: 'PROD-ADAPT Enterprise',
    company_logo: null,
    theme: 'glassmorphism',
    language: 'en',
    session_timeout: 60,
    password_policy: {
      min_length: 8,
      require_uppercase: true,
      require_digit: true,
      require_special: true
    },
    notifications: {
      email_alerts: true,
      socket_alerts: true,
      desktop_alerts: true
    }
  });
  const [loadingSettings, setLoadingSettings] = useState(true);

  const applyTheme = useCallback((themeName) => {
    const root = document.documentElement;
    root.setAttribute('data-theme', themeName || 'glassmorphism');

    // Apply custom style variables based on active theme
    if (themeName === 'light') {
      document.body.classList.add('theme-light');
      document.body.classList.remove('theme-dark', 'theme-glassmorphism');
    } else if (themeName === 'dark') {
      document.body.classList.add('theme-dark');
      document.body.classList.remove('theme-light', 'theme-glassmorphism');
    } else {
      document.body.classList.add('theme-glassmorphism');
      document.body.classList.remove('theme-light', 'theme-dark');
    }
  }, []);

  const applyBranding = useCallback((companyName) => {
    if (companyName) {
      document.title = companyName;
    }
  }, []);

  const fetchPublicSettings = useCallback(async () => {
    try {
      const res = await api.get('/settings/public');
      if (res.data && res.data.settings) {
        const fetched = res.data.settings;
        setSettings(prev => ({
          ...prev,
          ...fetched,
          password_policy: { ...prev.password_policy, ...(fetched.password_policy || {}) },
          notifications: { ...prev.notifications, ...(fetched.notifications || {}) }
        }));
        if (fetched.theme) applyTheme(fetched.theme);
        if (fetched.company_name) applyBranding(fetched.company_name);
      }
    } catch (err) {
      console.warn("Using default system settings due to fetch fallback:", err);
    } finally {
      setLoadingSettings(false);
    }
  }, [applyTheme, applyBranding]);

  useEffect(() => {
    fetchPublicSettings();
  }, [fetchPublicSettings]);

  const updateSettingsLocally = (newSettings) => {
    setSettings(prev => {
      const updated = {
        ...prev,
        ...newSettings,
        password_policy: { ...prev.password_policy, ...(newSettings.password_policy || {}) },
        notifications: { ...prev.notifications, ...(newSettings.notifications || {}) }
      };
      if (updated.theme) applyTheme(updated.theme);
      if (updated.company_name) applyBranding(updated.company_name);
      return updated;
    });
  };

  const refreshSettings = async () => {
    await fetchPublicSettings();
  };

  return (
    <SettingsContext.Provider
      value={{
        settings,
        loadingSettings,
        refreshSettings,
        updateSettingsLocally
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};
