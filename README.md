# OMM MAA LOGIVENTURES (OMLV) — Enterprise Fleet & Logistics Management System

Production-ready, executive-grade Logistics & Fleet Management web application built with **React**, **Vite**, **CSS Modules (`*.module.css`)**, **Firebase (Firestore, Storage, Authentication)**, and **SheetJS (`xlsx`)**.

> 📘 **Detailed Implementation & Flow Documentation**:
> For the complete breakdown of all dynamic implementations, business rules, lifecycle action modals, calculation engines, and database schemas ready for PDF conversion, see **[DYNAMIC_SYSTEM_IMPLEMENTATION.md](./DYNAMIC_SYSTEM_IMPLEMENTATION.md)**.

---

## 1. Overview & Architecture

The application serves **OMM MAA LOGIVENTURES PVT LTD** for comprehensive fleet oversight across oil marketing distribution (BPCL, IOCL, HPCL, Reliance), statutory vehicle compliance, and automated vendor ledgers.

### Core Hierarchy
```
Company (OMLV, OMT, ML, BG, ...)
   ↓
Sub-Company (Pradeep, HCCL, Manyebari, Reliance, MAUGALSARAI, ...)
   ↓
Plant / Terminal (Paradip Coastal, Jatni, Balasore, Jharsuguda, ...)
   ↓
TT / IT (Tanker Trucks: BHU077, OD-05-AW-4821, ...)
   ↓
Driver / Manager / Helper (Licensed personnel + photo storage)
   ↓
Retail Outlet (RO) (Highway fuel dispensing stations + RTKM distance)
   ↓
Freight / Rate Engine (Configurable distance slabs, KL capacity, and formulas)
   ↓
Toll / Ledger / Accounts (Automated Vendor → Ledger sync, TT toll tracking)
```

---

## 2. Key Modules & Features

### A. Company Master (`/Masters/CompanyMaster`)
- Supports **unlimited Companies and Sub-companies** (not limited to OMLV, OMT, ML, BG).
- Full CRUD with duplicate name/code detection.
- Hierarchy protection: prevents deactivating a company while it has active sub-companies or vehicles.

### B. TT / IT Master (`/Masters/TTMaster`)
- Fleet vehicle registry with manufacturer, chassis number, capacity (12, 14, 20, 24, 25, 28, 29, 35 KL), assigned driver, and manager.
- **Lifecycle Actions Dialog (`TTActionModal`)**:
  - **Shift Location**: Select new company and sub-company with effective date. Automatically records immutable entry in `ttHistory` with previous and new locations.
  - **Mark Sold**: Capture sale date and notes; updates vehicle status to `Sold`.
  - **Mark Scrap**: Capture scrap date and notes; updates vehicle status to `Scrap`.
  - **Audit History**: Displays complete chronological log of all historical transfers and status changes.

### C. Plant Master (`/Masters/PlantMaster`)
- Origin distribution terminals and coastal refineries linked to Company and Sub-Company.
- Dropdown source for RO Master.

### D. Retail Outlet (RO) Master (`/Masters/ROMaster`)
- Fuel pump destinations with RO Code, RO Name, address, contact phone, RTKM distance, and linked Plant.
- **Bulk Excel Import (`ExcelImportModal`)**:
  - Uploads `.xlsx`, `.xls`, `.csv` sheets.
  - Column validation, plant reference matching, duplicate RO Code detection.
  - Displays import summary: total rows, imported, skipped, duplicates.
  - Logs audit entry in `imports` collection.

### E. Employee / Driver / Helper Master (`/Masters/EmployeeMaster`)
- Designation-driven onboarding: **Driver**, **Manager**, **Helper**, or **Employee**.
- Captures Driving License No (DL), PL No, bank account, IFSC code, and address PIN.
- **Firebase Storage Photo Upload**: Uploads driver/employee photos to `employeePhotos/` with live thumbnail preview.
- Bulk Excel sheet import support.

### F. Vendor Master (`/Masters/VendorMaster`) & Ledger Automation
- 3 Vendor Categories: **Garage**, **Spare**, and **Other**.
- **AUTOMATED LEDGER TRANSFER**:
  - When any vendor is created, a linked ledger account is **automatically generated** in Ledger Master under *Sundry Creditors / Vendors*.
  - Idempotent and duplicate-safe: if vendor already has a ledger, no duplicate is created.

### G. Ledger Master (`/AccountsSetting/AccountLedger`)
- Centralized general ledger accounts linked to vendors for accounts and audit oversight.

### H. Toll Master (`/TTLoading/ReportIndex` & Toll screens)
- Select a Tanker Truck (TT No) $\rightarrow$ upload toll plaza expense Excel file.
- Expected columns: `Date & Time`, `Description`, `Debit Amt`.
- Stores transactions linked to the vehicle in `tollTransactions` with TT filtering.

### I. Freight Master & Precision Calculation Engine (`/Masters/FreightMaster`)
- Stores verified rates across all OMLV, OMT, ML, BG, KCCL, and Reliance routes.
- **Precision Floating-Point Engine**:
  - Supports configurable formulas:
    - `RATE_X_KL_X_RTKM`: $\text{Rate} \times \text{KL} \times \text{RTKM}$
    - `RATE_X_KL`: $\text{Rate} \times \text{KL}$
    - `RATE_X_RTKM`: $\text{Rate} \times \text{RTKM}$
  - High floating-point precision: never truncates rates in storage.
  - Returns detailed calculation breakdown for audit verification.
- **Interactive Calculator Modal (`FreightCalcModal`)**:
  - Test and verify any combination of Company, Sub-Company, KL, and distance with immediate calculation breakdown.

---

## 3. Verified Freight Rates Seed Data

| Company | Sub-Company | Slabs / Conditions | Formula | Sample Verification |
|---|---|---|---|---|
| **OMLV / OMT / ML / BG** | Pradeep | 12 KL Above 30KM | Rate $\times$ KL $\times$ RTKM | $3.1338 \times 12 \times 100 = 3,760.56$ |
| **OMLV / OMT / ML / BG** | Pradeep | 12 KL Below 30KM | Rate $\times$ KL | $141.83 \times 12 = 1,701.96$ |
| **OMLV / OMT / ML / BG** | Pradeep | 14 KL Above 30KM | Rate $\times$ KL $\times$ RTKM | $2.9662 \times 14 \times 100 = 4,152.68$ |
| **OMLV / OMT / ML / BG** | Pradeep | 14 KL Below 30KM | Rate $\times$ KL | $134.14 \times 14 = 1,877.96$ |
| **OMLV / OMT / ML / BG** | Pradeep | 20 KL Above 30KM | Rate $\times$ KL $\times$ RTKM | $2.7749 \times 20 \times 100 = 5,549.80$ |
| **OMLV / OMT / ML / BG** | Pradeep | 20 KL Below 30KM | Rate $\times$ KL | $117.31 \times 20 = 2,346.20$ |
| **OMLV / OMT / ML / BG** | Pradeep | 24 KL Above 30KM | Rate $\times$ KL $\times$ RTKM | $2.6308 \times 24 \times 100 = 6,313.92$ |
| **OMLV / OMT / ML / BG** | Pradeep | 24 KL Below 30KM | Rate $\times$ KL | $110.75 \times 24 = 2,658.00$ |
| **OMLV / OMT / ML / BG** | Pradeep | 25 KL Above 30KM | Rate $\times$ KL $\times$ RTKM | $2.6308 \times 25 \times 100 = 6,577.00$ |
| **OMLV / OMT / ML / BG** | Pradeep | 28 KL Above 30KM | Rate $\times$ KL $\times$ RTKM | $2.6308 \times 28 \times 100 = 7,366.24$ |
| **OMLV / OMT / ML / BG** | Pradeep | 29 KL Above 30KM | Rate $\times$ KL $\times$ RTKM | $2.7708 \times 29 \times 100 = 8,035.32$ |
| **ML** | MAUGALSARAI | 12 KL Below 49 | Rate $\times$ KL | $160.2044 \times 12 = 1,922.45$ |
| **ML** | MAUGALSARAI | 12 KL 50-224 | Rate $\times$ KL $\times$ RTKM | $3.2291 \times 12 \times 100 = 3,874.92$ |
| **ML** | MAUGALSARAI | 12 KL 225-349 | Rate $\times$ KL $\times$ RTKM | $3.0618 \times 12 \times 250 = 9,185.40$ |
| **ML** | MAUGALSARAI | 12 KL Above 350 | Rate $\times$ KL $\times$ RTKM | $3.057 \times 12 \times 400 = 14,673.60$ |
| **ML** | MAUGALSARAI | 20 KL Slabs | Configurable | Stored as `null` (unconfigured) per specs |
| **OMLV** | KCCL | 20 KL (Any Place) | Rate $\times$ KL | $3,250 \times 20 = 65,000.00$ |
| **OMLV** | KCCL | 20 KL (Lakhanpur) | Rate $\times$ KL | $2,650 \times 20 = 53,000.00$ |
| **OMT** | Reliance | Route-specific | Above/Below 60KM | Stored with exact rates ($2.1433$, $2.1776$, $140$) |

---

## 4. Setup & Running Locally

### Step 1: Clone and Install Dependencies
```bash
git clone <repository-url>
cd omlv
npm install
```

### Step 2: Environment Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Fill in your Firebase project credentials:
```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=omlv-fleet.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=omlv-fleet
VITE_FIREBASE_STORAGE_BUCKET=omlv-fleet.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=109283748291
VITE_FIREBASE_APP_ID=1:109283748291:web:98127391823
```

> **Note on Local / Fallback Mode:**
> If you start the app without a `.env` file, the application gracefully activates **Local Storage Persistence Mode**. All CRUD operations, search, filters, and seed operations continue to function and persist in your browser!

### Step 3: Run the Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### Step 4: 1-Click Master Data Seeding
Click the **"Seed Rates"** button in the Topbar (or on the Dashboard). This idempotently populates:
- 4 Primary Companies (OMLV, OMT, ML, BG)
- 11 Sub-Companies
- 4 Major Coastal Depots & Terminals
- All verified Freight rate schedules

Running the seed multiple times will **never create duplicate records**.

---

## 5. Firebase Security Rules & Deployment

Deploy Firestore security rules and composite indexes:
```bash
firebase deploy --only firestore:rules,storage:rules,firestore:indexes
```

- **`firestore.rules`**: Protects master collections, enforces authentication, and restricts administrative overrides.
- **`storage.rules`**: Validates uploaded driver photos and Excel spreadsheets (size and MIME type validation).
- **`firestore.indexes.json`**: Pre-configured composite indexes for fast compound querying.

---

## 6. Production Build
```bash
npm run build
```
Produces an optimized bundle in `dist/` ready for hosting on Firebase Hosting, Vercel, or AWS S3.
