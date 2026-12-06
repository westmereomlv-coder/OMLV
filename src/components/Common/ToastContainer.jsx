import React, { useEffect, useState } from 'react';
import styles from './ToastContainer.module.css';
import { toast } from '../../utils/toast';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const unsubscribe = toast.subscribe((newToast) => {
      setToasts((prev) => [...prev.slice(-4), newToast]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
      }, newToast.duration || 3500);
    });
    return unsubscribe;
  }, []);

  if (toasts.length === 0) return null;

  const getIcon = (type) => {
    if (type === 'success') return <CheckCircle2 size={18} style={{ color: '#10b981' }} className={styles.toastIcon} />;
    if (type === 'error') return <AlertCircle size={18} style={{ color: '#ef4444' }} className={styles.toastIcon} />;
    if (type === 'warning') return <AlertTriangle size={18} style={{ color: '#f59e0b' }} className={styles.toastIcon} />;
    return <Info size={18} style={{ color: '#2563eb' }} className={styles.toastIcon} />;
  };

  const getTypeClass = (type) => {
    if (type === 'success') return styles.toastSuccess;
    if (type === 'error') return styles.toastError;
    if (type === 'warning') return styles.toastWarning;
    return styles.toastInfo;
  };

  return (
    <div className={styles.toastStack} role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`${styles.toastItem} ${getTypeClass(t.type)}`}>
          {getIcon(t.type)}
          <div className={styles.toastBody}>{t.message}</div>
          <button
            type="button"
            className={styles.toastClose}
            onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
};
