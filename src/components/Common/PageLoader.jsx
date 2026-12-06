import React from 'react';
import { Loader2 } from 'lucide-react';
import styles from './GlobalLoader.module.css';

export const PageLoader = ({
  message = 'Loading records...',
  subMessage = 'Fetching latest records from cloud database'
}) => (
  <div className={styles.pageLoaderBox} role="status" aria-live="polite">
    <div className={styles.pageLoaderIcon}>
      <Loader2 size={24} className="omlv-spin" />
    </div>
    <div className={styles.pageLoaderText}>{message}</div>
    {subMessage && <div className={styles.pageLoaderSub}>{subMessage}</div>}
  </div>
);

export const TableLoaderRow = ({ colSpan = 8, message = 'Loading records...' }) => (
  <tr>
    <td colSpan={colSpan} className={styles.tableLoaderCell}>
      <div className={styles.tableLoaderInner}>
        <Loader2 size={16} className="omlv-spin" style={{ color: 'var(--primary, #0284c7)' }} />
        <span>{message}</span>
      </div>
    </td>
  </tr>
);

export const ButtonSpinner = ({ size = 14 }) => (
  <Loader2 size={size} className="omlv-spin" />
);

