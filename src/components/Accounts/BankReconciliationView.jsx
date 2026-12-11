import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Save,
  Upload
} from 'lucide-react';
import { dbHelper } from '../../services/dbHelper';
import { ttService } from '../../services/ttService';
import { excelHelper } from '../Excel/excelHelper';
import styles from './BankReconciliationView.module.css';

const normalizeDateKey = (val) => {
  if (!val) return '';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const dt = new Date(s);
  if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  return s;
};

const toNum = (v) => {
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(String(v).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

const fmtINR = (n) =>
  `₹ ${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const BankReconciliationView = () => {
  const [softwareDebits, setSoftwareDebits] = useState([]);
  const [softwareCredits, setSoftwareCredits] = useState([]);
  const [tts, setTts] = useState([]);
  const [bankRows, setBankRows] = useState([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [inlineDrafts, setInlineDrafts] = useState({});
  const [savingRowId, setSavingRowId] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  const bankInputRef = useRef(null);
  const swInputRef = useRef(null);

  const loadSoftwareData = async () => {
    const [maintList, khataList, paymentsList, disbList, ttList] = await Promise.all([
      dbHelper.list('dailyMaintenance').catch(() => []),
      dbHelper.list('khataTransactions').catch(() => []),
      dbHelper.list('paymentsReceived').catch(() => []),
      dbHelper.list('vendorDisbursements').catch(() => []),
      ttService.listTTs({}, false).catch(() => [])
    ]);

    const debits = [
      ...(maintList || []).map((m, idx) => ({
        id: m.id || `sw_d_${idx}`,
        ttNumber: m.ttNumber || m.vehicleNo || '',
        date: normalizeDateKey(m.date || m.createdAt),
        description: m.description || m.workDescription || m.category || 'Daily Maintenance',
        amount: toNum(m.amount || m.cost || m.totalAmount)
      })),
      ...(disbList || []).map((d, idx) => ({
        id: d.id || `sw_disb_${idx}`,
        ttNumber: '',
        date: normalizeDateKey(d.date || d.createdAt),
        description: `Vendor Payment: ${d.vendorName || 'Vendor'} (${d.utr || d.paymentMode || 'NEFT'})`,
        amount: toNum(d.amount)
      }))
    ].filter((d) => d.amount > 0);

    const khataCredits = (khataList || [])
      .filter((k) => String(k.type || '').toLowerCase().includes('credit') || String(k.type || '').toLowerCase().includes('receive'))
      .map((k, idx) => ({
        id: k.id || `sw_c_${idx}`,
        ttNumber: k.ttNumber || '',
        date: normalizeDateKey(k.date || k.createdAt),
        description: k.description || k.particulars || k.partyName || 'Payment Received',
        amount: toNum(k.amount)
      }))
      .filter((c) => c.amount > 0);

    const khataIds = new Set(khataCredits.map((c) => c.id));
    const paymentCredits = (paymentsList || [])
      .filter((p) => !khataIds.has(`KH-${p.id}`))
      .map((p, idx) => ({
        id: p.id || `sw_p_${idx}`,
        ttNumber: '',
        date: normalizeDateKey(p.date || p.createdAt),
        description: `Payment Received: ${p.customer || 'Customer'} (${p.utr || ''})`,
        amount: toNum(p.amount)
      }))
      .filter((c) => c.amount > 0);

    const credits = [...khataCredits, ...paymentCredits];

    setSoftwareDebits(debits);
    setSoftwareCredits(credits);
    setTts(ttList || []);
  };

  useEffect(() => {
    loadSoftwareData();
  }, []);

  const handleDownloadSoftwareExcel = () => {
    const combined = [
      ...softwareDebits.map((d) => ({
        date: d.date,
        details: d.description,
        ref: d.ttNumber || '-',
        debit: d.amount,
        credit: 0
      })),
      ...softwareCredits.map((c) => ({
        date: c.date,
        details: c.description,
        ref: c.ttNumber || '-',
        debit: 0,
        credit: c.amount
      }))
    ].sort((a, b) => String(a.date).localeCompare(String(b.date)));

    let running = 0;
    const rows = combined.map((item) => {
      running = running + item.credit - item.debit;
      return {
        Date: item.date,
        Details: item.details,
        'Cheque/Ref No.': item.ref,
        Debit: item.debit,
        Credit: item.credit,
        Balance: running
      };
    });
    excelHelper.exportToExcel(rows, `OMLV_Software_Statement_${Date.now()}.xlsx`, 'Software_Data');
  };

  const handleDownloadSampleBank = () => {
    const sample = [
      { Date: '01-08-2026', Details: 'UPI/NEFT Transfer', 'Cheque/Ref No.': '', Debit: 1750, Credit: 0, Balance: 98250 },
      { Date: '01-08-2026', Details: 'UPI Transfer', 'Cheque/Ref No.': '', Debit: 1750, Credit: 0, Balance: 96500 },
      { Date: '02-08-2026', Details: 'NEFT Receipt', 'Cheque/Ref No.': '', Debit: 0, Credit: 25000, Balance: 121500 },
      { Date: '05-08-2026', Details: 'Bank Transfer', 'Cheque/Ref No.': '', Debit: 10000, Credit: 0, Balance: 111500 }
    ];
    excelHelper.exportToExcel(sample, 'Sample_Bank_Statement.xlsx', 'Bank_Statement');
  };

  const handleUploadSoftwareExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await excelHelper.parseFile(file);
    const rawRows = parsed?.rows || [];
    const debits = [];
    const credits = [];

    rawRows.forEach((r, idx) => {
      const ttNumber = String(r['TT Number'] || r['TT No'] || r['Cheque/Ref No.'] || r.ttNumber || '').trim();
      const date = normalizeDateKey(r.Date || r.date);
      const description = String(r.Description || r.description || r.Details || 'Daily Maintenance').trim();
      const debitAmt = toNum(r.Debit ?? r.debit ?? r.Amount ?? r.amount);
      const creditAmt = toNum(r.Credit ?? r.credit);

      if (debitAmt > 0) {
        debits.push({ id: `up_sw_d_${idx}`, ttNumber, date, description, amount: debitAmt });
      }
      if (creditAmt > 0) {
        credits.push({ id: `up_sw_c_${idx}`, ttNumber, date, description, amount: creditAmt });
      }
    });

    setSoftwareDebits(debits);
    setSoftwareCredits(credits);
    setStatusMsg(`Loaded ${debits.length} Software debits & ${credits.length} credits from Excel.`);
    if (swInputRef.current) swInputRef.current.value = '';
  };

  const handleUploadBankStatement = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await excelHelper.parseFile(file);
    const rows = (parsed?.rows || []).map((r, idx) => ({
      id: `bank_${idx}`,
      date: normalizeDateKey(r.Date || r['Txn Date'] || r['Value Date'] || r.date),
      rawDetails: String(r.Details || r.Particulars || r.Description || r.Narration || '').trim(),
      rawRef: String(r['Cheque/Ref No.'] || r['Ref No'] || r['Cheque No'] || r.Reference || '').trim(),
      bankDebit: toNum(r.Debit || r['Withdrawal Amt.'] || r.Withdrawal || r.DR),
      bankCredit: toNum(r.Credit || r['Deposit Amt.'] || r.Deposit || r.CR),
      bankBalance: toNum(r.Balance || r['Closing Balance'] || r.balance)
    })).filter((r) => r.date || r.bankDebit > 0 || r.bankCredit > 0);
    setBankRows(rows);
    setStatusMsg(`Uploaded ${rows.length} Bank Statement rows.`);
    if (bankInputRef.current) bankInputRef.current.value = '';
  };

  // Two-Excel Smart Matching (Date + Amount 1-to-1 Queue for Repeated Amounts)
  const reconciledRows = useMemo(() => {
    const filteredBank = bankRows.filter((r) => {
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      return true;
    });

    const debitPool = new Map();
    softwareDebits.forEach((d) => {
      const key = `${d.date}__${Math.round(d.amount * 100)}`;
      if (!debitPool.has(key)) debitPool.set(key, []);
      debitPool.get(key).push(d);
    });

    const creditPool = new Map();
    softwareCredits.forEach((c) => {
      const key = `${c.date}__${Math.round(c.amount * 100)}`;
      if (!creditPool.has(key)) creditPool.set(key, []);
      creditPool.get(key).push(c);
    });

    let runningSwBalance = filteredBank.length > 0
      ? filteredBank[0].bankBalance + filteredBank[0].bankDebit - filteredBank[0].bankCredit
      : 0;

    return filteredBank.map((row) => {
      let matchedDebit = null;
      let matchedCredit = null;

      if (row.bankDebit > 0) {
        const key = `${row.date}__${Math.round(row.bankDebit * 100)}`;
        const queue = debitPool.get(key);
        if (queue && queue.length > 0) matchedDebit = queue.shift();
      }

      if (row.bankCredit > 0) {
        const key = `${row.date}__${Math.round(row.bankCredit * 100)}`;
        const queue = creditPool.get(key);
        if (queue && queue.length > 0) matchedCredit = queue.shift();
      }

      const swDebit = matchedDebit ? matchedDebit.amount : 0;
      const swCredit = matchedCredit ? matchedCredit.amount : 0;
      runningSwBalance = runningSwBalance - swDebit + swCredit;

      const debitMismatch = row.bankDebit > 0 && Math.abs(row.bankDebit - swDebit) > 0.01;
      const creditMismatch = row.bankCredit > 0 && Math.abs(row.bankCredit - swCredit) > 0.01;

      const displayDetails = matchedDebit?.description || matchedCredit?.description || row.rawDetails || '-';
      const displayRef = matchedDebit?.ttNumber || matchedCredit?.ttNumber || row.rawRef || '-';

      return {
        ...row,
        swDebit,
        swCredit,
        swBalance: runningSwBalance,
        debitMismatch,
        creditMismatch,
        displayDetails,
        displayRef,
        isFullyMatched: !debitMismatch && !creditMismatch
      };
    });
  }, [bankRows, softwareDebits, softwareCredits, fromDate, toDate]);

  const totals = useMemo(() => {
    if (reconciledRows.length === 0) {
      return {
        bankDebit: 0,
        swDebit: softwareDebits.reduce((s, d) => s + d.amount, 0),
        bankCredit: 0,
        swCredit: softwareCredits.reduce((s, c) => s + c.amount, 0),
        matched: 0,
        mismatched: 0
      };
    }
    return reconciledRows.reduce(
      (acc, r) => ({
        bankDebit: acc.bankDebit + r.bankDebit,
        swDebit: acc.swDebit + r.swDebit,
        bankCredit: acc.bankCredit + r.bankCredit,
        swCredit: acc.swCredit + r.swCredit,
        matched: acc.matched + (r.isFullyMatched ? 1 : 0),
        mismatched: acc.mismatched + (!r.isFullyMatched ? 1 : 0)
      }),
      { bankDebit: 0, swDebit: 0, bankCredit: 0, swCredit: 0, matched: 0, mismatched: 0 }
    );
  }, [reconciledRows, softwareDebits, softwareCredits]);

  const handleSaveInlineFix = async (row) => {
    const draft = inlineDrafts[row.id] || {};
    const amt = toNum(draft.amount !== undefined ? draft.amount : row.bankDebit);
    const category = draft.category || 'Maintenance';
    const justification = (draft.justification || '').trim();
    if (amt <= 0) return;
    if (category === 'Others' && !justification) {
      alert('Validation required: Please enter a justification/reason for "Others" before syncing.');
      return;
    }
    setSavingRowId(row.id);
    try {
      const desc = category === 'Others'
        ? `[Others: ${justification}] ${draft.description || row.rawDetails || ''}`.trim()
        : `[${category}] ${draft.description || row.rawDetails || 'Bank Reconciliation Entry'}`.trim();

      await dbHelper.create('dailyMaintenance', {
        ttNumber: draft.ttNumber || '',
        date: row.date,
        category,
        justification: category === 'Others' ? justification : '',
        description: desc,
        amount: amt,
        source: 'bank_reconciliation',
        createdAt: new Date().toISOString()
      });

      if (category === 'Others') {
        await dbHelper.create('ledgers', {
          name: justification,
          ledgerName: justification,
          vendorName: justification,
          category: 'OTHER',
          openingBalance: 0,
          purchase: 0,
          payment: amt,
          debit: amt,
          credit: 0,
          closingBalance: -amt,
          date: row.date,
          ttNumber: draft.ttNumber || '',
          source: 'bank_reconciliation_others',
          isActive: true,
          createdAt: new Date().toISOString()
        });
      } else if (category === 'Vendor Payment') {
        await dbHelper.create('vendorDisbursements', {
          date: row.date,
          vendorName: draft.description || justification || 'Vendor (Bank Recon)',
          vendorCategory: 'Vendor',
          amount: amt,
          paymentMode: 'NEFT',
          utr: row.rawRef || `RECON-${Date.now().toString().slice(-5)}`,
          remarks: `Synced from Bank Reconciliation (${row.date})`,
          createdAt: new Date().toISOString()
        });
      }

      await loadSoftwareData();
      setInlineDrafts((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      setStatusMsg(
        category === 'Others'
          ? `Synced ₹${amt} (${row.date}) & auto-created Ledger "${justification}".`
          : `Synced ₹${amt} (${row.date}) as ${category}.`
      );
    } finally {
      setSavingRowId(null);
    }
  };

  const handleExportReconciled = () => {
    const rows = reconciledRows.map((r) => ({
      Date: r.date,
      Details: r.displayDetails,
      'TT / Ref No.': r.displayRef,
      'Bank Debit': r.bankDebit,
      'Software Debit': r.swDebit,
      'Bank Credit': r.bankCredit,
      'Software Credit': r.swCredit,
      'Bank Balance': r.bankBalance,
      'Software Balance': r.swBalance,
      Status: r.isFullyMatched ? 'Matched' : 'Mismatch'
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reconciliation');
    XLSX.writeFile(wb, `OMLV_Bank_Reconciliation_${Date.now()}.xlsx`);
  };

  return (
    <div className={styles.pageWrap}>
      <div className={styles.toolbarCard}>
        <div className={styles.toolbarLeft}>
          <input ref={bankInputRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleUploadBankStatement} />
          <input ref={swInputRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={handleUploadSoftwareExcel} />

          <button type="button" className={styles.primaryBtn} onClick={() => bankInputRef.current?.click()}>
            <Upload size={15} />
            <span>Upload Bank Statement</span>
          </button>
          <button type="button" className={styles.btn} onClick={handleDownloadSoftwareExcel}>
            <Download size={15} />
            <span>Download Software Excel</span>
          </button>
          <button type="button" className={styles.btn} onClick={() => swInputRef.current?.click()}>
            <FileSpreadsheet size={15} />
            <span>Upload Software Excel</span>
          </button>
          <button type="button" className={styles.btn} onClick={handleDownloadSampleBank}>
            <Download size={14} />
            <span>Sample Bank Sheet</span>
          </button>
        </div>

        <div className={styles.toolbarRight}>
          <input type="date" className={styles.dateInput} value={fromDate} onChange={(e) => setFromDate(e.target.value)} title="From Date" />
          <input type="date" className={styles.dateInput} value={toDate} onChange={(e) => setToDate(e.target.value)} title="To Date" />
          <button type="button" className={styles.btn} onClick={loadSoftwareData} title="Refresh Software Data">
            <RefreshCw size={14} />
          </button>
          {reconciledRows.length > 0 && (
            <button type="button" className={styles.btn} onClick={handleExportReconciled}>
              <FileSpreadsheet size={15} />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className={styles.statusBanner}>
          <span>{statusMsg}</span>
        </div>
      )}

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Bank Debit vs Software Debit</span>
          <div className={styles.kpiValue}>
            {fmtINR(totals.bankDebit)} <span className={styles.kpiSub}>vs {fmtINR(totals.swDebit)}</span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Bank Credit vs Software Credit</span>
          <div className={styles.kpiValue}>
            {fmtINR(totals.bankCredit)} <span className={styles.kpiSub}>vs {fmtINR(totals.swCredit)}</span>
          </div>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Matched Rows</span>
          <div className={styles.kpiValue} style={{ color: '#059669' }}>{totals.matched}</div>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Mismatches (Action Needed)</span>
          <div className={styles.kpiValue} style={{ color: totals.mismatched > 0 ? '#dc2626' : '#059669' }}>{totals.mismatched}</div>
        </div>
      </div>

      <div className={styles.tableCard}>
        {reconciledRows.length === 0 ? (
          <div className={styles.emptyState}>
            <FileSpreadsheet size={34} color="#2563eb" />
            <h3>Upload Your Bank Statement to Start Reconciliation</h3>
            <p>
              Software Daily Maintenance entries ({softwareDebits.length} debits, {softwareCredits.length} credits) are loaded.
              Upload your Bank Statement Excel/CSV above to match by Date &amp; Amount.
            </p>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Details (Software Desc)</th>
                  <th>TT / Ref No.</th>
                  <th>Bank Debit</th>
                  <th>Software Debit</th>
                  <th>Bank Credit</th>
                  <th>Software Credit</th>
                  <th>Bank Balance</th>
                  <th>Software Balance</th>
                  <th>Status / Inline Fix</th>
                </tr>
              </thead>
              <tbody>
                {reconciledRows.map((row) => {
                  const draft = inlineDrafts[row.id] || {};
                  return (
                    <tr key={row.id}>
                      <td>{row.date}</td>
                      <td>{row.displayDetails}</td>
                      <td><strong>{row.displayRef}</strong></td>
                      <td>{row.bankDebit > 0 ? fmtINR(row.bankDebit) : '-'}</td>
                      <td className={row.debitMismatch ? styles.cellRed : row.bankDebit > 0 ? styles.cellGreen : ''}>
                        {row.debitMismatch ? (
                          <div className={styles.inlineFixBox}>
                            <input
                              type="number"
                              placeholder={String(row.bankDebit)}
                              className={styles.inlineInput}
                              value={draft.amount ?? ''}
                              onChange={(e) =>
                                setInlineDrafts((p) => ({ ...p, [row.id]: { ...p[row.id], amount: e.target.value } }))
                              }
                            />
                            <span className={styles.diffTag}>Diff: {fmtINR(row.bankDebit)}</span>
                          </div>
                        ) : row.swDebit > 0 ? fmtINR(row.swDebit) : '-'}
                      </td>
                      <td>{row.bankCredit > 0 ? fmtINR(row.bankCredit) : '-'}</td>
                      <td className={row.creditMismatch ? styles.cellRed : row.bankCredit > 0 ? styles.cellGreen : ''}>
                        {row.swCredit > 0 ? fmtINR(row.swCredit) : row.creditMismatch ? 'Missing' : '-'}
                      </td>
                      <td>{fmtINR(row.bankBalance)}</td>
                      <td style={{ fontWeight: 700 }}>{fmtINR(row.swBalance)}</td>
                      <td>
                        {row.isFullyMatched ? (
                          <span className={styles.badgeGreen}><CheckCircle2 size={13} /> Matched</span>
                        ) : row.debitMismatch ? (
                          <div className={styles.inlineMetaRow} style={{ flexWrap: 'wrap', gap: '4px' }}>
                            <select
                              className={styles.inlineSelect}
                              value={draft.category ?? 'Maintenance'}
                              onChange={(e) =>
                                setInlineDrafts((p) => ({ ...p, [row.id]: { ...p[row.id], category: e.target.value } }))
                              }
                            >
                              <option value="Maintenance">Maintenance</option>
                              <option value="HSD">HSD</option>
                              <option value="Vendor Payment">Vendor Payment</option>
                              <option value="Others">Others</option>
                            </select>
                            <select
                              className={styles.inlineSelect}
                              value={draft.ttNumber ?? ''}
                              onChange={(e) =>
                                setInlineDrafts((p) => ({ ...p, [row.id]: { ...p[row.id], ttNumber: e.target.value } }))
                              }
                            >
                              <option value="">TT No.</option>
                              {tts.map((t) => (
                                <option key={t.id} value={t.ttNumber}>{t.ttNumber}</option>
                              ))}
                            </select>
                            {(draft.category === 'Others') && (
                              <input
                                type="text"
                                placeholder="Validation / Justification *"
                                className={styles.inlineInput}
                                style={{ borderColor: '#dc2626', minWidth: '150px' }}
                                value={draft.justification ?? ''}
                                onChange={(e) =>
                                  setInlineDrafts((p) => ({ ...p, [row.id]: { ...p[row.id], justification: e.target.value } }))
                                }
                              />
                            )}
                            <input
                              type="text"
                              placeholder="Description"
                              className={styles.inlineInput}
                              value={draft.description ?? ''}
                              onChange={(e) =>
                                setInlineDrafts((p) => ({ ...p, [row.id]: { ...p[row.id], description: e.target.value } }))
                              }
                            />
                            <button
                              type="button"
                              className={styles.syncBtn}
                              disabled={savingRowId === row.id}
                              onClick={() => handleSaveInlineFix(row)}
                            >
                              <Save size={12} />
                              <span>Sync</span>
                            </button>
                          </div>
                        ) : (
                          <span className={styles.badgeRed}><AlertTriangle size={13} /> Credit Mismatch</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
