import React from 'react';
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

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else {
      if (onFromChange) onFromChange('');
      if (onToChange) onToChange('');
    }
  };

  return (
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
  );
};

