import React from 'react';
import styles from './DueReportsModal.module.css';
import {
  AlertTriangle,
  X,
  FileSpreadsheet,
  ExternalLink,
  ShieldAlert,
  CheckCircle
} from 'lucide-react';

export const DueReportsModal = ({ isOpen, onClose, onNavigateToWarnings }) => {
  if (!isOpen) return null;

  const dueCategories = [
    { id: 'emi', label: 'EMI Payments', count: 0, critical: false, detail: "0 Vehicle's EMIs are expiring soon" },
    { id: 'insurance', label: 'Insurance Policy', count: 64, critical: true, detail: "64 Vehicle's insurance are expiring soon" },
    { id: 'fitness', label: 'Fitness Certificate', count: 43, critical: true, detail: "43 Vehicle's fitness are expiring soon" },
    { id: 'puc', label: 'PUC Certificate', count: 71, critical: true, detail: "71 Vehicle's PUC are expiring soon" },
    { id: 'permit-state', label: 'Permit State', count: 8, critical: false, detail: "8 Vehicle's state permit are expiring soon" },
    { id: 'permit-np', label: 'Permit National (NP)', count: 28, critical: false, detail: "28 Vehicle's national permit are expiring soon" },
    { id: 'explosive', label: 'PESO Explosives', count: 32, critical: true, detail: "32 Vehicle's explosive are expiring soon" },
    { id: 'calibration', label: 'Tank Calibration', count: 70, critical: true, detail: "70 Vehicle's calibration are expiring soon" },
    { id: 'safety', label: 'Safety Certificate', count: 71, critical: true, detail: "71 Vehicle's safety cert are expiring soon" }
  ];

  const handleDownload = (label) => {
    alert(`Downloading latest compliance Excel export for: ${label}`);
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerTitleWrapper}>
            <div className={styles.iconBadge}>
              <ShieldAlert size={22} />
            </div>
            <div>
              <h2 className={styles.headerTitle}>Upcoming Due Compliance Reports</h2>
              <p className={styles.headerSubtitle}>
                Vehicles with statutory documents expiring within critical operational thresholds
              </p>
            </div>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Body Items */}
        <div className={styles.body}>
          {dueCategories.map(cat => (
            <div key={cat.id} className={styles.reportCard}>
              <div className={styles.reportInfo}>
                <span className={styles.categoryTag}>{cat.label}</span>
                <span
                  className={`${styles.countBadge} ${
                    cat.count === 0
                      ? styles.badgeSuccess
                      : cat.critical
                      ? styles.badgeCritical
                      : styles.badgeWarning
                  }`}
                >
                  {cat.count === 0 ? <CheckCircle size={13} /> : <AlertTriangle size={13} />}
                  {cat.count} Expiring
                </span>
                <span className={styles.expiryDetail}>{cat.detail}</span>
              </div>

              {/* Actions */}
              <div className={styles.actionGroup}>
                <button
                  type="button"
                  className={styles.reportBtn}
                  onClick={() => {
                    onClose();
                    onNavigateToWarnings();
                  }}
                >
                  <ExternalLink size={13} />
                  <span>Report</span>
                </button>
                <button
                  type="button"
                  className={styles.downloadBtn}
                  onClick={() => handleDownload(cat.label)}
                >
                  <FileSpreadsheet size={13} />
                  <span>Download</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <span className={styles.footerNotice}>
            * Expiry data synchronized with RTO Vahan & PESO Compliance Portals
          </span>
          <button type="button" className={styles.closeButtonAction} onClick={onClose}>
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
};
