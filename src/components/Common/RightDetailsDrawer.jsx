import React, { useEffect } from 'react';
import { X, SlidersHorizontal } from 'lucide-react';
import styles from './RightDetailsDrawer.module.css';

export const MoreDetailsButton = ({ onClick, label = 'More Details', badgeCount }) => (
  <button type="button" className={styles.triggerBtn} onClick={onClick}>
    <SlidersHorizontal size={14} />
    <span>{label}</span>
    {badgeCount !== undefined && badgeCount !== null && badgeCount !== '' && (
      <span className={styles.badge}>{badgeCount}</span>
    )}
  </button>
);

export const RightDetailsDrawer = ({ open, onClose, title = 'More Details', subtitle = '', children, width }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <aside
        className={styles.drawer}
        style={width ? { width } : undefined}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className={styles.drawerHeader}>
          <div>
            <h3 className={styles.drawerTitle}>{title}</h3>
            {subtitle && <p className={styles.drawerSubtitle}>{subtitle}</p>}
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className={styles.drawerBody}>{children}</div>
      </aside>
    </div>
  );
};
