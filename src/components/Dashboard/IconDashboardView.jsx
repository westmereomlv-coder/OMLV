import React, { useState, useMemo } from 'react';
import styles from './IconDashboardView.module.css';
import { NAVIGATION_ITEMS } from '../../data/navigation';
import { Folder, Search } from 'lucide-react';

const GROUP_COLORS = ['#0b2545', '#ea580c', '#15803d', '#b45309', '#7c3aed', '#0f766e'];

export const IconDashboardView = ({ onNavigate }) => {
  const [search, setSearch] = useState('');

  const sections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return NAVIGATION_ITEMS.map((item, idx) => {
      const accent = GROUP_COLORS[idx % GROUP_COLORS.length];
      if (item.children && item.children.length > 0) {
        const filteredChildren = item.children.filter(
          (c) => !q || c.label.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)
        );
        if (filteredChildren.length === 0) return null;
        return {
          id: item.id,
          title: item.label,
          icon: item.icon || Folder,
          accent,
          apps: filteredChildren
        };
      }
      if (item.id === 'icon-dashboard') return null;
      if (q && !item.label.toLowerCase().includes(q)) return null;
      return {
        id: item.id,
        title: item.label,
        icon: item.icon || Folder,
        accent,
        apps: [item]
      };
    }).filter(Boolean);
  }, [search]);

  return (
    <div className={styles.desktop}>
      <div className={styles.topBar}>
        <div className={styles.brandRow}>
          <img src="/omlv-logo.jpg" alt="OMM MAA Logo" className={styles.logoImg} />
          <div>
            <h2 className={styles.title}>OMM MAA Logiventures — App Desktop</h2>
            <p className={styles.subtitle}>OS-style folder &amp; icon launcher for every module in the software</p>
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

      {sections.map((sec) => {
        const SecIcon = sec.icon;
        return (
          <div key={sec.id} className={styles.section}>
            <div className={styles.sectionHeader}>
              <SecIcon size={15} />
              <span>{sec.title} ({sec.apps.length})</span>
            </div>
            <div className={styles.iconGrid}>
              {sec.apps.map((app) => {
                const AppIcon = app.icon || Folder;
                return (
                  <button
                    key={app.id}
                    type="button"
                    className={styles.appTile}
                    onClick={() => onNavigate && onNavigate(app.id)}
                  >
                    <div className={styles.iconBox} style={{ background: sec.accent }}>
                      <AppIcon size={20} />
                    </div>
                    <span className={styles.appLabel}>{app.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
