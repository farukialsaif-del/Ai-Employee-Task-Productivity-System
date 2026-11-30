import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../services/api';
import {
  FileText,
  Download,
  Filter,
  Calendar,
  Users,
  Briefcase,
  TrendingUp,
  BarChart2,
  CheckSquare,
  ArrowLeft,
  RefreshCw,
  FileSpreadsheet,
  FileDown
} from 'lucide-react';

import AnalyticsErrorBoundary from '../components/AnalyticsErrorBoundary';

const Reports = () => {
  const navigate = useNavigate();
  const [reportType, setReportType] = useState('employee'); // employee, task, department, performance, monthly, weekly
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedEmp, setSelectedEmp] = useState('all');
  const [selectedDept, setSelectedDept] = useState('all');

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);

  const fetchMetadata = useCallback(async () => {
    try {
      const res = await api.get('/admin/employees');
      const empList = res.data.employees || [];
      setEmployees(empList);
      
      const depts = Array.from(new Set(empList.map(e => e.department).filter(Boolean)));
      setDepartments(depts);
    } catch (err) {
      console.error("Failed to load report metadata:", err);
    }
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        type: reportType,
        start_date: startDate || '',
        end_date: endDate || '',
        employee_id: selectedEmp,
        department: selectedDept
      });
      const res = await api.get(`/reports/generate?${params.toString()}`);
      setReportData(res.data);
    } catch (err) {
      console.error("Failed to generate report:", err);
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate, selectedEmp, selectedDept]);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Real-Time Socket Connection for Auto Live Updates
  useEffect(() => {
    const getSocketUrl = () => {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      return apiUrl.replace(/\/api\/?$/, '');
    };
    const socket = io(getSocketUrl(), { transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      console.log('Reports center connected to real-time SocketIO');
    });

    socket.on('system_update', (event) => {
      console.log('Real-time system update event received in Reports:', event);
      fetchReport();
      fetchMetadata();
    });

    socket.on('system_notification', (data) => {
      console.log('Real-time notification event received in Reports:', data);
      fetchReport();
    });

    return () => {
      socket.disconnect();
    };
  }, [fetchReport, fetchMetadata]);

  const handleExport = async (format) => {
    setExportLoading(true);
    try {
      const params = new URLSearchParams({
        type: reportType,
        start_date: startDate || '',
        end_date: endDate || '',
        employee_id: selectedEmp,
        department: selectedDept
      });

      const response = await api.get(`/reports/export/${format}?${params.toString()}`, {
        responseType: 'blob'
      });

      const mimeTypes = {
        csv: 'text/csv',
        excel: 'application/vnd.ms-excel',
        pdf: 'application/pdf'
      };

      const blob = new Blob([response.data], { type: mimeTypes[format] || 'application/octet-stream' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const fileExt = format === 'excel' ? 'csv' : format;
      link.setAttribute('download', `${reportType}_report.${fileExt}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export report:", err);
      alert("Export failed. Please verify your permissions and try again.");
    } finally {
      setExportLoading(false);
    }
  };

  return (
    <AnalyticsErrorBoundary title="Reports & Analytics Center Error" onReset={fetchReport}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px 60px' }}>
        
        {/* Top Bar Header */}
        <div style={{ margin: '30px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button onClick={() => navigate('/admin')} className="btn btn-secondary" style={{ padding: '8px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ArrowLeft size={16} /> Back to Dashboard
            </button>
            <div>
              <h1 className="gradient-text glow-text-primary" style={{ fontSize: '1.85rem', margin: 0, fontWeight: 800 }}>
                System Reports & Analytics Center
              </h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
                Generate, filter, and export employee productivity, deliverables, and department execution reports (Live Auto-Syncing)
              </p>
            </div>
          </div>

          {/* One-Click Export Actions */}
          <div style={{ display: 'flex', gap: '10px' }}>
            <button 
              onClick={() => handleExport('csv')} 
              disabled={exportLoading}
              className="btn btn-secondary" 
              style={{ padding: '8px 14px', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '6px', borderRadius: '10px' }}
            >
              <FileText size={14} color="var(--primary)" /> {exportLoading ? 'Exporting...' : 'Export CSV'}
            </button>
            <button 
              onClick={() => handleExport('excel')} 
              disabled={exportLoading}
              className="btn btn-secondary" 
              style={{ padding: '8px 14px', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '6px', borderRadius: '10px' }}
            >
              <FileSpreadsheet size={14} color="var(--success)" /> {exportLoading ? 'Exporting...' : 'Export Excel'}
            </button>
            <button 
              onClick={() => handleExport('pdf')} 
              disabled={exportLoading}
              className="btn btn-primary" 
              style={{ padding: '8px 16px', fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: '6px', borderRadius: '10px' }}
            >
              <FileDown size={14} /> {exportLoading ? 'Exporting...' : 'Export PDF'}
            </button>
          </div>
        </div>

        {/* 6 Report Type Tabs */}
        <div className="segmented-tabs-bar" style={{ marginBottom: '26px' }}>
          {[
            { id: 'employee', label: 'Employee Report', icon: Users },
            { id: 'task', label: 'Task Report', icon: Briefcase },
            { id: 'department', label: 'Department Report', icon: BarChart2 },
            { id: 'performance', label: 'Performance Report', icon: TrendingUp },
            { id: 'monthly', label: 'Monthly Report', icon: Calendar },
            { id: 'weekly', label: 'Weekly Report', icon: CheckSquare }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setReportType(tab.id)}
                className={`segmented-tab-item ${reportType === tab.id ? 'active' : ''}`}
              >
                <Icon size={16} /> {tab.label}
              </button>
            );
          })}
        </div>

        {/* Multi-Criteria Filters Bar */}
        <div className="glass-panel" style={{ padding: '20px', borderRadius: '16px', marginBottom: '24px', border: '1px solid var(--border-color)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={14} color="var(--primary)" /> FILTER REPORT DATA
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
            
            {/* Start Date */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Start Date</label>
              <input
                type="date"
                className="form-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{ fontSize: '0.8125rem' }}
              />
            </div>

            {/* End Date */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>End Date</label>
              <input
                type="date"
                className="form-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{ fontSize: '0.8125rem' }}
              />
            </div>

            {/* Employee Filter */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Filter Employee</label>
              <select
                className="form-input"
                value={selectedEmp}
                onChange={(e) => setSelectedEmp(e.target.value)}
                style={{ fontSize: '0.8125rem', background: 'rgba(15, 23, 42, 0.9)' }}
              >
                <option value="all">All Employees</option>
                {employees.map((e, idx) => (
                  <option key={e.id || e._id || idx} value={e.id || e._id}>{e.fullname || e.username}</option>
                ))}
              </select>
            </div>

            {/* Department Filter */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Filter Department</label>
              <select
                className="form-input"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                style={{ fontSize: '0.8125rem', background: 'rgba(15, 23, 42, 0.9)' }}
              >
                <option value="all">All Departments</option>
                {departments.map((dept, idx) => (
                  <option key={idx} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Report Data Preview Card */}
        <div className="glass-panel" style={{ padding: '24px', borderRadius: '20px' }}>
          {loading ? (
            <div style={{ display: 'flex', height: '240px', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{
                width: '32px',
                height: '32px',
                border: '3px solid rgba(255,255,255,0.1)',
                borderTopColor: 'var(--primary)',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
              }} />
            </div>
          ) : reportData && reportData.data && reportData.data.length > 0 ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>{reportData.title}</h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Showing {reportData.data.length} records • Generated: {reportData.generated_at ? reportData.generated_at.split('T')[0] : ''}
                </span>
              </div>

              <div className="saas-table-container">
                <table className="saas-table">
                  <thead>
                    <tr>
                      {(reportData.columns || []).map((col, idx) => (
                        <th key={idx}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.data.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {Object.values(row || {}).map((val, cIdx) => (
                          <td key={cIdx} style={{ fontWeight: cIdx === 0 ? 700 : 400 }}>
                            {typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>No data matching the selected filter criteria.</p>
            </div>
          )}
        </div>

        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </AnalyticsErrorBoundary>
  );
};

export default Reports;

