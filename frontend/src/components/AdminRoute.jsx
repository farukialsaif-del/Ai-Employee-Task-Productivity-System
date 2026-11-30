import React, { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

const AdminRoute = ({ children }) => {
  const { user, loading, setSessionMessage } = useContext(AuthContext);

  if (loading) {
    return (
      <div style={{
        display: 'flex', 
        height: '100vh', 
        alignItems: 'center', 
        justifyContent: 'center',
        flexDirection: 'column',
        gap: '16px'
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '4px solid rgba(255,255,255,0.1)',
          borderTopColor: 'var(--primary)',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <p style={{ color: 'var(--text-secondary)' }}>Checking role privileges...</p>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Security Requirement: Block Non-Admin access to Admin pages & display Unauthorized message
  if (user.role !== 'admin') {
    if (setSessionMessage) {
      setSessionMessage('Unauthorized Access (403 Forbidden): Only administrators are permitted to view Admin pages.');
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default AdminRoute;
