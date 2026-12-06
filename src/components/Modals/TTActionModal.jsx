import React, { useState, useEffect } from 'react';
import styles from './TTActionModal.module.css';
import { ttService } from '../../services/ttService';
import { companyService } from '../../services/companyService';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { Truck, X, ArrowRight, History, AlertTriangle, ShieldCheck } from 'lucide-react';

export const TTActionModal = ({ isOpen, onClose, tt, onUpdated }) => {
  const [activeTab, setActiveTab] = useState('shift'); // 'shift' | 'sold' | 'scrap' | 'history'
  const [companies, setCompanies] = useState([]);
  const [subCompanies, setSubCompanies] = useState([]);
  const [historyList, setHistoryList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form states
  const [actionDate, setActionDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [newCompanyId, setNewCompanyId] = useState('');
  const [newSubCompanyId, setNewSubCompanyId] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen || !tt) return;
    loadCompanies();
    loadHistory();
    setErrorMsg('');
    setAmount('');
    setNotes('');
  }, [isOpen, tt]);

  const loadCompanies = async () => {
    try {
      const comps = await companyService.listCompanies();
      setCompanies(comps);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCompanyChange = async (compId) => {
    setNewCompanyId(compId);
    setNewSubCompanyId('');
    if (!compId) {
      setSubCompanies([]);
      return;
    }
    const subs = await companyService.listSubCompanies(compId);
    setSubCompanies(subs);
  };

  const loadHistory = async () => {
    if (!tt) return;
    try {
      const history = await ttService.listTTHistory(tt.id);
      setHistoryList(history);
    } catch (e) {
      console.error(e);
    }
  };

  if (!isOpen || !tt) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');

    try {
      if (activeTab === 'shift') {
        if (!newCompanyId || !newSubCompanyId) {
          throw new Error('Please select target Company and Sub-Company');
        }
        await ttService.shiftTT({
          ttId: tt.id,
          date: actionDate,
          newCompanyId,
          newSubCompanyId,
          notes
        });
        alert(`Vehicle ${tt.ttNumber} successfully shifted to new company!`);
      } else if (activeTab === 'sold') {
        await ttService.markSold({
          ttId: tt.id,
          soldDate: actionDate,
          amount: amount ? Number(amount) : 0,
          notes
        });
        alert(`Vehicle ${tt.ttNumber} marked as SOLD${amount ? ` for ₹${Number(amount).toLocaleString('en-IN')}` : ''}.`);
      } else if (activeTab === 'scrap') {
        await ttService.markScrap({
          ttId: tt.id,
          scrapDate: actionDate,
          amount: amount ? Number(amount) : 0,
          notes
        });
        alert(`Vehicle ${tt.ttNumber} marked as SCRAP.`);
      }

      if (onUpdated) onUpdated();
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Action failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        {/* Header */}
        <div className={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Truck size={20} style={{ color: 'var(--primary)' }} />
            <div>
              <h2 className={styles.title}>Vehicle Lifecycle — {tt.ttNumber}</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Current: <strong>{tt.companyName || 'None'}</strong> / <strong>{tt.subCompanyName || 'None'}</strong> • Status: <strong>{tt.status}</strong>
              </div>
            </div>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Action Tabs */}
        <div style={{ padding: '16px 24px 0' }}>
          <div className={styles.tabRow}>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'shift' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('shift')}
            >
              Shift Location
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'sold' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('sold')}
            >
              Mark Sold
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'scrap' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('scrap')}
            >
              Mark Scrap
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'history' ? styles.tabBtnActive : ''}`}
              onClick={() => {
                setActiveTab('history');
                loadHistory();
              }}
            >
              Audit History ({historyList.length})
            </button>
          </div>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit}>
          <div className={styles.body}>
            {errorMsg && (
              <div style={{
                background: 'var(--danger-light)',
                color: 'var(--danger)',
                padding: '10px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12.5px'
              }}>
                {errorMsg}
              </div>
            )}

            {/* TAB: SHIFT */}
            {activeTab === 'shift' && (
              <>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Effective Shift Date *</label>
                  <input
                    type="date"
                    className={styles.formInput}
                    value={actionDate}
                    onChange={(e) => setActionDate(e.target.value)}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>New Company *</label>
                  <select
                    className={styles.formInput}
                    value={newCompanyId}
                    onChange={(e) => handleCompanyChange(e.target.value)}
                    required
                  >
                    <option value="">Select Target Company...</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>New Sub-Company *</label>
                  <select
                    className={styles.formInput}
                    value={newSubCompanyId}
                    onChange={(e) => setNewSubCompanyId(e.target.value)}
                    required
                    disabled={!newCompanyId}
                  >
                    <option value="">Select Target Sub-Company...</option>
                    {subCompanies.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Operational Reason / Notes</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Relocated to Paradip coastal fleet"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* TAB: SOLD */}
            {activeTab === 'sold' && (
              <>
                <div style={{
                  background: 'var(--warning-light)',
                  color: 'var(--warning)',
                  padding: '12px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '12.5px',
                  display: 'flex',
                  gap: '8px'
                }}>
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                  <span>Marking as SOLD will deactivate this TT from daily dispatch lists and record the sale date & amount.</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Sale Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={actionDate}
                      onChange={(e) => setActionDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Sale Amount (₹) *</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className={styles.formInput}
                      placeholder="e.g. 1500000"
                      value={amount}
                      onChange={(e) => setAmount(sanitizeNumericInput(e.target.value))}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Buyer / Sale Notes</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. Sold to private transport contractor"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* TAB: SCRAP */}
            {activeTab === 'scrap' && (
              <>
                <div style={{
                  background: 'var(--danger-light)',
                  color: 'var(--danger)',
                  padding: '12px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '12.5px',
                  display: 'flex',
                  gap: '8px'
                }}>
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                  <span>Marking as SCRAP records vehicle retirement date, scrap realization value, and archives its history.</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Scrap Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={actionDate}
                      onChange={(e) => setActionDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Scrap Realization Amount (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className={styles.formInput}
                      placeholder="e.g. 150000"
                      value={amount}
                      onChange={(e) => setAmount(sanitizeNumericInput(e.target.value))}
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Scrap Yard / Reason Notes</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="e.g. End of service life RTO de-registration"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* TAB: HISTORY */}
            {activeTab === 'history' && (
              <div className={styles.historyList}>
                {historyList.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', fontSize: '13px' }}>
                    No prior shift or status change history recorded for this vehicle.
                  </div>
                ) : (
                  historyList.map(h => (
                    <div key={h.id} className={styles.historyItem}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '13px', fontWeight: '700' }}>
                        <span style={{ color: h.action === 'SHIFTED' ? 'var(--primary)' : h.action === 'SOLD' ? 'var(--warning)' : 'var(--danger)' }}>
                          {h.action}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {h.amount ? (
                            <span style={{ color: '#059669', fontWeight: '800', fontSize: '12px' }}>
                              ₹ {Number(h.amount).toLocaleString('en-IN')}
                            </span>
                          ) : null}
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{h.actionDate}</span>
                        </div>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-primary)' }}>
                        {h.previousCompanyName ? `${h.previousCompanyName} / ${h.previousSubCompanyName || ''} → ` : ''}
                        <strong>{h.newCompanyName ? `${h.newCompanyName} / ${h.newSubCompanyName || ''}` : ''}</strong>
                      </div>
                      {h.notes && (
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          "{h.notes}"
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          {activeTab !== 'history' && (
            <div className={styles.footer}>
              <button type="button" onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '13px', color: 'var(--text-muted)' }}>
                Cancel
              </button>
              <button
                type="submit"
                className={`${styles.btnSubmit} ${activeTab === 'scrap' || activeTab === 'sold' ? styles.btnSubmitDanger : ''}`}
                disabled={isLoading}
              >
                {isLoading ? 'Processing...' : activeTab === 'shift' ? 'Confirm Shift' : activeTab === 'sold' ? 'Confirm Sold' : 'Confirm Scrap'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
