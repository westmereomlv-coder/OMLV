import React, { useEffect, useState } from 'react';
import styles from './Topbar.module.css';
import {
  Bell,
  Sun,
  Moon,
  ChevronRight,
  LogOut,
  Calendar,
  AlertCircle,
  Database,
  CloudCheck,
  Loader2,
  Menu,
  Truck,
  Users,
  ShieldCheck,
  MessageSquare,
  Info,
  ArrowDownToLine,
  ArrowUpFromLine,
  Lightbulb,
  FileDown,
  FileSpreadsheet,
  FileText
} from 'lucide-react';
import { isFirebaseConfigured } from '../../config/firebase';
import { loadingTracker } from '../../services/loadingTracker';
import { RightDetailsDrawer } from '../Common/RightDetailsDrawer';
import { getPageGuide } from '../../data/pageGuideData';
import { downloadExcelQuickReport, downloadPdfQuickReport } from '../../utils/quickReportExport';

export const Topbar = ({
  category,
  title,
  theme,
  onToggleTheme,
  financialYear,
  onChangeFinancialYear,
  onOpenDueModal,
  onSeedData,
  isSeeding = false,
  currentUser,
  onLogout,
  onToggleMobileMenu,
  onNavigate,
  activePage,
  onOpenActivityHistory,
  hideMobileSubBar = false
}) => {
  const [activity, setActivity] = useState(() => loadingTracker.getSnapshot());
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportMode, setReportMode] = useState('monthly'); // 'monthly' | 'annual' | 'range' | 'all'
  const [reportMonth, setReportMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [reportYear, setReportYear] = useState(() => String(new Date().getFullYear()));
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');
  const [reportBusy, setReportBusy] = useState('');
  const [reportMsg, setReportMsg] = useState('');
  const pageGuide = getPageGuide(activePage);
  const isMasterPage =
    String(category || '').toLowerCase().includes('master') ||
    ['company-master', 'employee-master', 'tt-master', 'plant-master', 'depo-master', 'ro-master', 'reliance-ro-master', 'customer-master', 'vendor-master', 'account-ledger', 'freight-master', 'reliance-freight-master', 'bank-master', 'salary-master', 'menu-adjustment', 'whatsapp-api-master', 'create-user'].includes(activePage);

  const handleRunReport = async (type) => {
    setReportBusy(type);
    setReportMsg('');
    const opts = { mode: reportMode, month: reportMonth, year: reportYear, fromDate: reportFrom, toDate: reportTo };
    try {
      const count = type === 'pdf'
        ? await downloadPdfQuickReport(activePage, title, opts)
        : await downloadExcelQuickReport(activePage, title, opts);
      setReportMsg(`Downloaded ${count} record(s) as ${type.toUpperCase()}.`);
    } catch (err) {
      setReportMsg(err?.message || 'Unable to generate report.');
    } finally {
      setReportBusy('');
    }
  };

  useEffect(() => {
    return loadingTracker.subscribe(setActivity);
  }, []);

  return (
    <header className={styles.topbarContainer}>
      <div className={styles.topbar}>
        {/* Mobile Drawer Trigger & Breadcrumb Navigation */}
        <div className={styles.leftSection}>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={onToggleMobileMenu}
            aria-label="Open Navigation Drawer"
            title="Open Menu"
          >
            <Menu size={20} />
          </button>

          <div className={styles.breadcrumbs}>
            <span>Logiventure</span>
            <ChevronRight size={14} className={styles.separator} />
            {category && category !== 'Dashboard' && (
              <>
                <span>{category}</span>
                <ChevronRight size={14} className={styles.separator} />
              </>
            )}
            <span className={styles.breadcrumbActive}>{title}</span>
          </div>
        </div>

        {/* Action Controls & Profile */}
        <div className={styles.rightSection}>
          {/* Live Activity Sync Badge */}
          {activity.isBusy && (
            <div className={styles.activityBadge}>
              <Loader2 size={12} className="omlv-spin" />
              <span>{activity.isActionBusy ? (activity.currentActionLabel || 'Saving...') : 'Loading...'}</span>
            </div>
          )}

          {/* Quick Navigation Shortcuts */}
          {(!['Garage', 'Spare', 'Petrol Pump'].includes(currentUser?.role) || currentUser?.role === 'Super Administrator' || currentUser?.isSuperAdmin) && (
          <div className={styles.navShortcuts}>
            {!['Garage', 'Spare', 'Petrol Pump'].includes(currentUser?.role) && (
              <button
                type="button"
                className={`${styles.navShortcutBtn} ${activePage === 'daily-maintenance-chat' ? styles.navShortcutActive : ''}`}
                onClick={() => onNavigate && onNavigate('daily-maintenance-chat')}
                title="Open Daily Maintenance Team Chat"
              >
                <MessageSquare size={12} className={styles.navShortcutIcon} />
                <span className={styles.navShortcutFull}>Maint Chat</span>
                <span className={styles.navShortcutShort}>Chat</span>
              </button>
            )}

            {(currentUser?.role === 'Super Administrator' || currentUser?.isSuperAdmin) && (
              <>
                <button
                  type="button"
                  className={`${styles.navShortcutBtn} ${activePage === 'petrol-pump-management' ? styles.navShortcutActive : ''}`}
                  onClick={() => onNavigate && onNavigate('petrol-pump-management')}
                  title="Log Fuel Request & Petrol Pump Management"
                >
                  <Users size={12} className={styles.navShortcutIcon} />
                  <span className={styles.navShortcutFull}>Log Fuel Request</span>
                  <span className={styles.navShortcutShort}>Fuel</span>
                </button>

                <button
                  type="button"
                  className={`${styles.navShortcutBtn} ${activePage === 'tt-loading' ? styles.navShortcutActive : ''}`}
                  onClick={() => onNavigate && onNavigate('tt-loading')}
                  title="Open TT Loading"
                >
                  <Truck size={12} className={styles.navShortcutIcon} />
                  <span className={styles.navShortcutFull}>TT Loading</span>
                  <span className={styles.navShortcutShort}>Loading</span>
                </button>

                <button
                  type="button"
                  className={`${styles.navShortcutBtn} ${activePage === 'otp-verification' ? styles.navShortcutActive : ''}`}
                  onClick={() => onNavigate && onNavigate('otp-verification')}
                  title="OTP Verification & Passwords"
                >
                  <ShieldCheck size={12} className={styles.navShortcutIcon} />
                  <span className={styles.navShortcutFull}>OTP</span>
                  <span className={styles.navShortcutShort}>OTP</span>
                </button>
              </>
            )}
          </div>
          )}

          {/* 1-Click Master Data Seeder */}
          {onSeedData && (
            <button
              type="button"
              className={`${styles.iconBtn} ${styles.seedBtnDesktop}`}
              style={{ width: 'auto', padding: '0 10px', gap: '6px', fontSize: '12px', fontWeight: '600' }}
              onClick={onSeedData}
              disabled={isSeeding}
              title="Seed handwritten Companies, Sub-companies, and Freight Rates"
            >
              {isSeeding ? <Loader2 size={14} className="omlv-spin" style={{ color: 'var(--primary)' }} /> : <Database size={14} style={{ color: 'var(--primary)' }} />}
              <span className={styles.seedBtnText}>{isSeeding ? 'Seeding...' : 'Seed'}</span>
            </button>
          )}

          {/* Financial Year Selector */}
          <div className={`${styles.finYearWrapper} ${styles.finYearDesktop}`}>
            <Calendar size={13} style={{ color: 'var(--primary)' }} />
            <span className={styles.finYearLabel}>FY:</span>
            <select
              className={styles.finYearSelect}
              value={financialYear}
              onChange={(e) => onChangeFinancialYear(e.target.value)}
            >
              <option value="2024-2025">24-25</option>
              <option value="2025-2026">25-26</option>
              <option value="2026-2027">26-27</option>
            </select>
          </div>

          {/* Universal Report Button (All Non-Master Pages) */}
          {!isMasterPage && (
            <button
              type="button"
              className={`${styles.iconBtn} ${styles.seedBtnDesktop}`}
              style={{ width: 'auto', padding: '0 10px', gap: '5px', fontSize: '12px', fontWeight: 600, color: 'var(--success)', borderColor: 'var(--success-border)', background: 'var(--success-light)' }}
              onClick={() => {
                setReportMsg('');
                setIsReportOpen(true);
              }}
              title="Download Report (Monthly / Annual / Date Range)"
            >
              <FileDown size={14} />
              <span>Report</span>
            </button>
          )}

          {/* Page Info Guide Button (Opens Right-Side Drawer) */}
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setIsGuideOpen(true)}
            title="Page Info & Data Flow Guide"
            aria-label="Open Page Info Guide"
            style={{ color: 'var(--primary)' }}
          >
            <Info size={16} />
          </button>

          {/* Dark / Light Theme Toggle */}
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {/* Activity History Bell */}
          {onOpenActivityHistory && (
            <button
              type="button"
              className={styles.iconBtn}
              onClick={onOpenActivityHistory}
              title="Activity & Audit History"
              aria-label="Open Activity History"
              style={{ position: 'relative' }}
            >
              <Bell size={16} />
            </button>
          )}

          {/* User Profile */}
          <div className={styles.userProfile} title={`Logged in as ${currentUser?.name || currentUser?.displayName || 'PUPU'} (${currentUser?.role || 'Super Administrator'})`}>
            <div className={styles.userAvatar}>
              {(currentUser?.name || currentUser?.displayName || 'P')[0].toUpperCase()}
            </div>
            <div className={styles.userDetails}>
              <span className={styles.userName}>{currentUser?.name || currentUser?.displayName || 'PUPU'}</span>
              <span className={styles.userRole}>{currentUser?.role || 'Super Administrator'}</span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className={styles.logoutBtn}
              title="Sign Out / Switch User"
            >
              <LogOut size={15} />
            </button>
          </div>

          {/* Dedicated Mobile Logout Icon */}
          <button
            type="button"
            onClick={onLogout}
            className={styles.mobileLogoutBtn}
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>

      {/* Tier 2: Dedicated Mobile Breadcrumb & Page Title Strip */}
      {!hideMobileSubBar && (
        <div className={styles.mobileSubBar}>
          <div className={styles.mobileSubBreadcrumb}>
            <span className={styles.mobileSubCategory}>{category || 'MLV'}</span>
            <ChevronRight size={11} className={styles.mobileSubSeparator} />
            <span className={styles.mobileSubTitle}>{title}</span>
          </div>
        </div>
      )}

      {/* Right-Side Page Guide Drawer */}
      <RightDetailsDrawer
        open={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        title={title || 'Page Guide'}
        subtitle={`${category || 'OMLV'} • Quick info & data flow`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{
            padding: '14px 16px',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--primary-light)',
            border: '1px solid var(--primary-border)'
          }}>
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--primary)', marginBottom: '6px' }}>
              What This Page Does
            </div>
            <div style={{ fontSize: '13.5px', lineHeight: 1.55, color: 'var(--text-primary)', fontWeight: 500 }}>
              {pageGuide.purpose}
            </div>
          </div>

          <div style={{
            padding: '14px 16px',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--bg-surface-muted)',
            border: '1px solid var(--border-color)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--info)', marginBottom: '8px' }}>
              <ArrowDownToLine size={14} />
              <span>Where Data Comes From</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {(pageGuide.dataFrom || []).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div style={{
            padding: '14px 16px',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--bg-surface-muted)',
            border: '1px solid var(--border-color)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--success)', marginBottom: '8px' }}>
              <ArrowUpFromLine size={14} />
              <span>Where This Data Goes</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {(pageGuide.usedIn || []).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          {pageGuide.tips && pageGuide.tips.length > 0 && (
            <div style={{
              padding: '14px 16px',
              borderRadius: 'var(--radius-lg)',
              background: 'var(--warning-light)',
              border: '1px solid var(--warning-border)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--warning)', marginBottom: '8px' }}>
                <Lightbulb size={14} />
                <span>Quick Admin Tips</span>
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                {pageGuide.tips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </RightDetailsDrawer>

      {/* Right-Side Quick Report Download Drawer */}
      <RightDetailsDrawer
        open={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        title={`${title || 'Page'} — Report`}
        subtitle="Filter period & download as Excel Sheet or PDF"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
            {[
              { id: 'monthly', label: 'Monthly' },
              { id: 'annual', label: 'Annual' },
              { id: 'range', label: 'Date Range' },
              { id: 'all', label: 'All Data' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setReportMode(m.id)}
                className={`omlv-btn ${reportMode === m.id ? 'omlv-btn-primary' : ''}`}
                style={{ width: '100%' }}
              >
                {m.label}
              </button>
            ))}
          </div>

          {reportMode === 'monthly' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Select Month</label>
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => setReportMonth(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }}
              />
            </div>
          )}

          {reportMode === 'annual' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Select Year</label>
              <select
                value={reportYear}
                onChange={(e) => setReportYear(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }}
              >
                {['2024', '2025', '2026', '2027'].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          )}

          {reportMode === 'range' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>From Date</label>
                <input
                  type="date"
                  value={reportFrom}
                  onChange={(e) => setReportFrom(e.target.value)}
                  style={{ padding: '9px 10px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>To Date</label>
                <input
                  type="date"
                  value={reportTo}
                  onChange={(e) => setReportTo(e.target.value)}
                  style={{ padding: '9px 10px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--bg-surface-muted)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '6px' }}>
            <button
              type="button"
              disabled={Boolean(reportBusy)}
              onClick={() => handleRunReport('excel')}
              className="omlv-btn omlv-btn-primary"
              style={{ height: '42px', width: '100%' }}
            >
              {reportBusy === 'excel' ? <Loader2 size={16} className="omlv-spin" /> : <FileSpreadsheet size={16} />}
              <span>{reportBusy === 'excel' ? 'Generating Excel...' : 'Download Excel Sheet (.xlsx)'}</span>
            </button>
            <button
              type="button"
              disabled={Boolean(reportBusy)}
              onClick={() => handleRunReport('pdf')}
              className="omlv-btn"
              style={{ height: '42px', width: '100%', borderColor: 'var(--danger-border)', color: 'var(--danger)', background: 'var(--danger-light)' }}
            >
              {reportBusy === 'pdf' ? <Loader2 size={16} className="omlv-spin" /> : <FileText size={16} />}
              <span>{reportBusy === 'pdf' ? 'Preparing PDF...' : 'Download PDF Report'}</span>
            </button>
          </div>

          {reportMsg && (
            <div style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              fontSize: '12.5px',
              fontWeight: 600,
              background: 'var(--bg-surface-muted)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-primary)'
            }}>
              {reportMsg}
            </div>
          )}
        </div>
      </RightDetailsDrawer>
    </header>
  );
};
