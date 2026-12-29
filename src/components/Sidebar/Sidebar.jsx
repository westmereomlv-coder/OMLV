import React, { useState } from 'react';
import styles from './Sidebar.module.css';
import { NAVIGATION_ITEMS } from '../../data/navigation';
import { userService } from '../../services/userService';
import { superAdminDataService, CLEARABLE_PAGE_GROUPS } from '../../services/superAdminDataService';
import { applyMenuPreference, loadUserMenuPreference } from '../../utils/menuOrder';
import {
  Truck,
  ChevronRight,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  SlidersHorizontal,
  Settings,
  Trash2,
  Database,
  Loader2,
  AlertTriangle
} from 'lucide-react';

export const Sidebar = ({
  activePage,
  onSelectPage,
  onGoToLanding,
  isCollapsed,
  onToggleCollapse,
  currentUser,
  isMobileOpen = false,
  onCloseMobile
}) => {
  const [expandedCategories, setExpandedCategories] = useState({
    'masters': true,
    'toll-management': true,
    'user-settings': true,
    'tt-document': true,
    'tt-loading': true,
    'otp-fuel-menu': true,
    'tyres-menu': true
  });
  const [searchTerm, setSearchTerm] = useState('');

  // Hidden Super Admin Data Control Modal (Clear All / Load Dummy Data)
  const isSuperAdminUser = Boolean(
    currentUser?.isSuperAdmin ||
    currentUser?.role === 'Super Administrator' ||
    String(currentUser?.userId || '').toUpperCase() === 'PUPU'
  );
  const [isDataModalOpen, setIsDataModalOpen] = useState(false);
  const [dataActionBusy, setDataActionBusy] = useState('');
  const [dataProgress, setDataProgress] = useState('');
  const [dataResult, setDataResult] = useState(null);
  const [selectedClearPageId, setSelectedClearPageId] = useState('');

  const handleClearSelectedPage = async () => {
    const group = CLEARABLE_PAGE_GROUPS.find((g) => g.id === selectedClearPageId);
    if (!group) return;
    if (!window.confirm(`Clear all data for:\n"${group.label}"?\n\nOther pages will NOT be affected.`)) return;
    setDataActionBusy('page-clear');
    setDataResult(null);
    setDataProgress(`Clearing ${group.label}...`);
    try {
      const res = await superAdminDataService.clearSelectedCollections(group.collections, (msg) => setDataProgress(msg));
      setDataResult({
        type: 'success',
        message: `Cleared ${res.documentsDeleted} record(s) from "${group.label}".`
      });
    } catch (err) {
      setDataResult({ type: 'error', message: `Page clear failed: ${err?.message || 'Unknown error'}` });
    } finally {
      setDataActionBusy('');
    }
  };

  const handleClearAllData = async () => {
    const confirmText = window.prompt(
      '⚠️ This will permanently DELETE ALL data across the entire software (including WhatsApp chats & Daily Maintenance chats).\n\nYour Super Admin login & Meta API settings will be kept safe.\n\nType CLEAR to confirm:'
    );
    if (confirmText !== 'CLEAR') return;
    setDataActionBusy('clear');
    setDataResult(null);
    setDataProgress('Starting full database wipe...');
    try {
      const res = await superAdminDataService.clearAllWebsiteData((msg) => setDataProgress(msg));
      setDataResult({
        type: 'success',
        message: `Cleared ${res.documentsDeleted} record(s) across ${res.collectionsCleared} collections. Software is now at 0.`
      });
    } catch (err) {
      setDataResult({ type: 'error', message: `Clear failed: ${err?.message || 'Unknown error'}` });
    } finally {
      setDataActionBusy('');
    }
  };

  const handleLoadDummyData = async () => {
    if (!window.confirm('Load 3–4 realistic connected dummy records across every module?\n(WhatsApp & Daily Maintenance chats will stay empty.)')) {
      return;
    }
    setDataActionBusy('seed');
    setDataResult(null);
    setDataProgress('Seeding connected dummy dataset...');
    try {
      await superAdminDataService.loadComprehensiveDummyData((msg) => setDataProgress(msg));
      setDataResult({
        type: 'success',
        message: 'Dummy data loaded across all modules! WhatsApp & Maintenance chats were kept empty.'
      });
    } catch (err) {
      setDataResult({ type: 'error', message: `Load failed: ${err?.message || 'Unknown error'}` });
    } finally {
      setDataActionBusy('');
    }
  };

  const handleItemClick = (pageId) => {
    onSelectPage(pageId);
    if (onCloseMobile) onCloseMobile();
  };

  const toggleCategory = (categoryId) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryId]: !prev[categoryId]
    }));
  };

  const getDotClass = (badgeText = '') => {
    const b = String(badgeText).toLowerCase();
    if (b.includes('expir') || b.includes('alert') || b.includes('due')) return styles.dotAlert;
    if (b.includes('live') || b.includes('active')) return styles.dotActive;
    if (b.includes('report') || b.includes('pillar') || b.includes('asset') || b.includes('head') || b.includes('rate')) return styles.dotWarning;
    return styles.dotInfo;
  };

  const isSuperAdmin = currentUser?.role === 'Super Administrator' || currentUser?.isSuperAdmin;
  const isDailyMaintUser = currentUser?.role === 'Daily Maintenance Admin';
  const isGarageUser = currentUser?.role === 'Garage';
  const isSpareUser = currentUser?.role === 'Spare';

  const defaultLandingPage = userService.getLandingPage(currentUser);

  const hasAccessToItem = (itemOrId, rolesOnly) => {
    const itemId = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
    const restrictedRoles = rolesOnly || itemOrId?.rolesOnly;
    if (restrictedRoles && !restrictedRoles.includes(currentUser?.role)) {
      return false;
    }
    const excludedRoles = itemOrId?.rolesExclude;
    if (excludedRoles && excludedRoles.includes(currentUser?.role)) {
      return false;
    }
    if (isSuperAdmin) return true;
    return userService.hasPermission(currentUser, itemId, 'read');
  };

  // Apply per-user custom Menu Adjustment order before permission & search filtering
  const userOrderedItems = applyMenuPreference(
    NAVIGATION_ITEMS,
    loadUserMenuPreference(currentUser)
  );

  // Filter items by role-based access permissions, then by search term
  const filteredNavItems = userOrderedItems.map(group => {
    if (!group.isCategory) {
      if (!hasAccessToItem(group)) return null;
      if (!searchTerm || group.label.toLowerCase().includes(searchTerm.toLowerCase())) {
        return group;
      }
      return null;
    }

    if (group.rolesOnly && !group.rolesOnly.includes(currentUser?.role)) {
      return null;
    }

    // Category with children (e.g. Masters, User's Setting, etc.)
    const accessibleChildren = (group.children || []).filter(child => hasAccessToItem(child));
    if (accessibleChildren.length === 0) return null;

    const searchedChildren = accessibleChildren.filter(child =>
      child.label.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (searchedChildren && searchedChildren.length > 0) {
      return {
        ...group,
        children: searchedChildren
      };
    }
    return null;
  }).filter(Boolean);

  return (
    <aside className={`${styles.sidebar} ${isCollapsed ? styles.collapsed : ''} ${isMobileOpen ? styles.mobileOpen : ''}`}>
      {/* Brand & Logo Header */}
      <div
        className={styles.brand}
        onClick={() => (onGoToLanding ? onGoToLanding() : handleItemClick(defaultLandingPage))}
        title="Go to Landing Page"
      >
        <div className={styles.brandIconWrapper} style={{ background: '#ffffff', padding: '2px', borderRadius: '4px' }}>
          <img src="/omlv-logo.jpg" alt="OMM MAA" style={{ width: '32px', height: '32px', objectFit: 'cover', borderRadius: '3px' }} />
        </div>
        {!isCollapsed && (
          <div className={styles.brandInfo} style={{ flex: 1 }}>
            <span className={styles.brandTitle}>
              {currentUser?.companyName ? currentUser.companyName : (isDailyMaintUser ? 'DAILY MAINT' : isGarageUser ? 'GARAGE PORTAL' : isSpareUser ? 'SPARE PORTAL' : 'LOGIVENTURE')}
            </span>
            <span className={styles.brandSubtitle}>
               {isDailyMaintUser ? 'MAINTENANCE ADMIN' : isGarageUser ? 'WORKSHOP PORTAL' : isSpareUser ? 'SPARE STORE' : 'OMM MAA PVT LTD'}
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleCollapse) onToggleCollapse();
          }}
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          style={{
            background: 'transparent',
            border: '1px solid var(--sidebar-border)',
            borderRadius: '4px',
            color: 'var(--sidebar-text-muted)',
            cursor: 'pointer',
            padding: '4px 6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: isCollapsed ? '0' : 'auto'
          }}
        >
          {isCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
        </button>
        <button
          type="button"
          className={styles.mobileCloseBtn}
          onClick={(e) => {
            e.stopPropagation();
            if (onCloseMobile) onCloseMobile();
          }}
          aria-label="Close navigation menu"
        >
          <X size={18} />
        </button>
      </div>

      {/* Quick Search */}
      {!isCollapsed && (
        <div className={styles.searchContainer}>
          <div className={styles.searchInputWrapper}>
            <Search size={14} className={styles.searchIcon} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search 35+ screens..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Navigation Links Scrollable Area */}
      <div className={styles.navScrollArea}>
        {filteredNavItems.map(item => {
          if (!item.isCategory) {
            const IconComponent = (typeof item.icon === 'function' || (typeof item.icon === 'object' && item.icon !== null)) ? item.icon : Truck;
            const isActive = activePage === item.id;
            return (
              <div key={item.id} className={styles.navGroup}>
                <button
                  type="button"
                  className={`${styles.navItem} ${isActive ? styles.active : ''}`}
                  onClick={() => handleItemClick(item.id)}
                  title={item.label}
                >
                  <div className={styles.navItemContent}>
                    <IconComponent size={18} className={styles.icon} />
                    {!isCollapsed && <span>{item.label}</span>}
                  </div>
                  {!isCollapsed && item.badge && (
                    <span className={styles.dotWrapper}>
                      <span className={`${styles.statusDot} ${getDotClass(item.badge)}`} />
                      <span className={styles.dotTooltip}>{item.badge}</span>
                    </span>
                  )}
                </button>
              </div>
            );
          }

          // Category with submenus
          const IconComponent = (typeof item.icon === 'function' || (typeof item.icon === 'object' && item.icon !== null)) ? item.icon : Truck;
          const isExpanded = searchTerm ? true : !!expandedCategories[item.id];
          const hasActiveChild = item.children?.some(c => c.id === activePage);

          return (
            <div key={item.id} className={styles.navGroup}>
              <button
                type="button"
                className={`${styles.categoryHeader} ${hasActiveChild ? styles.hasActiveChild : ''}`}
                onClick={() => toggleCategory(item.id)}
                title={item.label}
              >
                <div className={styles.navItemContent}>
                  <IconComponent size={18} className={styles.icon} />
                  {!isCollapsed && <span>{item.label}</span>}
                </div>
                {!isCollapsed && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    {item.badge && (
                      <span className={styles.dotWrapper}>
                        <span className={`${styles.statusDot} ${getDotClass(item.badge)}`} />
                        <span className={styles.dotTooltip}>{item.badge}</span>
                      </span>
                    )}
                    <ChevronRight
                      size={15}
                      className={`${styles.chevron} ${isExpanded ? styles.chevronExpanded : ''}`}
                    />
                  </div>
                )}
              </button>

              {/* Sub items */}
              {!isCollapsed && isExpanded && (
                <div className={styles.subMenu}>
                  {item.children?.map(sub => {
                    const isSubActive = activePage === sub.id;
                    const SubIcon = sub.icon;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        className={`${styles.subItem} ${isSubActive ? styles.subItemActive : ''}`}
                        onClick={() => handleItemClick(sub.id)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', overflow: 'hidden', gap: '7px' }}>
                          {SubIcon ? (
                            <SubIcon size={13} style={{ flexShrink: 0, opacity: isSubActive ? 1 : 0.78 }} />
                          ) : (
                            <span className={styles.subItemBullet}></span>
                          )}
                          <span style={{ textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                            {sub.label}
                          </span>
                        </div>
                        {sub.badge && (
                          <span className={styles.dotWrapper}>
                            <span className={`${styles.statusDot} ${getDotClass(sub.badge)}`} />
                            <span className={styles.dotTooltip}>{sub.badge}</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        {/* Personal Menu Adjustment inside scrollable menu at the end */}
        <div className={styles.navGroup} style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px solid var(--sidebar-border)' }}>
          <button
            type="button"
            className={`${styles.navItem} ${activePage === 'menu-adjustment' ? styles.active : ''}`}
            onClick={() => handleItemClick('menu-adjustment')}
            title="Menu Adjustment — Arrange Sidebar Order"
          >
            <div className={styles.navItemContent}>
              <SlidersHorizontal size={17} className={styles.icon} />
              {!isCollapsed && <span>Menu Adjustment</span>}
            </div>
          </button>
        </div>
      </div>

      {/* Subtle Bottom Footer with Hidden Super Admin Data Control Gear Icon */}
      <div className={styles.sidebarFooter}>
        <button
          type="button"
          className={styles.toggleBtn}
          onClick={onToggleCollapse}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
          {!isCollapsed && <span>Collapse</span>}
        </button>

        {isSuperAdminUser && (
          <button
            type="button"
            onClick={() => {
              setDataResult(null);
              setDataProgress('');
              setIsDataModalOpen(true);
            }}
            title="Super Admin System Data Controls"
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '7px',
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.08)',
              color: 'rgba(148,163,184,0.55)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <Settings size={14} />
          </button>
        )}
      </div>

      {/* Super Admin Data Control Modal */}
      {isSuperAdminUser && isDataModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(9, 12, 19, 0.72)',
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
          onClick={() => !dataActionBusy && setIsDataModalOpen(false)}
        >
          <div
            style={{
              width: 'min(480px, 95vw)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              boxShadow: 'var(--shadow-xl)',
              padding: '22px',
              color: 'var(--text-primary)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Settings size={17} color="var(--primary)" />
                  <span>Super Admin Data Controls</span>
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  Only visible to Super Administrator. Manage full test dataset safely.
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(dataActionBusy)}
                onClick={() => setIsDataModalOpen(false)}
                style={{
                  background: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: dataActionBusy ? 'not-allowed' : 'pointer',
                  color: 'var(--text-secondary)'
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {/* Load Dummy Data */}
              <button
                type="button"
                disabled={Boolean(dataActionBusy)}
                onClick={handleLoadDummyData}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: '1px solid var(--primary-border)',
                  background: 'var(--primary-light)',
                  color: 'var(--text-primary)',
                  cursor: dataActionBusy ? 'not-allowed' : 'pointer',
                  textAlign: 'left'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {dataActionBusy === 'seed' ? <Loader2 size={19} className="omlv-spin" color="var(--primary)" /> : <Database size={19} color="var(--primary)" />}
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--primary)' }}>Load Dummy Data</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Seeds 3–4 connected records across all modules (keeps chats empty)
                    </div>
                  </div>
                </div>
              </button>

              {/* Selective Page-Wise Clear */}
              <div style={{
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1px solid var(--warning-border)',
                background: 'var(--warning-light)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}>
                <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--warning)' }}>
                  Clear Single Page / Module Data
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <select
                    value={selectedClearPageId}
                    onChange={(e) => setSelectedClearPageId(e.target.value)}
                    disabled={Boolean(dataActionBusy)}
                    style={{
                      flex: 1,
                      minWidth: '200px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                      fontSize: '12.5px'
                    }}
                  >
                    <option value="">-- Select Page / Module to Clear --</option>
                    {CLEARABLE_PAGE_GROUPS.map((g) => (
                      <option key={g.id} value={g.id}>{g.label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedClearPageId || Boolean(dataActionBusy)}
                    onClick={handleClearSelectedPage}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      background: !selectedClearPageId || dataActionBusy ? 'var(--border-subtle)' : 'var(--warning)',
                      color: '#fff',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: !selectedClearPageId || dataActionBusy ? 'not-allowed' : 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {dataActionBusy === 'page-clear' ? 'Clearing...' : 'Clear Selected'}
                  </button>
                </div>
              </div>

              {/* Clear All Data */}
              <button
                type="button"
                disabled={Boolean(dataActionBusy)}
                onClick={handleClearAllData}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: '1px solid var(--danger-border)',
                  background: 'var(--danger-light)',
                  color: 'var(--text-primary)',
                  cursor: dataActionBusy ? 'not-allowed' : 'pointer',
                  textAlign: 'left'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {dataActionBusy === 'clear' ? <Loader2 size={19} className="omlv-spin" color="var(--danger)" /> : <Trash2 size={19} color="var(--danger)" />}
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--danger)' }}>Clear All Data (Reset to 0)</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      Wipes all records including WhatsApp &amp; Maintenance chats (keeps login &amp; API config)
                    </div>
                  </div>
                </div>
              </button>
            </div>

            {dataActionBusy && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-surface-muted)', border: '1px solid var(--border-color)', fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Loader2 size={14} className="omlv-spin" />
                <span>{dataProgress}</span>
              </div>
            )}

            {dataResult && (
              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  background: dataResult.type === 'success' ? 'var(--success-light)' : 'var(--danger-light)',
                  color: dataResult.type === 'success' ? 'var(--success)' : 'var(--danger)',
                  border: `1px solid ${dataResult.type === 'success' ? 'var(--success-border)' : 'var(--danger-border)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px'
                }}
              >
                <span>{dataResult.message}</span>
                {dataResult.type === 'success' && (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      background: 'var(--success)',
                      color: '#fff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    Reload App
                  </button>
                )}
              </div>
            )}

            <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertTriangle size={13} />
              <span>Always refresh the app after clearing or loading dummy data.</span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
