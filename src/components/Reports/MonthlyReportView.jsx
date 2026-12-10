import React, { useEffect, useMemo, useState } from 'react';
import styles from './MonthlyReportView.module.css';
import { dbHelper } from '../../services/dbHelper';
import { PageLoader } from '../Common/PageLoader';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Printer,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';

const VERIFY_COLLECTION = 'monthlyReportVerifications';

const buildSnapshotMetrics = ({
  month,
  loadings,
  vouchers,
  pumpDispatches,
  otpFuel,
  creditBills,
  emis,
  payments
}) => {
  const inMonth = (dateVal) => String(dateVal || '').slice(0, 7) === month;

  const mLoadings = loadings.filter((l) => inMonth(l.loadingDate || l.createdAt));
  const mVouchers = vouchers.filter((v) => v.status !== 'Rejected' && inMonth(v.date || v.createdAt));
  const mPump = pumpDispatches.filter((p) => inMonth(p.date || p.createdAt));
  const mOtp = otpFuel.filter((o) => inMonth(o.date || o.createdAt));
  const mCredit = creditBills.filter((c) => inMonth(c.date || c.createdAt));
  const mPayments = payments.filter((p) => inMonth(p.date || p.createdAt));

  const freightTotal = mLoadings.reduce((s, l) => s + Number(l.estimatedFreight || 0), 0);
  const paymentReceivedTotal = mPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const dailyMaintTotal = mVouchers.reduce((s, v) => s + Number(v.amount || 0), 0);
  const pumpFuelTotal = mPump.reduce((s, p) => s + Number(p.amount || p.totalBill || 0), 0);
  const otpFuelTotal = mOtp.reduce((s, o) => s + Number(o.amount || 0), 0);
  const otherBillsTotal = mCredit
    .filter((c) => !['Daily Maintenance', 'OTP Fuel', 'TT Loading Fuel'].includes(c.category))
    .reduce((s, c) => s + Number(c.amount || 0), 0);

  const activeEmiTotal = emis
    .filter((e) => e.status === 'Active')
    .reduce((s, e) => s + Number(e.emiAmount || 0), 0);

  return {
    loadingCount: mLoadings.length,
    freightTotal: Math.round(freightTotal),
    paymentReceivedTotal: Math.round(paymentReceivedTotal),
    dailyMaintCount: mVouchers.length,
    dailyMaintTotal: Math.round(dailyMaintTotal),
    pumpFuelTotal: Math.round(pumpFuelTotal),
    otpFuelTotal: Math.round(otpFuelTotal),
    otherBillsTotal: Math.round(otherBillsTotal),
    activeEmiTotal: Math.round(activeEmiTotal),
    mLoadings,
    mVouchers,
    mCredit
  };
};

export const MonthlyReportView = ({ currentUser, onNavigate }) => {
  const isSuperAdmin = currentUser?.role === 'Super Administrator' || currentUser?.isSuperAdmin;
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selectedStaff, setSelectedStaff] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationRecord, setVerificationRecord] = useState(null);

  const [rawData, setRawData] = useState({
    loadings: [],
    vouchers: [],
    pumpDispatches: [],
    otpFuel: [],
    creditBills: [],
    emis: [],
    payments: []
  });

  const loadMonthlyData = async () => {
    setIsLoading(true);
    try {
      const [
        loadings,
        vouchers,
        pumpDispatches,
        otpFuel,
        creditBills,
        emis,
        payments,
        verifiedDoc
      ] = await Promise.all([
        dbHelper.list('ttLoadings').catch(() => []),
        dbHelper.list('dailyMaintenanceVouchers').catch(() => []),
        dbHelper.list('pumpFuelDispatches').catch(() => []),
        dbHelper.list('otpFuelEntries').catch(() => []),
        dbHelper.list('creditBills').catch(() => []),
        dbHelper.list('emis').catch(() => []),
        dbHelper.list('paymentsReceived').catch(() => []),
        dbHelper.get(VERIFY_COLLECTION, `MVR-${selectedMonth}`, { silent: true }).catch(() => null)
      ]);

      setRawData({
        loadings: loadings || [],
        vouchers: vouchers || [],
        pumpDispatches: pumpDispatches || [],
        otpFuel: otpFuel || [],
        creditBills: creditBills || [],
        emis: emis || [],
        payments: payments || []
      });
      setVerificationRecord(verifiedDoc || null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMonthlyData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth]);

  const metrics = useMemo(
    () => buildSnapshotMetrics({ month: selectedMonth, ...rawData }),
    [selectedMonth, rawData]
  );

  const totalExpense =
    metrics.dailyMaintTotal +
    metrics.pumpFuelTotal +
    metrics.otpFuelTotal +
    metrics.otherBillsTotal +
    metrics.activeEmiTotal;
  const netBalance = metrics.freightTotal - totalExpense;

  // Detect any post-verification changes across source modules
  const postVerifyChanges = useMemo(() => {
    if (!verificationRecord?.snapshot) return [];
    const snap = verificationRecord.snapshot;
    const diffs = [];
    if (snap.freightTotal !== metrics.freightTotal || snap.loadingCount !== metrics.loadingCount) {
      diffs.push({
        module: 'TT Loading / Freight',
        route: 'tt-loading-suite',
        before: `${snap.loadingCount} trips (₹${snap.freightTotal.toLocaleString('en-IN')})`,
        after: `${metrics.loadingCount} trips (₹${metrics.freightTotal.toLocaleString('en-IN')})`
      });
    }
    if (snap.dailyMaintTotal !== metrics.dailyMaintTotal || snap.dailyMaintCount !== metrics.dailyMaintCount) {
      diffs.push({
        module: 'Daily Maintenance',
        route: 'daily-maintenance-dashboard',
        before: `${snap.dailyMaintCount} entries (₹${snap.dailyMaintTotal.toLocaleString('en-IN')})`,
        after: `${metrics.dailyMaintCount} entries (₹${metrics.dailyMaintTotal.toLocaleString('en-IN')})`
      });
    }
    if (snap.pumpFuelTotal !== metrics.pumpFuelTotal || snap.otpFuelTotal !== metrics.otpFuelTotal) {
      diffs.push({
        module: 'Fuel (Pump & OTP)',
        route: 'otp-fuel',
        before: `₹${(snap.pumpFuelTotal + snap.otpFuelTotal).toLocaleString('en-IN')}`,
        after: `₹${(metrics.pumpFuelTotal + metrics.otpFuelTotal).toLocaleString('en-IN')}`
      });
    }
    if (snap.otherBillsTotal !== metrics.otherBillsTotal) {
      diffs.push({
        module: 'Garage / Spare / Assets Ledger',
        route: 'central-passing',
        before: `₹${snap.otherBillsTotal.toLocaleString('en-IN')}`,
        after: `₹${metrics.otherBillsTotal.toLocaleString('en-IN')}`
      });
    }
    return diffs;
  }, [verificationRecord, metrics]);

  const handleVerifyReport = async () => {
    if (!isSuperAdmin) return;
    setIsVerifying(true);
    try {
      const payload = {
        id: `MVR-${selectedMonth}`,
        month: selectedMonth,
        verifiedByName: currentUser?.name || currentUser?.userId || 'Super Admin',
        verifiedById: currentUser?.id || 'usr_pupu',
        verifiedAt: new Date().toISOString(),
        snapshot: {
          loadingCount: metrics.loadingCount,
          freightTotal: metrics.freightTotal,
          paymentReceivedTotal: metrics.paymentReceivedTotal,
          dailyMaintCount: metrics.dailyMaintCount,
          dailyMaintTotal: metrics.dailyMaintTotal,
          pumpFuelTotal: metrics.pumpFuelTotal,
          otpFuelTotal: metrics.otpFuelTotal,
          otherBillsTotal: metrics.otherBillsTotal,
          activeEmiTotal: metrics.activeEmiTotal
        }
      };
      await dbHelper.create(VERIFY_COLLECTION, payload, payload.id);
      setVerificationRecord(payload);
    } finally {
      setIsVerifying(false);
    }
  };

  // Compact Vehicle-wise Summary (fits cleanly within 1-2 printable pages)
  const ttSummaryRows = useMemo(() => {
    const map = {};
    const ensure = (tt) => {
      const k = String(tt || 'UNASSIGNED').toUpperCase();
      if (!map[k]) map[k] = { ttNumber: k, trips: 0, freight: 0, fuel: 0, maint: 0 };
      return map[k];
    };
    metrics.mLoadings.forEach((l) => {
      const row = ensure(l.ttNumber);
      row.trips += 1;
      row.freight += Number(l.estimatedFreight || 0);
      row.fuel += Number(l.hsdAmt || 0);
    });
    metrics.mVouchers.forEach((v) => {
      const row = ensure(v.ttNumber);
      row.maint += Number(v.amount || 0);
    });
    metrics.mCredit.forEach((c) => {
      if (c.ttNo && !['Daily Maintenance', 'TT Loading Fuel'].includes(c.category)) {
        const row = ensure(c.ttNo);
        row.maint += Number(c.amount || 0);
      }
    });
    return Object.values(map).sort((a, b) => b.freight - a.freight);
  }, [metrics]);

  return (
    <div className={styles.reportWrap}>
      <div className="omlv-toolbar">
        <button type="button" className="omlv-btn" onClick={loadMonthlyData}>
          <RefreshCw size={14} />
          <span>Refresh</span>
        </button>
        <button type="button" className="omlv-btn" onClick={() => window.print()}>
          <Printer size={14} />
          <span>Print (1–2 Pages)</span>
        </button>
        {isSuperAdmin && (
          <button
            type="button"
            className="omlv-btn omlv-btn-primary"
            onClick={handleVerifyReport}
            disabled={isVerifying}
          >
            <ShieldCheck size={15} />
            <span>
              {isVerifying
                ? 'Verifying...'
                : verificationRecord
                  ? 'Re-Verify Report'
                  : 'Verify Monthly Report'}
            </span>
          </button>
        )}
      </div>

      <div className={styles.filterStrip}>
        <div className={styles.monthControl}>
          <Calendar size={16} color="var(--primary)" />
          <label htmlFor="monthly-report-picker" style={{ fontSize: '13px', fontWeight: 700 }}>
            Report Month:
          </label>
          <input
            id="monthly-report-picker"
            type="month"
            className={styles.monthInput}
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          />
        </div>

        <div className={styles.monthControl}>
          <label htmlFor="staff-filter-picker" style={{ fontSize: '13px', fontWeight: 700 }}>
            Filter by People / Staff:
          </label>
          <select
            id="staff-filter-picker"
            className={styles.monthInput}
            value={selectedStaff}
            onChange={(e) => setSelectedStaff(e.target.value)}
          >
            <option value="ALL">All Staff / People</option>
            {Array.from(
              new Set([
                ...(rawData.employees || []).map((e) => e.name).filter(Boolean),
                ...(rawData.vouchers || []).map((v) => v.driverName || v.staffName || v.createdBy).filter(Boolean),
                ...(rawData.loadings || []).map((l) => l.driverName).filter(Boolean)
              ])
            ).map((person) => (
              <option key={person} value={person}>
                {person}
              </option>
            ))}
          </select>
        </div>

        {verificationRecord && (
          <div className={styles.verifiedStamp}>
            <CheckCircle2 size={16} />
            <span>
              Verified by Super Admin ({verificationRecord.verifiedByName}) &bull;{' '}
              {new Date(verificationRecord.verifiedAt).toLocaleString('en-IN')}
            </span>
          </div>
        )}
      </div>

      {selectedStaff !== 'ALL' && (() => {
        const staffKey = selectedStaff.toLowerCase();
        const inSelMonth = (d) => String(d || '').slice(0, 7) === selectedMonth;
        const staffTxns = [
          ...(rawData.vouchers || [])
            .filter((v) => v.status !== 'Rejected' && inSelMonth(v.date || v.createdAt))
            .filter((v) => [v.driverName, v.staffName, v.createdBy].some((n) => String(n || '').toLowerCase() === staffKey))
            .map((v, i) => ({
              id: `v_${v.id || i}`,
              date: String(v.date || v.createdAt || '').slice(0, 10),
              tt: v.ttNumber || '-',
              work: v.description || v.category || 'Expense / Voucher',
              amount: Number(v.amount || 0)
            })),
          ...(rawData.loadings || [])
            .filter((l) => inSelMonth(l.loadingDate || l.createdAt))
            .filter((l) => String(l.driverName || '').toLowerCase() === staffKey)
            .map((l, i) => ({
              id: `l_${l.id || i}`,
              date: String(l.loadingDate || l.createdAt || '').slice(0, 10),
              tt: l.ttNumber || '-',
              work: `TT Loading (${l.fromPlantName || ''} → ${l.toRoName || ''})`,
              amount: Number(l.driverAllowance || l.cashAdvance || l.freightAmount || 0)
            }))
        ].sort((a, b) => a.date.localeCompare(b.date));

        const lumpSum = staffTxns.reduce((s, t) => s + t.amount, 0);
        const vehicles = Array.from(new Set(staffTxns.map((t) => t.tt).filter((t) => t && t !== '-')));

        return (
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '16px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>
                  Staff / People Ledger: {selectedStaff} ({selectedMonth})
                </h3>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Vehicles: {vehicles.length > 0 ? vehicles.join(', ') : 'None'} &bull; {staffTxns.length} Transaction(s)
                </div>
              </div>
              <div style={{ fontSize: '16px', fontWeight: '900', color: '#059669' }}>
                Total Lump Sum: ₹ {lumpSum.toLocaleString('en-IN')}
              </div>
            </div>

            {staffTxns.length === 0 ? (
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', padding: '10px 0' }}>
                No transactions found for {selectedStaff} in {selectedMonth}.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '7px 8px' }}>Date</th>
                    <th style={{ padding: '7px 8px' }}>TT Number</th>
                    <th style={{ padding: '7px 8px' }}>Work / Description</th>
                    <th style={{ padding: '7px 8px', textAlign: 'right' }}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {staffTxns.map((t) => (
                    <tr key={t.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '7px 8px' }}>{t.date}</td>
                      <td style={{ padding: '7px 8px', fontWeight: '700' }}>{t.tt}</td>
                      <td style={{ padding: '7px 8px' }}>{t.work}</td>
                      <td style={{ padding: '7px 8px', textAlign: 'right', fontWeight: '800' }}>
                        ₹ {t.amount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })()}

      {verificationRecord && postVerifyChanges.length > 0 && (
        <div className={styles.dirtyBanner}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ fontSize: '13px' }}>
                Source data updated after Super Admin verification
              </strong>
              <div style={{ fontSize: '12px', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {postVerifyChanges.map((d) => (
                  <div key={d.module}>
                    <strong>{d.module}:</strong> {d.before} &rarr; <strong>{d.after}</strong>{' '}
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate(d.route)}
                        style={{
                          marginLeft: '6px',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--primary)',
                          textDecoration: 'underline',
                          cursor: 'pointer',
                          fontSize: '12px',
                          fontWeight: 700
                        }}
                      >
                        Open Source
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <PageLoader message="Generating compact monthly summary..." />
      ) : (
        <div className={styles.sheetCard}>
          <div className={styles.sheetHeader}>
            <div>
              <strong style={{ fontSize: '15px' }}>MLV Monthly Summary — {selectedMonth}</strong>
            </div>
            {verificationRecord && (
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--success)' }}>
                Verified by Super Admin: {verificationRecord.verifiedByName}
              </span>
            )}
          </div>

          <div className={styles.summaryGrid}>
            <div className={styles.kpiBox}>
              <span className={styles.kpiLbl}>Freight ({metrics.loadingCount} Trips)</span>
              <span className={styles.kpiVal} style={{ color: '#2563eb' }}>
                ₹ {metrics.freightTotal.toLocaleString('en-IN')}
              </span>
            </div>
            <div className={styles.kpiBox}>
              <span className={styles.kpiLbl}>Payments Received</span>
              <span className={styles.kpiVal} style={{ color: '#059669' }}>
                ₹ {metrics.paymentReceivedTotal.toLocaleString('en-IN')}
              </span>
            </div>
            <div className={styles.kpiBox}>
              <span className={styles.kpiLbl}>Fuel (Pump + OTP)</span>
              <span className={styles.kpiVal}>
                ₹ {(metrics.pumpFuelTotal + metrics.otpFuelTotal).toLocaleString('en-IN')}
              </span>
            </div>
            <div className={styles.kpiBox}>
              <span className={styles.kpiLbl}>Daily Maint ({metrics.dailyMaintCount})</span>
              <span className={styles.kpiVal}>
                ₹ {metrics.dailyMaintTotal.toLocaleString('en-IN')}
              </span>
            </div>
            <div className={styles.kpiBox}>
              <span className={styles.kpiLbl}>Garage / Spare / Assets / EMI</span>
              <span className={styles.kpiVal}>
                ₹ {(metrics.otherBillsTotal + metrics.activeEmiTotal).toLocaleString('en-IN')}
              </span>
            </div>
            <div className={styles.kpiBox}>
              <span className={styles.kpiLbl}>Net Position</span>
              <span className={styles.kpiVal} style={{ color: netBalance >= 0 ? '#059669' : '#dc2626' }}>
                ₹ {netBalance.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.compactTable}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>TT Number</th>
                  <th>Trips</th>
                  <th>Freight (₹)</th>
                  <th>Fuel (₹)</th>
                  <th>Maint &amp; Bills (₹)</th>
                  <th>Net Margin (₹)</th>
                </tr>
              </thead>
              <tbody>
                {ttSummaryRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No activity recorded for {selectedMonth}.
                    </td>
                  </tr>
                ) : (
                  ttSummaryRows.map((row, idx) => {
                    const net = row.freight - row.fuel - row.maint;
                    return (
                      <tr key={row.ttNumber}>
                        <td>{idx + 1}</td>
                        <td>
                          <strong>{row.ttNumber}</strong>
                        </td>
                        <td>{row.trips}</td>
                        <td>₹ {Math.round(row.freight).toLocaleString('en-IN')}</td>
                        <td>₹ {Math.round(row.fuel).toLocaleString('en-IN')}</td>
                        <td>₹ {Math.round(row.maint).toLocaleString('en-IN')}</td>
                        <td style={{ fontWeight: 700, color: net >= 0 ? '#059669' : '#dc2626' }}>
                          ₹ {Math.round(net).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
