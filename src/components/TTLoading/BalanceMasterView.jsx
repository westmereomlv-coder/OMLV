import React, { useState, useEffect, useMemo } from 'react';
import styles from './TTLoadingFuelViews.module.css';
import { ttService } from '../../services/ttService';
import { hsdBalanceService, normalizeTTKey } from '../../services/hsdBalanceService';
import { sanitizeNumericInput } from '../../utils/numberInput';
import {
  Scale,
  Truck,
  Fuel,
  Search,
  Edit2,
  Plus,
  History,
  X,
  RefreshCw,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';

export const BalanceMasterView = ({ currentUser }) => {
  const [tts, setTts] = useState([]);
  const [balances, setBalances] = useState([]);
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('balances'); // 'balances' | 'ledger'
  const [searchTerm, setSearchTerm] = useState('');
  const [balanceFilter, setBalanceFilter] = useState('ALL'); // 'ALL' | 'POSITIVE' | 'ZERO'

  // Set / Edit Opening Balance Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTTNo, setSelectedTTNo] = useState('');
  const [openingInput, setOpeningInput] = useState('');
  const [noteInput, setNoteInput] = useState('Opening Fuel Balance (Litres)');
  const [isSaving, setIsSaving] = useState(false);

  // Per-TT History Modal
  const [historyTTNo, setHistoryTTNo] = useState('');
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [ttList, balList, logList] = await Promise.all([
        ttService.listTTs({}, false),
        hsdBalanceService.listBalances(),
        hsdBalanceService.listBalanceLogs()
      ]);
      const activeOnly = (ttList || []).filter(
        (t) => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap'
      );
      setTts(activeOnly);
      setBalances(balList || []);
      setLogs(logList || []);
    } catch (err) {
      console.error('Balance Master load failed:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const balanceMap = useMemo(() => {
    const map = {};
    balances.forEach((b) => {
      const key = normalizeTTKey(b.ttNumber || b.id?.replace(/^BAL_/, ''));
      if (key) map[key] = b;
    });
    return map;
  }, [balances]);

  const mergedRows = useMemo(() => {
    const rows = tts.map((t) => {
      const cleanTT = normalizeTTKey(t.ttNumber || t.id);
      const balDoc = balanceMap[cleanTT] || null;
      return {
        ttId: t.id,
        ttNumber: t.ttNumber || cleanTT,
        companyName: t.companyName || t.company || '-',
        subCompanyName: t.subCompanyName || t.subCompany || '',
        driverName: t.driverName || '-',
        mileage: Number(t.mileage || 0),
        capacityKL: Number(t.capacityKL || 0),
        openingBalance: Number(balDoc?.openingBalance || 0),
        currentBalance: Number(balDoc?.currentBalance || 0),
        lastActionType: balDoc?.lastActionType || '',
        lastActionNote: balDoc?.lastActionNote || 'Not initialized yet',
        updatedAt: balDoc?.updatedAt || ''
      };
    });
    return rows.sort((a, b) => (a.ttNumber || '').localeCompare(b.ttNumber || ''));
  }, [tts, balanceMap]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return mergedRows.filter((row) => {
      if (balanceFilter === 'POSITIVE' && row.currentBalance <= 0) return false;
      if (balanceFilter === 'ZERO' && row.currentBalance > 0) return false;
      if (q) {
        const hay = `${row.ttNumber} ${row.companyName} ${row.subCompanyName} ${row.driverName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mergedRows, searchTerm, balanceFilter]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return logs.filter((l) => {
      if (!q) return true;
      const hay = `${l.ttNumber} ${l.note} ${l.referenceNo} ${l.changeType}`.toLowerCase();
      return hay.includes(q);
    });
  }, [logs, searchTerm]);

  const stats = useMemo(() => {
    const totalTTs = mergedRows.length;
    const withBalance = mergedRows.filter((r) => r.currentBalance > 0).length;
    const totalLitres = Number(
      mergedRows.reduce((s, r) => s + Number(r.currentBalance || 0), 0).toFixed(2)
    );
    const totalOpening = Number(
      mergedRows.reduce((s, r) => s + Number(r.openingBalance || 0), 0).toFixed(2)
    );
    return { totalTTs, withBalance, totalLitres, totalOpening };
  }, [mergedRows]);

  const openSetBalanceModal = (row = null) => {
    if (row) {
      setSelectedTTNo(row.ttNumber);
      setOpeningInput(row.currentBalance > 0 ? String(row.currentBalance) : '');
    } else {
      const first = mergedRows[0];
      setSelectedTTNo(first?.ttNumber || '');
      setOpeningInput(first && first.currentBalance > 0 ? String(first.currentBalance) : '');
    }
    setNoteInput('Opening Fuel Balance (Litres)');
    setIsModalOpen(true);
  };

  const handleSaveBalance = async (e) => {
    e.preventDefault();
    if (!selectedTTNo) return alert('Please select a TT Number.');
    const parsed = Number(openingInput === '' ? 0 : openingInput);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return alert('Please enter a valid non-negative Fuel Balance (Litres).');
    }

    const matchedRow = mergedRows.find((r) => normalizeTTKey(r.ttNumber) === normalizeTTKey(selectedTTNo));
    setIsSaving(true);
    try {
      await hsdBalanceService.setOpeningBalance({
        ttNumber: matchedRow?.ttNumber || selectedTTNo,
        ttId: matchedRow?.ttId || '',
        companyName: matchedRow?.companyName || '',
        subCompanyName: matchedRow?.subCompanyName || '',
        driverName: matchedRow?.driverName || '',
        openingBalance: parsed,
        note: noteInput.trim() || 'Opening Fuel Balance set in Balance Master',
        updatedBy: currentUser?.name || currentUser?.userId || 'Admin'
      });
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to save TT Fuel Balance');
    } finally {
      setIsSaving(false);
    }
  };

  const selectedTTLogs = useMemo(() => {
    if (!historyTTNo) return [];
    const target = normalizeTTKey(historyTTNo);
    return logs.filter((l) => normalizeTTKey(l.ttNumber) === target);
  }, [logs, historyTTNo]);

  return (
    <div className={styles.fuelPage}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={() => openSetBalanceModal(null)}>
          <Plus size={15} />
          <span>Set Opening Balance</span>
        </button>
        <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
      </div>

      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title="HSD Balance Master — Summary"
        subtitle="Synced TTs, active fuel reserve & cycle logs"
      >
      {/* Summary KPIs */}
      <div className={styles.kpiGrid} style={{ gridTemplateColumns: '1fr' }}>
        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Fleet TTs Synced</div>
            <div className={styles.kpiValue}>{stats.totalTTs}</div>
            <div className={styles.kpiSub}>Fetched from TT Master</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            <Truck size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>TTs With Active Balance</div>
            <div className={styles.kpiValue}>{stats.withBalance}</div>
            <div className={styles.kpiSub}>Balance &gt; 0 Litres</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total Live Fuel Reserve</div>
            <div className={styles.kpiValue}>{stats.totalLitres.toLocaleString('en-IN')} L</div>
            <div className={styles.kpiSub}>Auto-deducted in next TT Loading</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#fef3c7', color: '#b45309' }}>
            <Fuel size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Balance Cycle Logs</div>
            <div className={styles.kpiValue}>{logs.length}</div>
            <div className={styles.kpiSub}>Opening, Loading &amp; Extra HSD</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#f3e8ff', color: '#7e22ce' }}>
            <History size={20} />
          </div>
        </div>
      </div>
      </RightDetailsDrawer>

      {/* Tabs */}
      <div className={styles.tabBar}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'balances' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('balances')}
        >
          <Scale size={15} />
          <span>TT Fuel Balances ({mergedRows.length})</span>
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'ledger' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('ledger')}
        >
          <History size={15} />
          <span>Cycle Audit Ledger ({logs.length})</span>
        </button>
      </div>

      {/* Main Content Card */}
      <div className={styles.panelCard}>
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={15} style={{ position: 'absolute', left: '11px', top: '11px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder={activeTab === 'balances' ? 'Search TT No, Company, or Driver...' : 'Search ledger by TT No, Dispatch ID, or Note...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className={styles.filterGroup}>
            {activeTab === 'balances' && (
              <>
                <button
                  type="button"
                  className={`${styles.filterPill} ${balanceFilter === 'ALL' ? styles.filterPillActive : ''}`}
                  onClick={() => setBalanceFilter('ALL')}
                >
                  All ({mergedRows.length})
                </button>
                <button
                  type="button"
                  className={`${styles.filterPill} ${balanceFilter === 'POSITIVE' ? styles.filterPillActive : ''}`}
                  onClick={() => setBalanceFilter('POSITIVE')}
                >
                  With Balance ({stats.withBalance})
                </button>
                <button
                  type="button"
                  className={`${styles.filterPill} ${balanceFilter === 'ZERO' ? styles.filterPillActive : ''}`}
                  onClick={() => setBalanceFilter('ZERO')}
                >
                  Zero Balance ({mergedRows.length - stats.withBalance})
                </button>
              </>
            )}
            <button type="button" className={styles.ghostBtn} onClick={loadData}>
              <RefreshCw size={14} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {activeTab === 'balances' ? (
          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>TT No (From TT Master)</th>
                  <th>Company / Sub-Company</th>
                  <th>Driver</th>
                  <th>Opening Set (L)</th>
                  <th>Current Fuel Balance (L)</th>
                  <th>Last Update Note</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      Loading TT Master &amp; Fuel Balances...
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      No Tanker Trucks found matching filters.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => (
                    <tr key={row.ttNumber} className={styles.clickableRow} onClick={() => openSetBalanceModal(row)}>
                      <td style={{ color: 'var(--text-muted)', fontWeight: '700' }}>{idx + 1}</td>
                      <td>
                        <span className={styles.ttBadge}>
                          <Truck size={13} />
                          <span>{row.ttNumber}</span>
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: '700' }}>{row.companyName}</div>
                        {row.subCompanyName && (
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{row.subCompanyName}</div>
                        )}
                      </td>
                      <td>{row.driverName}</td>
                      <td style={{ fontWeight: '700' }}>{row.openingBalance} L</td>
                      <td>
                        <span className={`${styles.balancePill} ${row.currentBalance > 0 ? styles.balancePositive : styles.balanceZero}`}>
                          <Fuel size={12} />
                          <span>{row.currentBalance} Litres</span>
                        </span>
                      </td>
                      <td style={{ maxWidth: '300px' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{row.lastActionNote}</div>
                        {row.updatedAt && (
                          <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {new Date(row.updatedAt).toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button type="button" className={styles.actionBtn} onClick={() => openSetBalanceModal(row)}>
                            <Edit2 size={12} />
                            <span>{row.currentBalance > 0 ? 'Edit' : 'Add Opening'}</span>
                          </button>
                          <button type="button" className={styles.ghostBtn} onClick={() => setHistoryTTNo(row.ttNumber)} title="View Fuel Cycle History">
                            <History size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Date &amp; Time</th>
                  <th>TT No</th>
                  <th>Event</th>
                  <th>Previous → New Balance</th>
                  <th>Details / Note</th>
                  <th>Updated By</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      No fuel balance cycle entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                        {log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : '-'}
                      </td>
                      <td>
                        <span className={styles.ttBadge}>{log.ttNumber}</span>
                      </td>
                      <td>
                        <span className={`${styles.balancePill} ${styles.balanceZero}`}>{log.changeType}</span>
                      </td>
                      <td style={{ fontWeight: '800', whiteSpace: 'nowrap' }}>
                        {log.previousBalance} L <ArrowRight size={12} style={{ verticalAlign: 'middle' }} />{' '}
                        <span style={{ color: '#059669' }}>{log.newBalance} L</span>
                      </td>
                      <td style={{ fontSize: '12.5px' }}>{log.note}</td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{log.updatedBy || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Set / Edit Opening Balance Modal */}
      {isModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => setIsModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Set / Update TT Fuel Balance (Litres)</h3>
              <button type="button" className={styles.ghostBtn} onClick={() => setIsModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveBalance}>
              <div className={styles.modalBody}>
                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Select TT No. (From TT Master) *</label>
                  <select
                    className={styles.fieldInput}
                    value={selectedTTNo}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedTTNo(val);
                      const row = mergedRows.find((r) => r.ttNumber === val);
                      setOpeningInput(row && row.currentBalance > 0 ? String(row.currentBalance) : '');
                    }}
                    required
                  >
                    <option value="">-- Select Tanker Truck --</option>
                    {mergedRows.map((r) => (
                      <option key={r.ttNumber} value={r.ttNumber}>
                        {r.ttNumber} — {r.companyName}{r.subCompanyName ? ` / ${r.subCompanyName}` : ''} (Current: {r.currentBalance} L)
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Opening / Current Fuel Balance (Litres) *</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    className={styles.fieldInput}
                    placeholder="e.g. 25"
                    value={openingInput}
                    onChange={(e) => setOpeningInput(sanitizeNumericInput(e.target.value))}
                    required
                    autoFocus
                  />
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Remarks / Dip Note</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. Opening physical tank balance"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                  />
                </div>

                <div className={styles.previewBox}>
                  <span>
                    In next <strong>TT Loading</strong>, <strong>{openingInput || 0} L</strong> will auto-deduct from HSD Required. Extra fuel given updates this balance automatically.
                  </span>
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button type="button" className={styles.ghostBtn} onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSaving}>
                  {isSaving ? 'Saving...' : 'Save Balance to Table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Per-TT History Modal */}
      {historyTTNo && (
        <div className={styles.modalBackdrop} onClick={() => setHistoryTTNo('')}>
          <div className={styles.modalCard} style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Fuel Balance Cycle History — {historyTTNo}</h3>
              <button type="button" className={styles.ghostBtn} onClick={() => setHistoryTTNo('')}>
                <X size={16} />
              </button>
            </div>
            <div className={styles.modalBody}>
              {selectedTTLogs.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                  No balance history logged for {historyTTNo} yet.
                </div>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.dataTable}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Prev → New</th>
                        <th>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedTTLogs.map((l) => (
                        <tr key={l.id}>
                          <td style={{ fontSize: '11.5px', whiteSpace: 'nowrap' }}>
                            {new Date(l.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td style={{ fontWeight: '700', fontSize: '11.5px' }}>{l.changeType}</td>
                          <td style={{ fontWeight: '800', whiteSpace: 'nowrap' }}>
                            {l.previousBalance}L → {l.newBalance}L
                          </td>
                          <td style={{ fontSize: '12px' }}>{l.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
