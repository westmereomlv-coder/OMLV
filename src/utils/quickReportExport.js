import * as XLSX from 'xlsx';
import { dbHelper } from '../services/dbHelper';

const PAGE_COLLECTION_MAP = {
  'dashboard': 'ttLoadings',
  'tt-loading-suite': 'ttLoadings',
  'reliance-tt-loading': 'ttLoadings',
  'tt-loading-report': 'ttLoadings',
  'hsd-balance-master': 'ttFuelBalances',
  'allot-hsd': 'extraHsdAllotments',
  'toll-master': 'tollTransactions',
  'account-admin-suite': 'paymentsReceived',
  'payment-received': 'paymentsReceived',
  'vendor-payments': 'vendorDisbursements',
  'petrol-pump-management': 'pumpFuelDispatches',
  'pump-dashboard': 'fuelRequests',
  'vehicle-khata': 'ttLoadings',
  'emi-payment-index': 'emis',
  'monthly-report': 'ttLoadings',
  'bank-reconciliation': 'paymentsReceived',
  'bank-flow-diagram': 'paymentsReceived',
  'tyre-master': 'tyreMasterCatalog',
  'tyre-management': 'tyres',
  'tt-document-index': 'ttDocuments',
  'tt-document-warnings': 'ttDocuments',
  'tt-vault': 'ttVaultPapers',
  'otp-card-master': 'otpFuelCards',
  'otp-fuel': 'otpFuelEntries',
  'driver-expense-suite': 'driverExpenses',
  'driver-expense-index': 'driverExpenses',
  'maintenance-suite': 'garageRepairJobs',
  'reported-problem-index': 'maintenanceLogs',
  'job-card-index': 'garageRepairJobs',
  'garage-dashboard': 'garageRepairJobs',
  'spare-dashboard': 'sparePartsSales',
  'spare-parts-bill-index': 'sparePartsSales',
  'labour-bill-index': 'garageRepairJobs',
  'central-passing': 'assetPassingRequests',
  'fleet-supervisor-hub': 'workAllocations'
};

const extractRecordDate = (row) => {
  const raw =
    row.date ||
    row.loadingDate ||
    row.expenseDate ||
    row.transactionDate ||
    row.changeDate ||
    row.purchaseDate ||
    row.createdAt ||
    '';
  if (!raw) return '';
  if (typeof raw?.toDate === 'function') return raw.toDate().toISOString().split('T')[0];
  return String(raw).split('T')[0];
};

const cleanRowsForExport = (rows) => {
  const skip = new Set(['password', 'upiScannerPhoto', 'fileDataUrl', '__v']);
  return rows.map((row, idx) => {
    const out = { 'S.No': idx + 1 };
    Object.entries(row).forEach(([k, v]) => {
      if (skip.has(k) || v === null || v === undefined || v === '' || typeof v === 'object') return;
      const label = k.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
      out[label] = v;
    });
    return out;
  });
};

export const fetchFilteredReportRows = async (pageId, { mode = 'all', month = '', year = '', fromDate = '', toDate = '' } = {}) => {
  const colName = PAGE_COLLECTION_MAP[pageId] || `page_${String(pageId || '').replace(/-/g, '_')}`;
  const list = (await dbHelper.list(colName, {}, 'createdAt', 'desc', { silent: true }).catch(() => [])) || [];

  const filtered = list.filter((row) => {
    if (row.isActive === false) return false;
    const d = extractRecordDate(row);
    if (mode === 'monthly' && month) return d.startsWith(month);
    if (mode === 'annual' && year) return d.startsWith(year);
    if (mode === 'range') {
      if (fromDate && (!d || d < fromDate)) return false;
      if (toDate && (!d || d > toDate)) return false;
    }
    return true;
  });

  return { colName, rows: filtered };
};

export const downloadExcelQuickReport = async (pageId, title, filterOpts) => {
  const { rows } = await fetchFilteredReportRows(pageId, filterOpts);
  if (!rows.length) {
    throw new Error('No records found for the selected filter period.');
  }
  const clean = cleanRowsForExport(rows);
  const ws = XLSX.utils.json_to_sheet(clean);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');
  const safeTitle = String(title || pageId || 'OMLV_Report').replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(wb, `${safeTitle}_${filterOpts.mode || 'all'}.xlsx`);
  return rows.length;
};

export const downloadPdfQuickReport = async (pageId, title, filterOpts) => {
  const { rows } = await fetchFilteredReportRows(pageId, filterOpts);
  if (!rows.length) {
    throw new Error('No records found for the selected filter period.');
  }
  const clean = cleanRowsForExport(rows);
  const headers = Object.keys(clean[0] || {}).slice(0, 8);
  const periodLabel =
    filterOpts.mode === 'monthly' ? `Month: ${filterOpts.month || 'All'}` :
    filterOpts.mode === 'annual' ? `Year: ${filterOpts.year || 'All'}` :
    filterOpts.mode === 'range' ? `Range: ${filterOpts.fromDate || '-'} to ${filterOpts.toDate || '-'}` :
    'All Records';

  const html = `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${title} — Report</title>
        <style>
          body { font-family: Inter, Arial, sans-serif; padding: 24px; color: #0f172a; }
          h1 { font-size: 18px; margin: 0 0 4px; }
          .meta { font-size: 12px; color: #475569; margin-bottom: 16px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
          th { background: #f1f5f9; font-weight: 700; text-transform: uppercase; font-size: 10px; }
        </style>
      </head>
      <body>
        <h1>${title} — Report</h1>
        <div class="meta">OMLV Fleet Operations &bull; ${periodLabel} &bull; Total Records: ${rows.length} &bull; Generated: ${new Date().toLocaleString('en-IN')}</div>
        <table>
          <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
          <tbody>
            ${clean.map((r) => `<tr>${headers.map((h) => `<td>${r[h] ?? ''}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const win = window.open('', '_blank', 'width=1000,height=700');
  if (!win) throw new Error('Popup blocked! Please allow popups to download PDF.');
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
  return rows.length;
};
