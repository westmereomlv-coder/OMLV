/**
 * Easy-language guide for every screen in OMLV Fleet Operations.
 * Shown in the right-side Info Drawer when clicking the (i) icon in the Topbar.
 */
export const PAGE_GUIDE_DATA = {
  // === DASHBOARDS & COMMAND ===
  'dashboard': {
    purpose: 'Your main control room. Shows overall revenue, payments received, expenses, pending credit, net profit, and live 3-day TT loading activity at a glance.',
    dataFrom: [
      'TT Loadings & Freight Rates (revenue)',
      'Payments Received & Vendor Disbursements (cash flow)',
      'Fuel Requests, Garage, Spare Parts & Driver Expenses',
      'EMI Payments, Tolls, Tyres & Batteries'
    ],
    usedIn: ['Click any KPI card or the 12 Pillars dropdown to jump directly to its detailed page.'],
    tips: ['Use the top Company & Date filters to switch between All Companies or one specific company.', 'Expand the 12 Pillars and 3-Day Tracker only when needed to keep your view clean.']
  },
  'icon-dashboard': {
    purpose: 'Quick visual launcher showing all major software modules as simple clickable icons.',
    dataFrom: ['Software navigation menu & your role permissions.'],
    usedIn: ['Quickly open any screen in one click without searching the sidebar.'],
    tips: ['Helpful on tablets and touch screens for fast daily navigation.']
  },
  'software-flow-map': {
    purpose: 'Visual flowchart showing how Masters, Operations, Branch Portals, Passing, and Accounts connect to each other.',
    dataFrom: ['Static system architecture map.'],
    usedIn: ['Helps new staff and admins understand the full workflow order.'],
    tips: ['Start setting up from left (Masters) to right (Operations → Passing → Accounts).']
  },
  'staff-dashboard': {
    purpose: 'Daily operations dashboard for office staff and managers to track pending tasks, dispatches, and alerts.',
    dataFrom: ['TT Loadings, Work Allocations, Daily Maintenance & Fuel Requests.'],
    usedIn: ['Quick access to daily entry forms.'],
    tips: ['Check this page every morning to clear pending follow-ups.']
  },
  'fleet-supervisor-hub': {
    purpose: 'Central control screen for fleet supervisors to monitor vehicle status, active drivers, allocations, and ongoing trips.',
    dataFrom: ['TT Master, Employee Master, TT Loadings & Maintenance logs.'],
    usedIn: ['Updates driver/TT readiness for dispatch.'],
    tips: ['Use the eye/view actions to inspect full vehicle details without horizontal scrolling.']
  },

  // === COMMUNICATION ===
  'daily-maintenance-chat': {
    purpose: 'Team WhatsApp-style chat for daily vehicle maintenance requests, bill photos, and payment QR codes.',
    dataFrom: ['Manual messages & photos uploaded by team members.', 'UPI QR codes can be fetched directly from Employee Master.'],
    usedIn: ['Links maintenance discussions to TT Numbers and accounts approval.'],
    tips: ['Click Upload QR from Employee Master and pick Driver/Helper (by TT No) or Manager/Employee (by Name).']
  },
  'software-whatsapp-chat': {
    purpose: 'Inbox showing automated WhatsApp messages sent by the software (like TT Loading dispatch alerts & pump notifications) across both connected Meta API numbers.',
    dataFrom: ['WhatsApp API Master logs (automatic outgoing & incoming replies).'],
    usedIn: ['Helps confirm whether drivers, pumps, or vendors received software alerts.'],
    tips: ['Switch between the two WhatsApp number cards to view each account separately.']
  },

  // === MASTERS ===
  'company-master': {
    purpose: 'Core list of all operating companies (e.g., OMLV, OMT, BGR) and their sub-companies/client divisions (e.g., BPCL PARADEEP, RELIANCE).',
    dataFrom: ['Added manually by Super Admin (including Company Type & Freight Rate Logic per sub-company).'],
    usedIn: ['TT Master, Plant Master, RO Master, Freight Master, TT Loading, Accounts & Reports.'],
    tips: ['Always add companies and sub-companies here FIRST before importing TT Master Excel sheets.']
  },
  'employee-master': {
    purpose: 'Stores all Drivers, Helpers, Managers, and Office Employees along with phone numbers, DL details, salary, bank details, and UPI QR codes.',
    dataFrom: ['Manual entry or Excel import.'],
    usedIn: ['TT Master (driver/manager assignment), TT Loading (WhatsApp alerts), Daily Maintenance Chat (QR fetch), and Salary.'],
    tips: ['Upload each person’s UPI QR photo in Edit mode so Daily Maintenance Chat can fetch it automatically.']
  },
  'tt-master': {
    purpose: 'Master registry of all tanker trucks (TTs) with capacity (KL), wheels, mileage, engine/chassis no, assigned company, driver, and manager.',
    dataFrom: ['Manual entry or Excel import (strictly validated against Company Master).'],
    usedIn: ['TT Loading, Toll Master, Fuel Requests, EMI, Tyres, Batteries, Documents & Passing.'],
    tips: ['Use the top Company Filter cards to view vehicles by company.', 'Click the Eye icon on any row to see full vehicle specs without scrolling.']
  },
  'plant-master': {
    purpose: 'List of supply plants/terminals (loading points) connected to specific companies and sub-companies.',
    dataFrom: ['Manual entry or Excel import.'],
    usedIn: ['RO Master (associated plant) and TT Loading (FROM dropdown).'],
    tips: ['Link each plant to the right Company & Sub-Company so RO filtering works accurately.']
  },
  'depo-master': {
    purpose: 'Distance table (RTKM) between Reliance depots (From Depo → To Depo).',
    dataFrom: ['Manual entry or Excel import.'],
    usedIn: ['Reliance TT Loading and Reliance Freight calculation.'],
    tips: ['Double-check RTKM values because freight payout depends directly on them.']
  },
  'ro-master': {
    purpose: 'List of Retail Outlets (fuel delivery destinations) with RO code, name, location, RTKM distance, and linked Plant.',
    dataFrom: ['Manual entry or Excel import.'],
    usedIn: ['TT Loading (TO dropdown — filtered automatically by selected Plant).'],
    tips: ['Only ROs linked to the chosen Plant show up in TT Loading to avoid wrong routes.']
  },
  'reliance-ro-master': {
    purpose: 'Separate Retail Outlet master dedicated to Reliance routes and distances.',
    dataFrom: ['Manual entry or Excel import.'],
    usedIn: ['Reliance TT Loading & Reliance Freight calculation.'],
    tips: ['Keep Reliance RO codes accurate to match dispatch sheets.']
  },
  'customer-master': {
    purpose: 'Directory of billing clients/customers with GST, contact details, and city.',
    dataFrom: ['Manual entry or Excel import.'],
    usedIn: ['Ledger Master, Payment Received & Monthly Freight Billing.'],
    tips: ['Each customer connects to accounts for tracking receivable balances.']
  },
  'vendor-master': {
    purpose: 'Master list of all Garage Workshops, Spare Parts Stores, and Petrol Pump vendors.',
    dataFrom: ['Manual entry or Excel import.'],
    usedIn: ['Ledger Master (auto-created!), Branch Portals, Vendor Payments, Petrol Pump Management & Passing Hub.'],
    tips: ['Adding a vendor here automatically creates their Ledger record for accounts.']
  },
  'account-ledger': {
    purpose: 'Opening balance, purchases, payments, debits, credits, and live closing balance for every customer, vendor, and party.',
    dataFrom: ['Auto-linked from Customer Master, Vendor Master, Payments Received, Disbursements & Passed Bills.'],
    usedIn: ['Accounts Hub, Vendor Payments & Monthly Reports.'],
    tips: ['Click the Eye icon on any ledger row to view complete details and statements.']
  },
  'freight-master': {
    purpose: 'Stores freight rates by Company, Sub-Company, Distance Slab / Route, and Tanker Capacity (KL).',
    dataFrom: ['Manual entry (use + Add to enter multiple KL capacities at once) or Excel import.'],
    usedIn: ['TT Loading (automatically calculates estimated trip freight).'],
    tips: ['Formula adapts automatically per sub-company (RATE × KL × RTKM or Flat RATE × KL).']
  },
  'reliance-freight-master': {
    purpose: 'Dedicated freight rate table for Reliance routes using Distance Slab (Above/Below 60KM) and Route From → To.',
    dataFrom: ['Manual entry (supports + Add multi-row KL & Rate builder) or Excel import.'],
    usedIn: ['Reliance TT Loading freight calculation.'],
    tips: ['Click + Add to enter multiple KL capacities and rates in a single save.']
  },
  'bank-master': {
    purpose: 'Company bank accounts with account number, IFSC, branch, opening balance, opening date, and UPI scanner.',
    dataFrom: ['Manual entry by Admin.'],
    usedIn: ['EMI Management (Loan Account auto-fetch), Payment Received, Vendor Payments, Bank Reconciliation & Bank Flow.'],
    tips: ['Always fill the exact Account Number so dropdowns across Accounts fetch it cleanly.']
  },
  'salary-master': {
    purpose: 'Defines base salary rules, allowances, and deductions for staff and drivers.',
    dataFrom: ['Manual entry linked with Employee Master.'],
    usedIn: ['Employee payroll calculations and Monthly Reports.'],
    tips: ['Update rules here whenever an employee’s pay structure changes.']
  },

  // === TOLL & FASTAG ===
  'toll-master': {
    purpose: 'Imports and analyzes FASTag toll deductions per TT, date range, and plaza, plus company spend vs. received claim tracking.',
    dataFrom: ['Excel import (select TT No & From/To Date first) or manual entry.'],
    usedIn: ['6 Toll Statutory Reports (TT-wise, Monthly, Company-wise, Vehicle-wise, Plaza-wise, Duplicate/Invalid) & Dashboard expenses.'],
    tips: ['Use the Claim comparison view to spot differences between toll spent and toll received from the client.']
  },

  // === VENDOR & USER SETTINGS ===
  'vendor-management': {
    purpose: 'Command center to view and inspect all registered Garage Workshops, Spare Parts Stores, and Petrol Pump Outlets.',
    dataFrom: ['Vendor Master & Branch Portals.'],
    usedIn: ['Portal login access and vendor bill tracking.'],
    tips: ['Use the sub-menus to manage each vendor category separately.']
  },
  'garage-users': {
    purpose: 'Manage login accounts and portal access for Garage Workshop partners.',
    dataFrom: ['Vendor Master (Garage category).'],
    usedIn: ['Lets garages log in to Garage Dashboard and submit repair bills.'],
    tips: ['Keep login credentials restricted to the specific workshop only.']
  },
  'spare-users': {
    purpose: 'Manage login accounts and portal access for Spare Parts Store partners.',
    dataFrom: ['Vendor Master (Spare Parts category).'],
    usedIn: ['Lets stores submit spare part bills directly to Passing Hub.'],
    tips: ['Assign each login strictly to its own store.']
  },
  'pump-users': {
    purpose: 'Manage login accounts and portal access for Petrol Pump Outlet partners.',
    dataFrom: ['Vendor Master (Petrol Pump category).'],
    usedIn: ['Lets pumps log dispensed fuel/urea amounts and submit price revision requests.'],
    tips: ['Price changes submitted by pumps go through Admin Passing before taking effect.']
  },
  'create-user': {
    purpose: 'Create staff/admin software user accounts and control which sidebar pages & actions (Create/Edit/Delete) each user can access.',
    dataFrom: ['Managed by Super Administrator.'],
    usedIn: ['Controls login authentication and page permissions across the entire app.'],
    tips: ['Grant only necessary screens to non-admin staff for better security.']
  },
  'whatsapp-api-master': {
    purpose: 'Configure both Meta WhatsApp Business API phone numbers, tokens, templates, and automatic message triggers.',
    dataFrom: ['Meta Developer App credentials & linked module phone numbers.'],
    usedIn: ['Sends automatic TT Loading alerts, RO pump alerts, and test notifications.'],
    tips: ['Use each card’s Template button to insert dynamic {} fields cleanly.', 'Never share permanent API tokens publicly.']
  },

  // === BRANCH PORTALS ===
  'garage-dashboard': {
    purpose: 'Workshop portal where garages submit TT repair job cards, bills, and proof photos.',
    dataFrom: ['Entries by Garage login; TT numbers from TT Master.'],
    usedIn: ['Sends bills to Central Passing Hub → Vendor Ledger upon Super Admin approval.'],
    tips: ['Attach clear bill photos to speed up Admin approval.']
  },
  'garage-profile': {
    purpose: 'Manage garage workshop KYC, address, bank details, and contact information.',
    dataFrom: ['Updated by Garage partner or Admin.'],
    usedIn: ['Any KYC update goes through Super Admin Passing for approval.'],
    tips: ['Keep GST and bank details accurate for smooth payouts.']
  },
  'spare-dashboard': {
    purpose: 'Spare store portal for logging parts supplied per TT with invoice amounts and photos.',
    dataFrom: ['Entries by Spare Store login; TT numbers from TT Master.'],
    usedIn: ['Central Passing Hub → Vendor Ledger & Vehicle Khata.'],
    tips: ['Check part quantities and TT numbers carefully before submitting.']
  },
  'spare-profile': {
    purpose: 'Manage spare parts store KYC, address, bank details, and contact details.',
    dataFrom: ['Updated by Store partner or Admin.'],
    usedIn: ['KYC changes are routed to Super Admin Passing before updating live records.'],
    tips: ['Verify contact numbers so payment updates reach the store.']
  },
  'pump-dashboard': {
    purpose: 'Petrol pump portal showing incoming HSD/Urea fuel requests and TT loading indents, allowing pumps to enter dispensed amounts.',
    dataFrom: ['Fuel Requests logged by Admin/Managers & TT Loading dispatches.'],
    usedIn: ['Status shows both requested & dispensed values until Super Admin passes the entry.'],
    tips: ['HSD and Urea are tracked separately for accurate billing.']
  },

  // === ACCOUNTS ===
  'account-admin-suite': {
    purpose: 'Unified Accounts overview combining Payments Received, Vendor Payments, EMI Management, and Ledger Master.',
    dataFrom: ['Payments, Disbursements, EMIs, Passed Bills & Ledgers.'],
    usedIn: ['Executive financial tracking and net payable visibility.'],
    tips: ['Petrol Pump Management has its own dedicated page in the sidebar for a cleaner view.']
  },
  'payment-received': {
    purpose: 'Record incoming freight payments from customers into your company bank accounts.',
    dataFrom: ['Manual entries linked to Customer Master & Bank Master.'],
    usedIn: ['Updates Ledger Master balances, Bank Reconciliation, and Dashboard cash flow.'],
    tips: ['Always enter the UTR/reference number for easy bank statement matching.']
  },
  'vendor-payments': {
    purpose: 'Record outgoing payments made to garages, spare parts stores, and petrol pumps.',
    dataFrom: ['Manual entries linked to Vendor Master & Bank Master.'],
    usedIn: ['Reduces Vendor Payable balance in Ledgers and updates Bank Flow.'],
    tips: ['Filter by date range or bank account to audit past disbursements.']
  },
  'petrol-pump-management': {
    purpose: 'Folder-card directory of every petrol pump with Today / All Time / Date Range summary KPIs for HSD, Urea, and Total Purchase.',
    dataFrom: ['Petrol Pump Vendor Profiles, Fuel & Urea Supply Logs, and Daily Reports.'],
    usedIn: ['Click any pump folder to inspect that individual pump’s logs, profile, and 6 daily reports.'],
    tips: ['Use the Today filter for quick daily reconciliation across all pumps.']
  },
  'vehicle-khata': {
    purpose: 'Per-vehicle profit & loss ledger showing freight income vs. fuel, maintenance, toll, driver, and EMI costs for each TT.',
    dataFrom: ['TT Loadings, Fuel Requests, Garage/Spares, Tolls, Driver Expenses & EMIs.'],
    usedIn: ['Identifies your highest-earning and highest-cost tanker trucks.'],
    tips: ['Select one TT at a time to audit trip-by-trip profitability.']
  },
  'emi-payment-index': {
    purpose: 'Tracks vehicle loans, monthly EMI amounts, due dates, loan start/end dates, and active/closed status per TT.',
    dataFrom: ['TT Master (auto-fetches company/sub-company) & Bank Master (auto-fetches Loan Account Number).'],
    usedIn: ['Dashboard Finance expenses & monthly cash-flow planning.'],
    tips: ['Add your loan bank account in Bank Master first so it appears in the Loan Account dropdown.']
  },
  'monthly-report': {
    purpose: 'Consolidated month-wise financial and operational summary ready for review and export.',
    dataFrom: ['All Trips, Fuel, Maintenance, Tolls, Payments, Expenses & EMIs.'],
    usedIn: ['Management decision making and CA/audit sharing.'],
    tips: ['Verify all pending Passing Hub approvals before closing a month.']
  },
  'bank-reconciliation': {
    purpose: 'Compare software payment entries against actual bank statements to find unmatched or pending transactions.',
    dataFrom: ['Bank Master, Payments Received & Vendor Disbursements.'],
    usedIn: ['Ensures accurate real-world bank balances.'],
    tips: ['Reconcile weekly to catch duplicate or missed UTR entries early.']
  },
  'bank-flow-diagram': {
    purpose: 'Visual diagram showing how money flows in from clients and out to vendors, fuel, EMIs, and expenses across your banks.',
    dataFrom: ['Bank Master, Payments Received & Vendor Payments.'],
    usedIn: ['Quick visual cash-flow inspection for owners.'],
    tips: ['Great for spotting which bank handles the heaviest outflow.']
  },
  'minaki-agro': {
    purpose: 'Dedicated tracker for Minaki Agro agency entries and accounts.',
    dataFrom: ['Manual entries within the Minaki Agro module.'],
    usedIn: ['Tracks agency-specific balances separately from transport fleet accounts.'],
    tips: ['Keep remarks clear for easy monthly tallying.']
  },

  // === TYRES & FLEET ASSETS ===
  'tyre-master': {
    purpose: 'Stock catalog of tyre brands, models, sizes, serial numbers, and purchase prices.',
    dataFrom: ['Manual entry or stock purchase logs.'],
    usedIn: ['Tyre Management (assigning tyres from stock onto vehicle axles).'],
    tips: ['Always record unique serial numbers to track tyre life accurately.']
  },
  'tyre-management': {
    purpose: 'Interactive axle-by-axle tyre tracking for each tanker truck — fitting, rotation, retreading, and scrapping.',
    dataFrom: ['TT Master & Tyre Master stock.'],
    usedIn: ['Dashboard Vehicle expenses & Vehicle Khata.'],
    tips: ['Click any wheel position on the blueprint to inspect or swap that tyre.']
  },

  // === TT DOCUMENTS ===
  'tt-document-index': {
    purpose: 'Central list of statutory documents per TT (Insurance, Fitness, Permit, PUC, Tax, Calibration).',
    dataFrom: ['Manual entry linked to TT Master.'],
    usedIn: ['Expiry Warnings & Dashboard compliance alerts.'],
    tips: ['Keep expiry dates updated to avoid highway fines or detained vehicles.']
  },
  'tt-document-create': {
    purpose: 'Form to upload a new TT document or record a renewal with policy number, dates, and cost.',
    dataFrom: ['TT Master & manual entry.'],
    usedIn: ['TT Documents list & Vehicle Vault.'],
    tips: ['Upload clear scans so drivers can pull copies anytime.']
  },
  'tt-vault': {
    purpose: 'Digital binder storing scanned papers and certificates organized per tanker truck.',
    dataFrom: ['TT Documents uploads.'],
    usedIn: ['Instant document lookup during inspections or audits.'],
    tips: ['Use the search bar to quickly jump to a vehicle’s binder.']
  },
  'tt-document-warnings': {
    purpose: 'Live alert list showing documents that are expired or expiring soon across your fleet.',
    dataFrom: ['TT Documents expiry dates.'],
    usedIn: ['Helps renew papers before penalty deadlines hit.'],
    tips: ['Review this list weekly and mark renewals immediately once paid.']
  },

  // === TT LOADING ===
  'tt-loading-suite': {
    purpose: 'Create and track tanker truck dispatch trips with auto-fetched Driver, Plant, RO (filtered by Plant), Freight calculation, and automatic WhatsApp alert.',
    dataFrom: ['TT Master, Employee Master, Plant Master, RO Master & Freight Master.'],
    usedIn: ['WhatsApp alerts, Fuel Indents, Vehicle Khata, Dashboard & Monthly Reports.'],
    tips: ['Use the Change Driver button to safely swap drivers between TTs (Free TT must be assigned or set to No Driver before closing).']
  },
  'reliance-tt-loading': {
    purpose: 'Dedicated dispatch screen for Reliance trips using Reliance Depos, ROs, and Freight rates.',
    dataFrom: ['TT Master, Depo Master, Reliance RO Master & Reliance Freight Master.'],
    usedIn: ['WhatsApp dispatch alerts, Vehicle Khata & Reliance billing.'],
    tips: ['Double-check RTKM and capacity before dispatching.']
  },
  'hsd-balance-master': {
    purpose: 'Tracks running HSD (diesel) credit/advance balance for each tanker truck.',
    dataFrom: ['TT Master, Fuel Requests & Extra HSD Allotments.'],
    usedIn: ['Controls excess fuel usage and alerts supervisors to imbalances.'],
    tips: ['Compare actual fuel filled against expected route mileage.']
  },
  'allot-hsd': {
    purpose: 'Approve and record extra diesel allotments beyond standard route calculations.',
    dataFrom: ['TT Master & supervisor requests.'],
    usedIn: ['Updates HSD Balance Master and Petrol Pump fuel logs.'],
    tips: ['Always mention the reason (e.g., traffic detour, AC/heavy load) in remarks.']
  },

  // === OTP FUEL ===
  'otp-card-master': {
    purpose: 'Registry of fleet fuel cards (BPCL/HPCL/IOCL) with balances and recharge history.',
    dataFrom: ['Manual entry & card recharge logs.'],
    usedIn: ['OTP Fuel entries & card expense tracking.'],
    tips: ['Track card balances regularly so drivers aren’t stranded at pumps.']
  },
  'otp-fuel': {
    purpose: 'Logs OTP-based fuel card transactions per TT with litres, amount, and card deduction.',
    dataFrom: ['OTP Card Master & TT Master.'],
    usedIn: ['Updates card balances, Vehicle Khata & Dashboard Fuel expenses.'],
    tips: ['Match receipt amounts against the OTP slip immediately.']
  },

  // === DRIVER EXPENSES & MAINTENANCE ===
  'driver-expense-suite': {
    purpose: 'Manage all driver advances, trip bhatta, parking, and en-route expenses.',
    dataFrom: ['TT Master, Employee Master & manual/supervisor entries.'],
    usedIn: ['Vehicle Khata, Driver Ledgers & Dashboard Driver expenses.'],
    tips: ['Tag each expense with the correct TT number so Vehicle Khata stays accurate.']
  },
  'driver-expense-index': {
    purpose: 'Detailed register of every driver expense record with search, filter, and status tracking.',
    dataFrom: ['Driver Expense Suite.'],
    usedIn: ['Payroll settlement and monthly expense summaries.'],
    tips: ['Use date filters to review monthly driver payouts quickly.']
  },
  'maintenance-suite': {
    purpose: 'Unified workspace for reported vehicle problems, job cards, spare parts bills, and labour bills.',
    dataFrom: ['Supervisors, Garage/Spare portals & manual entries.'],
    usedIn: ['Central Passing Hub & Vehicle Khata maintenance cost.'],
    tips: ['Track recurring problems on the same TT to prevent major breakdowns.']
  },
  'reported-problem-index': {
    purpose: 'Log of driver/supervisor-reported mechanical issues awaiting workshop attention.',
    dataFrom: ['Daily Maintenance team & TT Master.'],
    usedIn: ['Converts into workshop Job Cards for repair tracking.'],
    tips: ['Mark urgent highway breakdowns clearly for immediate action.']
  },
  'job-card-index': {
    purpose: 'Tracks repair job cards opened at garages with parts, labour estimates, and completion status.',
    dataFrom: ['Garage Dashboard & Reported Problems.'],
    usedIn: ['Central Passing Hub → Vendor Ledger after approval.'],
    tips: ['Verify bill photos match the work listed on the job card.']
  },
  'spare-parts-bill-index': {
    purpose: 'List of all spare parts purchase bills linked to TTs and spare store vendors.',
    dataFrom: ['Spare Parts Dashboard & manual entries.'],
    usedIn: ['Central Passing Hub → Vendor Ledger & Vehicle Khata.'],
    tips: ['Check part unit prices against previous bills before approving.']
  },
  'labour-bill-index': {
    purpose: 'Register of external mechanic/workshop labour charges per vehicle.',
    dataFrom: ['Garage Dashboard & manual entries.'],
    usedIn: ['Central Passing Hub & Vehicle Khata.'],
    tips: ['Keep labour separate from spare parts for cleaner cost analysis.']
  },

  // === PASSING HUB ===
  'central-passing': {
    purpose: 'Super Admin’s final approval desk for Garage Bills, Spare Parts Bills, Petrol Pump Fuel, Tyre/Battery Changes, Pump Price Changes, and Vendor KYC Updates.',
    dataFrom: ['Submissions from Branch Portals, Fleet Assets & Daily Operations.'],
    usedIn: ['Approved items automatically post into Vendor Ledgers, Petrol Pump rates & Vehicle Khata.'],
    tips: ['Nothing hits final vendor ledgers or changes live pump prices until Passed here.']
  },

  // === MENU ADJUSTMENT ===
  'menu-adjustment': {
    purpose: 'Customize your personal sidebar menu order by dragging or reordering categories.',
    dataFrom: ['Saved locally per logged-in user.'],
    usedIn: ['Reorganizes your left sidebar immediately without affecting other users.'],
    tips: ['Move the pages you open most often to the top for faster daily work.']
  }
};

export const DEFAULT_PAGE_GUIDE = {
  purpose: 'View, search, filter, and manage records for this module. Click the Eye icon on any table row to inspect full details without horizontal scrolling.',
  dataFrom: ['Managed directly inside this screen or synced from connected Master modules.'],
  usedIn: ['Connected automatically to Dashboards, Ledgers, and Reports across OMLV.'],
  tips: ['Use the Search box and Date Filters at the top of the table to quickly find specific records.']
};

export const getPageGuide = (pageId) => PAGE_GUIDE_DATA[pageId] || DEFAULT_PAGE_GUIDE;
