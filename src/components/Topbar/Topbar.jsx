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
  Lightbulb
} from 'lucide-react';
import { isFirebaseConfigured } from '../../config/firebase';
import { loadingTracker } from '../../services/loadingTracker';
import { RightDetailsDrawer } from '../Common/RightDetailsDrawer';
import { getPageGuide } from '../../data/pageGuideData';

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
  const pageGuide = getPageGuide(activePage);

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
    </header>
  );
};
