import React, { useState, useEffect } from 'react';
import styles from './DriverExpenseSuiteView.module.css';
import { loadingService } from '../../services/loadingService';
import { ttService } from '../../services/ttService';
import { PageLoader, ButtonSpinner } from '../Common/PageLoader';
import { sanitizeNumericInput } from '../../utils/numberInput';
import { DateRangeFilter } from '../Common/DateRangeFilter';
import { isDateInRange } from '../../utils/dateFilter';
import {
  DollarSign,
  Plus,
  Search,
  Truck,
  User,
  Calendar,
  CreditCard,
  FileText,
  CheckCircle2,
  Receipt,
  X,
  Edit2,
  Trash2,
  Building,
  Printer,
  AlertTriangle,
  RotateCcw,
  Check,
  UserCheck,
  UserX,
  Clock
} from 'lucide-react';

export const DriverExpenseSuiteView = ({ initialTab = 'transactions' }) => {
  // Navigation Tabs: 'transactions' | 'driver-ledger' (Page 17)
  const [suiteTab, setSuiteTab] = useState(initialTab);

  useEffect(() => {
    if (initialTab) {
      setSuiteTab(initialTab);
    }
  }, [initialTab]);

  const [expenses, setExpenses] = useState([]);
  const [loadings, setLoadings] = useState([]);
  const [activeTTs, setActiveTTs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [expenseFromDate, setExpenseFromDate] = useState('');
  const [expenseToDate, setExpenseToDate] = useState('');

  // Driver Ledger Master Accounts State (Page 17 Specification)
  const [driverLedgers, setDriverLedgers] = useState([]);

  // Modals for Driver Ledger
  const [leavingDriver, setLeavingDriver] = useState(null);
  const [rejoiningDriver, setRejoiningDriver] = useState(null);
  const [editingOpeningDriver, setEditingOpeningDriver] = useState(null);
  const [newOpeningBalance, setNewOpeningBalance] = useState('');
  const [rejoinTTChoice, setRejoinTTChoice] = useState('');

  // Modal State for New Expense Transaction
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    transactionId: `TXN-${Date.now().toString().slice(-6)}`,
    ttNumber: '',
    driverName: '',
    company: 'BPCL',
    transactionDate: new Date().toISOString().slice(0, 10),
    transactionMode: 'UPI / Bank Transfer',
    utrNo: `UTR${Math.floor(1000000000 + Math.random() * 9000000000)}`,
    transactionType: 'Advance',
    reason: '',
    tripId: '',
    amount: '',
    description: '',
    salaryCalculated: 15000
  });

  useEffect(() => {
    loadData();
  }, [typeFilter]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [fetchedExp, fetchedLoadings, fetchedTTs] = await Promise.all([
        loadingService.listDriverExpenses({ transactionType: typeFilter }),
        loadingService.listLoadings({}),
        ttService.listTTs({}, true)
      ]);
      setExpenses(fetchedExp || []);
      setLoadings(fetchedLoadings || []);
      setActiveTTs(fetchedTTs || []);
    } catch (e) {
      console.error('Error loading driver expenses:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    const firstTT = activeTTs[0];
    const cleanTT = firstTT?.ttNumber || '';
    const matchingTrip = loadings.find(l => (l.ttNumber || '').toUpperCase() === cleanTT.toUpperCase());
    const comp = firstTT?.companyName?.toUpperCase() || 'BPCL';

    const sal = comp.includes('RELIANCE')
      ? Math.round(Number(matchingTrip?.rtkm || 500) * 6 + 3000)
      : 15000;

    setFormData({
      transactionId: `TXN-${Date.now().toString().slice(-6)}`,
      ttNumber: cleanTT,
      driverName: firstTT?.driverName || matchingTrip?.driverName || '',
      company: comp,
      transactionDate: new Date().toISOString().slice(0, 10),
      transactionMode: 'UPI',
      utrNo: `UTR${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      transactionType: 'Advance [DEBIT]',
      reason: matchingTrip ? `Trip ${matchingTrip.invoiceNo}: ${matchingTrip.fromPlantName} to ${matchingTrip.toRoName}` : 'Outstation haulage buffer',
      tripId: matchingTrip?.id || '',
      amount: '',
      description: 'Trip fuel and overnight bhatta allowance',
      salaryCalculated: sal
    });
    setIsModalOpen(true);
  };

  const handleTTChange = (ttNo) => {
    const clean = ttNo.trim().toUpperCase();
    const matchedTT = activeTTs.find(t => (t.ttNumber || t.id).toUpperCase() === clean);
    const matchedTrip = loadings.find(l => (l.ttNumber || '').toUpperCase() === clean);
    const comp = matchedTT?.companyName?.toUpperCase() || matchedTrip?.company || 'BPCL';

    const sal = comp.includes('RELIANCE')
      ? Math.round(Number(matchedTrip?.rtkm || 500) * 6 + 3000)
      : 15000;

    setFormData(prev => ({
      ...prev,
      ttNumber: clean,
      driverName: matchedTT?.driverName || matchedTrip?.driverName || prev.driverName,
      company: comp,
      tripId: matchedTrip?.id || '',
      reason: matchedTrip ? `Trip ${matchedTrip.invoiceNo}: ${matchedTrip.fromPlantName} to ${matchedTrip.toRoName}` : prev.reason,
      salaryCalculated: sal
    }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await loadingService.createDriverExpense(formData);
      alert(`Driver transaction #${formData.transactionId} of ₹ ${formData.amount} created & synced with Driver Ledger and P&L!`);
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 1. Driver Leave / Final Settlement Action (PDF Page 17)
  const handleConfirmDriverLeave = () => {
    if (!leavingDriver) return;
    const closingDate = new Date().toISOString().slice(0, 10);
    setDriverLedgers(prev => prev.map(drv => {
      if (drv.id === leavingDriver.id) {
        return {
          ...drv,
          status: 'On Leave',
          closingDate,
          previousTT: drv.assignedTT,
          assignedTT: null
        };
      }
      return drv;
    }));
    alert(
      `Driver ${leavingDriver.driverName} accounts finalized on ${closingDate}! ` +
      `Ledger closed and TT ${leavingDriver.assignedTT || ''} has been freed up to allocate a new driver.`
    );
    setLeavingDriver(null);
  };

  // 2. Driver Rejoin Action (PDF Page 17)
  const handleConfirmDriverRejoin = () => {
    if (!rejoiningDriver) return;
    const targetTT = rejoinTTChoice || rejoiningDriver.previousTT || '';
    setDriverLedgers(prev => prev.map(drv => {
      if (drv.id === rejoiningDriver.id) {
        return {
          ...drv,
          status: 'Active',
          closingDate: null,
          assignedTT: targetTT
        };
      }
      return drv;
    }));
    alert(
      `Driver ${rejoiningDriver.driverName} successfully REJOINED! ` +
      `Previous ledger account resumed with balance ₹ ${rejoiningDriver.closingBalance.toLocaleString('en-IN')}. ` +
      `Vehicle assigned: ${targetTT}.`
    );
    setRejoiningDriver(null);
  };

  // 3. Admin Edit Opening Balance Action (PDF Page 17)
  const handleSaveOpeningBalance = () => {
    if (!editingOpeningDriver) return;
    const op = Number(newOpeningBalance || 0);
    setDriverLedgers(prev => prev.map(drv => {
      if (drv.id === editingOpeningDriver.id) {
        const newClosing = op + drv.totalCredits - drv.totalDebits;
        return {
          ...drv,
          openingBalance: op,
          closingBalance: newClosing
        };
      }
      return drv;
    }));
    alert(`Opening Balance for ${editingOpeningDriver.driverName} updated to ₹ ${op.toLocaleString('en-IN')}. Running closing balance recalculated!`);
    setEditingOpeningDriver(null);
  };

  const filteredExpenses = expenses.filter(exp => {
    if (expenseFromDate || expenseToDate) {
      if (!isDateInRange(exp.transactionDate || exp.createdAt, expenseFromDate, expenseToDate)) return false;
    }
    if (typeFilter !== 'All' && exp.transactionType !== typeFilter) return false;
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (exp.ttNumber || '').toLowerCase().includes(q) ||
      (exp.driverName || '').toLowerCase().includes(q) ||
      (exp.utrNo || '').toLowerCase().includes(q) ||
      (exp.reason || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className={styles.container}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn omlv-btn-primary" onClick={handleOpenCreateModal}>
          <Plus size={15} />
          <span>New Driver Payment Entry</span>
        </button>
      </div>

      {/* Primary Tab Navigation */}
      <div className={styles.tabNav}>
        <button
          type="button"
          className={`${styles.tabBtn} ${suiteTab === 'transactions' ? styles.tabBtnActive : ''}`}
          onClick={() => setSuiteTab('transactions')}
        >
          <Receipt size={16} />
          <span>Driver Transactions & Payments (Page 16)</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${suiteTab === 'driver-ledger' ? styles.tabBtnActive : ''}`}
          onClick={() => setSuiteTab('driver-ledger')}
        >
          <Building size={16} />
          <span>Driver Ledger & Settlement / Rejoin (Page 17)</span>
        </button>
      </div>

      {isLoading ? (
        <PageLoader message="Loading Driver Expense Ledger & Settlements..." />
      ) : (
        <>
      {/* ========================================================
          TAB 1: DRIVER TRANSACTIONS & PAYMENTS (PAGE 16)
          ======================================================== */}
      {suiteTab === 'transactions' && (
        <>
          {/* KPI Stats */}
          <div className={styles.statsRow}>
            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Total Transactions</span>
                <span className={styles.statValue}>{expenses.length} Records</span>
                <span className={styles.statSub}>Logged in driver ledger</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#e0f2fe', color: '#0284c7' }}>
                <Receipt size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Disbursed Outflow</span>
                <span className={styles.statValue} style={{ color: '#059669' }}>
                  ₹ {expenses.reduce((s, e) => s + Number(e.amount || 0), 0).toLocaleString('en-IN')}
                </span>
                <span className={styles.statSub}>Advances, fooding, salary</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
                <DollarSign size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Active Drivers</span>
                <span className={styles.statValue} style={{ color: '#4f46e5' }}>
                  {new Set(expenses.map(e => e.driverName)).size} Personnel
                </span>
                <span className={styles.statSub}>On interstate haulage</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#e0e7ff', color: '#4338ca' }}>
                <User size={22} />
              </div>
            </div>
          </div>

          {/* Toolbar */}
          <div className={styles.toolbar} style={{ flexWrap: 'wrap', gap: '10px' }}>
            <div className={styles.searchBox}>
              <Search size={15} style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Search TT No, Driver, UTR No, Reason..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <DateRangeFilter
              fromDate={expenseFromDate}
              toDate={expenseToDate}
              onFromChange={setExpenseFromDate}
              onToChange={setExpenseToDate}
            />

            <div className={styles.filterTabs}>
              {['All', 'Advance', 'Trip Fooding', 'Salary'].map(tab => (
                <button
                  key={tab}
                  type="button"
                  className={`${styles.filterTabBtn} ${typeFilter === tab ? styles.filterTabBtnActive : ''}`}
                  onClick={() => setTypeFilter(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className={styles.tableCard}>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Vehicle (TT No.)</th>
                    <th>Driver Name</th>
                    <th>Transaction Date</th>
                    <th>Payment Mode</th>
                    <th>UTR / Reference No.</th>
                    <th>Transaction Type</th>
                    <th>Reason (Trip Allocation)</th>
                    <th>Disbursed Amount (₹)</th>
                    <th>Salary Master Ref</th>
                    <th>Ledger Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={11} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                        No driver expense transactions found. Click <strong>"+ New Driver Payment Entry"</strong> to log.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map(exp => (
                      <tr key={exp.id}>
                        <td>
                          <code>{exp.transactionId || exp.id}</code>
                        </td>
                        <td>
                          <span style={{ fontWeight: '700', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Truck size={13} />
                            {exp.ttNumber}
                          </span>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{exp.company}</div>
                        </td>
                        <td>
                          <strong style={{ color: 'var(--text-primary)' }}>{exp.driverName}</strong>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>{exp.transactionDate}</td>
                        <td>
                          <strong>{exp.transactionMode}</strong>
                        </td>
                        <td>
                          <code style={{ fontSize: '11px', background: 'var(--bg-app)', padding: '2px 6px', borderRadius: '4px' }}>
                            {exp.utrNo || '-'}
                          </code>
                        </td>
                        <td>
                          <span className={`${styles.badge} ${
                            exp.transactionType?.includes('Salary')
                              ? styles.badgeSalary
                              : exp.transactionType?.includes('Advance')
                              ? styles.badgeAdvance
                              : styles.badgeTrip
                          }`}>
                            {exp.transactionType}
                          </span>
                        </td>
                        <td>
                          <div style={{ maxWidth: '240px', fontSize: '12.5px', lineHeight: 1.4 }}>
                            {exp.reason}
                          </div>
                        </td>
                        <td style={{ fontWeight: '800', color: '#059669', fontSize: '14px' }}>
                          ₹ {Number(exp.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <div style={{ fontSize: '12px', fontWeight: '700', color: '#4f46e5' }}>
                            ₹ {Number(exp.salaryCalculated || 15000).toLocaleString('en-IN')}
                          </div>
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                            {exp.company?.includes('RELIANCE') ? 'Rs 6/km + Helper' : 'Fixed + Per Trip Sched'}
                          </div>
                        </td>
                        <td>
                          <span style={{ color: '#16a34a', fontWeight: '700', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <CheckCircle2 size={13} />
                            Driver Ledger & P&L
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ========================================================
          TAB 2: DRIVER LEDGER & LEAVE / REJOIN (PAGE 17)
          ======================================================== */}
      {suiteTab === 'driver-ledger' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Driver Ledger KPI Summary */}
          <div className={styles.statsRow}>
            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Enrolled Drivers</span>
                <span className={styles.statValue}>{driverLedgers.length} Drivers</span>
                <span className={styles.statSub}>Ledger accounts registered</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#e0f2fe', color: '#0284c7' }}>
                <User size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Active Interstate Drivers</span>
                <span className={styles.statValue} style={{ color: '#059669' }}>
                  {driverLedgers.filter(d => d.status === 'Active').length} Active
                </span>
                <span className={styles.statSub}>Assigned to tanker trucks</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#ecfdf5', color: '#059669' }}>
                <UserCheck size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Drivers On Leave / Settled</span>
                <span className={styles.statValue} style={{ color: '#ef4444' }}>
                  {driverLedgers.filter(d => d.status !== 'Active').length} Settled
                </span>
                <span className={styles.statSub}>Eligible for Rejoin</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#fee2e2', color: '#dc2626' }}>
                <UserX size={22} />
              </div>
            </div>

            <div className={styles.statCard}>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Total Net Driver Balances</span>
                <span className={styles.statValue} style={{ color: '#4f46e5' }}>
                  ₹ {driverLedgers.reduce((sum, d) => sum + d.closingBalance, 0).toLocaleString('en-IN')}
                </span>
                <span className={styles.statSub}>Formula: Open + Credit - Debit</span>
              </div>
              <div className={styles.statIconBox} style={{ background: '#e0e7ff', color: '#4338ca' }}>
                <DollarSign size={22} />
              </div>
            </div>
          </div>

          {/* Driver Ledger Table */}
          <div className={styles.tableCard}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>
                  Driver Individual Ledgers & Leave / Rejoin Management (Page 17 Specification)
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Opening Balance editable by Admin &bull; Automatic running balance calculation &bull; Validation popup before finalize
                </span>
              </div>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Driver Name</th>
                    <th>Assigned Vehicle</th>
                    <th>Company</th>
                    <th>Status</th>
                    <th>Opening Balance (₹)</th>
                    <th>Debits (Advances/Fooding)</th>
                    <th>Credits (Salary/Trips)</th>
                    <th>Closing Balance (₹)</th>
                    <th>Closing Date</th>
                    <th>Actions (Page 17 Spec)</th>
                  </tr>
                </thead>
                <tbody>
                  {driverLedgers.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                        No driver accounts in Driver Ledger Master. Add employees with Driver designation in Employee Master.
                      </td>
                    </tr>
                  ) : driverLedgers.map((drv) => (
                    <tr key={drv.id}>
                      <td>
                        <strong style={{ color: 'var(--text-primary)', fontSize: '13.5px' }}>{drv.driverName}</strong>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Joined: {drv.joinDate} &bull; {drv.phone}</div>
                      </td>
                      <td>
                        {drv.assignedTT ? (
                          <span style={{ fontWeight: '700', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Truck size={13} />
                            {drv.assignedTT}
                          </span>
                        ) : (
                          <span style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>
                            None (Prev: {drv.previousTT || 'N/A'})
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: '12px' }}>{drv.company}</td>
                      <td>
                        {drv.status === 'Active' ? (
                          <span className={styles.statusActivePill}>
                            <UserCheck size={12} />
                            <span>Active</span>
                          </span>
                        ) : (
                          <span className={styles.statusLeavePill}>
                            <UserX size={12} />
                            <span>On Leave / Settled</span>
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontWeight: '700' }}>₹ {drv.openingBalance.toLocaleString('en-IN')}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOpeningDriver(drv);
                              setNewOpeningBalance(drv.openingBalance);
                            }}
                            style={{ background: 'none', border: 'none', color: '#0284c7', cursor: 'pointer', padding: '2px' }}
                            title="Admin Edit Opening Balance"
                          >
                            <Edit2 size={12} />
                          </button>
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Admin Editable</div>
                      </td>
                      <td style={{ fontWeight: '700', color: '#ef4444' }}>
                        ₹ {drv.totalDebits.toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontWeight: '700', color: '#10b981' }}>
                        ₹ {drv.totalCredits.toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontWeight: '900', color: '#059669', fontSize: '14px' }}>
                        ₹ {drv.closingBalance.toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                        {drv.closingDate ? (
                          <span style={{ color: '#ef4444', fontWeight: '700' }}>{drv.closingDate}</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Running</span>
                        )}
                      </td>
                      <td>
                        {drv.status === 'Active' ? (
                          <button
                            type="button"
                            onClick={() => setLeavingDriver(drv)}
                            style={{
                              background: '#fee2e2',
                              color: '#b91c1c',
                              border: '1px solid #fca5a5',
                              padding: '5px 10px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: '700',
                              cursor: 'pointer'
                            }}
                            title="Finalize payment & close driver account with confirmation"
                          >
                            Finalize & Leave
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRejoiningDriver(drv);
                              setRejoinTTChoice(drv.previousTT || '');
                            }}
                            style={{
                              background: '#ecfdf5',
                              color: '#047857',
                              border: '1px solid #6ee7b7',
                              padding: '5px 10px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: '700',
                              cursor: 'pointer'
                            }}
                            title="Resume driver ledger & reassign vehicle"
                          >
                            Rejoin Driver
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {/* CREATE TRANSACTION ENTRY MODAL */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <div>
                <h2>+ New Driver Payment Entry (Page 16)</h2>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>Transaction ID: {formData.transactionId}</span>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Vehicle (TT No.) *</label>
                    <input
                      type="text"
                      list="expTTList"
                      className={styles.formInput}
                      value={formData.ttNumber}
                      onChange={(e) => handleTTChange(e.target.value)}
                      required
                    />
                    <datalist id="expTTList">
                      {activeTTs.map(t => (
                        <option key={t.id} value={t.ttNumber}>{t.driverName} ({t.companyName})</option>
                      ))}
                    </datalist>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Driver Name * (Auto-selected by TT)</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={formData.driverName}
                      onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Transaction Date *</label>
                    <input
                      type="date"
                      className={styles.formInput}
                      value={formData.transactionDate}
                      onChange={(e) => setFormData({ ...formData, transactionDate: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Transaction Mode (Dropdown) *</label>
                    <select
                      className={styles.formInput}
                      value={formData.transactionMode}
                      onChange={(e) => setFormData({ ...formData, transactionMode: e.target.value })}
                    >
                      <option value="Cash">Cash</option>
                      <option value="Bank">Bank</option>
                      <option value="UPI">UPI</option>
                      <option value="NEFT">NEFT</option>
                      <option value="RTGS">RTGS</option>
                    </select>
                  </div>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>UTR / Reference No. (Bank or UPI Ref) *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="Bank or UPI transaction reference"
                      value={formData.utrNo}
                      onChange={(e) => setFormData({ ...formData, utrNo: e.target.value })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Transaction Type (Dropdown) *</label>
                    <select
                      className={styles.formInput}
                      value={formData.transactionType}
                      onChange={(e) => setFormData({ ...formData, transactionType: e.target.value })}
                    >
                      <option value="Salary [DEBIT]">Salary [DEBIT]</option>
                      <option value="Advance [DEBIT]">Advance [DEBIT]</option>
                      <option value="Trip / Fooding [DEBIT]">Trip / Fooding [DEBIT]</option>
                      <option value="Shortage [CREDIT]">Shortage [CREDIT]</option>
                    </select>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Reason (Linked to TT Loading Trip) *</label>
                  <select
                    className={styles.formInput}
                    value={formData.reason}
                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                    required
                  >
                    {loadings.map(l => (
                      <option key={l.id} value={`Trip ${l.invoiceNo}: ${l.fromPlantName} to ${l.toRoName}`}>
                        {l.invoiceNo} &bull; {l.ttNumber} &bull; {l.fromPlantName} &rarr; {l.toRoName} ({l.loadingDate})
                      </option>
                    ))}
                    <option value="General Outstation Advance">General Outstation Advance</option>
                  </select>
                </div>

                <div className={styles.formGrid2}>
                  <div className={styles.formGroup}>
                    <label>Disbursed Amount (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      className={styles.formInput}
                      style={{ fontWeight: '800', color: '#059669', fontSize: '15px' }}
                      placeholder="e.g. 5000"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: sanitizeNumericInput(e.target.value) })}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>Salary Rule Reference</label>
                    <input
                      type="text"
                      readOnly
                      className={styles.formInput}
                      style={{ fontWeight: '800', color: '#4f46e5', background: 'var(--bg-app)' }}
                      value={`₹ ${formData.salaryCalculated.toLocaleString('en-IN')} (${formData.company?.includes('RELIANCE') ? 'Rs 6/km + Helper' : 'Fixed + Per Trip'})`}
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Description / Notes</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="Enter notes (connects directly to driver ledger & vehicle P&L)"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.filterTabBtn} onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryBtn} disabled={isSubmitting}>
                  {isSubmitting ? <><ButtonSpinner /><span>Saving...</span></> : 'Save & Post to Driver Ledger'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DRIVER LEAVE / FINAL SETTLEMENT VALIDATION (PAGE 17 SPECIFICATION) */}
      {leavingDriver && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '480px' }}>
            <div className={styles.modalHeader} style={{ background: '#b91c1c' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={20} color="#ffffff" />
                <h3 style={{ margin: 0, color: '#ffffff', fontSize: '16px', fontWeight: '800' }}>
                  Confirm Driver Final Settlement & Leave
                </h3>
              </div>
              <button type="button" onClick={() => setLeavingDriver(null)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '14px', color: '#991b1b', fontSize: '13px', lineHeight: 1.5 }}>
                <strong>Validation Prompt (PDF Page 17):</strong>
                <p style={{ margin: '6px 0 0' }}>
                  "Are you sure you want to finalize all dues and close the ledger account for driver <strong>{leavingDriver.driverName}</strong>?"
                </p>
              </div>

              <div style={{ background: 'var(--bg-app)', padding: '12px 14px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12.5px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Assigned TT:</span>
                  <strong>{leavingDriver.assignedTT || 'None'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '12.5px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Final Ledger Balance:</span>
                  <strong style={{ color: '#059669', fontSize: '14px' }}>
                    ₹ {leavingDriver.closingBalance.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Effective Closing Date:</span>
                  <strong>{new Date().toISOString().slice(0, 10)}</strong>
                </div>
              </div>

              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>
                Upon confirmation, vehicle <strong>{leavingDriver.assignedTT || 'N/A'}</strong> will be released and marked available so a new driver can be assigned immediately.
              </p>
            </div>

            <div className={styles.modalFooter}>
              <button type="button" className={styles.filterTabBtn} onClick={() => setLeavingDriver(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={styles.primaryBtn}
                style={{ background: '#dc2626', color: '#ffffff' }}
                onClick={handleConfirmDriverLeave}
              >
                Yes, Finalize & Close Driver
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DRIVER REJOIN & VEHICLE ALLOCATION (PAGE 17 SPECIFICATION) */}
      {rejoiningDriver && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '480px' }}>
            <div className={styles.modalHeader} style={{ background: '#059669' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <UserCheck size={20} color="#ffffff" />
                <h3 style={{ margin: 0, color: '#ffffff', fontSize: '16px', fontWeight: '800' }}>
                  Rejoin Driver & Vehicle Assignment
                </h3>
              </div>
              <button type="button" onClick={() => setRejoiningDriver(null)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', padding: '12px', color: '#065f46', fontSize: '12.5px' }}>
                Rejoining driver <strong>{rejoiningDriver.driverName}</strong> will restore their previous ledger with opening balance <strong>₹ {rejoiningDriver.closingBalance.toLocaleString('en-IN')}</strong>.
              </div>

              <div className={styles.formGroup}>
                <label>Assign Vehicle (TT No.) (Page 17 Specification) *</label>
                <select
                  className={styles.formInput}
                  value={rejoinTTChoice}
                  onChange={(e) => setRejoinTTChoice(e.target.value)}
                >
                  <option value={rejoiningDriver.previousTT}>
                    Previous Vehicle: {rejoiningDriver.previousTT} (Recommended)
                  </option>
                  {activeTTs.map(t => (
                    <option key={t.id} value={t.ttNumber}>
                      {t.ttNumber} &bull; {t.companyName}
                    </option>
                  ))}
                </select>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Manual option provided if old vehicle is unavailable or reassigned.
                </span>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button type="button" className={styles.filterTabBtn} onClick={() => setRejoiningDriver(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={styles.primaryBtn}
                style={{ background: '#059669', color: '#ffffff' }}
                onClick={handleConfirmDriverRejoin}
              >
                Reactivate Driver & Resume Ledger
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADMIN EDIT OPENING BALANCE (PAGE 17 SPECIFICATION) */}
      {editingOpeningDriver && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard} style={{ maxWidth: '420px' }}>
            <div className={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>
                Admin Edit Opening Balance (Page 17)
              </h3>
              <button type="button" onClick={() => setEditingOpeningDriver(null)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Driver: <strong>{editingOpeningDriver.driverName}</strong>
              </div>

              <div className={styles.formGroup}>
                <label>Opening Balance (₹) *</label>
                <input
                  type="number"
                  className={styles.formInput}
                  style={{ fontSize: '16px', fontWeight: '800', color: '#059669' }}
                  placeholder="e.g. 5000"
                  value={newOpeningBalance}
                  onChange={(e) => setNewOpeningBalance(sanitizeNumericInput(e.target.value))}
                />
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Admin can adjust opening balance at the start of any ledger cycle. Monthly transactions will automatically recalculate.
                </span>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button type="button" className={styles.filterTabBtn} onClick={() => setEditingOpeningDriver(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={handleSaveOpeningBalance}
              >
                Save & Recalculate Ledger
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
