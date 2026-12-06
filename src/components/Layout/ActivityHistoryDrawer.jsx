import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  X,
  Maximize2,
  Minimize2,
  Calendar,
  Search,
  RefreshCw,
  PlusCircle,
  Edit3,
  Trash2,
  Upload,
  Clock,
  User
} from 'lucide-react';
import { activityLogService } from '../../services/activityLogService';

const ACTION_BADGE_MAP = {
  CREATE: { label: 'Created', bg: '#dcfce7', color: '#15803d', border: '#86efac', icon: PlusCircle },
  UPDATE: { label: 'Updated', bg: '#dbeafe', color: '#1d4ed8', border: '#93c5fd', icon: Edit3 },
  DELETE: { label: 'Deleted', bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5', icon: Trash2 },
  BULK_IMPORT: { label: 'Bulk Import', bg: '#f3e8ff', color: '#7e22ce', border: '#d8b4fe', icon: Upload },
  BULK_DELETE: { label: 'Bulk Delete', bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', icon: Trash2 }
};

export const ActivityHistoryDrawer = ({ isOpen, onClose }) => {
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFullView, setIsFullView] = useState(false);
  const [dateRangeFilter, setDateRangeFilter] = useState('ALL'); // 'ALL' | 'TODAY' | 'WEEK' | 'MONTH'
  const [specificDate, setSpecificDate] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const data = await activityLogService.listActivities();
      setLogs(data);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen]);

  useEffect(() => {
    const onNewLog = () => {
      if (isOpen) fetchLogs();
    };
    window.addEventListener('omlv-activity-logged', onNewLog);
    return () => window.removeEventListener('omlv-activity-logged', onNewLog);
  }, [isOpen]);

  const filteredLogs = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    return logs.filter(item => {
      const createdAt = item.createdAt ? new Date(item.createdAt) : null;
      const itemDateStr = item.createdAt ? String(item.createdAt).slice(0, 10) : '';

      if (specificDate) {
        if (itemDateStr !== specificDate) return false;
      } else if (dateRangeFilter === 'TODAY') {
        if (itemDateStr !== todayStr) return false;
      } else if (dateRangeFilter === 'WEEK' && createdAt) {
        const diffDays = (now - createdAt) / (1000 * 60 * 60 * 24);
        if (diffDays > 7) return false;
      } else if (dateRangeFilter === 'MONTH' && createdAt) {
        const diffDays = (now - createdAt) / (1000 * 60 * 60 * 24);
        if (diffDays > 30) return false;
      }

      if (actionFilter !== 'ALL' && (item.action || '').toUpperCase() !== actionFilter) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${item.module || ''} ${item.title || ''} ${item.details || ''} ${item.userName || ''} ${item.action || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [logs, dateRangeFilter, specificDate, actionFilter, searchQuery]);

  if (!isOpen) return null;

  const formatTimestamp = (iso) => {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return iso;
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.45)',
        backdropFilter: 'blur(2px)',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'flex-end'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          width: isFullView ? '100vw' : '460px',
          maxWidth: '100vw',
          height: '100vh',
          background: 'var(--bg-surface, #ffffff)',
          color: 'var(--text-primary, #0f172a)',
          boxShadow: '-8px 0 30px rgba(0, 0, 0, 0.18)',
          display: 'flex',
          flexDirection: 'column',
          transition: 'width 0.2s ease'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-color, #e2e8f0)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            background: 'var(--bg-app, #f8fafc)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bell size={18} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800 }}>Activity &amp; Audit History</h2>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted, #64748b)' }}>
                {filteredLogs.length} of {logs.length} recorded actions
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={fetchLogs}
              title="Refresh History"
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color, #cbd5e1)',
                background: 'var(--bg-surface, #ffffff)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--text-primary, #0f172a)'
              }}
            >
              <RefreshCw size={13} />
            </button>

            <button
              type="button"
              onClick={() => setIsFullView(prev => !prev)}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #bfdbfe',
                background: '#eff6ff',
                color: '#1d4ed8',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 700
              }}
            >
              {isFullView ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              <span>{isFullView ? 'Side View' : 'Full View'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '6px',
                borderRadius: '8px',
                border: '1px solid var(--border-color, #e2e8f0)',
                background: 'var(--bg-surface, #ffffff)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary, #475569)'
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div
          style={{
            padding: '12px 20px',
            borderBottom: '1px solid var(--border-color, #e2e8f0)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            background: 'var(--bg-surface, #ffffff)'
          }}
        >
          {/* Quick Date Range Pills + Specific Date */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { id: 'ALL', label: 'All' },
              { id: 'TODAY', label: 'Today' },
              { id: 'WEEK', label: '1 Week' },
              { id: 'MONTH', label: '1 Month' }
            ].map(tab => {
              const active = !specificDate && dateRangeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSpecificDate('');
                    setDateRangeFilter(tab.id);
                  }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '999px',
                    border: active ? '1px solid #2563eb' : '1px solid var(--border-color, #cbd5e1)',
                    background: active ? '#2563eb' : 'var(--bg-app, #f8fafc)',
                    color: active ? '#ffffff' : 'var(--text-secondary, #475569)',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {tab.label}
                </button>
              );
            })}

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginLeft: 'auto' }}>
              <Calendar size={13} style={{ color: 'var(--text-muted, #64748b)' }} />
              <input
                type="date"
                value={specificDate}
                onChange={(e) => setSpecificDate(e.target.value)}
                title="Filter by specific date"
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  fontSize: '12px',
                  background: 'var(--bg-app, #f8fafc)',
                  color: 'var(--text-primary, #0f172a)'
                }}
              />
              {specificDate && (
                <button
                  type="button"
                  onClick={() => setSpecificDate('')}
                  style={{ fontSize: '11px', color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Search & Action Type */}
          <div style={{ display: 'grid', gridTemplateColumns: isFullView ? '2fr 1fr' : '1.4fr 1fr', gap: '8px' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', color: 'var(--text-muted, #64748b)' }} />
              <input
                type="text"
                placeholder="Search module, action, user..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 10px 7px 30px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color, #cbd5e1)',
                  fontSize: '12.5px',
                  background: 'var(--bg-app, #f8fafc)',
                  color: 'var(--text-primary, #0f172a)'
                }}
              />
            </div>

            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              style={{
                padding: '7px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color, #cbd5e1)',
                fontSize: '12.5px',
                background: 'var(--bg-app, #f8fafc)',
                color: 'var(--text-primary, #0f172a)'
              }}
            >
              <option value="ALL">All Actions</option>
              <option value="CREATE">Created</option>
              <option value="UPDATE">Updated</option>
              <option value="DELETE">Deleted</option>
              <option value="BULK_IMPORT">Bulk Import</option>
              <option value="BULK_DELETE">Bulk Delete</option>
            </select>
          </div>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: isFullView ? '20px 28px' : '14px 20px' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted, #64748b)', fontSize: '13px' }}>
              Loading activity history...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-muted, #64748b)', fontSize: '13px' }}>
              No activity logs found for the selected filter.
            </div>
          ) : isFullView ? (
            <div style={{ border: '1px solid var(--border-color, #e2e8f0)', borderRadius: '10px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-app, #f8fafc)', borderBottom: '1px solid var(--border-color, #e2e8f0)', textAlign: 'left' }}>
                    <th style={{ padding: '10px 14px', fontWeight: 700 }}>Date &amp; Time</th>
                    <th style={{ padding: '10px 14px', fontWeight: 700 }}>Action</th>
                    <th style={{ padding: '10px 14px', fontWeight: 700 }}>Module / Page</th>
                    <th style={{ padding: '10px 14px', fontWeight: 700 }}>Activity Summary</th>
                    <th style={{ padding: '10px 14px', fontWeight: 700 }}>Performed By</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log, idx) => {
                    const meta = ACTION_BADGE_MAP[log.action] || ACTION_BADGE_MAP.CREATE;
                    const Icon = meta.icon;
                    return (
                      <tr key={log.id || idx} style={{ borderBottom: '1px solid var(--border-color, #e2e8f0)' }}>
                        <td style={{ padding: '10px 14px', whiteSpace: 'nowrap', color: 'var(--text-secondary, #475569)', fontSize: '12px' }}>
                          {formatTimestamp(log.createdAt)}
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '3px 9px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 700,
                            background: meta.bg,
                            color: meta.color,
                            border: `1px solid ${meta.border}`
                          }}>
                            <Icon size={12} />
                            {meta.label}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px', fontWeight: 700 }}>{log.module}</td>
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ fontWeight: 600 }}>{log.title}</div>
                          {log.details && <div style={{ fontSize: '12px', color: 'var(--text-muted, #64748b)', marginTop: '2px' }}>{log.details}</div>}
                        </td>
                        <td style={{ padding: '10px 14px', fontSize: '12.5px', fontWeight: 600 }}>
                          {log.userName || 'Admin'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filteredLogs.map((log, idx) => {
                const meta = ACTION_BADGE_MAP[log.action] || ACTION_BADGE_MAP.CREATE;
                const Icon = meta.icon;
                return (
                  <div
                    key={log.id || idx}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color, #e2e8f0)',
                      background: 'var(--bg-app, #f8fafc)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        background: meta.bg,
                        color: meta.color,
                        border: `1px solid ${meta.border}`
                      }}>
                        <Icon size={11} />
                        {meta.label}
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb', background: '#eff6ff', padding: '2px 8px', borderRadius: '6px' }}>
                        {log.module}
                      </span>
                    </div>

                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #0f172a)' }}>
                      {log.title}
                    </div>
                    {log.details && (
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary, #475569)' }}>
                        {log.details}
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted, #64748b)', marginTop: '2px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <User size={11} /> {log.userName || 'Admin'}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={11} /> {formatTimestamp(log.createdAt)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
