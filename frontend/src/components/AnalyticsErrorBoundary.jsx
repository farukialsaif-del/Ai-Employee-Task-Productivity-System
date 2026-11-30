import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

class AnalyticsErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Analytics ErrorBoundary caught an exception:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-panel" style={{
          padding: '32px 24px',
          borderRadius: '20px',
          margin: '20px 0',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          background: 'rgba(239, 68, 68, 0.05)',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px'
        }}>
          <AlertTriangle size={36} color="var(--danger)" />
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>
            {this.props.title || 'Analytics Module Encountered an Issue'}
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0, maxWidth: '500px' }}>
            {this.state.error?.message || 'An unexpected rendering error occurred while compiling analytics data.'}
          </p>
          <button
            onClick={this.handleReset}
            className="btn btn-secondary"
            style={{
              marginTop: '8px',
              padding: '8px 16px',
              fontSize: '0.8125rem',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <RefreshCw size={14} /> Retry Loading Analytics
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default AnalyticsErrorBoundary;
