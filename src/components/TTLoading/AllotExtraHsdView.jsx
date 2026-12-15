import React, { useState, useEffect, useMemo } from 'react';
import styles from './TTLoadingFuelViews.module.css';
import { ttService } from '../../services/ttService';
import { pumpService } from '../../services/pumpService';
import { loadingService } from '../../services/loadingService';
import { hsdBalanceService, normalizeTTKey } from '../../services/hsdBalanceService';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  Fuel,
  Truck,
  Search,
  Plus,
  History,
  X,
  RefreshCw,
  IndianRupee,
  ArrowRight
} from 'lucide-react';
import { MoreDetailsButton, RightDetailsDrawer } from '../Common/RightDetailsDrawer';

export const AllotExtraHsdView = ({ currentUser }) => {
  const [tts, setTts] = useState([]);
  const [balances, setBalances] = useState([]);
  const [pumps, setPumps] = useState([]);
  const [loadings, setLoadings] = useState([]);
  const [allotments, setAllotments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'history'
  const [searchTerm, setSearchTerm] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);

  // Allot Extra HSD Modal
  const [modalRow, setModalRow] = useState(null);
  const [formState, setFormState] = useState({
    date: new Date().toISOString().slice(0, 10),
    allottedLitres: '',
    fuelPumpId: '',
    fuelPumpName: '',
    ppu: '89.50',
    loadingRef: '',
    reason: 'Mid-trip extra diesel requirement'
  });
  const [isSaving, setIsSaving] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [ttList, balList, pumpList, loadList, allotList] = await Promise.all([
        ttService.listTTs({}, false),
        hsdBalanceService.listBalances(),
        pumpService.listPumps(false),
        loadingService.listLoadings({}),
        hsdBalanceService.listExtraAllotments()
      ]);
      const activeOnly = (ttList || []).filter(
        (t) => t.isActive !== false && t.status !== 'Sold' && t.status !== 'Scrap'
      );
      setTts(activeOnly);
      setBalances(balList || []);
      setPumps(pumpList || []);
      setLoadings(loadList || []);
      setAllotments(allotList || []);
    } catch (err) {
      console.error('Allot Extra HSD load failed:', err);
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
      if (key) map[key] = Number(b.currentBalance || 0);
    });
    return map;
  }, [balances]);

  const ttRows = useMemo(() => {
    return tts
      .map((t) => {
        const cleanTT = normalizeTTKey(t.ttNumber || t.id);
        const ttLoadings = loadings.filter((l) => normalizeTTKey(l.ttNumber) === cleanTT);
        const latestLoad = ttLoadings[0] || null;
        const ttAllotments = allotments.filter((a) => normalizeTTKey(a.ttNumber) === cleanTT);
        const totalAllottedLitres = Number(
          ttAllotments.reduce((s, a) => s + Number(a.allottedLitres || 0), 0).toFixed(2)
        );
        return {
          ttId: t.id,
          ttNumber: t.ttNumber || cleanTT,
          companyName: t.companyName || t.company || '-',
          subCompanyName: t.subCompanyName || t.subCompany || '',
          driverName: t.driverName || '-',
          currentBalance: Number(balanceMap[cleanTT] || 0),
          latestLoad,
          recentLoadings: ttLoadings.slice(0, 8),
          totalAllottedLitres,
          allotmentCount: ttAllotments.length,
          lastAllotment: ttAllotments[0] || null
        };
      })
      .sort((a, b) => (a.ttNumber || '').localeCompare(b.ttNumber || ''));
  }, [tts, balanceMap, loadings, allotments]);

  const filteredDirectory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return ttRows;
    return ttRows.filter((r) =>
      `${r.ttNumber} ${r.companyName} ${r.subCompanyName} ${r.driverName}`.toLowerCase().includes(q)
    );
  }, [ttRows, searchTerm]);

  const filteredHistory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allotments.filter((a) => {
      if (!isDateInRange(a.date || a.createdAt, fromDate, toDate)) return false;
      if (q) {
        const hay = `${a.ttNumber} ${a.fuelPumpName} ${a.reason} ${a.companyName} ${a.driverName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allotments, searchTerm, fromDate, toDate]);

  const stats = useMemo(() => {
    const totalExtraLitres = Number(
      allotments.reduce((s, a) => s + Number(a.allottedLitres || 0), 0).toFixed(1)
    );
    const totalExtraAmount = Math.round(
      allotments.reduce((s, a) => s + Number(a.totalAmount || 0), 0)
    );
    const totalBalancePool = Number(
      ttRows.reduce((s, r) => s + Number(r.currentBalance || 0), 0).toFixed(1)
    );
    return {
      totalTTs: ttRows.length,
      allotmentsCount: allotments.length,
      totalExtraLitres,
      totalExtraAmount,
      totalBalancePool
    };
  }, [ttRows, allotments]);

  const openAllotModal = (row) => {
    const defaultPump = pumps[0] || null;
    setModalRow(row);
    setFormState({
      date: new Date().toISOString().slice(0, 10),
      allottedLitres: '',
      fuelPumpId: defaultPump?.id || '',
      fuelPumpName: defaultPump?.name || '',
      ppu: String(Number(defaultPump?.ppuDiesel || 89.5)),
      loadingRef: row.latestLoad?.invoiceNo || '',
      reason: 'Mid-trip / Emergency extra HSD requirement'
    });
  };

  const handlePumpSelect = (pumpIdOrName) => {
    const matched = pumps.find((p) => p.id === pumpIdOrName || p.name === pumpIdOrName);
    if (matched) {
      setFormState((prev) => ({
        ...prev,
        fuelPumpId: matched.id,
        fuelPumpName: matched.name,
        ppu: String(Number(matched.ppuDiesel || prev.ppu || 89.5))
      }));
    } else {
      setFormState((prev) => ({
        ...prev,
        fuelPumpId: pumpIdOrName,
        fuelPumpName: pumpIdOrName
      }));
    }
  };

  const handleAllotSubmit = async (e) => {
    e.preventDefault();
    if (!modalRow) return;
    const litres = Number(formState.allottedLitres || 0);
    if (!Number.isFinite(litres) || litres <= 0) {
      return alert('Please enter Extra HSD Litres greater than 0.');
    }

    setIsSaving(true);
    try {
      await hsdBalanceService.allotExtraHsd({
        ttNumber: modalRow.ttNumber,
        ttId: modalRow.ttId,
        companyName: modalRow.companyName,
        subCompanyName: modalRow.subCompanyName,
        driverName: modalRow.driverName,
        date: formState.date,
        allottedLitres: litres,
        fuelPumpId: formState.fuelPumpId,
        fuelPumpName: formState.fuelPumpName || 'Partner Petrol Pump',
        ppu: Number(formState.ppu || 89.5),
        reason: formState.reason,
        loadingRef: formState.loadingRef,
        allottedBy: currentUser?.name || currentUser?.userId || 'Admin'
      });
      setModalRow(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to allot extra HSD');
    } finally {
      setIsSaving(false);
    }
  };

  const modalTotalAmount = Math.round(
    Number(formState.allottedLitres || 0) * Number(formState.ppu || 0)
  );
  const modalUpdatedBalance = modalRow
    ? Number((Number(modalRow.currentBalance || 0) + Number(formState.allottedLitres || 0)).toFixed(2))
    : 0;

  return (
    <div className={styles.fuelPage}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={loadData}>
          <RefreshCw size={15} />
          <span>Sync TTs &amp; Balances</span>
        </button>
        <MoreDetailsButton onClick={() => setIsMoreDetailsOpen(true)} />
      </div>

      <RightDetailsDrawer
        open={isMoreDetailsOpen}
        onClose={() => setIsMoreDetailsOpen(false)}
        title="Allot Extra HSD — Summary"
        subtitle="Fleet fuel allotment & balance pool metrics"
      >
      {/* KPIs */}
      <div className={styles.kpiGrid} style={{ gridTemplateColumns: '1fr' }}>
        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Active Fleet TTs</div>
            <div className={styles.kpiValue}>{stats.totalTTs}</div>
            <div className={styles.kpiSub}>Click any row to allot fuel</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#eff6ff', color: '#1d4ed8' }}>
            <Truck size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Extra HSD Allotted</div>
            <div className={styles.kpiValue}>{stats.totalExtraLitres.toLocaleString('en-IN')} L</div>
            <div className={styles.kpiSub}>Across {stats.allotmentsCount} allotment(s)</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
            <Fuel size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Total Extra Fuel Cost</div>
            <div className={styles.kpiValue}>₹ {stats.totalExtraAmount.toLocaleString('en-IN')}</div>
            <div className={styles.kpiSub}>Synced to Pump Ledger</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#fef3c7', color: '#b45309' }}>
            <IndianRupee size={20} />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div>
            <div className={styles.kpiLabel}>Fleet Live Balance Pool</div>
            <div className={styles.kpiValue}>{stats.totalBalancePool.toLocaleString('en-IN')} L</div>
            <div className={styles.kpiSub}>Available for next TT Loading</div>
          </div>
          <div className={styles.kpiIconBox} style={{ background: '#f0f9ff', color: '#0284c7' }}>
            <History size={20} />
          </div>
        </div>
      </div>
      </RightDetailsDrawer>

      {/* Tabs */}
      <div className={styles.tabBar}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'directory' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('directory')}
        >
          <Truck size={15} />
          <span>Select TT to Allot HSD ({filteredDirectory.length})</span>
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'history' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={15} />
          <span>Extra HSD Allotment History ({allotments.length})</span>
        </button>
      </div>

      {/* Main Table Card */}
      <div className={styles.panelCard}>
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={15} style={{ position: 'absolute', left: '11px', top: '11px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder={activeTab === 'directory' ? 'Search TT No, Company, or Driver...' : 'Search history by TT No, Pump, or Reason...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {activeTab === 'history' && (
            <DateRangeFilter
              fromDate={fromDate}
              toDate={toDate}
              onFromChange={setFromDate}
              onToChange={setToDate}
              onClear={() => {
                setFromDate('');
                setToDate('');
              }}
            />
          )}
        </div>

        {activeTab === 'directory' ? (
          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>TT No (Click Row to Allot)</th>
                  <th>Company / Sub-Company</th>
                  <th>Driver</th>
                  <th>Current Balance (L)</th>
                  <th>Last TT Loading Dispatch</th>
                  <th>Extra HSD Allotted</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      Loading Fleet TTs &amp; Fuel Balances...
                    </td>
                  </tr>
                ) : filteredDirectory.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      No active TTs found matching search.
                    </td>
                  </tr>
                ) : (
                  filteredDirectory.map((row, idx) => (
                    <tr key={row.ttNumber} className={styles.clickableRow} onClick={() => openAllotModal(row)}>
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
                      <td>
                        <span className={`${styles.balancePill} ${row.currentBalance > 0 ? styles.balancePositive : styles.balanceZero}`}>
                          <Fuel size={12} />
                          <span>{row.currentBalance} L</span>
                        </span>
                      </td>
                      <td>
                        {row.latestLoad ? (
                          <div style={{ fontSize: '12px' }}>
                            <strong>{row.latestLoad.invoiceNo}</strong> &bull; {row.latestLoad.loadingDate}
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                              {row.latestLoad.fromPlantName} → {row.latestLoad.toRoName} (Given {row.latestLoad.hsdGiven}L)
                            </div>
                          </div>
                        ) : (
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No loading dispatch yet</span>
                        )}
                      </td>
                      <td>
                        {row.totalAllottedLitres > 0 ? (
                          <span style={{ fontWeight: '800', color: '#0284c7' }}>
                            +{row.totalAllottedLitres} L ({row.allotmentCount}x)
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>0 L</span>
                        )}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button type="button" className={styles.allotBtn} onClick={() => openAllotModal(row)}>
                          <Plus size={13} />
                          <span>Allot Extra HSD</span>
                        </button>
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
                  <th>Date</th>
                  <th>TT No</th>
                  <th>Extra HSD (L)</th>
                  <th>Petrol Pump Station</th>
                  <th>Rate &amp; Amount</th>
                  <th>Balance Update</th>
                  <th>Ref &amp; Reason</th>
                  <th>Allotted By</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      No extra HSD allotments logged yet.
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((item) => (
                    <tr key={item.id}>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: '600' }}>{item.date}</td>
                      <td>
                        <span className={styles.ttBadge}>{item.ttNumber}</span>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {item.companyName}
                        </div>
                      </td>
                      <td style={{ fontWeight: '800', color: '#059669' }}>+{item.allottedLitres} L</td>
                      <td style={{ fontWeight: '600' }}>{item.fuelPumpName}</td>
                      <td>
                        <div style={{ fontWeight: '800' }}>₹ {Number(item.totalAmount || 0).toLocaleString('en-IN')}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>₹ {Number(item.ppu || 0).toFixed(2)}/L</div>
                      </td>
                      <td style={{ fontWeight: '700', whiteSpace: 'nowrap' }}>
                        {item.previousBalance} L <ArrowRight size={11} style={{ verticalAlign: 'middle' }} />{' '}
                        <span style={{ color: '#059669' }}>{item.newBalance} L</span>
                      </td>
                      <td style={{ maxWidth: '240px', fontSize: '12px' }}>
                        {item.loadingRef && (
                          <div style={{ fontWeight: '700', color: '#0284c7' }}>Ref: {item.loadingRef}</div>
                        )}
                        <div>{item.reason}</div>
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{item.allottedBy || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Allot Extra HSD Modal */}
      {modalRow && (
        <div className={styles.modalBackdrop} onClick={() => setModalRow(null)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>Allot Extra HSD Fuel — {modalRow.ttNumber}</h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {modalRow.companyName}{modalRow.subCompanyName ? ` • ${modalRow.subCompanyName}` : ''} &bull; Driver: {modalRow.driverName} &bull; Current Balance: <strong>{modalRow.currentBalance} L</strong>
                </div>
              </div>
              <button type="button" className={styles.ghostBtn} onClick={() => setModalRow(null)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAllotSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.modalGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Allotment Date *</label>
                    <input
                      type="date"
                      className={styles.fieldInput}
                      value={formState.date}
                      onChange={(e) => setFormState((prev) => ({ ...prev, date: e.target.value }))}
                      required
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Extra HSD Quantity (Litres) *</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      className={styles.fieldInput}
                      placeholder="e.g. 20"
                      value={formState.allottedLitres}
                      onChange={(e) => setFormState((prev) => ({ ...prev, allottedLitres: sanitizeNumericInput(e.target.value) }))}
                      required
                      autoFocus
                    />
                  </div>
                </div>

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Fuel Pump Station *</label>
                  {pumps.length > 0 ? (
                    <select
                      className={styles.fieldInput}
                      value={formState.fuelPumpId || formState.fuelPumpName}
                      onChange={(e) => handlePumpSelect(e.target.value)}
                      required
                    >
                      <option value="">-- Select Registered Petrol Pump --</option>
                      {pumps.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (₹{Number(p.ppuDiesel || 89.5).toFixed(2)}/L) &bull; {p.city || p.address || ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      className={styles.fieldInput}
                      placeholder="Enter Petrol Pump Station Name"
                      value={formState.fuelPumpName}
                      onChange={(e) => setFormState((prev) => ({ ...prev, fuelPumpName: e.target.value }))}
                      required
                    />
                  )}
                </div>

                <div className={styles.modalGrid2}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Price Per Litre (₹/L)</label>
                    <input
                      type="number"
                      step="0.01"
                      className={styles.fieldInput}
                      value={formState.ppu}
                      onChange={(e) => setFormState((prev) => ({ ...prev, ppu: sanitizeNumericInput(e.target.value) }))}
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Total HSD Amount (₹)</label>
                    <input
                      type="text"
                      readOnly
                      className={styles.fieldInput}
                      style={{ fontWeight: '800', color: '#047857', background: '#ecfdf5', borderColor: '#a7f3d0' }}
                      value={`₹ ${modalTotalAmount.toLocaleString('en-IN')}`}
                    />
                  </div>
                </div>

                {modalRow.recentLoadings.length > 0 && (
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Related TT Loading Trip (Optional)</label>
                    <select
                      className={styles.fieldInput}
                      value={formState.loadingRef}
                      onChange={(e) => setFormState((prev) => ({ ...prev, loadingRef: e.target.value }))}
                    >
                      <option value="">-- Standalone / General Extra HSD --</option>
                      {modalRow.recentLoadings.map((l) => (
                        <option key={l.id} value={l.invoiceNo}>
                          {l.invoiceNo} • {l.loadingDate} ({l.fromPlantName} → {l.toRoName})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={styles.fieldGroup}>
                  <label className={styles.fieldLabel}>Reason / Remarks *</label>
                  <input
                    type="text"
                    className={styles.fieldInput}
                    placeholder="e.g. Highway traffic congestion, Extra trip diversion"
                    value={formState.reason}
                    onChange={(e) => setFormState((prev) => ({ ...prev, reason: e.target.value }))}
                    required
                  />
                </div>

                <div className={styles.previewBox}>
                  <span>
                    Balance Master Update: <strong>{modalRow.currentBalance} L</strong> + <strong>{Number(formState.allottedLitres || 0)} L</strong>
                  </span>
                  <strong style={{ fontSize: '13.5px' }}>
                    New Balance: {modalUpdatedBalance} L
                  </strong>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.ghostBtn} onClick={() => setModalRow(null)}>
                  Cancel
                </button>
                <button type="submit" className={styles.submitBtn} disabled={isSaving}>
                  {isSaving ? 'Allotting...' : 'Confirm & Allot Extra HSD'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
