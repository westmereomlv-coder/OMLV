# Two-Excel Bank Reconciliation & Staff/People Report Notes

## 1. Two-Excel Bank Reconciliation (`Accounts > 8. Bank Reconciliation`)
- **Files Added / Updated**:
  - `src/components/Accounts/BankReconciliationView.jsx`
  - `src/components/Accounts/BankReconciliationView.module.css`
  - `src/data/navigation.js`
  - `src/data/pagesConfig.js`
  - `src/App.jsx`
- **Features Implemented**:
  - **Software Excel Export**: Downloads Daily Maintenance records with columns `TT Number`, `Date`, `Description`, and `Amount`.
  - **Bank Statement Upload**: Supports uploading `.xlsx`, `.xls`, or `.csv` bank statements (and includes a Sample Bank Statement generator).
  - **Smart Date + Amount Matching**:
    - Matches bank debit rows against Software Daily Maintenance entries by **Date + Amount** using a 1-to-1 FIFO queue per `(date, amount)` so repeated amounts on the same date (e.g., multiple `1750`, `1000`, `500` entries on the same day) map cleanly to their respective TT Numbers and descriptions without cross-date leakage.
    - Matches bank credit rows against Software `khataTransactions` (`Payment Received` credits).
  - **Side-by-Side Comparison & Color Indicators**:
    - Compares **Bank Debit vs Software Debit**, **Bank Credit vs Software Credit**, and **Bank Balance vs Software Balance**.
    - **Green** indicates matched entries; **Red** highlights mismatches (e.g., a bank debit missing from software).
  - **Inline Fix & Daily Maintenance Sync**:
    - On any red mismatch row, users can directly enter `Amount`, `TT Number`, and `Description` (with `Date` auto-filled from the bank statement row) and save/sync it directly to `dailyMaintenance` in Firestore, immediately updating the Software Balance.
  - **Export Reconciled Excel**: Exports the full side-by-side reconciliation sheet to Excel.

## 2. Report Page: Filter by People / Staff (`Accounts > 7. Monthly Report`)
- **File Updated**:
  - `src/components/Reports/MonthlyReportView.jsx`
- **Features Implemented**:
  - Added a **Filter by People / Staff** dropdown (`selectedStaff`) in the Monthly Report filter strip.
  - Selecting a staff/person (e.g., `Rajesh`) displays their **Staff / People Ledger**:
    - Individual transactions (`Date`, `TT Number`, `Work / Description`, `Amount`)
    - Vehicles worked on
    - **Total Lump Sum** for the selected month.
