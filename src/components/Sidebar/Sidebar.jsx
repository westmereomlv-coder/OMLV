import React, { useState } from 'react';
import styles from './Sidebar.module.css';
import { NAVIGATION_ITEMS } from '../../data/navigation';
import { userService } from '../../services/userService';
import { applyMenuPreference, loadUserMenuPreference } from '../../utils/menuOrder';
import {
  Truck,
  ChevronRight,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  SlidersHorizontal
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
    </aside>
  );
};
