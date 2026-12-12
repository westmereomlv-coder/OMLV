import React, { useState } from 'react';
import styles from './DateRangeFilter.module.css';
import { Calendar, X } from 'lucide-react';

export const DateRangeFilter = ({
  fromDate = '',
  toDate = '',
  onFromChange,
  onToChange,
  onClear,
  label = 'Date Filter:'
}) => {
  const hasFilter = Boolean(fromDate || toDate);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else {
      if (onFromChange) onFromChange('');
      if (onToChange) onToChange('');
    }
  };

  return (
    <>
      <div className={styles.desktopOnly}>
        <div className={styles.container}>
          <span className={styles.label}>
            <Calendar size={13} style={{ color: 'var(--primary, #0284c7)' }} />
            <span>{label}</span>
          </span>

          <div className={styles.inputGroup}>
            <span>From</span>
            <input
              type="date"
              className={styles.dateInput}
              value={fromDate}
              onChange={(e) => onFromChange && onFromChange(e.target.value)}
              title="Filter from date (inclusive)"
            />
          </div>

          <div className={styles.inputGroup}>
            <span>To</span>
            <input
              type="date"
              className={styles.dateInput}
              value={toDate}
              onChange={(e) => onToChange && onToChange(e.target.value)}
              title="Filter to date (inclusive)"
            />
          </div>

          {hasFilter && (
            <button
              type="button"
              className={styles.clearBtn}
              onClick={handleClear}
              title="Reset date filter"
            >
              <X size={12} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className={styles.mobileOnly}>
        <button
          type="button"
          className={`${styles.mobileDateBtn} ${hasFilter ? styles.mobileDateBtnActive : ''}`}
          onClick={() => setMobileOpen(true)}
          title="Filter by Date"
        >
          <Calendar size={15} />
        </button>

        {mobileOpen && (
          <div className={styles.mobileBackdrop} onClick={() => setMobileOpen(false)}>
            <div className={styles.mobileModal} onClick={(e) => e.stopPropagation()}>
              <div className={styles.mobileModalHeader}>
                <span>Filter by Date</span>
                <button type="button" onClick={() => setMobileOpen(false)} className={styles.mobileCloseBtn}>
                  <X size={15} />
                </button>
              </div>
              <div className={styles.mobileField}>
                <label>From Date</label>
                <input
                  type="date"
                  className={styles.dateInput}
                  style={{ maxWidth: '100%', width: '100%', height: '36px' }}
                  value={fromDate}
                  onChange={(e) => onFromChange && onFromChange(e.target.value)}
                />
              </div>
              <div className={styles.mobileField}>
                <label>To Date</label>
                <input
                  type="date"
                  className={styles.dateInput}
                  style={{ maxWidth: '100%', width: '100%', height: '36px' }}
                  value={toDate}
                  onChange={(e) => onToChange && onToChange(e.target.value)}
                />
              </div>
              <div className={styles.mobileActions}>
                {hasFilter && (
                  <button type="button" className={styles.clearBtn} style={{ padding: '7px 12px', fontSize: '12px' }} onClick={() => { handleClear(); setMobileOpen(false); }}>
                    Clear
                  </button>
                )}
                <button type="button" className={styles.applyBtn} onClick={() => setMobileOpen(false)}>
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

