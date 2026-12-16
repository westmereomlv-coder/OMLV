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
  MessageSquare
} from 'lucide-react';
import { isFirebaseConfigured } from '../../config/firebase';
import { loadingTracker } from '../../services/loadingTracker';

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
    </header>
  );
};
