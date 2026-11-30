import React, { createContext, useState, useCallback, useContext } from 'react';
import { CheckCircle, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export const ToastContext = createContext();

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'success', title = null) => {
    if (!message) return;
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newToast = {
      id,
      message,
      type: type === 'danger' ? 'error' : type,
      title,
      timestamp: Date.now()
    };

    setToasts(prev => {
      // Prevent exact duplicate active toast messages within 2 seconds
      const exists = prev.some(t => t.message === message && (Date.now() - t.timestamp < 2000));
      if (exists) return prev;
      return [newToast, ...prev.slice(0, 4)]; // Max 5 active toasts
    });

    setTimeout(() => {
      removeToast(id);
    }, 5000);
  }, [removeToast]);

  const getIcon = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle size={20} color="#22c55e" style={{ flexShrink: 0 }} />;
      case 'error':
      case 'danger':
        return <AlertCircle size={20} color="#ef4444" style={{ flexShrink: 0 }} />;
      case 'warning':
        return <AlertTriangle size={20} color="#f59e0b" style={{ flexShrink: 0 }} />;
      default:
        return <Info size={20} color="#3b82f6" style={{ flexShrink: 0 }} />;
    }
  };

  const getBorderColor = (type) => {
    switch (type) {
      case 'success': return '#22c55e';
      case 'error':
      case 'danger': return '#ef4444';
      case 'warning': return '#f59e0b';
      default: return '#3b82f6';
    }
  };

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}

      {/* Global Foreground Toast Notification Portal Container */}
      <div style={{
        position: 'fixed',
        top: '24px',
        right: '24px',
        zIndex: 9999999,
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        pointerEvents: 'none',
        maxWidth: '420px',
        width: 'calc(100vw - 48px)',
        boxSizing: 'border-box'
      }}>
        {toasts.map(toast => (
          <div
            key={toast.id}
            className="glass-panel"
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              padding: '14px 18px',
              borderRadius: '16px',
              background: 'rgba(15, 23, 42, 0.96)',
              color: '#f8fafc',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.15)',
              borderLeft: `5px solid ${getBorderColor(toast.type)}`,
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              animation: 'toastSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
              wordBreak: 'break-word',
              lineHeight: 1.4
            }}
          >
            {getIcon(toast.type)}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {toast.title && (
                <div style={{ fontWeight: 800, fontSize: '0.875rem', color: '#ffffff' }}>
                  {toast.title}
                </div>
              )}
              <div style={{ fontSize: '0.8125rem', color: 'rgba(248, 250, 252, 0.95)', fontWeight: 500 }}>
                {toast.message}
              </div>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              style={{
                background: 'none',
                border: 'none',
                color: 'rgba(255, 255, 255, 0.7)',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
                flexShrink: 0,
                transition: 'color 0.2s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.color = '#fff'}
              onMouseLeave={(e) => e.currentTarget.style.color = 'rgba(255, 255, 255, 0.7)'}
              title="Close Notification"
            >
              <X size={18} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    return { showToast: (msg) => console.log('Toast:', msg) };
  }
  return context;
};
