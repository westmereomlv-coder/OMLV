import React, { useState, useMemo } from 'react';
import styles from './IconDashboardView.module.css';
import { NAVIGATION_ITEMS } from '../../data/navigation';
import { Folder, Search, ArrowLeft } from 'lucide-react';

const GROUP_COLORS = ['#0b2545', '#ea580c', '#15803d', '#b45309', '#7c3aed', '#0f766e'];

export const IconDashboardView = ({ onNavigate }) => {
  const [search, setSearch] = useState('');
  const [openFolderId, setOpenFolderId] = useState(null);

  const topItems = useMemo(() => {
    return NAVIGATION_ITEMS.filter((item) => item.id !== 'icon-dashboard');
  }, []);

  const activeFolder = useMemo(
    () => topItems.find((item) => item.id === openFolderId) || null,
    [topItems, openFolderId]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      // Search across all top-level items & children flatly
      const matches = [];
      topItems.forEach((item, idx) => {
        const accent = GROUP_COLORS[idx % GROUP_COLORS.length];
        if (item.children && item.children.length > 0) {
          item.children.forEach((child) => {
            if (child.label.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)) {
              matches.push({ ...child, accent, isFolder: false });
            }
          });
        } else if (item.label.toLowerCase().includes(q)) {
          matches.push({ ...item, accent, isFolder: false });
        }
      });
      return matches;
    }

    if (activeFolder) {
      const idx = topItems.findIndex((x) => x.id === activeFolder.id);
      const accent = GROUP_COLORS[(idx >= 0 ? idx : 0) % GROUP_COLORS.length];
      return (activeFolder.children || []).map((c) => ({ ...c, accent, isFolder: false }));
    }

    return topItems.map((item, idx) => ({
      ...item,
      accent: GROUP_COLORS[idx % GROUP_COLORS.length],
      isFolder: Boolean(item.children && item.children.length > 0)
    }));
  }, [search, topItems, activeFolder]);

  const handleTileClick = (item) => {
    if (item.isFolder) {
      setOpenFolderId(item.id);
    } else if (onNavigate) {
      onNavigate(item.id);
    }
  };

  return (
    <div className={styles.desktop}>
      <div className={styles.topBar}>
        <div className={styles.brandRow}>
          <img src="/omlv-logo.jpg" alt="OMM MAA Logo" className={styles.logoImg} />
          <div>
            <h2 className={styles.title}>OMM MAA Logiventures — App Desktop</h2>
            <p className={styles.subtitle}>Click any app to open, or click a folder (e.g. Masters, Accounts) to view its apps</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Search size={15} color="var(--text-muted)" />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search any app or folder..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.desktopArea}>
        {activeFolder && !search.trim() && (
          <div className={styles.breadcrumbBar}>
            <button type="button" className={styles.backBtn} onClick={() => setOpenFolderId(null)}>
              <ArrowLeft size={14} />
              <span>All Apps &amp; Folders</span>
            </button>
            <span style={{ fontSize: '13px', fontWeight: 800, color: 'var(--primary)' }}>
              {activeFolder.label} ({activeFolder.children?.length || 0})
            </span>
          </div>
        )}

        <div className={styles.iconGrid}>
          {visibleItems.map((item) => {
            const TileIcon = item.isFolder ? (item.icon || Folder) : (item.icon || Folder);
            return (
              <button
                key={item.id}
                type="button"
                className={styles.appTile}
                onClick={() => handleTileClick(item)}
              >
                {item.isFolder && (
                  <span className={styles.folderBadge}>{item.children.length}</span>
                )}
                <div className={styles.iconBox} style={{ background: item.accent }}>
                  <TileIcon size={18} />
                </div>
                <span className={styles.appLabel}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
