import React, { useState, useMemo } from 'react';
import styles from './MobileAppHome.module.css';
import { NAVIGATION_ITEMS } from '../../data/navigation';
import { Folder, Search, ArrowLeft, Sun, Moon, LogOut } from 'lucide-react';

const APP_COLORS = [
  'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%)',
  'linear-gradient(135deg, #10b981 0%, #047857 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
  'linear-gradient(135deg, #f43f5e 0%, #be123c 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
  'linear-gradient(135deg, #475569 0%, #1e293b 100%)'
];

export const MobileAppHome = ({
  currentUser,
  theme,
  onToggleTheme,
  onLogout,
  onOpenApp
}) => {
  const [search, setSearch] = useState('');
  const [openFolderId, setOpenFolderId] = useState(null);

  const topItems = useMemo(
    () => NAVIGATION_ITEMS.filter((item) => item.id !== 'icon-dashboard'),
    []
  );

  const activeFolder = useMemo(
    () => topItems.find((item) => item.id === openFolderId) || null,
    [topItems, openFolderId]
  );

  const visibleApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      const list = [];
      topItems.forEach((item, idx) => {
        const accent = APP_COLORS[idx % APP_COLORS.length];
        if (item.children && item.children.length > 0) {
          item.children.forEach((child) => {
            if (child.label.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)) {
              list.push({ ...child, accent, isFolder: false });
            }
          });
        } else if (item.label.toLowerCase().includes(q)) {
          list.push({ ...item, accent, isFolder: false });
        }
      });
      return list;
    }

    if (activeFolder) {
      const idx = topItems.findIndex((x) => x.id === activeFolder.id);
      const accent = APP_COLORS[(idx >= 0 ? idx : 0) % APP_COLORS.length];
      return (activeFolder.children || []).map((c) => ({ ...c, accent, isFolder: false }));
    }

    return topItems.map((item, idx) => ({
      ...item,
      accent: APP_COLORS[idx % APP_COLORS.length],
      isFolder: Boolean(item.children && item.children.length > 0)
    }));
  }, [search, topItems, activeFolder]);

  return (
    <div className={styles.mobileShell}>
      <div className={styles.homeHeader}>
        <div className={styles.brandLeft}>
          <img src="/omlv-logo.jpg" alt="OMLV" className={styles.logo} />
          <div>
            <h1 className={styles.welcomeTitle}>Welcome to OMLV</h1>
            <p className={styles.welcomeSub}>{currentUser?.name || 'Admin'} &bull; {currentUser?.role || 'Staff'}</p>
          </div>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={styles.iconBtn} onClick={onToggleTheme} title="Toggle Theme">
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button type="button" className={styles.iconBtn} onClick={onLogout} title="Logout" style={{ color: '#dc2626' }}>
            <LogOut size={16} />
          </button>
        </div>
      </div>

      <div className={styles.searchWrap}>
        <div className={styles.searchBox}>
          <Search size={15} color="var(--text-muted)" />
          <input
            type="text"
            placeholder="Search any app or module..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {activeFolder && !search.trim() && (
        <div className={styles.folderBar}>
          <button type="button" className={styles.backBtn} onClick={() => setOpenFolderId(null)}>
            <ArrowLeft size={14} />
            <span>All Apps</span>
          </button>
          <span style={{ fontSize: '13px', fontWeight: 800, color: 'var(--primary)' }}>
            {activeFolder.label}
          </span>
        </div>
      )}

      <div className={styles.appGrid}>
        {visibleApps.map((item) => {
          const IconComp = item.icon || Folder;
          return (
            <button
              key={item.id}
              type="button"
              className={styles.appTile}
              onClick={() => (item.isFolder ? setOpenFolderId(item.id) : onOpenApp(item.id))}
            >
              {item.isFolder && <span className={styles.folderCount}>{item.children.length}</span>}
              <div className={styles.appIconBox} style={{ background: item.accent }}>
                <IconComp size={21} />
              </div>
              <span className={styles.appName}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
